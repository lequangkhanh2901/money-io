CREATE TABLE IF NOT EXISTS periods (
  id TEXT PRIMARY KEY NOT NULL,
  start_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  end_at TEXT,
  start_value INTEGER NOT NULL CHECK (start_value BETWEEN -9007199254740991 AND 9007199254740991),
  end_value INTEGER CHECK (end_value BETWEEN -9007199254740991 AND 9007199254740991),
  status TEXT NOT NULL CHECK (status IN ('active', 'completed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (
    (status = 'active' AND end_at IS NULL AND end_value IS NULL)
    OR (status = 'completed' AND end_at >= start_at AND end_at IS NOT NULL AND end_value IS NOT NULL)
  )
) STRICT;

CREATE UNIQUE INDEX IF NOT EXISTS periods_one_active ON periods(status) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('in', 'out')),
  amount INTEGER NOT NULL CHECK (amount BETWEEN 1 AND 9007199254740991),
  user_id TEXT REFERENCES users(id),
  period_id TEXT NOT NULL REFERENCES periods(id),
  invoice_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK ((type = 'in' AND user_id IS NOT NULL) OR (type = 'out' AND user_id IS NULL))
) STRICT;

CREATE INDEX IF NOT EXISTS invoices_by_period_date ON invoices(period_id, invoice_date DESC, created_at DESC, id DESC);

-- Sum signed values in base 2^26 so large offsets cannot overflow the intermediate sum.
-- An out-of-range high part produces a sentinel just above the safe integer limit.
CREATE VIEW IF NOT EXISTS period_balances AS
SELECT p.id, (
  SELECT CASE
    WHEN high_part BETWEEN -134217728 AND 134217728
      THEN high_part * 67108864 + remainder
    ELSE 9007199254740992
  END
  FROM (
    SELECT SUM(value / 67108864) + SUM(value % 67108864) / 67108864 AS high_part,
           SUM(value % 67108864) % 67108864 AS remainder
    FROM (
      SELECT p.start_value AS value
      UNION ALL
      SELECT CASE i.type WHEN 'in' THEN i.amount ELSE -i.amount END
      FROM invoices AS i WHERE i.period_id = p.id
    )
  )
) AS balance
FROM periods AS p;

CREATE TRIGGER IF NOT EXISTS invoice_insert_guard AFTER INSERT ON invoices
BEGIN
  SELECT RAISE(ABORT, 'Inactive invoice period')
  WHERE NOT EXISTS (SELECT 1 FROM periods WHERE id = NEW.period_id AND status = 'active');
  SELECT RAISE(ABORT, 'Unsafe period balance')
  WHERE (SELECT balance FROM period_balances WHERE id = NEW.period_id) NOT BETWEEN -9007199254740991 AND 9007199254740991;
END;

CREATE TRIGGER IF NOT EXISTS invoice_update_guard AFTER UPDATE ON invoices
BEGIN
  SELECT RAISE(ABORT, 'Inactive invoice period')
  WHERE OLD.period_id != NEW.period_id
     OR NOT EXISTS (SELECT 1 FROM periods WHERE id = OLD.period_id AND status = 'active');
  SELECT RAISE(ABORT, 'Unsafe period balance')
  WHERE (SELECT balance FROM period_balances WHERE id = OLD.period_id) NOT BETWEEN -9007199254740991 AND 9007199254740991;
END;

CREATE TRIGGER IF NOT EXISTS invoice_delete_guard AFTER DELETE ON invoices
BEGIN
  SELECT RAISE(ABORT, 'Inactive invoice period')
  WHERE NOT EXISTS (SELECT 1 FROM periods WHERE id = OLD.period_id AND status = 'active');
  SELECT RAISE(ABORT, 'Unsafe period balance')
  WHERE (SELECT balance FROM period_balances WHERE id = OLD.period_id) NOT BETWEEN -9007199254740991 AND 9007199254740991;
END;
