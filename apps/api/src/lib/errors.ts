export class AppError extends Error {
  constructor(public statusCode: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}
export const badRequest = (msg: string, code = 'BAD_REQUEST', details?: unknown) => new AppError(400, code, msg, details);
export const unauthorized = (msg = 'Autentificare necesară') => new AppError(401, 'UNAUTHORIZED', msg);
export const forbidden = (msg = 'Nu aveți permisiunea necesară') => new AppError(403, 'FORBIDDEN', msg);
export const notFound = (msg = 'Resursa nu a fost găsită') => new AppError(404, 'NOT_FOUND', msg);
export const conflict = (msg: string, code = 'CONFLICT') => new AppError(409, code, msg);
