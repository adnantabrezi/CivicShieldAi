-- Departments Table
CREATE TABLE IF NOT EXISTS departments (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL,
    sla_hours INTEGER NOT NULL DEFAULT 48
);

-- Complaints Table
CREATE TABLE IF NOT EXISTS complaints (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(100),
    urgency VARCHAR(50) DEFAULT 'medium', -- low, medium, high, critical
    sentiment VARCHAR(100),
    location_lat DECIMAL(9,6),
    location_lng DECIMAL(9,6),
    location_address TEXT,
    media_path TEXT,
    status VARCHAR(50) DEFAULT 'filed', -- filed, assigned, resolved, escalated
    assigned_department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    email_sent BOOLEAN DEFAULT FALSE,
    ack_message TEXT,
    estimated_resolution TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP
);

-- Escalation Logs Table
CREATE TABLE IF NOT EXISTS escalation_logs (
    id SERIAL PRIMARY KEY,
    complaint_id INTEGER REFERENCES complaints(id) ON DELETE CASCADE,
    old_status VARCHAR(50),
    new_status VARCHAR(50),
    reason TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- AI Insights Table (cached analytical results)
CREATE TABLE IF NOT EXISTS ai_insights (
    id SERIAL PRIMARY KEY,
    summary TEXT,
    hotspots JSONB,
    trends JSONB,
    root_causes JSONB,
    recommendations JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- Users Table (Administrators)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'admin',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert Default Departments
INSERT INTO departments (name, email, sla_hours) VALUES
('Sanitation & Waste Management', 'sanitation@citydept.org', 24),
('Water, Sewage & Utilities', 'water.utilities@citydept.org', 36),
('Electricity, Power & Grid', 'power.grid@citydept.org', 12),
('Roads, Traffic & Infrastructure', 'roads.infra@citydept.org', 72),
('Public Safety & Emergency Services', 'safety@citydept.org', 4),
('General Administration & Support', 'admin.support@citydept.org', 48)
ON CONFLICT (name) DO UPDATE 
SET email = EXCLUDED.email, sla_hours = EXCLUDED.sla_hours;
