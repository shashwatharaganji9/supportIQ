/**
 * Purpose: Wraps asynchronous Express route handlers so rejected promises reach the central error handler.
 * Called by: Used by API route modules around database and authentication operations.
 */
/** Does: forwards rejected asynchronous handlers to Express error middleware. Used by: called by the UI component or another helper in this file; see the file header for the route or startup entry point. */
export const asyncRoute = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
