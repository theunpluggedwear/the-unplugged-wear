-- Delivery speed chosen at checkout and the window promised to the shopper,
-- so staff see what was promised. Older orders predate this: speed defaults
-- to standard and the window stays empty.
ALTER TABLE orders
  ADD COLUMN delivery_speed varchar(10) NOT NULL DEFAULT 'standard' CHECK (delivery_speed IN ('standard', 'express')),
  ADD COLUMN delivery_estimate_from date,
  ADD COLUMN delivery_estimate_to date;
