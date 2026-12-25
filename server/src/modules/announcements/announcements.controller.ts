import { Request, Response } from 'express';
import { query } from '../../config/db';
import { AppError, asyncHandler } from '../../middleware/errorHandler';
import { deleteUploadedFile, getUploadedFileUrl } from '../../middleware/upload';
import { parsePositiveIntId } from '../../utils/params';
import {
  CreateAnnouncementInput,
  ListAnnouncementsQuery,
  UpdateAnnouncementInput,
} from './announcements.schema';

export const createAnnouncement = asyncHandler(async (req: Request, res: Response) => {
  const admin = req.user!;
  const input = req.body as CreateAnnouncementInput;
  const attachmentUrl = req.file ? getUploadedFileUrl(req.file) : null;
  const publishedAt = input.status === 'Published' ? new Date().toISOString() : null;

  try {
    const inserted = await query<{ id: number }>(
      `INSERT INTO announcements (
        title, body, category, target_block, attachment_url,
        status, published_by, published_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id`,
      [
        input.title,
        input.body,
        input.category,
        input.target_block,
        attachmentUrl,
        input.status,
        admin.id,
        publishedAt,
      ]
    );

    const detail = await query(
      `SELECT
         a.*,
         u.name AS published_by_name,
         0::int AS read_count,
         (
           SELECT COUNT(*)::int FROM users r
           WHERE r.role = 'resident'
             AND (a.target_block = 'ALL' OR UPPER(r.block) = UPPER(a.target_block))
         ) AS target_resident_count
       FROM announcements a
       INNER JOIN users u ON u.id = a.published_by
       WHERE a.id = $1`,
      [inserted.rows[0].id]
    );

    res.status(201).json({
      success: true,
      data: detail.rows[0],
    });
  } catch (err) {
    if (attachmentUrl) {
      await deleteUploadedFile(attachmentUrl);
    }
    throw err;
  }
});

export const updateAnnouncement = asyncHandler(async (req: Request, res: Response) => {
  const announcementId = parsePositiveIntId(req.params.id, 'announcement ID');
  const input = req.body as UpdateAnnouncementInput;

  const existingResult = await query<{
    id: number;
    status: string;
    published_at: string | null;
    attachment_url: string | null;
  }>(`SELECT id, status, published_at, attachment_url FROM announcements WHERE id = $1`, [
    announcementId,
  ]);

  if (existingResult.rowCount === 0) {
    if (req.file) {
      await deleteUploadedFile(getUploadedFileUrl(req.file));
    }
    throw new AppError(404, 'Announcement not found');
  }

  const existing = existingResult.rows[0];
  const sets: string[] = [];
  const params: unknown[] = [];

  if (input.title !== undefined) {
    params.push(input.title);
    sets.push(`title = $${params.length}`);
  }
  if (input.body !== undefined) {
    params.push(input.body);
    sets.push(`body = $${params.length}`);
  }
  if (input.category !== undefined) {
    params.push(input.category);
    sets.push(`category = $${params.length}`);
  }
  if (input.target_block !== undefined) {
    params.push(input.target_block);
    sets.push(`target_block = $${params.length}`);
  }
  if (input.status !== undefined) {
    params.push(input.status);
    sets.push(`status = $${params.length}`);
    if (input.status === 'Published' && !existing.published_at) {
      sets.push(`published_at = NOW()`);
    } else if (input.status === 'Draft') {
      sets.push(`published_at = NULL`);
    }
  }

  let oldAttachmentToDelete: string | null = null;
  if (req.file) {
    const newUrl = getUploadedFileUrl(req.file);
    params.push(newUrl);
    sets.push(`attachment_url = $${params.length}`);
    oldAttachmentToDelete = existing.attachment_url;
  } else if (input.remove_attachment) {
    sets.push(`attachment_url = NULL`);
    oldAttachmentToDelete = existing.attachment_url;
  }

  if (sets.length > 0) {
    params.push(announcementId);
    await query(
      `UPDATE announcements SET ${sets.join(', ')} WHERE id = $${params.length}`,
      params
    );
  }

  if (oldAttachmentToDelete) {
    await deleteUploadedFile(oldAttachmentToDelete);
  }

  const detail = await query(
    `SELECT
       a.*,
       u.name AS published_by_name,
       (SELECT COUNT(*)::int FROM announcement_reads ar WHERE ar.announcement_id = a.id) AS read_count,
       (
         SELECT COUNT(*)::int FROM users r
         WHERE r.role = 'resident'
           AND (a.target_block = 'ALL' OR UPPER(r.block) = UPPER(a.target_block))
       ) AS target_resident_count
     FROM announcements a
     INNER JOIN users u ON u.id = a.published_by
     WHERE a.id = $1`,
    [announcementId]
  );

  res.status(200).json({
    success: true,
    data: detail.rows[0],
  });
});

export const deleteAnnouncement = asyncHandler(async (req: Request, res: Response) => {
  const announcementId = parsePositiveIntId(req.params.id, 'announcement ID');

  const deleted = await query<{ id: number; attachment_url: string | null }>(
    `DELETE FROM announcements WHERE id = $1 RETURNING id, attachment_url`,
    [announcementId]
  );

  if (deleted.rowCount === 0) {
    throw new AppError(404, 'Announcement not found');
  }

  if (deleted.rows[0].attachment_url) {
    await deleteUploadedFile(deleted.rows[0].attachment_url);
  }

  res.status(200).json({
    success: true,
    message: 'Announcement deleted successfully',
  });
});

export const listAnnouncements = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const { category, status, search } = req.query as ListAnnouncementsQuery;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (category) {
    params.push(category);
    conditions.push(`a.category = $${params.length}`);
  }

  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(a.title ILIKE $${params.length} OR a.body ILIKE $${params.length})`);
  }

  if (user.role === 'admin') {
    if (status) {
      params.push(status);
      conditions.push(`a.status = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT
         a.*,
         u.name AS published_by_name,
         (SELECT COUNT(*)::int FROM announcement_reads ar WHERE ar.announcement_id = a.id) AS read_count,
         (
           SELECT COUNT(*)::int FROM users r
           WHERE r.role = 'resident'
             AND (a.target_block = 'ALL' OR UPPER(r.block) = UPPER(a.target_block))
         ) AS target_resident_count
       FROM announcements a
       INNER JOIN users u ON u.id = a.published_by
       ${whereClause}
       ORDER BY
         CASE a.status WHEN 'Draft' THEN 1 ELSE 2 END,
         COALESCE(a.published_at, a.created_at) DESC`,
      params
    );

    res.status(200).json({ success: true, data: result.rows });
    return;
  }

  // Resident and Security only see Published announcements
  conditions.push(`a.status = 'Published'`);

  if (user.role === 'resident') {
    params.push((user.block ?? '').toUpperCase());
    conditions.push(`(a.target_block = 'ALL' OR UPPER(a.target_block) = $${params.length})`);
  } else {
    // Security sees society-wide (ALL) published notices
    conditions.push(`a.target_block = 'ALL'`);
  }

  params.push(user.id);
  const userIdParamIdx = params.length;

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const result = await query(
    `SELECT
       a.*,
       u.name AS published_by_name,
       (ar.user_id IS NOT NULL) AS is_read,
       ar.read_at
     FROM announcements a
     INNER JOIN users u ON u.id = a.published_by
     LEFT JOIN announcement_reads ar
       ON ar.announcement_id = a.id AND ar.user_id = $${userIdParamIdx}
     ${whereClause}
     ORDER BY
       CASE a.category WHEN 'Emergency' THEN 1 ELSE 2 END,
       COALESCE(a.published_at, a.created_at) DESC`,
    params
  );

  res.status(200).json({ success: true, data: result.rows });
});

export const markAnnouncementRead = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const announcementId = parsePositiveIntId(req.params.id, 'announcement ID');

  const existing = await query<{ id: number; status: string; target_block: string }>(
    `SELECT id, status, target_block FROM announcements WHERE id = $1`,
    [announcementId]
  );

  if (existing.rowCount === 0) {
    throw new AppError(404, 'Announcement not found');
  }

  const announcement = existing.rows[0];
  if (announcement.status !== 'Published') {
    throw new AppError(404, 'Announcement is not published');
  }

  const residentBlock = (user.block ?? '').toUpperCase();
  if (
    announcement.target_block !== 'ALL' &&
    announcement.target_block.toUpperCase() !== residentBlock
  ) {
    throw new AppError(403, 'Forbidden: this announcement is not targeted to your block');
  }

  const readRecord = await query(
    `INSERT INTO announcement_reads (announcement_id, user_id, read_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (announcement_id, user_id)
     DO UPDATE SET read_at = announcement_reads.read_at
     RETURNING announcement_id, user_id, read_at`,
    [announcementId, user.id]
  );

  res.status(200).json({
    success: true,
    data: readRecord.rows[0],
  });
});
