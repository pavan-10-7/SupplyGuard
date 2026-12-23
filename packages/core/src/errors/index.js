/** A fatal problem with the scanned project, with a message safe to show to users. */
export class ScanError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = "ScanError";
    this.code = code;
  }
}
