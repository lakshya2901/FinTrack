CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Insert default value for daily emails
INSERT INTO settings (key, value)
VALUES 
    ('daily_emails_enabled', 'true'::jsonb),
    ('daily_emails_time', '7'::jsonb)
ON CONFLICT (key) DO NOTHING;
