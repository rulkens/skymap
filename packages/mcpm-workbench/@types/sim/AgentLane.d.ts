import type { SeededAgents } from './SeededAgents';

/** One SoA agent lane: the `GridBuffers` field that holds it and the `SeededAgents` array that fills it. */
export type AgentLane = {
  readonly buffer: 'agentX' | 'agentY' | 'agentZ' | 'agentPhi' | 'agentTheta' | 'agentWeight';
  readonly seeded: keyof SeededAgents;
};
