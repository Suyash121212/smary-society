import { Request, Response } from 'express';
import { query } from '../../config/db';
import { asyncHandler } from '../../middleware/errorHandler';

export const getDashboardSummary = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;

  if (user.role === 'admin') {
    const [visitorsToday, currentlyInside, openComplaints, activeNotices, residentCount, securityCount] =
      await Promise.all([
        query<{ count: number }>(
          `SELECT COUNT(*)::int AS count FROM visitors
           WHERE expected_at::date = CURRENT_DATE OR created_at::date = CURRENT_DATE`
        ),
        query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM visitors WHERE status = 'checked_in'`),
        query<{ count: number }>(
          `SELECT COUNT(*)::int AS count FROM complaints WHERE status IN ('Open', 'Assigned', 'In Progress')`
        ),
        query<{ count: number }>(
          `SELECT COUNT(*)::int AS count FROM announcements WHERE status = 'Published'`
        ),
        query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM users WHERE role = 'resident'`),
        query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM users WHERE role = 'security'`),
      ]);

    const recentComplaints = await query(
      `SELECT c.id, c.title, c.category, c.priority, c.status, c.created_at,
              u.name AS resident_name, u.block AS resident_block, u.flat_no AS resident_flat_no
       FROM complaints c
       INNER JOIN users u ON u.id = c.resident_id
       ORDER BY c.created_at DESC
       LIMIT 5`
    );

    const recentVisitors = await query(
      `SELECT id, name, phone, purpose, block, flat_no, status, expected_at, check_in_at
       FROM visitors
       ORDER BY created_at DESC
       LIMIT 5`
    );

    res.status(200).json({
      success: true,
      data: {
        role: 'admin',
        kpis: {
          visitors_today: visitorsToday.rows[0].count,
          currently_inside: currentlyInside.rows[0].count,
          open_complaints: openComplaints.rows[0].count,
          active_notices: activeNotices.rows[0].count,
          total_residents: residentCount.rows[0].count,
          total_security: securityCount.rows[0].count,
        },
        recent_complaints: recentComplaints.rows,
        recent_visitors: recentVisitors.rows,
      },
    });
    return;
  }

  if (user.role === 'resident') {
    const block = (user.block ?? '').toUpperCase();
    const [pendingVisitors, approvedVisitors, openComplaints, unreadNotices] = await Promise.all([
      query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM visitors WHERE resident_id = $1 AND status = 'pending'`,
        [user.id]
      ),
      query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM visitors WHERE resident_id = $1 AND status = 'approved'`,
        [user.id]
      ),
      query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM complaints
         WHERE resident_id = $1 AND status IN ('Open', 'Assigned', 'In Progress')`,
        [user.id]
      ),
      query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM announcements a
         WHERE a.status = 'Published'
           AND (a.target_block = 'ALL' OR UPPER(a.target_block) = $1)
           AND NOT EXISTS (
             SELECT 1 FROM announcement_reads ar
             WHERE ar.announcement_id = a.id AND ar.user_id = $2
           )`,
        [block, user.id]
      ),
    ]);

    const pendingRequests = await query(
      `SELECT id, name, phone, purpose, status, expected_at, created_at
       FROM visitors
       WHERE resident_id = $1 AND status = 'pending'
       ORDER BY created_at DESC
       LIMIT 5`,
      [user.id]
    );

    const latestNotices = await query(
      `SELECT a.id, a.title, a.category, a.target_block, a.published_at,
              (ar.user_id IS NOT NULL) AS is_read
       FROM announcements a
       LEFT JOIN announcement_reads ar ON ar.announcement_id = a.id AND ar.user_id = $2
       WHERE a.status = 'Published'
         AND (a.target_block = 'ALL' OR UPPER(a.target_block) = $1)
       ORDER BY COALESCE(a.published_at, a.created_at) DESC
       LIMIT 4`,
      [block, user.id]
    );

    res.status(200).json({
      success: true,
      data: {
        role: 'resident',
        kpis: {
          pending_visitors: pendingVisitors.rows[0].count,
          approved_visitors: approvedVisitors.rows[0].count,
          open_complaints: openComplaints.rows[0].count,
          unread_notices: unreadNotices.rows[0].count,
        },
        pending_requests: pendingRequests.rows,
        latest_notices: latestNotices.rows,
      },
    });
    return;
  }

  // Security summary
  const [approved, pending, inside, todayCheckedOut] = await Promise.all([
    query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM visitors WHERE status = 'approved'`),
    query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM visitors WHERE status = 'pending'`),
    query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM visitors WHERE status = 'checked_in'`),
    query<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM visitors
       WHERE status = 'checked_out' AND check_out_at::date = CURRENT_DATE`
    ),
  ]);

  res.status(200).json({
    success: true,
    data: {
      role: 'security',
      kpis: {
        approved_expected: approved.rows[0].count,
        pending_approval: pending.rows[0].count,
        currently_inside: inside.rows[0].count,
        checked_out_today: todayCheckedOut.rows[0].count,
      },
    },
  });
});
