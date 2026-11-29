INSERT INTO store_settings (key, value)
VALUES ('analytics.enabled', to_jsonb(false))
ON CONFLICT (key) DO NOTHING;
