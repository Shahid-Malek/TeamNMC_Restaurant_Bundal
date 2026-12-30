CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  lat REAL, lng REAL,
  radius_m INTEGER NOT NULL DEFAULT 200,
  gps_on INTEGER NOT NULL DEFAULT 1,
  wifi_name TEXT, wifi_password TEXT, review_url TEXT
);
CREATE TABLE tables (
  id INTEGER PRIMARY KEY,
  label TEXT NOT NULL
);
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY,
  table_id INTEGER NOT NULL REFERENCES tables(id),
  code TEXT NOT NULL,
  split_n INTEGER,
  opened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at TEXT
);
CREATE UNIQUE INDEX one_open_session ON sessions(table_id) WHERE closed_at IS NULL;
CREATE TABLE guests (
  id TEXT PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  device_id TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE (session_id, device_id)
);
CREATE TABLE menu_items (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  price_paise INTEGER NOT NULL CHECK (price_paise > 0),
  is_veg INTEGER,
  image TEXT NOT NULL DEFAULT 'default',
  stock INTEGER NOT NULL DEFAULT 20 CHECK (stock >= 0),
  options TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  guest_id TEXT NOT NULL REFERENCES guests(id),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','cooking','ready','served')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
  name TEXT NOT NULL,
  price_paise INTEGER NOT NULL,
  qty INTEGER NOT NULL CHECK (qty BETWEEN 1 AND 20),
  choices TEXT NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 100)
);
CREATE TABLE calls (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE spins (
  id INTEGER PRIMARY KEY,
  device_id TEXT NOT NULL UNIQUE,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  percent INTEGER NOT NULL
);
CREATE TABLE payments (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  guest_id TEXT NOT NULL REFERENCES guests(id),
  share_no INTEGER NOT NULL,
  amount_paise INTEGER NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('upi_demo','cash')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (session_id, share_no)
);
