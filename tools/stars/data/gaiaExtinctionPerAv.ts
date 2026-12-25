/** Gaia A_G/A_0 and E(BP−RP)/A_0, the zero-colour, low-extinction limit (c_1) of Gaia
 *  Collaboration, Babusiaux et al. 2018, A&A 616, A10, Table 1: k_G 0.9761, k_BP 1.1517,
 *  k_RP 0.6104. Fitted with the Fitzpatrick & Massa 2007 law and A_0 = 3.1 E(B−V), so `rv` must
 *  equal EXTINCTION_BUILD_RV; the bake takes A_0 = A_V = τ_V. */
export const GAIA_EXTINCTION_PER_AV = {
  rv: 3.1,
  g: 0.9761,
  bpRp: 1.1517 - 0.6104,
} as const;
