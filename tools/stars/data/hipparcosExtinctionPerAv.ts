/** Hipparcos A_Hp/A_0, derived (not published) the way Babusiaux et al. 2018 derived Gaia's k_G:
 *  the Bessell & Murphy 2012 (PASP 124, 140, Table 2) photonic Hp passband x a Castelli-Kurucz
 *  9750 K log g 4 star x Fitzpatrick & Massa 2007 at R_V 3.1, A_0 -> 0, normalised at 550 nm.
 *  The same code gives k_G 0.966 against the paper's 0.9761, so read ±0.01. */
export const HIPPARCOS_EXTINCTION_PER_AV = {
  rv: 3.1,
  hp: 1.1,
} as const;
