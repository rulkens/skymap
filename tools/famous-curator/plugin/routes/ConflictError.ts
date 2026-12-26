/** A write made from an older state of the file than the one on disk: HTTP 409. */
export class ConflictError extends Error {
  constructor() {
    super('The file changed since this galaxy was opened (another tab or an edit on disk).');
  }
}
