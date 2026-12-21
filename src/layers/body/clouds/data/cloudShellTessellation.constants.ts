/**
 * 128x64. A UV-sphere facet centre sags to 1 - cos^2(pi/SEGMENTS) of the radius, which MUST stay
 * below the shell margin (`CLOUD_SHELL_PARAMS.radiusRatio - 1 = 0.002`) or the opaque globe pokes
 * through every facet. 48x24 sags 0.00428 (globe shows through); 128x64 sags 0.00060.
 */
export const CLOUD_SHELL_TESSELLATION = { segments: 128, rings: 64 } as const;
