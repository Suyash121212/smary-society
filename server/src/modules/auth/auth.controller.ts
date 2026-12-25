import bcrypt from 'bcrypt';
import { Request, Response } from 'express';
import { query } from '../../config/db';
import { AppError, asyncHandler } from '../../middleware/errorHandler';
import { AuthUser } from '../../types/models';
import { signToken } from '../../utils/jwt';
import { LoginInput } from './auth.schema';

interface UserWithPassword extends AuthUser {
  password_hash: string;
}

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as LoginInput;

  const result = await query<UserWithPassword>(
    `SELECT id, name, email, password_hash, role, block, flat_no, phone, created_at
     FROM users
     WHERE LOWER(email) = LOWER($1)`,
    [email]
  );

  if (result.rowCount === 0) {
    throw new AppError(401, 'Invalid email or password');
  }

  const user = result.rows[0];
  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    throw new AppError(401, 'Invalid email or password');
  }

  const token = signToken({
    sub: user.id,
    role: user.role,
    email: user.email,
  });

  const { password_hash: _removed, ...safeUser } = user;

  res.status(200).json({
    success: true,
    data: {
      token,
      user: safeUser,
    },
  });
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required');
  }

  res.status(200).json({
    success: true,
    data: req.user,
  });
});
