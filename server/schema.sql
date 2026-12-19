CREATE TABLE IF NOT EXISTS registrations (
  code TEXT PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  departure TEXT NOT NULL,
  return_date TEXT NOT NULL,
  hikers INTEGER NOT NULL CHECK(hikers > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),
  details TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS registrations_departure ON registrations(departure, created_at);

CREATE TABLE IF NOT EXISTS registration_steps (
  code TEXT PRIMARY KEY REFERENCES registrations(code) ON DELETE CASCADE,
  checklist TEXT NOT NULL,
  method TEXT CHECK(method IN ('online','offline'))
);
