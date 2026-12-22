-- Where a raw-material coil is stored: a location from the Warehouses & Locations master
-- (the same master FG Stock uses). Optional - set from the Coil Consumption screen.
ALTER TABLE coils
  ADD COLUMN location_id INT UNSIGNED NULL AFTER division,
  ADD KEY idx_coils_location (location_id),
  ADD CONSTRAINT fk_coils_location FOREIGN KEY (location_id) REFERENCES warehouse_locations(id);
