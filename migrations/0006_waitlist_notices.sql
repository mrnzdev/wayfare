-- Who on the waitlist was told about which departure: each person hears once per date, whether it
-- was just added or a seat freed up. Claimed before sending, so a rerun never repeats it.
CREATE TABLE waitlist_notices (
	agency_id TEXT NOT NULL,
	tour_id TEXT NOT NULL,
	email TEXT NOT NULL,
	departure_id TEXT NOT NULL,
	sent_at TEXT NOT NULL,
	PRIMARY KEY (agency_id, email, departure_id),
	-- Off the list (or signed up again later): their notices go with them.
	FOREIGN KEY (agency_id, tour_id, email) REFERENCES waitlist (agency_id, tour_id, email) ON DELETE CASCADE,
	FOREIGN KEY (agency_id, departure_id) REFERENCES departures (agency_id, id) ON DELETE CASCADE
);
