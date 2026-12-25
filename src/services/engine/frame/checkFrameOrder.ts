/**
 * checkFrameOrder — the once-at-boot cross-check over every `ViewRig`'s
 * program: catches a pass/compute/planner a Layer contributes but no line
 * runs, a name listed twice, a mistyped target, a pass reading a row its program
 * writes only on a later line, or a plan row that doesn't lead its section. "Listed twice" is
 * checked PER PROGRAM (a section two rigs share, like `PRELUDE`, submits in
 * each rig's own encoder); "some program runs it" ACROSS every program. A
 * `plan` row is strict: its `FrameContentPlanner` must be registered with its
 * section's scope, where a pass/compute of an absent Layer is simply omitted.
 */

import type { ContentPass } from '../../../@types/engine/frame/ContentPass';
import type { ContentCompute } from '../../../@types/engine/frame/ContentCompute';
import type { FrameContentPlanner } from '../../../@types/engine/frame/FrameContentPlanner';
import type { FrameSection } from '../../../@types/engine/frame/FrameSection';
import type { FrameStepSpec } from '../../../@types/engine/frame/FrameStepSpec';
import type { RenderTargetSpec } from '../../../@types/engine/frame/RenderTargetSpec';
import { APP_CUBEMAP_CAPTURE_REGISTRY } from '../../../compositions/appCubemapCaptures';
import { rosterPassNames } from '../../../utils/render/rosterPassNames';

type StepFacts = {
  /** Names this line draws for the real view — the "exactly once" domain. */
  readonly drawn: readonly string[];
  /** Compute row names this line runs — its own "exactly once" domain. */
  readonly computed: readonly string[];
  /** Names this line draws into a capture — outside the "exactly once" domain. */
  readonly captured: readonly string[];
  readonly targets: readonly string[];
  /** A `render` line's declared `{ sample }` source id, when it has one. */
  readonly sampled: readonly string[];
  /** The rows the passes of a `render` line declare in `samples`. */
  readonly sampledColours: readonly string[];
};

const NONE: StepFacts = {
  drawn: [],
  computed: [],
  captured: [],
  targets: [],
  sampled: [],
  sampledColours: [],
};

// A table rather than a switch, for the reason `expandFrameOrder` gives.
const STEP_FACTS: {
  [K in FrameStepSpec['kind']]: (
    spec: Extract<FrameStepSpec, { readonly kind: K }>,
    samplesOf: ReadonlyMap<string, readonly string[]>,
  ) => StepFacts;
} = {
  // Handled by its own loop below (it needs the enclosing section's scope);
  // contributes nothing to the counts this table drives.
  plan: () => NONE,
  compute: (spec) => ({ ...NONE, computed: [spec.name] }),
  capture: (spec) => ({
    ...NONE,
    captured: [...spec.cosmoPasses, ...spec.near0Passes, ...spec.bodyPasses],
    // Resolved through the table so the check still proves the capture lands in
    // a declared render-target row; a bogus key is already a typecheck error.
    // Only a sky row names one — a probe's faces are its subject's own cube.
    targets: spec.captures.flatMap((key) => {
      const row = APP_CUBEMAP_CAPTURE_REGISTRY[key];
      return row.kind === 'sky' ? [row.target] : [];
    }),
  }),
  render: (spec, samplesOf) => ({
    ...NONE,
    drawn: spec.passes,
    targets: [spec.target],
    sampled: typeof spec.depth === 'object' ? [spec.depth.sample] : [],
    sampledColours: spec.passes.flatMap((name) => samplesOf.get(name) ?? []),
  }),
  foreground: (spec) => ({
    ...NONE,
    drawn: [...spec.near0Passes, ...rosterPassNames(spec.bodyPasses)],
    targets: [spec.target],
  }),
  composite: (spec) => ({ ...NONE, targets: [spec.source, spec.dest] }),
  bloom: () => NONE,
  tonemap: (spec) => ({ ...NONE, targets: [spec.source, spec.dest] }),
  // The dest is a VIEW's own output, not a named target row, so only the
  // source enters the declared-target check.
  copy: (spec) => ({ ...NONE, targets: [spec.source] }),
};

export function checkFrameOrder(
  programs: readonly (readonly FrameSection[])[],
  passes: readonly ContentPass[],
  computes: readonly ContentCompute[],
  planners: readonly FrameContentPlanner<unknown>[],
  targets: readonly Pick<RenderTargetSpec, 'id' | 'depth'>[],
): void {
  const present = new Set(passes.map((pass) => pass.name));
  const samplesOf = new Map(passes.map((pass) => [pass.name, pass.samples ?? []]));
  const computeByName = new Map(computes.map((compute) => [compute.name, compute]));
  const plannerByName = new Map(planners.map((planner) => [planner.name, planner]));

  const drawnAnywhere = new Set<string>();
  const computedAnywhere = new Set<string>();
  const plannedAnywhere = new Set<string>();
  const captured = new Set<string>();
  const touchedTargets: string[] = [];
  const sampled: string[] = [];

  for (const program of programs) {
    // Render targets this program has written so far, in authored order, against every
    // one it writes at all: a program with no writer leaves its readers null on purpose
    // (mono has no dome mask), but a writer AFTER its reader is an ordering bug.
    const written = new Set<string>();
    const writtenAnywhere = new Set<string>();
    for (const section of program) {
      for (const spec of section.steps) {
        if (spec.kind !== 'render') continue;
        if (spec.passes.some((name) => present.has(name))) writtenAnywhere.add(spec.target);
      }
    }
    // Fresh per program: two rigs sharing a section (`PRELUDE`) each submit it
    // in their own encoder, so only a repeat WITHIN one program is the silent
    // double-run this guards against — a pass/compute/planner name may repeat
    // ACROSS programs on purpose (`PRELUDE`'s `plan galaxy-catalog` runs in
    // both `mono` and `dome`). A pass and a compute may also share a name on
    // purpose (`'flow'` is both), hence three separate maps.
    const drawCount = new Map<string, number>();
    const computeCount = new Map<string, number>();
    const planCount = new Map<string, number>();

    for (const section of program) {
      // A `plan` row must lead its section — the shape `runPlanSteps` relies on
      // to run every plan before the section's first GPU step.
      let sawNonPlan = false;
      for (const spec of section.steps) {
        if (spec.kind === 'plan') {
          if (sawNonPlan) {
            throw new Error(
              `checkFrameOrder: plan row '${spec.name}' follows a non-plan row — plan rows lead their section`,
            );
          }
          planCount.set(spec.name, (planCount.get(spec.name) ?? 0) + 1);
          plannedAnywhere.add(spec.name);
          const planner = plannerByName.get(spec.name);
          if (planner === undefined) {
            throw new Error(
              `checkFrameOrder: plan row names '${spec.name}', which no registered FrameContentPlanner declares`,
            );
          }
          if (planner.scope !== section.scope) {
            throw new Error(
              `checkFrameOrder: plan row '${spec.name}' has scope '${planner.scope}', but its section is '${section.scope}'`,
            );
          }
          continue;
        }
        sawNonPlan = true;
        if (spec.kind === 'compute') {
          const compute = computeByName.get(spec.name);
          if (compute !== undefined && compute.scope !== section.scope) {
            throw new Error(
              `checkFrameOrder: compute row '${spec.name}' has scope '${compute.scope}', but its section is '${section.scope}'`,
            );
          }
        }
        const factsOf = STEP_FACTS[spec.kind] as (
          s: FrameStepSpec,
          samples: ReadonlyMap<string, readonly string[]>,
        ) => StepFacts;
        const facts = factsOf(spec, samplesOf);
        // `expandFrameOrder` drops a render line none of whose passes is present, so
        // its target — Layer-owned, left out with the Layer — is never touched.
        const drops = spec.kind === 'render' && !facts.drawn.some((name) => present.has(name));
        for (const name of facts.drawn) {
          drawCount.set(name, (drawCount.get(name) ?? 0) + 1);
          drawnAnywhere.add(name);
        }
        for (const name of facts.computed) {
          computeCount.set(name, (computeCount.get(name) ?? 0) + 1);
          computedAnywhere.add(name);
        }
        for (const name of facts.captured) captured.add(name);
        if (!drops) {
          touchedTargets.push(...facts.targets);
          sampled.push(...facts.sampled);
          for (const row of facts.sampledColours) {
            if (writtenAnywhere.has(row) && !written.has(row)) {
              throw new Error(
                `checkFrameOrder: a pass on this line samples '${row}', which its program writes only on a later line`,
              );
            }
          }
          if (spec.kind === 'render') written.add(spec.target);
        }
      }
    }

    for (const [name, count] of drawCount) {
      if (count > 1) {
        throw new Error(`checkFrameOrder: pass '${name}' is listed on ${count} FRAME_ORDER lines`);
      }
    }
    for (const [name, count] of computeCount) {
      if (count > 1) {
        throw new Error(
          `checkFrameOrder: compute '${name}' is listed on ${count} FRAME_ORDER lines`,
        );
      }
    }
    for (const [name, count] of planCount) {
      if (count > 1) {
        throw new Error(
          `checkFrameOrder: planner '${name}' is listed on ${count} FRAME_ORDER lines`,
        );
      }
    }
  }

  for (const pass of passes) {
    if (!drawnAnywhere.has(pass.name) && !captured.has(pass.name)) {
      throw new Error(`checkFrameOrder: no FRAME_ORDER line draws contributed pass '${pass.name}'`);
    }
  }

  for (const compute of computes) {
    if (!computedAnywhere.has(compute.name)) {
      throw new Error(
        `checkFrameOrder: no FRAME_ORDER line runs contributed compute '${compute.name}'`,
      );
    }
  }

  for (const planner of planners) {
    if (!plannedAnywhere.has(planner.name)) {
      throw new Error(
        `checkFrameOrder: no FRAME_ORDER line plans registered planner '${planner.name}'`,
      );
    }
  }

  const declared = new Map(targets.map((row) => [row.id, row.depth]));
  for (const target of touchedTargets) {
    if (!declared.has(target)) {
      throw new Error(
        `checkFrameOrder: step target '${target}' is not a declared render-target id`,
      );
    }
  }

  for (const source of sampled) {
    if (!declared.has(source) || declared.get(source) === null) {
      throw new Error(
        `checkFrameOrder: step samples depth of '${source}', which is not a depth-bearing render-target row`,
      );
    }
  }
}
