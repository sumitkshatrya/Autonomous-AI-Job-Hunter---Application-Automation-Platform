import { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * Wraps an Express 4 route handler so both synchronous exceptions and rejected promises
 * from async controllers are forwarded cleanly to the global Express error handler middleware.
 */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => any): RequestHandler =>
  (req, res, next) => {
    try {
      Promise.resolve(fn(req, res, next)).catch(next);
    } catch (err) {
      next(err);
    }
  };
