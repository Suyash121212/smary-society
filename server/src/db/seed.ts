import bcrypt from 'bcrypt';
import { closePool, pool } from '../config/db';

const SALT_ROUNDS = 10;

async function upsertUser(params: {
  name: string;
  email: string;
  password: string;
  role: 'admin' | 'resident' | 'security';
  block: string | null;
  flat_no: string | null;
  phone: string;
}): Promise<number> {
  const passwordHash = await bcrypt.hash(params.password, SALT_ROUNDS);
  const res = await pool.query<{ id: number }>(
    `INSERT INTO users (name, email, password_hash, role, block, flat_no, phone)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [
      params.name,
      params.email.toLowerCase(),
      passwordHash,
      params.role,
      params.block,
      params.flat_no,
      params.phone,
    ]
  );
  if (res.rows.length > 0) return res.rows[0].id;
  const existing = await pool.query<{ id: number }>(
    'SELECT id FROM users WHERE LOWER(email) = $1',
    [params.email.toLowerCase()]
  );
  return existing.rows[0].id;
}

async function seed(): Promise<void> {
  const adminId = await upsertUser({
    name: 'Rajesh Sharma',
    email: 'admin@society.com',
    password: 'Admin@123',
    role: 'admin',
    block: null,
    flat_no: null,
    phone: '9820011001',
  });

  const resident1Id = await upsertUser({
    name: 'Ananya Verma',
    email: 'resident@society.com',
    password: 'Resident@123',
    role: 'resident',
    block: 'A',
    flat_no: '101',
    phone: '9820011002',
  });

  const resident2Id = await upsertUser({
    name: 'Priya Nair',
    email: 'priya@society.com',
    password: 'Resident@123',
    role: 'resident',
    block: 'B',
    flat_no: '204',
    phone: '9820011003',
  });

  const resident3Id = await upsertUser({
    name: 'Karan Mehta',
    email: 'karan@society.com',
    password: 'Resident@123',
    role: 'resident',
    block: 'C',
    flat_no: '302',
    phone: '9820011005',
  });

  const securityId = await upsertUser({
    name: 'Vikram Singh',
    email: 'security@society.com',
    password: 'Security@123',
    role: 'security',
    block: null,
    flat_no: null,
    phone: '9820011004',
  });

  // Only seed domain records if tables are empty (keeps script strictly idempotent)
  const existingVisitors = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM visitors');
  if (Number(existingVisitors.rows[0].count) === 0) {
    await pool.query(
      `INSERT INTO visitors (
        name, phone, purpose, expected_at, block, flat_no,
        resident_id, created_by_id, created_by_role, status,
        check_in_at, check_out_at
      ) VALUES
        -- Pending walk-ins awaiting resident approval
        ('Swiggy Delivery - Rohit', '9876501101', 'Food Delivery', NOW(), 'A', '101', $1, $4, 'security', 'pending', NULL, NULL),
        ('Urban Company - Deepak', '9876501102', 'AC Servicing', NOW() + INTERVAL '20 minutes', 'B', '204', $2, $4, 'security', 'pending', NULL, NULL),

        -- Pre-approved upcoming visitors
        ('Arjun Verma', '9876501103', 'Family Visit', NOW() + INTERVAL '2 hours', 'A', '101', $1, $1, 'resident', 'approved', NULL, NULL),
        ('Meera Iyer', '9876501104', 'Personal Guest', NOW() + INTERVAL '4 hours', 'B', '204', $2, $2, 'resident', 'approved', NULL, NULL),
        ('BlueDart Courier - Sanjay', '9876501105', 'Parcel Delivery', NOW() + INTERVAL '1 hour', 'C', '302', $3, $3, 'resident', 'approved', NULL, NULL),

        -- Currently checked-in visitors
        ('Ramesh Electrician', '9876501106', 'Kitchen Lighting Repair', NOW() - INTERVAL '1 hour', 'A', '101', $1, $1, 'resident', 'checked_in', NOW() - INTERVAL '45 minutes', NULL),
        ('Dr. Sneha Kulkarni', '9876501107', 'Home Consultation', NOW() - INTERVAL '30 minutes', 'B', '204', $2, $4, 'security', 'checked_in', NOW() - INTERVAL '20 minutes', NULL),

        -- Checked-out history
        ('Amazon Delivery - Aman', '9876501108', 'Package Delivery', NOW() - INTERVAL '1 day', 'A', '101', $1, $4, 'security', 'checked_out', NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day' + INTERVAL '12 minutes'),
        ('Pest Control Team', '9876501109', 'Routine Pest Control', NOW() - INTERVAL '2 days', 'C', '302', $3, $3, 'resident', 'checked_out', NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days' + INTERVAL '90 minutes'),

        -- Rejected walk-in
        ('Unverified Sales Agent', '9876501110', 'Marketing Survey', NOW() - INTERVAL '3 hours', 'A', '101', $1, $4, 'security', 'rejected', NULL, NULL)`,
      [resident1Id, resident2Id, resident3Id, securityId]
    );
  }

  const existingComplaints = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM complaints');
  if (Number(existingComplaints.rows[0].count) === 0) {
    const c1 = await pool.query<{ id: number }>(
      `INSERT INTO complaints (resident_id, category, priority, title, description, status, assigned_to, resolution_comment)
       VALUES ($1, 'Plumbing', 'High', 'Water seepage near master bathroom ceiling',
               'Continuous dampness and dripping observed since yesterday evening near the master bathroom corner.',
               'In Progress', 'Mahesh Patil (Plumbing Team)', NULL)
       RETURNING id`,
      [resident1Id]
    );

    const c2 = await pool.query<{ id: number }>(
      `INSERT INTO complaints (resident_id, category, priority, title, description, status, assigned_to, resolution_comment)
       VALUES ($1, 'Electrical', 'Medium', 'Corridor tube light flickering on 1st floor',
               'The LED tube light outside flat A-101 flickers constantly after 7 PM.',
               'Open', NULL, NULL)
       RETURNING id`,
      [resident1Id]
    );

    const c3 = await pool.query<{ id: number }>(
      `INSERT INTO complaints (resident_id, category, priority, title, description, status, assigned_to, resolution_comment)
       VALUES ($1, 'Housekeeping', 'Low', 'Garbage collection delayed in Block B',
               'Wet waste bin on the 2nd floor lobby was not cleared during the morning round.',
               'Resolved', 'Sunita Devi (Housekeeping)', 'Cleared immediately and reminded shift supervisor to adhere to 8:30 AM slot.')
       RETURNING id`,
      [resident2Id]
    );

    const c4 = await pool.query<{ id: number }>(
      `INSERT INTO complaints (resident_id, category, priority, title, description, status, assigned_to, resolution_comment)
       VALUES ($1, 'Security', 'High', 'Intercom unit unresponsive at Gate 2',
               'Unable to receive visitor verification calls from Gate 2 on the flat intercom.',
               'Assigned', 'IT & Security Vendor', NULL)
       RETURNING id`,
      [resident2Id]
    );

    const c5 = await pool.query<{ id: number }>(
      `INSERT INTO complaints (resident_id, category, priority, title, description, status, assigned_to, resolution_comment)
       VALUES ($1, 'Maintenance', 'Medium', 'Basement parking pillar light broken',
               'Slot C-14 area in basement level 1 is completely dark at night.',
               'Closed', 'Suresh Electricals', 'Replaced faulty fixture and verified sensor timer.')
       RETURNING id`,
      [resident3Id]
    );

    await pool.query(
      `INSERT INTO complaint_comments (complaint_id, user_id, comment) VALUES
        ($1, $6, 'Plumbing supervisor inspected the terrace shaft and identified a hairline pipe joint leak.'),
        ($1, $7, 'Thank you for the quick inspection. Please confirm when the waterproofing sealant is applied.'),
        ($2, $7, 'It got slightly dimmer tonight as well.'),
        ($3, $6, 'Lobby has been cleaned and disinfected.'),
        ($3, $8, 'Confirmed, everything is clean now. Thanks!'),
        ($4, $6, 'Technician visit scheduled for tomorrow at 11:00 AM.'),
        ($5, $9, 'Issue is resolved, parking bay is well lit now.')`,
      [
        c1.rows[0].id,
        c2.rows[0].id,
        c3.rows[0].id,
        c4.rows[0].id,
        c5.rows[0].id,
        adminId,
        resident1Id,
        resident2Id,
        resident3Id,
      ]
    );
  }

  const existingAnnouncements = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM announcements');
  if (Number(existingAnnouncements.rows[0].count) === 0) {
    const a1 = await pool.query<{ id: number }>(
      `INSERT INTO announcements (title, body, category, target_block, status, published_by, published_at)
       VALUES (
         'Scheduled Water Tank Cleaning - This Sunday',
         'Overhead and underground water tanks for the entire society will undergo routine sanitization this Sunday from 9:00 AM to 2:00 PM. Water supply will be temporarily suspended during this window. Residents are requested to store sufficient water in advance.',
         'Maintenance', 'ALL', 'Published', $1, NOW() - INTERVAL '1 day'
       ) RETURNING id`,
      [adminId]
    );

    await pool.query(
      `INSERT INTO announcements (title, body, category, target_block, status, published_by, published_at)
       VALUES
         (
           'Block A Lift #2 Preventive Maintenance',
           'Lift #2 in Block A will be offline on Thursday between 11:00 AM and 1:30 PM for annual safety calibration by Kone engineers. Please use Lift #1 during this period.',
           'Maintenance', 'A', 'Published', $1, NOW() - INTERVAL '6 hours'
         ),
         (
           'Annual Community Potluck & Cultural Evening',
           'Join us this Saturday at 6:30 PM in the Central Clubhouse Lawn for our annual cultural evening, kids talent showcase, and community potluck dinner. Please RSVP at the society office.',
           'Events', 'ALL', 'Published', $1, NOW() - INTERVAL '2 days'
         ),
         (
           'Emergency Fire Drill Notice',
           'A mandatory society-wide fire evacuation drill is scheduled for next Wednesday at 10:00 AM. Security personnel will guide residents from all blocks to the assembly point near the main garden.',
           'Emergency', 'ALL', 'Published', $1, NOW() - INTERVAL '3 hours'
         ),
         (
           'Block B Rooftop Solar Inspection',
           'Technicians will access the Block B terrace on Friday morning to clean and inspect the solar panels. Minor noise is expected between 10:00 AM and 12:00 PM.',
           'General', 'B', 'Published', $1, NOW() - INTERVAL '4 hours'
         ),
         (
           'Draft: Quarterly Maintenance Fee Reminder (Q1)',
           'Reminder draft for society maintenance dues payable by the 15th of next month. To be finalized after committee sign-off.',
           'General', 'ALL', 'Draft', $1, NULL
         )`,
      [adminId]
    );

    await pool.query(
      `INSERT INTO announcement_reads (announcement_id, user_id)
       VALUES ($1, $2), ($1, $3)
       ON CONFLICT DO NOTHING`,
      [a1.rows[0].id, resident1Id, resident2Id]
    );
  }

  process.stdout.write('[seed] Completed successfully.\n');
}

seed()
  .catch((error) => {
    process.stderr.write(`[seed] Failed: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
