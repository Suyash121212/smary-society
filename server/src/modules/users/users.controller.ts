import bcrypt from 'bcrypt';
import { Request, Response } from 'express';
import { query } from '../../config/db';
import { AppError, asyncHandler } from '../../middleware/errorHandler';
import { AuthUser } from '../../types/models';
import { CreateUserInput, ListUsersQuery, LookupResidentQuery } from './users.schema';

const SALT_ROUNDS = 10;

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const { role, block, search } = req.query as ListUsersQuery;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (role) {
    params.push(role);
    conditions.push(`role = $${params.length}`);
  }

  if (block) {
    params.push(block.toUpperCase());
    conditions.push(`UPPER(block) = $${params.length}`);
  }

  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(name ILIKE $${params.length} OR email ILIKE $${params.length} OR flat_no ILIKE $${params.length} OR phone ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query<AuthUser>(
    `SELECT id, name, email, role, block, flat_no, phone, created_at
     FROM users
     ${whereClause}
     ORDER BY
       CASE role WHEN 'admin' THEN 1 WHEN 'security' THEN 2 ELSE 3 END,
       block ASC NULLS LAST,
       flat_no ASC NULLS LAST,
       name ASC`,
    params
  );

  res.status(200).json({
    success: true,
    data: result.rows,
  });
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const input = req.body as CreateUserInput;
  const email = input.email.toLowerCase();
  const block = input.role === 'resident' && input.block ? input.block.toUpperCase() : null;
  const flatNo = input.role === 'resident' && input.flat_no ? input.flat_no.toUpperCase() : null;

  const existing = await query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
  if ((existing.rowCount ?? 0) > 0) {
    throw new AppError(409, 'A user with this email already exists');
  }

  if (input.role === 'resident' && block && flatNo) {
    const existingFlat = await query(
      `SELECT id FROM users WHERE role = 'resident' AND UPPER(block) = $1 AND UPPER(flat_no) = $2`,
      [block, flatNo]
    );
    if ((existingFlat.rowCount ?? 0) > 0) {
      throw new AppError(409, `A resident is already registered for Block ${block}, Flat ${flatNo}`);
    }
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  const result = await query<AuthUser>(
    `INSERT INTO users (name, email, password_hash, role, block, flat_no, phone)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, name, email, role, block, flat_no, phone, created_at`,
    [input.name, email, passwordHash, input.role, block, flatNo, input.phone]
  );

  res.status(201).json({
    success: true,
    data: result.rows[0],
  });
});

export const lookupResident = asyncHandler(async (req: Request, res: Response) => {
  const { block, flat_no } = req.query as LookupResidentQuery;

  const result = await query<{ id: number; name: string; block: string; flat_no: string }>(
    `SELECT id, name, block, flat_no
     FROM users
     WHERE role = 'resident' AND UPPER(block) = UPPER($1) AND UPPER(flat_no) = UPPER($2)
     LIMIT 1`,
    [block, flat_no]
  );

  if (result.rowCount === 0) {
    throw new AppError(404, `No resident found for Block ${block.toUpperCase()}, Flat ${flat_no.toUpperCase()}`);
  }

  res.status(200).json({
    success: true,
    data: result.rows[0],
  });
});
