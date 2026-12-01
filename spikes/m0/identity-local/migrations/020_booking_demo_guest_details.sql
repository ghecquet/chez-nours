ALTER TABLE booking_demo_flows ADD COLUMN booker_first_name TEXT;
ALTER TABLE booking_demo_flows ADD COLUMN booker_last_name TEXT;
ALTER TABLE booking_demo_flows ADD COLUMN booker_phone TEXT;
ALTER TABLE booking_demo_flows ADD COLUMN booker_nationality TEXT;
ALTER TABLE booking_demo_flows ADD COLUMN traveller_names_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(traveller_names_json));
