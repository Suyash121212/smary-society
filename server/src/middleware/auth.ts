import { NextFunction, Request, Response } from 'express';
import { query } from '../config/db';
import { AuthUser, UserRole } from '../types/models';
import { verifyToken } from '../utils/jwt';
import { AppError } from './errorHandler';

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Authentication required. Please provide a Bearer token.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Authentication token is missing.');
    }

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      throw new AppError(401, 'Invalid or expired authentication token.');
    }

    const result = await query<AuthUser>(
      `SELECT id, name, email, role, block, flat_no, phone, created_at
       FROM users
       WHERE id = $1`,
      [payload.sub]
    );

    if (result.rowCount === 0) {
      throw new AppError(401, 'User account no longer exists.');
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    next(err);
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required.'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          `Access forbidden: this action requires one of the following roles: ${allowedRoles.join(', ')}`
        )
      );
      return;
    }

    next();
  };
}
