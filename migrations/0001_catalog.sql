-- Tours and their departures, per agency. Every row carries agency_id: one database serves every
-- agency, and every query filters by it.

CREATE TABLE tours (
	agency_id TEXT NOT NULL,
	id TEXT NOT NULL CHECK (id GLOB '[a-z0-9]*' AND id NOT GLOB '*[^a-z0-9-]*'), -- URL slug
	-- The tour's fields (title, place, region, price…) and its page content (intro, itinerary, stops,
	-- FAQ…), as JSON: always read and written whole, so tables for them would only add joins.
	-- Shapes: TourData and TourContent in src/lib/catalog.ts.
	data TEXT NOT NULL CHECK (json_valid(data)),
	content TEXT NOT NULL CHECK (json_valid(content)),
	published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0, 1)),
	position INTEGER NOT NULL DEFAULT 0,
	updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
	PRIMARY KEY (agency_id, id)
);

-- Real rows: the admin edits them one by one, and bookings will reference them.
CREATE TABLE departures (
	agency_id TEXT NOT NULL,
	id TEXT NOT NULL,
	tour_id TEXT NOT NULL,
	date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	end_date TEXT CHECK (end_date IS NULL OR end_date >= date),
	price INTEGER NOT NULL CHECK (price > 0),
	status TEXT NOT NULL CHECK (status IN ('available', 'few', 'guaranteed', 'soldout')),
	-- ponytail: set by hand until bookings exist (step 4); then derived from capacity minus booked.
	spots_left INTEGER CHECK (spots_left IS NULL OR spots_left >= 0),
	PRIMARY KEY (agency_id, id),
	FOREIGN KEY (agency_id, tour_id) REFERENCES tours (agency_id, id) ON DELETE CASCADE
);

CREATE INDEX departures_by_tour ON departures (agency_id, tour_id, date);
