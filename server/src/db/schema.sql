-- Smart Society Management Application
-- PostgreSQL Database Schema (Normalized, Idempotent Migration)

-- Optional extension for future UUID support; using SERIAL integer PKs for simplicity and readable URLs
-- Enable trigger helper function for automatic updated_at maintenance

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. USERS
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(120) NOT NULL,
  email          VARCHAR(180) NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  role           VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'resident', 'security')),
  block          VARCHAR(20),
  flat_no        VARCHAR(20),
  phone          VARCHAR(20) NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_resident_flat CHECK (
    (role = 'resident' AND block IS NOT NULL AND flat_no IS NOT NULL)
    OR (role IN ('admin', 'security'))
  )
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_block_flat ON users (block, flat_no);
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_resident_block_flat
  ON users (UPPER(block), UPPER(flat_no))
  WHERE role = 'resident';

-- ============================================================================
-- 2. VISITORS
-- ============================================================================
CREATE TABLE IF NOT EXISTS visitors (
  id               SERIAL PRIMARY KEY,
  name             VARCHAR(120) NOT NULL,
  phone            VARCHAR(20) NOT NULL,
  purpose          VARCHAR(200) NOT NULL,
  expected_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  block            VARCHAR(20) NOT NULL,
  flat_no          VARCHAR(20) NOT NULL,
  resident_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_by_role  VARCHAR(20) NOT NULL CHECK (created_by_role IN ('admin', 'resident', 'security')),
  status           VARCHAR(20) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'approved', 'rejected', 'checked_in', 'checked_out')),
  check_in_at      TIMESTAMPTZ,
  check_out_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_visitor_checkout_after_checkin CHECK (
    check_out_at IS NULL OR (check_in_at IS NOT NULL AND check_out_at >= check_in_at)
  )
);

CREATE INDEX IF NOT EXISTS idx_visitors_resident_id ON visitors (resident_id);
CREATE INDEX IF NOT EXISTS idx_visitors_status ON visitors (status);
CREATE INDEX IF NOT EXISTS idx_visitors_block_flat ON visitors (block, flat_no);
CREATE INDEX IF NOT EXISTS idx_visitors_expected_at ON visitors (expected_at DESC);
CREATE INDEX IF NOT EXISTS idx_visitors_created_at ON visitors (created_at DESC);

DROP TRIGGER IF EXISTS trg_visitors_updated_at ON visitors;
CREATE TRIGGER trg_visitors_updated_at
  BEFORE UPDATE ON visitors
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 3. COMPLAINTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS complaints (
  id                  SERIAL PRIMARY KEY,
  resident_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category            VARCHAR(30) NOT NULL
                        CHECK (category IN ('Plumbing', 'Electrical', 'Security', 'Housekeeping', 'Maintenance')),
  priority            VARCHAR(20) NOT NULL DEFAULT 'Medium'
                        CHECK (priority IN ('Low', 'Medium', 'High')),
  title               VARCHAR(160) NOT NULL,
  description         TEXT NOT NULL,
  image_url           TEXT,
  status              VARCHAR(20) NOT NULL DEFAULT 'Open'
                        CHECK (status IN ('Open', 'Assigned', 'In Progress', 'Resolved', 'Closed')),
  assigned_to         VARCHAR(120),
  resolution_comment  TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_resident_id ON complaints (resident_id);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints (status);
CREATE INDEX IF NOT EXISTS idx_complaints_category ON complaints (category);
CREATE INDEX IF NOT EXISTS idx_complaints_priority ON complaints (priority);
CREATE INDEX IF NOT EXISTS idx_complaints_created_at ON complaints (created_at DESC);

DROP TRIGGER IF EXISTS trg_complaints_updated_at ON complaints;
CREATE TRIGGER trg_complaints_updated_at
  BEFORE UPDATE ON complaints
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 4. COMPLAINT COMMENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS complaint_comments (
  id            SERIAL PRIMARY KEY,
  complaint_id  INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  comment       TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaint_comments_complaint_id ON complaint_comments (complaint_id, created_at ASC);

-- ============================================================================
-- 5. ANNOUNCEMENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS announcements (
  id              SERIAL PRIMARY KEY,
  title           VARCHAR(180) NOT NULL,
  body            TEXT NOT NULL,
  category        VARCHAR(30) NOT NULL
                    CHECK (category IN ('General', 'Maintenance', 'Events', 'Emergency')),
  target_block    VARCHAR(20) NOT NULL DEFAULT 'ALL',
  attachment_url  TEXT,
  status          VARCHAR(20) NOT NULL DEFAULT 'Draft'
                    CHECK (status IN ('Draft', 'Published')),
  published_by    INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  published_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_announcements_status ON announcements (status);
CREATE INDEX IF NOT EXISTS idx_announcements_target_block ON announcements (target_block);
CREATE INDEX IF NOT EXISTS idx_announcements_category ON announcements (category);
CREATE INDEX IF NOT EXISTS idx_announcements_published_at ON announcements (published_at DESC NULLS LAST);

DROP TRIGGER IF EXISTS trg_announcements_updated_at ON announcements;
CREATE TRIGGER trg_announcements_updated_at
  BEFORE UPDATE ON announcements
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 6. ANNOUNCEMENT READS
-- ============================================================================
CREATE TABLE IF NOT EXISTS announcement_reads (
  announcement_id  INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (announcement_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_announcement_reads_user_id ON announcement_reads (user_id);
