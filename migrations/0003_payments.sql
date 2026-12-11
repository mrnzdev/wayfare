-- Paying at booking, with Mercado Pago. Booking statuses now mean:
--   held      filling in details (seats kept until hold_until)
--   received  sent, waiting for payment (seats kept until hold_until: the time to pay, or a cash
--             coupon's expiry)
--   confirmed paid (seats kept for good)
--   cancelled refunded or cancelled by staff
-- lib/bookings.ts counts seats with exactly this rule.

ALTER TABLE bookings ADD COLUMN paid_at TEXT;

-- Each Mercado Pago payment for a booking, as last read from Mercado Pago (never from the webhook
-- body). Several per booking are normal: a rejected card, then a good one.
CREATE TABLE payments (
	agency_id TEXT NOT NULL,
	-- Mercado Pago's payment id.
	id TEXT NOT NULL,
	booking_id TEXT NOT NULL,
	-- approved, pending, in_process, rejected, cancelled, refunded, charged_back…
	status TEXT NOT NULL,
	amount INTEGER NOT NULL,
	currency TEXT NOT NULL,
	-- credit_card, debit_card, account_money, ticket (Abitab / Redpagos)…
	method TEXT,
	installments INTEGER,
	-- A cash coupon's deadline.
	expires TEXT,
	updated_at TEXT NOT NULL,
	PRIMARY KEY (agency_id, id),
	FOREIGN KEY (agency_id, booking_id) REFERENCES bookings (agency_id, id)
);

CREATE INDEX payments_by_booking ON payments (agency_id, booking_id);
