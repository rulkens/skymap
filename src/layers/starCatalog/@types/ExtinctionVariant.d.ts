/**
 * Which pipeline a dust reader draws: `extincted` binds the extinction row and dims by it,
 * `plain` has no extinction group and no extinction math (a view whose dust did not draw).
 */
export type ExtinctionVariant = 'extincted' | 'plain';
