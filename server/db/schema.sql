-- CityPulse AI - Intelligent Civic Issue Management Database Schema
-- Pure PostgreSQL DDL with Foreign Keys, Constraints, and Indexes

CREATE TABLE IF NOT EXISTS departments (
  id SERIAL PRIMARY KEY,
  department_name VARCHAR(255) UNIQUE NOT NULL,
  department_code VARCHAR(50) UNIQUE NOT NULL,
  description TEXT,
  contact_email VARCHAR(255),
  contact_phone VARCHAR(50),
  location VARCHAR(255),
  head_user_id INT,
  status VARCHAR(50) DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(255) NOT NULL,
  username VARCHAR(100) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  mobile VARCHAR(50),
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'CITIZEN', -- CITIZEN, OFFICER, DEPARTMENT_HEAD, ADMIN
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  preferred_language VARCHAR(20) DEFAULT 'en',
  account_status VARCHAR(50) DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  last_login_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS zones (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  zone_code VARCHAR(50) UNIQUE NOT NULL,
  boundary_geojson TEXT,
  population_density INT DEFAULT 1000,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS infrastructure_assets (
  id SERIAL PRIMARY KEY,
  asset_code VARCHAR(100) UNIQUE NOT NULL,
  asset_type VARCHAR(100) NOT NULL,
  name VARCHAR(255) NOT NULL,
  location VARCHAR(255),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  installation_date DATE,
  condition VARCHAR(50) DEFAULT 'GOOD',
  criticality VARCHAR(50) DEFAULT 'MEDIUM',
  responsible_department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  last_maintenance_date TIMESTAMPTZ,
  next_maintenance_date TIMESTAMPTZ,
  status VARCHAR(50) DEFAULT 'OPERATIONAL',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS incidents (
  id SERIAL PRIMARY KEY,
  incident_code VARCHAR(100) UNIQUE NOT NULL,
  title VARCHAR(255) NOT NULL,
  summary TEXT NOT NULL,
  category VARCHAR(100) NOT NULL,
  severity INT DEFAULT 3,
  priority_level VARCHAR(10) DEFAULT 'P3', -- P1, P2, P3, P4
  priority_score INT DEFAULT 50,
  priority_reasons TEXT DEFAULT '[]', -- JSON array of strings
  status VARCHAR(50) DEFAULT 'INCIDENT_IDENTIFIED',
  location_name VARCHAR(255),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  primary_department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  assigned_officer_id INT REFERENCES users(id) ON DELETE SET NULL,
  recurrence_detected BOOLEAN DEFAULT FALSE,
  recurrence_count INT DEFAULT 0,
  estimated_affected_citizens INT DEFAULT 0,
  affected_population_evidence TEXT,
  future_impact_level VARCHAR(50) DEFAULT 'MEDIUM',
  future_impact_prediction TEXT,
  root_cause_hypotheses TEXT DEFAULT '[]', -- JSON array
  infrastructure_asset_id INT REFERENCES infrastructure_assets(id) ON DELETE SET NULL,
  sla_due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS complaints (
  id SERIAL PRIMARY KEY,
  citizen_user_id INT REFERENCES users(id) ON DELETE CASCADE,
  category VARCHAR(100) NOT NULL,
  original_text TEXT NOT NULL,
  detected_language VARCHAR(20) DEFAULT 'en',
  normalized_text TEXT,
  location_name VARCHAR(255),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  media_urls TEXT DEFAULT '[]', -- JSON array
  status VARCHAR(50) DEFAULT 'REPORTED',
  incident_id INT REFERENCES incidents(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS incident_complaints (
  id SERIAL PRIMARY KEY,
  incident_id INT REFERENCES incidents(id) ON DELETE CASCADE,
  complaint_id INT REFERENCES complaints(id) ON DELETE CASCADE,
  match_score DOUBLE PRECISION DEFAULT 1.0,
  matched_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS incident_history (
  id SERIAL PRIMARY KEY,
  incident_id INT REFERENCES incidents(id) ON DELETE CASCADE,
  actor_user_id INT REFERENCES users(id) ON DELETE SET NULL,
  previous_status VARCHAR(50),
  new_status VARCHAR(50) NOT NULL,
  action_type VARCHAR(100) NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS department_impacts (
  id SERIAL PRIMARY KEY,
  incident_id INT REFERENCES incidents(id) ON DELETE CASCADE,
  department_id INT REFERENCES departments(id) ON DELETE CASCADE,
  role_type VARCHAR(50) NOT NULL, -- PRIMARY, RELATED
  impact_description TEXT NOT NULL,
  recommended_action TEXT NOT NULL,
  acknowledged BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS work_orders (
  id SERIAL PRIMARY KEY,
  order_code VARCHAR(100) UNIQUE NOT NULL,
  incident_id INT REFERENCES incidents(id) ON DELETE CASCADE,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  assigned_officer_id INT REFERENCES users(id) ON DELETE SET NULL,
  action_title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  priority VARCHAR(10) DEFAULT 'P3',
  status VARCHAR(50) DEFAULT 'PENDING',
  blocked_reason TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS resolutions (
  id SERIAL PRIMARY KEY,
  incident_id INT REFERENCES incidents(id) ON DELETE CASCADE,
  work_order_id INT REFERENCES work_orders(id) ON DELETE SET NULL,
  officer_user_id INT REFERENCES users(id) ON DELETE SET NULL,
  resolution_summary TEXT NOT NULL,
  repair_type VARCHAR(50) DEFAULT 'STANDARD',
  evidence_urls TEXT DEFAULT '[]',
  verification_status VARCHAR(50) DEFAULT 'PENDING',
  verified_by_user_id INT REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  effectiveness VARCHAR(50) DEFAULT 'PENDING_MONITORING',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS monitoring_records (
  id SERIAL PRIMARY KEY,
  incident_id INT REFERENCES incidents(id) ON DELETE CASCADE,
  checkpoint_day INT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  conducted_at TIMESTAMPTZ,
  officer_user_id INT REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(50) DEFAULT 'SCHEDULED',
  observations TEXT,
  recurrence_detected BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS maintenance_plans (
  id SERIAL PRIMARY KEY,
  plan_code VARCHAR(100) UNIQUE NOT NULL,
  asset_id INT REFERENCES infrastructure_assets(id) ON DELETE SET NULL,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  incident_id INT REFERENCES incidents(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  maintenance_type VARCHAR(100) NOT NULL,
  recommended_action TEXT NOT NULL,
  risk_level VARCHAR(50) DEFAULT 'MEDIUM',
  scheduled_date DATE,
  completed_date DATE,
  responsible_officer_id INT REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(50) DEFAULT 'PLANNED',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  recipient_user_id INT REFERENCES users(id) ON DELETE CASCADE,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  incident_id INT REFERENCES incidents(id) ON DELETE SET NULL,
  type VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  priority VARCHAR(20) DEFAULT 'NORMAL',
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS citizen_feedback (
  id SERIAL PRIMARY KEY,
  complaint_id INT REFERENCES complaints(id) ON DELETE CASCADE,
  citizen_user_id INT REFERENCES users(id) ON DELETE CASCADE,
  rating INT NOT NULL,
  comment TEXT,
  issue_resolved BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id INT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_runs (
  id SERIAL PRIMARY KEY,
  agent_name VARCHAR(100) NOT NULL,
  input_reference VARCHAR(255),
  model VARCHAR(100) NOT NULL,
  confidence DOUBLE PRECISION,
  latency_ms INT,
  status VARCHAR(50) NOT NULL,
  output TEXT,
  error TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_config (
  key VARCHAR(100) PRIMARY KEY,
  value TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- CREATE INDEXES
CREATE INDEX IF NOT EXISTS idx_complaints_loc ON complaints(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_complaints_cat ON complaints(category);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
CREATE INDEX IF NOT EXISTS idx_complaints_created ON complaints(created_at);
CREATE INDEX IF NOT EXISTS idx_incidents_loc ON incidents(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_incidents_cat ON incidents(category);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
CREATE INDEX IF NOT EXISTS idx_incidents_priority ON incidents(priority_level);
CREATE INDEX IF NOT EXISTS idx_incidents_dept ON incidents(primary_department_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(recipient_user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_dept ON notifications(department_id);
CREATE INDEX IF NOT EXISTS idx_work_orders_dept ON work_orders(department_id, status);
CREATE INDEX IF NOT EXISTS idx_work_orders_officer ON work_orders(assigned_officer_id);
CREATE INDEX IF NOT EXISTS idx_infra_dept ON infrastructure_assets(responsible_department_id);
