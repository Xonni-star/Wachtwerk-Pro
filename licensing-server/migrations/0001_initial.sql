CREATE TABLE IF NOT EXISTS tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aktiv',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS licenses (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  product TEXT NOT NULL,
  edition TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'entwurf',
  issued_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  issued_by TEXT,
  artifact JSONB,
  revoked_at TIMESTAMPTZ,
  revoke_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT licenses_status_check CHECK (status IN ('entwurf','aktiv','gesperrt','abgelaufen','widerrufen'))
);
CREATE INDEX IF NOT EXISTS licenses_tenant_idx ON licenses (tenant_id);
CREATE INDEX IF NOT EXISTS licenses_status_idx ON licenses (status);
CREATE INDEX IF NOT EXISTS licenses_expires_idx ON licenses (expires_at);

CREATE TABLE IF NOT EXISTS license_entitlements (
  license_id TEXT NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
  feature TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT true,
  limit_value INTEGER,
  PRIMARY KEY (license_id, feature)
);

CREATE TABLE IF NOT EXISTS license_activations (
  id TEXT PRIMARY KEY,
  license_id TEXT NOT NULL REFERENCES licenses(id),
  installation_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aktiv',
  activated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_checked_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  revoke_reason TEXT,
  UNIQUE (license_id, installation_id),
  CONSTRAINT license_activations_status_check CHECK (status IN ('aktiv','widerrufen'))
);
CREATE INDEX IF NOT EXISTS license_activations_license_idx ON license_activations (license_id);
CREATE INDEX IF NOT EXISTS license_activations_installation_idx ON license_activations (installation_id);

CREATE TABLE IF NOT EXISTS license_signing_keys (
  kid TEXT PRIMARY KEY,
  algorithm TEXT NOT NULL DEFAULT 'Ed25519',
  public_key_pem TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aktiv',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  retired_at TIMESTAMPTZ,
  CONSTRAINT license_signing_keys_status_check CHECK (status IN ('aktiv','zurueckgezogen'))
);

CREATE TABLE IF NOT EXISTS license_revoke_events (
  id TEXT PRIMARY KEY,
  license_id TEXT REFERENCES licenses(id),
  activation_id TEXT REFERENCES license_activations(id),
  reason TEXT NOT NULL,
  actor TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS license_audit_log (
  id BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor TEXT,
  action TEXT NOT NULL,
  subject_type TEXT,
  subject_id TEXT,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  request_id TEXT
);
CREATE INDEX IF NOT EXISTS license_audit_at_idx ON license_audit_log (at DESC);

CREATE TABLE IF NOT EXISTS license_admin_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aktiv',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT license_admin_users_status_check CHECK (status IN ('aktiv','gesperrt'))
);
CREATE UNIQUE INDEX IF NOT EXISTS license_admin_email_idx ON license_admin_users (lower(email));

CREATE TABLE IF NOT EXISTS license_admin_sessions (
  sid_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES license_admin_users(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS license_admin_sessions_expires_idx ON license_admin_sessions (expires_at);
