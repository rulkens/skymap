import type { DeadHostSet } from '../../../../@types/network/DeadHostSet';

/** A sky cutout from SDSS or DSS. The absent famous fields let `famousId` discriminate the union. */
export type SurveyBitmapSource = {
  famousId?: undefined;
  fetchHiRes?: undefined;
  hiResTargetDim?: undefined;
  /** Side of the square sky cutout, from `surveyCutoutFovArcmin`. */
  fovArcmin: number;
  /**
   * Session memory of hosts that stopped answering, consulted for the SDSS and
   * DSS legs only — the famous/hi-res legs are our own origin, where a missing
   * file is expected rather than an outage, so retiring it would kill every
   * curated thumbnail for the session.
   *
   * Absent ⇒ every host is attempted, which is the pre-existing behaviour and
   * what the tests that don't care about host health get.
   */
  deadHosts?: DeadHostSet;
};
