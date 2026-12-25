import { Request, Response } from 'express';
import { query } from '../../config/db';
import { AppError, asyncHandler } from '../../middleware/errorHandler';
import { deleteUploadedFile, getUploadedFileUrl } from '../../middleware/upload';
import { parsePositiveIntId } from '../../utils/params';
import {
  CreateCommentInput,
  CreateComplaintInput,
  ListComplaintsQuery,
  UpdateComplaintInput,
} from './complaints.schema';

const COMPLAINT_SELECT = `
  SELECT
    c.id,
    c.resident_id,
    c.category,
    c.priority,
    c.title,
    c.description,
    c.image_url,
    c.status,
    c.assigned_to,
    c.resolution_comment,
    c.created_at,
    c.updated_at,
    u.name AS resident_name,
    u.block AS resident_block,
    u.flat_no AS resident_flat_no,
    u.phone AS resident_phone,
    (SELECT COUNT(*)::int FROM complaint_comments cc WHERE cc.complaint_id = c.id) AS comment_count
  FROM complaints c
  INNER JOIN users u ON u.id = c.resident_id
`;

export const createComplaint = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const input = req.body as CreateComplaintInput;
  const imageUrl = req.file ? getUploadedFileUrl(req.file) : null;

  try {
    const inserted = await query<{ id: number }>(
      `INSERT INTO complaints (resident_id, category, priority, title, description, image_url, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'Open')
       RETURNING id`,
      [user.id, input.category, input.priority, input.title, input.description, imageUrl]
    );

    const detail = await query(`${COMPLAINT_SELECT} WHERE c.id = $1`, [inserted.rows[0].id]);

    res.status(201).json({
      success: true,
      data: detail.rows[0],
    });
  } catch (err) {
    if (imageUrl) {
      await deleteUploadedFile(imageUrl);
    }
    throw err;
  }
});

export const listComplaints = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const { category, status, priority, search } = req.query as ListComplaintsQuery;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (user.role === 'resident') {
    params.push(user.id);
    conditions.push(`c.resident_id = $${params.length}`);
  }

  if (category) {
    params.push(category);
    conditions.push(`c.category = $${params.length}`);
  }

  if (status) {
    params.push(status);
    conditions.push(`c.status = $${params.length}`);
  }

  if (priority) {
    params.push(priority);
    conditions.push(`c.priority = $${params.length}`);
  }

  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(c.title ILIKE $${params.length} OR c.description ILIKE $${params.length} OR u.name ILIKE $${params.length} OR u.flat_no ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query(
    `${COMPLAINT_SELECT}
     ${whereClause}
     ORDER BY
       CASE c.status
         WHEN 'Open' THEN 1
         WHEN 'Assigned' THEN 2
         WHEN 'In Progress' THEN 3
         WHEN 'Resolved' THEN 4
         ELSE 5
       END,
       CASE c.priority
         WHEN 'High' THEN 1
         WHEN 'Medium' THEN 2
         ELSE 3
       END,
       c.created_at DESC`,
    params
  );

  res.status(200).json({
    success: true,
    data: result.rows,
  });
});

export const getComplaintById = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const complaintId = parsePositiveIntId(req.params.id, 'complaint ID');

  const complaintResult = await query<{ resident_id: number } & Record<string, unknown>>(
    `${COMPLAINT_SELECT} WHERE c.id = $1`,
    [complaintId]
  );

  if (complaintResult.rowCount === 0) {
    throw new AppError(404, 'Complaint not found');
  }

  const complaint = complaintResult.rows[0];
  if (user.role === 'resident' && complaint.resident_id !== user.id) {
    throw new AppError(403, 'Forbidden: you can only view your own complaints');
  }

  const commentsResult = await query(
    `SELECT
       cc.id,
       cc.complaint_id,
       cc.user_id,
       cc.comment,
       cc.created_at,
       u.name AS user_name,
       u.role AS user_role,
       u.block AS user_block,
       u.flat_no AS user_flat_no
     FROM complaint_comments cc
     INNER JOIN users u ON u.id = cc.user_id
     WHERE cc.complaint_id = $1
     ORDER BY cc.created_at ASC`,
    [complaintId]
  );

  res.status(200).json({
    success: true,
    data: {
      ...complaint,
      comments: commentsResult.rows,
    },
  });
});

export const updateComplaint = asyncHandler(async (req: Request, res: Response) => {
  const complaintId = parsePositiveIntId(req.params.id, 'complaint ID');
  const input = req.body as UpdateComplaintInput;

  const existing = await query(`SELECT id FROM complaints WHERE id = $1`, [complaintId]);
  if (existing.rowCount === 0) {
    throw new AppError(404, 'Complaint not found');
  }

  const sets: string[] = [];
  const params: unknown[] = [];

  if (input.assigned_to !== undefined) {
    params.push(input.assigned_to);
    sets.push(`assigned_to = $${params.length}`);
  }
  if (input.status !== undefined) {
    params.push(input.status);
    sets.push(`status = $${params.length}`);
  }
  if (input.priority !== undefined) {
    params.push(input.priority);
    sets.push(`priority = $${params.length}`);
  }
  if (input.resolution_comment !== undefined) {
    params.push(input.resolution_comment);
    sets.push(`resolution_comment = $${params.length}`);
  }

  params.push(complaintId);
  await query(`UPDATE complaints SET ${sets.join(', ')} WHERE id = $${params.length}`, params);

  const detail = await query(`${COMPLAINT_SELECT} WHERE c.id = $1`, [complaintId]);

  res.status(200).json({
    success: true,
    data: detail.rows[0],
  });
});

export const addComplaintComment = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const complaintId = parsePositiveIntId(req.params.id, 'complaint ID');
  const { comment } = req.body as CreateCommentInput;

  const existing = await query<{ id: number; resident_id: number }>(
    `SELECT id, resident_id FROM complaints WHERE id = $1`,
    [complaintId]
  );

  if (existing.rowCount === 0) {
    throw new AppError(404, 'Complaint not found');
  }

  if (user.role === 'resident' && existing.rows[0].resident_id !== user.id) {
    throw new AppError(403, 'Forbidden: you can only comment on your own complaints');
  }

  const inserted = await query<{ id: number }>(
    `INSERT INTO complaint_comments (complaint_id, user_id, comment)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [complaintId, user.id, comment]
  );

  const commentDetail = await query(
    `SELECT
       cc.id,
       cc.complaint_id,
       cc.user_id,
       cc.comment,
       cc.created_at,
       u.name AS user_name,
       u.role AS user_role,
       u.block AS user_block,
       u.flat_no AS user_flat_no
     FROM complaint_comments cc
     INNER JOIN users u ON u.id = cc.user_id
     WHERE cc.id = $1`,
    [inserted.rows[0].id]
  );

  res.status(201).json({
    success: true,
    data: commentDetail.rows[0],
  });
});
