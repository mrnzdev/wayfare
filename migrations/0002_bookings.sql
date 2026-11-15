-- Bookings, and departures that count their own seats.

-- A departure has a capacity; spots left = capacity minus active bookings (lib/bookings.ts).
-- Starts from what was there: the hand-set spots left, or the tour's group size.
ALTER TABLE departures ADD COLUMN capacity INTEGER NOT NULL DEFAULT 0 CHECK (capacity >= 0);
UPDATE departures SET capacity = coalesce(
	spots_left,
	(SELECT json_extract(t.data, '$.groupSize') FROM tours t
	 WHERE t.agency_id = departures.agency_id AND t.id = departures.tour_id),
	0
);
-- "Últimos lugares" now follows from the seats left; staff only set "guaranteed" or close a date.
UPDATE departures SET status = 'available' WHERE status = 'few';
ALTER TABLE departures DROP COLUMN spots_left;

CREATE TABLE bookings (
	agency_id TEXT NOT NULL,
	-- Random and unguessable: the booking's links (/checkout?reserva=…, /confirmacion?reserva=…) use it.
	id TEXT NOT NULL,
	-- Short, for people to quote on WhatsApp or at the meeting point ("WF-7Q2K"). Never a key to data.
	code TEXT NOT NULL,
	tour_id TEXT NOT NULL,
	departure_id TEXT NOT NULL,
	adults INTEGER NOT NULL CHECK (adults >= 1),
	children INTEGER NOT NULL DEFAULT 0 CHECK (children >= 0),
	-- Worked out on the server when the seats are held, never taken from the browser.
	total INTEGER NOT NULL CHECK (total >= 0),
	-- held: seats kept while they fill in their details, until hold_until.
	-- received: sent, waiting for the agency. confirmed / cancelled: the agency's answer.
	status TEXT NOT NULL CHECK (status IN ('held', 'received', 'confirmed', 'cancelled')),
	hold_until TEXT,
	-- Travellers and how they'll pay (JSON, set when the booking is sent).
	contact TEXT CHECK (contact IS NULL OR json_valid(contact)),
	payment TEXT CHECK (payment IS NULL OR json_valid(payment)),
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL,
	PRIMARY KEY (agency_id, id),
	UNIQUE (agency_id, code),
	-- No cascade: a departure with bookings can't be deleted (the admin closes it instead).
	FOREIGN KEY (agency_id, departure_id) REFERENCES departures (agency_id, id)
);

CREATE INDEX bookings_by_departure ON bookings (agency_id, departure_id, status);
CREATE INDEX bookings_by_status ON bookings (agency_id, status, created_at);
