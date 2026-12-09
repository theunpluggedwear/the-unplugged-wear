UPDATE store_settings SET value = to_jsonb('999.00'::text) WHERE key = 'shipping.free_threshold';
