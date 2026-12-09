import type { Subcommand } from './Subcommand';

export type OpRow = Pick<Subcommand, 'name' | 'accepts' | 'arity' | 'usage'>;
