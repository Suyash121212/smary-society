import { Request, Response } from 'express';
import { query } from '../../config/db';
import { AppError, asyncHandler } from '../../middleware/errorHandler';
import { parsePositiveIntId } from '../../utils/params';
import {
  ListVisitorsQuery,
  PreApproveVisitorInput,
  VisitorApprovalInput,
  WalkInVisitorInput,
} from './visitors.schema';

const VISITOR_SELECT = `
  SELECT
    v.id,
    v.name,
    v.phone,
    v.purpose,
    v.expected_at,
    v.block,
    v.flat_no,
    v.resident_id,
    v.created_by_id,
    v.created_by_role,
    v.status,
    v.check_in_at,
    v.check_out_at,
    v.created_at,
    v.updated_at,
    r.name AS resident_name,
    r.phone AS resident_phone,
    c.name AS created_by_name
  FROM visitors v
  INNER JOIN users r ON r.id = v.resident_id
  INNER JOIN users c ON c.id = v.created_by_id
`;

export const preApproveVisitor = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  if (!user.block || !user.flat_no) {
    throw new AppError(400, 'Your resident profile is missing block or flat information');
  }

  const input = req.body as PreApproveVisitorInput;
  const expectedAtIso = new Date(input.expected_at).toISOString();

  const inserted = await query<{ id: number }>(
    `INSERT INTO visitors (
      name, phone, purpose, expected_at, block, flat_no,
      resident_id, created_by_id, created_by_role, status
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $7, 'resident', 'approved')
    RETURNING id`,
    [
      input.name,
      input.phone,
      input.purpose,
      expectedAtIso,
      user.block.toUpperCase(),
      user.flat_no.toUpperCase(),
      user.id,
    ]
  );

  const detail = await query(`${VISITOR_SELECT} WHERE v.id = $1`, [inserted.rows[0].id]);

  res.status(201).json({
    success: true,
    data: detail.rows[0],
  });
});

export const registerWalkIn = asyncHandler(async (req: Request, res: Response) => {
  const securityUser = req.user!;
  const input = req.body as WalkInVisitorInput;
  const block = input.block.toUpperCase();
  const flatNo = input.flat_no.toUpperCase();

  const residentResult = await query<{ id: number; block: string; flat_no: string }>(
    `SELECT id, block, flat_no
     FROM users
     WHERE role = 'resident' AND UPPER(block) = $1 AND UPPER(flat_no) = $2
     LIMIT 1`,
    [block, flatNo]
  );

  if (residentResult.rowCount === 0) {
    throw new AppError(404, `No resident found for Block ${block}, Flat ${flatNo}`);
  }

  const resident = residentResult.rows[0];

  const inserted = await query<{ id: number }>(
    `INSERT INTO visitors (
      name, phone, purpose, expected_at, block, flat_no,
      resident_id, created_by_id, created_by_role, status
    ) VALUES ($1, $2, $3, NOW(), $4, $5, $6, $7, 'security', 'pending')
    RETURNING id`,
    [
      input.name,
      input.phone,
      input.purpose,
      resident.block,
      resident.flat_no,
      resident.id,
      securityUser.id,
    ]
  );

  const detail = await query(`${VISITOR_SELECT} WHERE v.id = $1`, [inserted.rows[0].id]);

  res.status(201).json({
    success: true,
    data: detail.rows[0],
  });
});

export const updateVisitorApproval = asyncHandler(async (req: Request, res: Response) => {
  const visitorId = parsePositiveIntId(req.params.id, 'visitor ID');
  const { decision } = req.body as VisitorApprovalInput;
  const user = req.user!;

  const existing = await query<{
    id: number;
    resident_id: number;
    block: string;
    flat_no: string;
    status: string;
  }>(`SELECT id, resident_id, block, flat_no, status FROM visitors WHERE id = $1`, [visitorId]);

  if (existing.rowCount === 0) {
    throw new AppError(404, 'Visitor record not found');
  }

  const visitor = existing.rows[0];

  if (visitor.resident_id !== user.id) {
    throw new AppError(403, 'Forbidden: you can only approve or reject visitors for your own flat');
  }

  if (visitor.status !== 'pending') {
    throw new AppError(400, `Cannot change approval for visitor with status "${visitor.status}"`);
  }

  await query(`UPDATE visitors SET status = $1 WHERE id = $2`, [decision, visitorId]);
  const detail = await query(`${VISITOR_SELECT} WHERE v.id = $1`, [visitorId]);

  res.status(200).json({
    success: true,
    data: detail.rows[0],
  });
});

export const checkInVisitor = asyncHandler(async (req: Request, res: Response) => {
  const visitorId = parsePositiveIntId(req.params.id, 'visitor ID');

  const existing = await query<{ id: number; status: string }>(
    `SELECT id, status FROM visitors WHERE id = $1`,
    [visitorId]
  );

  if (existing.rowCount === 0) {
    throw new AppError(404, 'Visitor record not found');
  }

  if (existing.rows[0].status !== 'approved') {
    throw new AppError(
      400,
      `Only approved visitors can be checked in (current status: "${existing.rows[0].status}")`
    );
  }

  await query(
    `UPDATE visitors
     SET status = 'checked_in', check_in_at = NOW()
     WHERE id = $1`,
    [visitorId]
  );

  const detail = await query(`${VISITOR_SELECT} WHERE v.id = $1`, [visitorId]);

  res.status(200).json({
    success: true,
    data: detail.rows[0],
  });
});

export const checkOutVisitor = asyncHandler(async (req: Request, res: Response) => {
  const visitorId = parsePositiveIntId(req.params.id, 'visitor ID');

  const existing = await query<{ id: number; status: string }>(
    `SELECT id, status FROM visitors WHERE id = $1`,
    [visitorId]
  );

  if (existing.rowCount === 0) {
    throw new AppError(404, 'Visitor record not found');
  }

  if (existing.rows[0].status !== 'checked_in') {
    throw new AppError(
      400,
      `Only checked-in visitors can be checked out (current status: "${existing.rows[0].status}")`
    );
  }

  await query(
    `UPDATE visitors
     SET status = 'checked_out', check_out_at = NOW()
     WHERE id = $1`,
    [visitorId]
  );

  const detail = await query(`${VISITOR_SELECT} WHERE v.id = $1`, [visitorId]);

  res.status(200).json({
    success: true,
    data: detail.rows[0],
  });
});

export const listVisitors = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const { flat, block, date, status, search } = req.query as ListVisitorsQuery;

  const conditions: string[] = [];
  const params: unknown[] = [];

  // Role-based row scoping
  if (user.role === 'resident') {
    params.push(user.id);
    conditions.push(`v.resident_id = $${params.length}`);
  } else if (user.role === 'admin') {
    if (flat) {
      params.push(flat.toUpperCase());
      conditions.push(`UPPER(v.flat_no) = $${params.length}`);
    }
    if (block) {
      params.push(block.toUpperCase());
      conditions.push(`UPPER(v.block) = $${params.length}`);
    }
  } else if (user.role === 'security') {
    if (flat) {
      params.push(flat.toUpperCase());
      conditions.push(`UPPER(v.flat_no) = $${params.length}`);
    }
    if (block) {
      params.push(block.toUpperCase());
      conditions.push(`UPPER(v.block) = $${params.length}`);
    }
  }

  if (status) {
    params.push(status);
    conditions.push(`v.status = $${params.length}`);
  }

  if (date) {
    params.push(date);
    conditions.push(`(v.expected_at::date = $${params.length}::date OR v.created_at::date = $${params.length}::date)`);
  }

  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(v.name ILIKE $${params.length} OR v.phone ILIKE $${params.length} OR v.purpose ILIKE $${params.length} OR v.flat_no ILIKE $${params.length} OR r.name ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query(
    `${VISITOR_SELECT}
     ${whereClause}
     ORDER BY
       CASE v.status
         WHEN 'pending' THEN 1
         WHEN 'checked_in' THEN 2
         WHEN 'approved' THEN 3
         WHEN 'checked_out' THEN 4
         ELSE 5
       END,
       COALESCE(v.check_in_at, v.expected_at, v.created_at) DESC`,
    params
  );

  res.status(200).json({
    success: true,
    data: result.rows,
  });
});
