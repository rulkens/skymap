// mcpm/propagate.wesl — Polyphorm's cs_agents_propagate: the algorithm verbatim, the
// addressing transformed. Every grid load and add is a gridWords.wesl call. The one
// departure: those adds are exact where the fork's raced (user ruling, 2026-12-10).
// Otherwise the port stays bug-for-bug faithful until the VAC validation gate passes;
// each surviving oddity is either a QUIRK_* override from constants.wesl or carries a
// note where it sits. The grids are single-channel here, so the fork's deposit 'color'
// lane and the trace direction lanes are dropped rather than ported: its own R16_FLOAT
// grids discard them in hardware in the SDSS regime this reproduces.

import package::mcpm::constants::PROPAGATE_WG_X;
import package::mcpm::constants::PROPAGATE_WG_Y;
import package::mcpm::constants::PROPAGATE_WG_Z;
import package::mcpm::constants::QUIRK_INT3_TRUNCATED_SENSING;
import package::mcpm::io::sim;
import package::mcpm::io::agentX;
import package::mcpm::io::agentY;
import package::mcpm::io::agentZ;
import package::mcpm::io::agentPhi;
import package::mcpm::io::agentTheta;
import package::mcpm::io::agentWeight;
import package::mcpm::gridWords::loadDepositWord;
import package::mcpm::gridWords::addDepositWord;
import package::mcpm::gridWords::addTraceWord;
import package::mcpm::gridWords::loadDepositOutWord;
import package::mcpm::rng::Rng;
import package::mcpm::rng::wangHash;
import package::mcpm::rng::rngSetSeed;
import package::mcpm::rng::rngNextFloat;
import package::mcpm::traceDecay::traceDecayFactor;
import package::mcpm::traceDecay::traceDecayPower;

// The fork's four feature #defines (cs_agents_propagate.hlsl:11-14) with its shipped
// defaults. Quirks are not declared here — constants.wesl is their one registry.
override PROBABILISTIC_SAMPLING: bool = true;
override AGENT_REROUTING: bool = true;
override FIXED_AGENT_DISTANCE_SAMPLING: bool = false;
override IGNORE_DATA: bool = false;
// Frozen-deposit mode: 'deposit' holds the converged field plus the catalog
// deposits, warmed up by the host, so this pass senses it and writes nothing to it.
override FROZEN_DEPOSIT: bool = false;

// The fork's truncated pi, verbatim: it biases randomAngle and must not be 'fixed'.
const PI: f32 = 3.141592;
const TWOPI: f32 = 2.0 * PI;

fn rotate(direction: vec3<f32>, axis: vec3<f32>, angle: f32) -> vec3<f32> {
  return cos(angle) * direction + sin(angle) * cross(axis, direction) + dot(axis, direction) * (1.0 - cos(angle)) * axis;
}

// 'mod' is a WGSL reserved word. Agent MOVEMENT wraps with this floor-mod (always
// non-negative, so truly periodic) while the decay blur wraps with integer '%' (sign of
// the dividend): the asymmetry is the fork's and both halves of it are kept.
fn modFloor(dividend: f32, divisor: f32) -> f32 {
  return dividend - divisor * floor(dividend / divisor);
}

@compute @workgroup_size(PROPAGATE_WG_X, PROPAGATE_WG_Y, PROPAGATE_WG_Z)
fn cs(
  @builtin(local_invocation_index) threadIndex: u32,
  @builtin(workgroup_id) groupId: vec3<u32>,
  @builtin(num_workgroups) nGroups: vec3<u32>,
) {
  // The fork hardcodes this dispatch's 10/100/1000. Read off the builtins the expression
  // reduces to those constants and stays a bijection onto [0, invocations) under any
  // workgroup reshape, which is all idx is ever used for.
  let groupIdx = groupId.x + groupId.y * nGroups.x + groupId.z * nGroups.x * nGroups.y;
  let idx = threadIndex + (PROPAGATE_WG_X * PROPAGATE_WG_Y * PROPAGATE_WG_Z) * groupIdx;

  // The fork carries no guard because its dispatch truncates below the agent count. This
  // is bitwise identical under that dispatch and stops a covering one from clamping an
  // out-of-range index onto a real agent.
  if (idx >= u32(sim.nDataPoints + sim.nAgents)) { return; }

  var posX = agentX[idx];
  var posY = agentY[idx];
  var posZ = agentZ[idx];

  // u32(posX*posY*posZ) is 0 for any agent on a grid plane, and the product is only representable
  // because the VAC grid keeps it under 2^32. Verbatim, seed stream included.
  var rng: Rng;
  rngSetSeed(&rng, wangHash(73u * idx), wangHash(u32(posX * posY * posZ)));

  var theta = agentTheta[idx];
  var phi = agentPhi[idx];
  var weight = agentWeight[idx];

  // Indices [0, nDataPoints) are the catalog points: sentinel theta = -5.0, deposit only.
  if (theta < -1.0) {
    if (!IGNORE_DATA && !FROZEN_DEPOSIT) {
      // Raw, unwrapped position. The fork's load/store pair here is unguarded because an
      // out-of-range store is discarded, which makes the paired load dead; addDepositWord
      // no-ops the whole read-modify-write, which is that same behaviour on buffers.
      addDepositWord(vec3<i32>(vec3<f32>(posX, posY, posZ)), 10.0 * weight);
    }
    return;
  }

  let centerAxis = vec3<f32>(sin(theta) * cos(phi), cos(theta), sin(theta) * sin(phi));

  // Draw 1. This 0.95..1.05 jitter is shared by the sensing cone here and the turn
  // magnitude below — one random, not two.
  let xiDirectional = 0.95 + 0.1 * rngNextFloat(&rng);
  let senseTheta = theta - sim.senseSpread * xiDirectional;
  let offCenterBaseDir =
    vec3<f32>(sin(senseTheta) * cos(phi), cos(senseTheta), sin(senseTheta) * sin(phi));

  var senseDistanceProb = sim.senseDistance;
  var xiDistance: f32;
  if (FIXED_AGENT_DISTANCE_SAMPLING) {
    // Consumes no draw, exactly as the #ifdef arm does not.
    xiDistance = clamp(modFloor(0.01 * f32(idx), 1.0), 0.001, 0.999);
  } else {
    xiDistance = clamp(rngNextFloat(&rng), 0.001, 0.999);  // draw 2
  }
  // Maxwell-Boltzmann inverse-CDF fit; the log argument stays positive across the clamp.
  let distanceScalingFactor = -0.3033 * log((pow(xiDistance + 0.005, -0.4) - 0.9974) / 7.326);
  senseDistanceProb = senseDistanceProb * distanceScalingFactor;

  let agentVoxel = vec3<i32>(vec3<f32>(posX, posY, posZ));

  // HLSL:138 loads a value HLSL:230 overwrites before its only read — provably dead,
  // so it is not ported here.

  // Sensing does NOT wrap, unlike movement below: an offset leaving the grid falls to
  // loadDepositWord's zero, which is what D3D11 returned for an out-of-range typed-UAV load.
  let centerSensePos = centerAxis * senseDistanceProb;
  var depositAhead: f32;
  if (QUIRK_INT3_TRUNCATED_SENSING) {
    // Truncation toward zero biases the sensed cell toward the agent on every axis.
    depositAhead = loadDepositWord(agentVoxel + vec3<i32>(centerSensePos));
  } else {
    depositAhead = loadDepositWord(agentVoxel + vec3<i32>(round(centerSensePos)));
  }

  let randomAngle = rngNextFloat(&rng) * TWOPI - PI;  // draw 3
  let senseOffset = rotate(offCenterBaseDir, centerAxis, randomAngle) * senseDistanceProb;
  var senseDeposit: f32;
  if (QUIRK_INT3_TRUNCATED_SENSING) {
    senseDeposit = loadDepositWord(agentVoxel + vec3<i32>(senseOffset));
  } else {
    senseDeposit = loadDepositWord(agentVoxel + vec3<i32>(round(senseOffset)));
  }

  var pStraight: f32;
  var pTurn: f32;
  if (PROBABILISTIC_SAMPLING) {
    pStraight = pow(max(depositAhead, 0.0), sim.sharpness);
    pTurn = pow(max(senseDeposit, 0.0), sim.sharpness);
  } else {
    pStraight = depositAhead;
    pTurn = senseDeposit;
  }

  // Draw 4, taken unconditionally ahead of the branch so the stream advances identically
  // whether or not the agent turns.
  let xiDir = rngNextFloat(&rng);
  if (pStraight + pTurn > 1.0e-5) {
    var takeTurn: bool;
    if (PROBABILISTIC_SAMPLING) {
      takeTurn = xiDir < pTurn / (pTurn + pStraight);
    } else {
      takeTurn = pTurn > pStraight;
    }
    if (takeTurn) {
      let thetaTurn = theta - sim.turnAngle * xiDirectional;
      let offCenterBaseDirTurn =
        vec3<f32>(sin(thetaTurn) * cos(phi), cos(thetaTurn), sin(thetaTurn) * sin(phi));
      // The sensing ray's randomAngle again: the agent turns toward what it sensed.
      let newDirection = rotate(offCenterBaseDirTurn, centerAxis, randomAngle);
      phi = atan2(newDirection.z, newDirection.x);
      // acos can see |arg| marginally over 1 from f32 rounding. Unclamped in the fork.
      theta = acos(newDirection.y / length(newDirection));
    }
  }

  // Inert for the VAC parameter set, where centerAttraction is 0.
  if (sim.centerAttraction > 0.001) {
    // f32(dim) / 2.0, never f32(dim / 2): integer division would shift the attractor by
    // half a cell on odd grid dimensions.
    let toCenter = vec3<f32>(
      f32(sim.worldWidth) / 2.0 - posX,
      f32(sim.worldHeight) / 2.0 - posY,
      f32(sim.worldDepth) / 2.0 - posZ);
    let dCenter = length(toCenter);
    let dcTurn = clamp((dCenter - 50.0) / 150.0, 0.0, 1.0) * sim.centerAttraction;
    var dir = vec3<f32>(sin(theta) * cos(phi), cos(theta), sin(theta) * sin(phi));
    let centerDir = normalize(toCenter);
    // HLSL:205 broadcasts a scalar acos into a float3; all three lanes are equal.
    let centerAngle = vec3<f32>(acos(dot(dir, centerDir)));
    let slerpFraction = 0.1 * dcTurn;
    // sin(centerAngle) is 0 once the agent points at the centre. Unguarded in the fork.
    dir = sin((1.0 - slerpFraction) * centerAngle) / sin(centerAngle) * dir
        + sin(slerpFraction * centerAngle) / sin(centerAngle) * centerDir;
    if (length(dir) > 0.0 && (dir.z != 0.0 || dir.x != 0.0)) {
      theta = acos(dir.y / length(dir));
      phi = atan2(dir.z, dir.x);
    }
  }

  // The step length reuses the sensing draw, correlating an agent's move and sense
  // distances within a step — load-bearing MCPM behaviour a tidy rewrite would decouple.
  let displacement = vec3<f32>(sin(theta) * cos(phi), cos(theta), sin(theta) * sin(phi))
         * sim.moveDistance * (0.1 + 0.9 * distanceScalingFactor);
  posX = posX + displacement.x;
  posY = posY + displacement.y;
  posZ = posZ + displacement.z;

  posX = modFloor(posX, f32(sim.worldWidth));
  posY = modFloor(posY, f32(sim.worldHeight));
  posZ = modFloor(posZ, f32(sim.worldDepth));

  const weightRetention: f32 = 0.9;
  let nAgentsM = f32(sim.nAgents) / 1.0e6;
  let thrF = 0.05 * nAgentsM * sim.depositValue + 0.1e-3 * nAgentsM;

  // Read at the POST-MOVE position — the two accumulations at the end of the kernel
  // write at the post-reroute one instead.
  let currentDeposit = loadDepositWord(vec3<i32>(vec3<f32>(posX, posY, posZ)));
  weight = weightRetention * weight + (1.0 - weightRetention) * currentDeposit;

  if (AGENT_REROUTING) {
    if (weight < thrF) {
      // Draws 5-7, consumed only here, so a rerouted agent's stream diverges from a
      // surviving one's from this point on.
      posX = rngNextFloat(&rng) * f32(sim.worldWidth);
      posY = rngNextFloat(&rng) * f32(sim.worldHeight);
      posZ = rngNextFloat(&rng) * f32(sim.worldDepth);
      weight = sim.depositValue;
    }
  }

  agentX[idx] = posX;
  agentY[idx] = posY;
  agentZ[idx] = posZ;
  agentTheta[idx] = theta;
  agentPhi[idx] = phi;
  agentWeight[idx] = weight;

  // POST-REROUTE position: a rerouted agent deposits at its new random location, not
  // where it moved to. Both adds are exact (gridWords.wesl).
  let finalVoxel = vec3<i32>(vec3<f32>(posX, posY, posZ));
  // A zero add is a no-op, so skipping it stays exact and saves the CAS at deposit 0.
  if (!FROZEN_DEPOSIT && sim.depositValue != 0.0) {
    addDepositWord(finalVoxel, sim.depositValue);
  }
  // An agent that sensed far leaves proportionally more trace; normalizationFactor is
  // pinned to 1.0 upstream, so this reduces to a bare distance weighting.
  var traceAdd = (1.0 / sim.normalizationFactor) * distanceScalingFactor;
  if (FROZEN_DEPOSIT) {
    // The trace decays once per window here: an add w steps in is divided by d^w.
    let decay = traceDecayFactor(finalVoxel, loadDepositOutWord(finalVoxel));
    traceAdd = traceAdd / traceDecayPower(decay, sim.traceWindowStep);
  }
  addTraceWord(finalVoxel, traceAdd);
}
