import type { AgentLane } from '../../@types/sim/AgentLane';

// Lane order is the seeding order; a bind group names each lane by its WGSL variable.
export const AGENT_LANES: readonly AgentLane[] = [
  { buffer: 'agentX', seeded: 'x' },
  { buffer: 'agentY', seeded: 'y' },
  { buffer: 'agentZ', seeded: 'z' },
  { buffer: 'agentPhi', seeded: 'phi' },
  { buffer: 'agentTheta', seeded: 'theta' },
  { buffer: 'agentWeight', seeded: 'weight' },
];
