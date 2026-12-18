-- Reminder emails sent, one row per booking and kind: the daily job claims a row before sending,
-- so a rerun (or two runs at once) never sends the same reminder twice.
CREATE TABLE booking_emails (
	agency_id TEXT NOT NULL,
	booking_id TEXT NOT NULL,
	-- trip: two days before the departure. coupon: before a cash coupon (Abitab, Redpagos) expires.
	kind TEXT NOT NULL CHECK (kind IN ('trip', 'coupon')),
	sent_at TEXT NOT NULL,
	PRIMARY KEY (agency_id, booking_id, kind),
	FOREIGN KEY (agency_id, booking_id) REFERENCES bookings (agency_id, id) ON DELETE CASCADE
);
