/** One request seen through `Network.*` events; fields fill in as the events arrive. */
export type DataRequest = {
  url: string;
  status?: number;
  mimeType?: string;
  bytes?: number; // encodedDataLength: bytes on the wire
  startMs?: number; // CDP monotonic timestamp of the request, ms
  endMs?: number; // the same clock at the response's end or failure
  failed?: string; // Network.loadingFailed errorText, e.g. net::ERR_FAILED
};
