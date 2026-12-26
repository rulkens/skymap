export type DataRequestRow = {
  readonly dir: string; // the request URL up to and including its last '/'
  readonly outcome: string; // HTTP status (+ ' text/html' for a fallback page), 'FAILED <errorText>' or 'pending'
  readonly count: number;
  readonly bytes: number;
  readonly firstStartMs?: number; // earliest request start in the row, when any carried one
  readonly lastEndMs?: number; // latest end in the row
};
