/**
 * Sphere pick draws recorded across one SUBMIT: every body-m row (Earth + `SCENE_PLANETS`, 21
 * today) plus the `SCENE_STARS` spheres resolved this frame, not the full 119-star roster. An
 * over-count draws the first this-many and drops the tail (better than a GPU validation error).
 */
export const BODY_PICK_MAX_SPHERE_DRAWS = 64;
