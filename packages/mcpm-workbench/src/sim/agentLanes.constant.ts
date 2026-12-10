import type { AgentLane } from '../../@types/sim/AgentLane';

// io.wesl slot order: lane i binds at @binding(3 + i); dispatchSlots.parity.test.ts checks it, because
// a swapped pair would bind x as y without any validation error.
export const AGENT_LANES: readonly AgentLane[] = [
  { buffer: 'agentX', seeded: 'x' },
  { buffer: 'agentY', seeded: 'y' },
  { buffer: 'agentZ', seeded: 'z' },
  { buffer: 'agentPhi', seeded: 'phi' },
  { buffer: 'agentTheta', seeded: 'theta' },
  { buffer: 'agentWeight', seeded: 'weight' },
];
