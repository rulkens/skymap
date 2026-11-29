/** One timing slot's recent spans (ms, newest last) and the service frame it last reported in. */
export type PassWindow = { samples: number[]; lastSeenFrame: number };
