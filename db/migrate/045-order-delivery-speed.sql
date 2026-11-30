ALTER TABLE orders
  ADD COLUMN delivery_speed varchar(10) NOT NULL DEFAULT 'standard' CHECK (delivery_speed IN ('standard', 'express')),
  ADD COLUMN delivery_estimate_from date,
  ADD COLUMN delivery_estimate_to date;
