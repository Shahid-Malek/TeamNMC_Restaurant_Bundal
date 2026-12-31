CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  lat REAL, lng REAL,
  radius_m INTEGER NOT NULL DEFAULT 200,
  gps_on INTEGER NOT NULL DEFAULT 1,
  wifi_name TEXT, wifi_password TEXT, review_url TEXT,
  gst_mode TEXT NOT NULL DEFAULT 'off' CHECK (gst_mode IN ('off','included','added')),
  gst_percent INTEGER NOT NULL DEFAULT 5,
  max_portions INTEGER NOT NULL DEFAULT 30,
  max_orders INTEGER NOT NULL DEFAULT 5,
  big_portions INTEGER NOT NULL DEFAULT 15,
  turnaround_min INTEGER NOT NULL DEFAULT 20,
  loyalty_on INTEGER NOT NULL DEFAULT 1,
  loyalty_percent INTEGER NOT NULL DEFAULT 20,
  max_table_portions INTEGER NOT NULL DEFAULT 60,
  loyalty_needed INTEGER NOT NULL DEFAULT 8,
  loyalty_title TEXT NOT NULL DEFAULT 'Loyalty card',
  loyalty_ground TEXT NOT NULL DEFAULT '#134e4a',
  loyalty_foil TEXT NOT NULL DEFAULT '#fb923c',
  loyalty_shape TEXT NOT NULL DEFAULT 'star'
);
CREATE TABLE IF NOT EXISTS tables (
  id INTEGER PRIMARY KEY,
  label TEXT NOT NULL,
  reopen_at TEXT
);
CREATE TABLE IF NOT EXISTS floor (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  style TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  fixtures TEXT NOT NULL DEFAULT '[]',
  version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS places (
  table_id INTEGER PRIMARY KEY REFERENCES tables(id),
  x INTEGER NOT NULL,
  y INTEGER NOT NULL,
  seats INTEGER NOT NULL,
  shape TEXT NOT NULL,
  seating TEXT NOT NULL,
  angle INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY,
  table_id INTEGER NOT NULL REFERENCES tables(id),
  split_n INTEGER,
  opened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at TEXT,
  terms TEXT,
  people INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_session ON sessions(table_id) WHERE closed_at IS NULL;
CREATE TABLE IF NOT EXISTS guests (
  id TEXT PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  device_id TEXT NOT NULL,
  name TEXT NOT NULL,
  card_id TEXT,
  UNIQUE (session_id, device_id)
);
CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  price_paise INTEGER NOT NULL CHECK (price_paise > 0),
  is_veg INTEGER,
  image TEXT NOT NULL DEFAULT 'default',
  stock INTEGER NOT NULL DEFAULT 20 CHECK (stock >= 0),
  options TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1,
  recommended INTEGER NOT NULL DEFAULT 0,
  special INTEGER NOT NULL DEFAULT 0,
  special_paise INTEGER,
  removed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  image TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS pictures (
  id TEXT PRIMARY KEY,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  percent INTEGER,
  category TEXT,
  min_paise INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  guest_id TEXT NOT NULL REFERENCES guests(id),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','cooking','ready','served')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  held INTEGER NOT NULL DEFAULT 0,
  cancel_reason TEXT,
  key TEXT
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
  name TEXT NOT NULL,
  price_paise INTEGER NOT NULL,
  qty INTEGER NOT NULL CHECK (qty BETWEEN 1 AND 20),
  choices TEXT NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 100)
);
CREATE TABLE IF NOT EXISTS calls (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS spins (
  id INTEGER PRIMARY KEY,
  device_id TEXT NOT NULL UNIQUE,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  percent INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  guest_id TEXT NOT NULL REFERENCES guests(id),
  share_no INTEGER NOT NULL,
  amount_paise INTEGER NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('upi_demo','cash')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (session_id, share_no)
);
CREATE TABLE IF NOT EXISTS cards (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS stamps (
  card_id TEXT NOT NULL REFERENCES cards(id),
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  guest_id TEXT UNIQUE REFERENCES guests(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (card_id, session_id)
);
CREATE TABLE IF NOT EXISTS rewards (
  session_id INTEGER PRIMARY KEY REFERENCES sessions(id),
  card_id TEXT NOT NULL REFERENCES cards(id),
  percent INTEGER NOT NULL,
  stamps INTEGER NOT NULL DEFAULT 8
);
CREATE TABLE IF NOT EXISTS scans (
  id INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY,
  guest_id TEXT REFERENCES guests(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
