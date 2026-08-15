CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'supervisor', 'engineer', 'administrative_officer')),
  can_supervise boolean NOT NULL DEFAULT false,
  department text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id bigserial PRIMARY KEY,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  user_name text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL DEFAULT 'system',
  entity_id uuid,
  document_no text,
  summary text NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_document_no_idx ON audit_logs(document_no);
CREATE INDEX IF NOT EXISTS audit_logs_user_id_idx ON audit_logs(user_id);

CREATE TABLE IF NOT EXISTS purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_no text NOT NULL UNIQUE,
  title text NOT NULL,
  note text NOT NULL DEFAULT '',
  status text NOT NULL CHECK (status IN ('รอหัวหน้างานตรวจสอบ', 'พร้อมนำไปซื้อ', 'อยู่ระหว่างพัสดุดำเนินการ', 'พิจารณาผล', 'พิจารณาผลไม่ผ่าน', 'รอตรวจรับ', 'ตรวจรับแล้ว')),
  amount numeric(14,2) NOT NULL DEFAULT 0,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE purchases ADD COLUMN IF NOT EXISTS operation_type text NOT NULL DEFAULT 'การจัดซื้อ';
ALTER TABLE purchases DROP CONSTRAINT IF EXISTS purchases_status_check;
UPDATE purchases SET status='รอหัวหน้างานตรวจสอบ' WHERE status='รอตรวจสอบ';
ALTER TABLE purchases ADD CONSTRAINT purchases_status_check
  CHECK (status IN ('รอหัวหน้างานตรวจสอบ', 'พร้อมนำไปซื้อ', 'อยู่ระหว่างพัสดุดำเนินการ', 'พิจารณาผล', 'พิจารณาผลไม่ผ่าน', 'รอตรวจรับ', 'ตรวจรับแล้ว'));
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
UPDATE users SET role='engineer' WHERE role IN ('user', 'technician');
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'supervisor', 'engineer', 'administrative_officer'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS can_supervise boolean NOT NULL DEFAULT false;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS tax_included boolean NOT NULL DEFAULT false;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS tax_rate numeric(6,2) NOT NULL DEFAULT 7;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS overhead_rate numeric(6,2) NOT NULL DEFAULT 0;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS approval_batch_id uuid;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS fiscal_year integer;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS view_count integer NOT NULL DEFAULT 0;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS document_headings jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS receipt_checks jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS consideration_checks jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS supplier_names jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS supplier_offer_types jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS committee jsonb NOT NULL DEFAULT '[]'::jsonb;
UPDATE purchases SET committee='{"consideration":[],"receiving":[]}'::jsonb WHERE jsonb_typeof(committee) <> 'object';
ALTER TABLE purchases ALTER COLUMN committee SET DEFAULT '{"consideration":[],"receiving":[]}'::jsonb;
UPDATE purchases
SET fiscal_year = EXTRACT(YEAR FROM created_at AT TIME ZONE 'Asia/Bangkok')::int + 543
  + CASE WHEN EXTRACT(MONTH FROM created_at AT TIME ZONE 'Asia/Bangkok')::int >= 10 THEN 1 ELSE 0 END
WHERE fiscal_year IS NULL;
ALTER TABLE purchases ALTER COLUMN fiscal_year SET NOT NULL;
ALTER TABLE purchases DROP CONSTRAINT IF EXISTS purchases_fiscal_year_check;
ALTER TABLE purchases ADD CONSTRAINT purchases_fiscal_year_check CHECK (fiscal_year BETWEEN 2500 AND 2700);
ALTER TABLE purchases DROP CONSTRAINT IF EXISTS purchases_operation_type_check;
ALTER TABLE purchases ADD CONSTRAINT purchases_operation_type_check
  CHECK (operation_type IN ('การจัดซื้อ', 'การจัดจ้าง', 'การจัดจ้างเพื่อสั่งผลิตชิ้นงาน'));

CREATE INDEX IF NOT EXISTS purchases_status_idx ON purchases(status);
CREATE INDEX IF NOT EXISTS purchases_created_by_idx ON purchases(created_by);
CREATE INDEX IF NOT EXISTS purchases_approval_batch_idx ON purchases(approval_batch_id);
CREATE INDEX IF NOT EXISTS purchases_fiscal_year_idx ON purchases(fiscal_year);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires_at);
