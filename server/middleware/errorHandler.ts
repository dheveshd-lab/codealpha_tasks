import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../utils/helpers.ts';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: 'API endpoint not found.' });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    res.status(400).json({
      error: firstIssue?.message || 'Please check the submitted form fields.',
      details: err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    });
    return;
  }

  const anyErr = err as { code?: number | string; name?: string; message?: string };
  if (anyErr?.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ error: 'Image must be 3 MB or smaller.' });
    return;
  }

  if (anyErr?.code === 11000) {
    res.status(409).json({ error: 'A record with that unique value already exists.' });
    return;
  }

  if (anyErr?.name === 'ValidationError') {
    res.status(400).json({ error: anyErr.message || 'Validation failed.' });
    return;
  }

  if (anyErr?.name === 'CastError') {
    res.status(400).json({ error: 'Invalid record identifier.' });
    return;
  }

  console.error('[ShopSphere API Error]', err);
  res.status(500).json({ error: 'An unexpected server error occurred. Please try again.' });
}
