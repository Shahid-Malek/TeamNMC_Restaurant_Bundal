# Restaurant Bundals: build spec (version 2, 10:05)

Version 2 changes: Wi-Fi shows after the QR scan, dish customisation, revenue calculator, and new ownership (one person builds the whole app, the other builds separate files).

## Product in one line
A restaurant photographs its paper menu and gets a working table-ordering website, with kitchen screen, stock, games and split billing.

## Final features
1. Menu photo -> AI draft of dishes -> owner checks and edits -> publish
2. QR code for each table
3. Wi-Fi name and password in a corner as soon as the table QR is scanned
4. No code and no form: scanning the QR of an open table opens the menu
   - Location check: only phones near the restaurant can order. The phone asks once, at the first order
5. Dish customisation: size, spice, extras and a short note
6. Order, kitchen screen, live order status
7. Portion stock: each order lowers it, 0 left disables the dish
8. Call waiter
9. Spin the wheel (one spin per device), tic-tac-toe (bot or two players on one phone), snake, reaction time
10. Bill split equally, with a simulated payment screen
11. Google review page, never linked to a reward
12. Owner revenue calculator in INR, plus low stock

Not today: email receipts, AI food suggestions, loyalty card, real payments, online two-player games, profit (needs dish costs).
https://github.com/Shahid-Malek/TeamNMC_Restaurant_Bundal.git
## Stack
- `backend/`: Python, FastAPI, SQLite (`sqlite3` from the standard library), one server process
- `web/`: Astro static build with Tailwind and plain JavaScript
- FastAPI serves the API and the built `web/dist`, so there is one public link
- Pages poll every 2 seconds. No websockets.

## Who owns which files
**Person A (main machine):** `backend/`, `web/src/`, and all integration.

**Person B (separate files only):**
```
web/public/theme.css
web/public/games/wheel.html
web/public/games/tictactoe.html
web/public/games/snake.html
web/public/games/reaction.html
web/public/review.html
web/public/food/*.jpg
```
Person B never edits `backend/` or `web/src/`. Everything in `web/public/` is copied into the site as it is, so joining the work means copying these files in.

## How B's files connect to the app
- Each file is a complete HTML page with its own CSS and JavaScript. No libraries, no build step.
- Each page links `/theme.css` and works at 360 px wide with touch.
- The customer page opens each file in a full-screen frame with its own close button, so B's pages need no close button.
- The app stores the guest in `localStorage` under `rb_guest`. B's pages read it and send it as the `X-Guest` header.
- `?demo=1` makes a page use fake data, so B can test without the backend.
- `wheel.html` calls `POST /api/spin`, then turns the wheel to the `percent` it gets back. It never picks the result itself.
- `review.html` calls `GET /api/me` for `restaurant` and `review_url`.
- Tic-tac-toe, snake and reaction time never call the server.

`web/public/theme.css` starts with:
```css
:root {
  --page: #F7F4ED; --bg: #FFFFFF; --ink: #26352E; --muted: #666960; --line: #DED6C7;
  --brand: #244B3C; --on-brand: #F7F4ED;
  --secondary: #71836A; --highlight: #E9DDC9; --panel: #172C24;
  --accent: #C68B52; --on-accent: #172C24;
  --danger: #C45C50; --danger-text: #9C5248;
  --ok: #244B3C; --radius: 12px;
  --font: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
```

The colours are Heritage Luxury from `color-palette.md`. `--page` is the page background and `--bg` is for cards. `--muted` and `--danger-text` are darker than Warm Gray and Refined Red, because small text in those two is hard to read on ivory. The app has the same values built in, and `theme.css` wins if it exists.

## Review page rules
- Shown to every customer after payment, whatever their experience was.
- Never ask for a star rating first, and never send unhappy customers somewhere else.
- No discount, spin, point or gift for a review, and no mention of one near it.
- Optional text box where the customer writes in their own words. The button copies it, then opens Google. The customer pastes and posts it.
- Do not write the review for them.

## App pages
- `/order/?t=3` customer page for table 3 (a query parameter, because the Astro build is static)
- `/kitchen/` kitchen screen
- `/owner/` owner panel

## Rules
- Money is always whole paise (integer). Show it with `Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'})`. Menu prices include tax.
- Order status moves only in this order: `new` -> `cooking` -> `ready` -> `served`
- Staff open a table before anyone can join. Opening creates a new session.
- The page joins by itself: right after the scan, or with the location at the first order when the location check is on. Guests are "Guest 1", "Guest 2" until they type a name in the cart, which is optional.
- Orders go straight to the kitchen.
- The server works out every price from the database, including extras. It never trusts a price from the browser.
- The server picks the wheel result. Prizes: 0, 5 or 10 percent off.
- One spin per device. Only the best single reward applies to a table's bill, so spins never add up.
- Payment is allowed only when every order in the session is `served`.
- The first payment fixes the number of shares. After that, no new orders and no new spins.
- Any paise left over from the split go to the first shares, one each. The shares must add up exactly to the total.
- When all shares are paid, the session and the table close. Old links can still show the paid bill but cannot order.
- The payment screen must show the words "Demo payment, no money moves".

## Wi-Fi
- Scanning the QR opens `/order/?t=3`, which calls `GET /api/tables/3/public` before the customer joins.
- If the table is open, a small Wi-Fi label sits in the top corner. Tapping it shows the name and password with a copy button.
- If the table is closed, `wifi` is `null` and no label is shown.
- Use a guest Wi-Fi network, because anyone with the link can see the password while the table is open.

## Dish customisation
Each dish has an `options` list, stored as JSON text:
```json
[
  {"group":"Size","required":true,"multi":false,"choices":[{"name":"Half","extra_paise":0},{"name":"Full","extra_paise":12000}]},
  {"group":"Spice","required":false,"multi":false,"choices":[{"name":"Mild","extra_paise":0},{"name":"Medium","extra_paise":0},{"name":"Hot","extra_paise":0}]},
  {"group":"Extras","required":false,"multi":true,"choices":[{"name":"Extra cheese","extra_paise":4000}]}
]
```
- Tapping a dish opens a sheet with its options, a note box (100 characters at most), quantity and the live price.
- Price of one portion = dish price + all chosen extras.
- The server refuses an unknown choice, a missing required choice, or two choices in a group where `multi` is false.
- The kitchen shows choices and the note in bold under the dish.
- The same dish with different choices is a separate line in the cart, on the kitchen screen and on the bill.
- Stock counts portions of the dish, whatever the choices. Add up all lines of the same dish before checking stock.
- Menu scan fills `options` only with choices printed on the menu, such as Half and Full. The smallest price is the dish price. It never invents extras.
- The owner panel has one button that adds the Mild, Medium, Hot group to a dish.

## Menu scan
- Groq (`GROQ_MODEL`) reads the photo. Gemini (`GEMINI_MODEL`) is asked only if Groq fails. Each is asked once per scan.
- To limit the cost: staff only, one scan at a time, 10 scans in 24 hours, photos shrunk to 1600 px, answers of 4000 tokens at most (about 45 dishes; scan a longer menu in parts).
- A price that cannot be read is `null`, in `price_paise` or in the `extra_paise` of a size. Publishing is refused until the owner fills it in.
- The draft stays on the owner's device until it is published or thrown away. More photos and dishes can be added to it.
- Publishing switches the old dishes off. The owner can put them back one by one.
- Scan and publish error codes: `no_ai_key`, `scan_busy`, `scan_limit`, `photo_too_big`, `bad_photo`, `no_dishes`, `menu_too_long`, `scan_failed`, `price_missing`

## Revenue calculator (owner panel)
From real orders:
- **Received:** all payments made
- **Pending:** bills of open tables minus what they have paid
- **Discounts given**
- **Tables served** and **average bill per table** (closed tables only)
- **Revenue by dish**, before discounts

Estimate, worked out in the browser: average bill x tables per day x days per month. The owner types the last two. Label it "Estimate". If no table has closed yet, the owner can type the average bill.

This is revenue, not profit.

## Database
```sql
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
CREATE TABLE floor (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  style TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  fixtures TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE places ( -- a table without a place has been removed
  table_id INTEGER PRIMARY KEY REFERENCES tables(id),
  x INTEGER NOT NULL,
  y INTEGER NOT NULL,
  seats INTEGER NOT NULL,
  shape TEXT NOT NULL,
  seating TEXT NOT NULL,
  angle INTEGER NOT NULL
);
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY,
  table_id INTEGER NOT NULL REFERENCES tables(id),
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
CREATE TABLE scans (
  id INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```
`order_items.price_paise` is the price of one portion with its extras already added.

## API
Errors always look like `{"error": "message a person can read", "code": "short_code"}`.

### Before joining
| Call | Send | Get back |
|---|---|---|
| `GET /api/tables/{id}/public` | | `{"restaurant","table","open","wifi":{"name","password"} or null,"location_check":true}` |
| `GET /api/menu` | | `{"restaurant","items":[Item]}` |
| `POST /api/tables/{id}/join` | `{"device_id"}`, plus `"name"` to set or change it, plus `"lat","lng","accuracy"` when `location_check` is true | `{"guest_id"}` |

### Customer
After joining, send the header `X-Guest: <guest_id>`.

| Call | Send | Get back |
|---|---|---|
| `GET /api/me` | | `Me` |
| `POST /api/orders` | `{"items":[OrderLine]}` | `{"order_id"}` |
| `POST /api/call` | | `{"ok":true}` |
| `POST /api/spin` | | `{"percent":10}` |
| `GET /api/bill?n=3` | | `Bill` |
| `POST /api/pay` | `{"n":3,"method":"upi_demo"}` | `Bill` |

### Staff
Send the header `X-Pin: <pin>`. The PIN comes from the `STAFF_PIN` environment variable.

| Call | Send | Get back |
|---|---|---|
| `GET /api/kitchen` | | `{"orders":[KitchenOrder],"calls":[{"id","table"}]}` |
| `PATCH /api/orders/{id}` | `{"status":"cooking"}` | `{"ok":true}` |
| `POST /api/calls/{id}/done` | | `{"ok":true}` |
| `GET /api/tables` | | `[{"id","label","open"}]` |
| `POST /api/tables/{id}/open` | | `{"ok":true}` |
| `GET /api/tables/{id}/qr.png` | public, no PIN | PNG image |
| `GET /api/floor` | | `Floor` |
| `PUT /api/floor` | `Floor`; a new table has `"id":null`, a table that is left out is removed | `Floor` |
| `POST /api/menu/scan` | the JPG itself as the body (3 MB at most) | `{"items":[Item without id]}`, a draft, nothing published |
| `GET /api/menu/all` | | `{"items":[Item plus "active"]}`, also the dishes guests cannot see |
| `POST /api/menu/publish` | `{"items":[...]}` | `{"count":18}`, replaces the active menu |
| `PATCH /api/menu/{id}` | any of `price_paise`, `stock`, `active`, `options` | `Item` plus `active` |
| `GET /api/settings`, `PATCH /api/settings` | settings fields | settings |
| `GET /api/revenue` | | `Revenue` |
| `POST /api/reset-demo` | | clears sessions, orders, spins and payments, keeps the menu |

### Shapes
```json
{
  "Item": {"id":1,"name":"Paneer Tikka","description":"Grilled paneer with spices","category":"Starters","price_paise":22000,"is_veg":true,"image":"paneer","stock":20,"options":[]},
  "OrderLine": {"menu_item_id":1,"qty":2,"choices":[{"group":"Size","choice":"Full"}],"note":"no onion"},
  "Me": {"restaurant":"Restaurant Bundals","table":"Table 3","name":"Asha","open":true,"guests":["Asha","Ravi"],"spun":false,"reward_percent":10,"review_url":"https://...","orders":[{"id":5,"by":"Asha","status":"cooking","items":[{"name":"Paneer Tikka","qty":2,"choices":["Full"],"note":"no onion"}]}]},
  "Bill": {"items":[{"name":"Paneer Tikka","choices":["Full"],"qty":2,"amount_paise":68000}],"subtotal_paise":68000,"discount_paise":6800,"total_paise":61200,"n":3,"locked":false,"shares":[{"no":1,"amount_paise":20400,"paid":false}],"can_pay":true,"closed":false},
  "KitchenOrder": {"id":5,"table":"Table 3","by":"Asha","status":"new","created_at":"...","items":[{"name":"Paneer Tikka","qty":2,"choices":["Full"],"note":"no onion"}]},
  "Floor": {"style":"wood","width":1200,"height":800,"tables":[{"id":1,"label":"Table 1","x":140,"y":160,"seats":2,"shape":"round","seating":"chairs","angle":90,"open":false}],"fixtures":[{"kind":"door","x":200,"y":808,"w":120,"h":15,"angle":180}]},
  "Revenue": {"received_paise":61200,"pending_paise":0,"discount_paise":6800,"tables_served":1,"average_paise":61200,"by_dish":[{"name":"Paneer Tikka","qty":2,"amount_paise":68000}],"low_stock":[{"name":"Dal Makhani","stock":2}]}
}
```
`is_veg` is `null` when unknown, and then no veg or non-veg mark is shown.

### Error codes the customer page must handle
`table_closed`, `location_needed`, `outside`, `out_of_stock`, `bad_choice`, `already_spun`, `not_served`, `bill_locked`, `bad_guest`

## Floor plan
- The Tables tab shows a floor plan or buttons. The choice is kept on that device.
- The plan is a drawing in centimetres. `x`, `y` is the middle of a thing and `angle` is a multiple of 45.
- Tables have 2, 4, 6 or 8 seats, are round, square or long, and have chairs or booth sofas. An open table is dark, says "Open" and has its chairs pulled out.
- Fixtures: wall, door, window, counter, kitchen, washroom, plant. Doors and windows jump into the closest outer wall.
- Edits stay on the device until "Save layout". The last save wins.
- An open table can be moved and changed but not removed. The number of a removed table is never used again, so an old QR code cannot open another table.

## Location check
- It keeps people outside the restaurant from ordering. It is off until the owner saves the location, and the owner can switch it off.
- The menu, Wi-Fi label and other games work without it. Ordering, calling a waiter, orders, bill and wheel need it once per visit.
- The owner presses "Use my current location" on a phone at the venue. Radius starts at 200 m.
- Allow the join when `distance - min(accuracy, 100) <= radius_m`.
- If location is refused, unavailable or outside, the phone cannot order. It explains why, and staff can order from their own phone with the same QR.
- Phones allow location only on an `https` link or `localhost`.
- Location can be faked and is weak indoors. The staff-opened table is the real protection.

## Dish photos
12 free-to-use photos in `web/public/food/`:
`paneer, dal, biryani, naan, dosa, pizza, burger, noodles, salad, dessert, drink, default` (all `.jpg`, under 150 KB each).
The AI must pick one of these names for each dish. Label them "Sample image".

## Schedule
| Time | Person A (whole app) | Person B (separate files) |
|---|---|---|
| 10:10-10:45 | Stage 1: core backend | `theme.css`, wheel, dish photos |
| 10:45-11:20 | Stage 2: customer page, kitchen, open tables | Tic-tac-toe, review page |
| 11:20-11:30 | Copy in B's files, test on two phones | Same |
| 11:30 | Show scan -> order -> kitchen -> bill, then the wheel | Same |
| 11:45-12:00 | Stage 3: start menu scan | Snake |
| 12:30-1:15 | Stage 3: finish menu scan, owner panel, revenue | Reaction time, a clear printed test menu |
| 1:15-1:45 | Stage 4: location check, fix bugs | Test on phones, list bugs, record a backup video |
| 1:45 | Stop adding features | Same |
| 1:45-2:20 | Rehearse and submit | Same |

If late, drop in this order: reaction time, snake, location check, revenue estimate. Never drop the menu scan, ordering, stock or bill.

## Test before showing anyone
1. Scanning an open table's QR shows the Wi-Fi label; a closed table does not
2. Two phones join one table and both order
3. One order with Half and one with Full of the same dish: separate lines, correct prices, stock drops by both
4. A dish with 1 left is ordered from both phones: one works, one gets a clear message
5. A second spin on the same phone is refused
6. 100000 paise split by 3 gives 33334, 33333, 33333
7. After the last share is paid, ordering on the old link is refused and Received matches the bill
8. Scanning an open table's QR shows the menu at once, with nothing to type
9. With the location check on, a phone outside or refusing location cannot order, and a phone inside can
