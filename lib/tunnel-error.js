/** Stable, user-explainable tunnel failure with an internal cause. */
export class TunnelError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = 'TunnelError';
    this.code = code;
  }
}
