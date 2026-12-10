-- When the SMS reminder for an appointment was sent; null means not yet sent.
ALTER TABLE appointments ADD COLUMN reminded_at timestamptz;
