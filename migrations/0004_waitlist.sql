-- The waitlist: people asking to hear when a full tour frees a seat or opens a date.
CREATE TABLE waitlist (
	agency_id TEXT NOT NULL,
	tour_id TEXT NOT NULL,
	email TEXT NOT NULL,
	-- With country code, when they also want a WhatsApp message.
	whatsapp TEXT,
	-- Months they'd travel ("2027-01"), as a JSON array; empty means any.
	months TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(months)),
	created_at TEXT NOT NULL,
	-- Signing up again updates the same entry.
	PRIMARY KEY (agency_id, tour_id, email),
	FOREIGN KEY (agency_id, tour_id) REFERENCES tours (agency_id, id) ON DELETE CASCADE
);
