import type { INTERSTELLAR_DUST_SOURCE_ROWS } from '../sources/interstellarDustSourceRows';

/** The dust fields, by source row id: the region host's key and the pyramid's asset row key. */
export type InterstellarDustFieldId = (typeof INTERSTELLAR_DUST_SOURCE_ROWS)[number]['id'];
