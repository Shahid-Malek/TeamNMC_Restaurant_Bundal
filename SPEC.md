# Dineflows: build spec

Built as "Restaurant Bundal" at the Bundals hackathon on 30 December 2026.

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
13. Offers, today's special, Recommended and Popular marks
14. Menu filters: veg or non-veg, price, recommended
15. GST on the bill, set by the owner
16. Order limits, a double check for big orders, and cancelling an order in the kitchen
17. Kitchen alerts for orders without an answer and orders that take too long
18. Loyalty card with a stamp for each paid visit, also for Apple Wallet. The owner designs it
19. A split bill that everybody pays on their own phone
20. A paid table opens again by itself after 2 minutes, with a countdown for the next guests
21. The page comes back where it was when it was closed by accident
22. Categories, dishes and photos that the owner adds by hand
23. Light and dark mode
24. A few easter eggs
25. Search in the menu
26. Menu helper: Marlo, an animated buddy that suggests dishes with AI. The guest adds them to the cart

Not today: email receipts, real payments, online two-player games, profit (needs dish costs).
https://github.com/Shahid-Malek/Dineflows.git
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
Person B never edits `backend/` or `web/src/`, except for the menu helper on the branch `ai-suggestions-bot`: `backend/suggest.py`, `backend/test_suggest.py`, `web/src/bot.js`, `web/public/bot/` and the lines that connect them. Everything in `web/public/` is copied into the site as it is, so joining the work means copying these files in.

## How B's files connect to the app
- Each file is a complete HTML page with its own CSS and JavaScript. No libraries, no build step.
- Each page links `/theme.css` and works at 360 px wide with touch.
- The customer page opens each file in a full-screen frame with its own close button, so B's pages need no close button.
- The app stores the guest in `localStorage` under `rb_guest`. B's pages read it and send it as the `X-Guest` header.
- `?demo=1` makes a page use fake data, so B can test without the backend.
- `wheel.html` calls `POST /api/spin`, then turns the wheel to the `percent` it gets back. It never picks the result itself.
- `review.html` calls `GET /api/me` for `restaurant` and `review_url`.
- Tic-tac-toe, snake and reaction time never call the server.

All colours are tokens in `web/public/theme.css`, the Warm Bistro palette in light and dark. Another palette means changing the two blocks at the top of that file.

- `/mode.js` puts the class `dark` on `<html>` before anything is drawn: the choice on this device (`rb_mode`), or the page's own (`data-mode`, dark for the kitchen), or the device's.
- Customer pages have a terracotta accent, staff pages a teal one (`data-panel="staff"`).
- The status colours are only for the progress of an order, the same on the guest's phone, the kitchen screen and the floor plan. Text on them is dark, because white is hard to read on the amber and the green.
- The games keep their own red, black and gold (the class `arcade`), in both modes.

The fonts are in `web/public/fonts` (open licence). Rozha One is for large titles only. Motion uses the browser's own view transitions and scroll timelines, never takes over scrolling, and stops with "reduce motion".

Rows of tabs, filters and choices have the class `bubbles` (`web/src/bubble.js`): a bubble stretches from the old choice to the new one. The row needs an `id`, and marks the choice with `aria-pressed` or `aria-current`.

- The light and dark button is always in the top right corner. The new colours spread from it as a circle.
- Until the first answer of the server a page shows grey blocks in its own shape (`.bone`, in `web/src/pages/`). So do photos and the owner's tabs. They wait 0.15 seconds, so a fast answer shows none.
- `web/src/elastic.js`: pulled past its end, a page or sheet stretches and springs back. The browser's own effect is off, and with it "pull down to reload", because the pages keep themselves up to date.
- The search button on the menu grows into a text box. It looks through names, categories and descriptions of the whole menu and ignores the filters.
- With "reduce motion" there is no stretching, spreading or shimmer.

## Review page rules
- Shown to every customer after payment, whatever their experience was.
- Never ask for a star rating first, and never send unhappy customers somewhere else.
- No discount, spin, point or gift for a review, and no mention of one near it.
- Optional text box where the customer writes in their own words. The button copies it, then opens Google. The customer pastes and posts it.
- Do not write the review for them.

## App pages
- `/order/?t=3` customer page for table 3 (a query parameter, because the Astro build is static)
- `/card/#<card id>` loyalty card. The id is after the `#`, so it never reaches a server log
- `/kitchen/` kitchen screen
- `/owner/` owner panel

## Rules
- Money is always whole paise (integer). Show it with `Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'})`. Menu prices include tax.
- Order status moves only in this order: `new` -> `cooking` -> `ready` -> `served`
- Staff open a table before anyone can join. Opening creates a new session. After that it opens again by itself, 2 minutes after its bill is paid, until staff close it. Staff can also open it at once or keep it closed.
- The page joins by itself: right after the scan, or with the location at the first order when the location check is on. Guests are "Guest 1", "Guest 2" until they type a name in the cart, which is optional.
- Orders go straight to the kitchen.
- The server works out every price from the database, including extras. It never trusts a price from the browser.
- The server picks the wheel result. Prizes: 0, 5 or 10 percent off.
- One spin per device. For each dish only the biggest single discount counts, the table's best spin, a loyalty reward or one offer. They never add up.
- Payment is allowed only when every order in the session is `served` or `cancelled`.
- The number of shares is the same on every phone of the table, and any phone can change it until the first payment. That payment fixes the shares, the discounts and the GST. After that, no new orders and no new spins.
- "Let the others pay on their phones" shows a QR code (`/order/?t=3&pay=1`) that opens the payment of that phone's own share. A phone can also pay the shares of others.
- Any paise left over from the split go to the first shares, one each. The shares must add up exactly to the total.
- When all shares are paid, the session and the table close. Old links can still show the paid bill but cannot order.
- The phone keeps its table and tab for 6 hours (`rb_here`), so `/order/` without a table opens the same place again. Staff stay logged in on their device for 16 hours or until they press Lock.
- The payment screen must show the words "Demo payment, no money moves".

## Offers and prices
- An offer with a percent comes off the bill by itself, for every dish or one category. With a smallest bill, it starts once the table's dishes, before discounts, reach that amount.
- An offer without a percent is only text. Staff apply it. Offers for some days or hours are always text, because a percent works all day.
- Price of a portion = (special price if the dish is today's special, otherwise dish price) + extras. Then the biggest discount: `price - floor(price * percent / 100)`. The menu, dish sheet, cart and bill all use this rule.
- A special price must be lower than the normal price. It stays until the owner switches it off.
- "Popular" goes to the 3 most-ordered dishes with at least 3 portions.
- Offers open full-screen once after each scan, then stay in a strip at the top of the menu.

## GST
- `off`: the bill says "Prices include tax". `included`: the bill shows how much of the total is GST. `added`: GST is added after discounts.
- The bill shows CGST and SGST, half each, rounded to the nearest paisa.

## Order limits, big orders and cancelling
- The owner sets four numbers: portions per order (30), portions per table in 10 minutes (60), orders per table in 10 minutes (5), and portions that make a big order (15).
- A big order needs `"confirmed":true` from the guest, then has the status `waiting` until staff accept it (`cooking`) or reject it. Cancelled orders do not count toward the limit of 10 minutes.
- Staff can cancel an order with a reason until it is served. Its portions go back in stock, it leaves the bill and revenue, and every phone at the table shows an alert once.

## Loyalty card
- One stamp per card for each visit, for a guest who pays a share. One payment stamps one card. Somebody who starts a card after paying still gets the stamp of that visit.
- The owner chooses the name, two colours, the stamp (star, heart or cup) and how many stamps are a full card (4, 6, 8 or 10; 8 at first).
- The Wallet pictures are drawn for the first design only. With another design the Wallet card has the owner's colours and the number of stamps, without the pictures.
- A full card takes the owner's percent (20 at first) off one bill. The guest taps for it before the first payment. One reward per visit. It costs a full card of stamps.
- A card has a random id and no phone number or email. Whoever has the id can use the card, so the pages tell the guest to keep the code private.
- The card is never shown next to the review button.
- Apple Wallet needs a certificate from Apple (`backend/pass_certs/README.md`). Without it the button is hidden. A saved card does not update by itself: the guest saves it again after a visit.
- The pictures are in `backend/pass_pictures`, made by `node draw-pass.mjs` in `web/`.

## Kitchen screen
- Three columns: New, Cooking, Ready. One button moves a ticket on, and "Undo" takes the last move back for 8 seconds. A phone shows one column at a time.
- A big order waits in New with a line that says so.
- Tapping a dish ticks it off. Ticks stay on that tablet. "Still to cook" adds up what is not ticked, all tables together.
- "Sold out?" lists the dishes, to mark one as sold out or to bring it back with 20 portions.

## Easter eggs
They never change a price, a prize or an order: seven quick taps on the restaurant's name, "please" or "thank you" in a note to the kitchen, six quick turns of the loyalty card, five taps on the middle of the wheel.

## Kitchen alerts
- An order that is `new` or `waiting` for 3 minutes has no answer yet. An order that is not served within the owner's time (Settings, 20 minutes at first) is late. Both count from when the guest sent it.
- The kitchen screen then shows a bar that stays in view with a button for each table, a red outline on the ticket, the number of late orders in the browser tab, and a chime. The chime repeats every 20 seconds until every order has been accepted or rejected.
- Browsers allow sound only after a tap, so the screen has a sound button. After the first tap the tablet also stays awake (https only).
- Times use the server's clock, not the tablet's.

## Security
- 10 wrong PINs a minute from one address, then `pin_locked`. A device that has logged in before gets a cookie, so somebody else on the same Wi-Fi cannot lock it out. The cookie opens nothing without the PIN.
- For one address and minute: 12000 requests, of which 240 may change something. Staff devices are not limited. All phones on the restaurant's Wi-Fi share one address.
- Requests above 4 MB are refused. One visit has 40 guests at most.
- Every answer has security headers. Scripts run only from this site, and other sites cannot show these pages in a frame.
- Limits are counted in memory by one server process, and start again when it restarts.

## Two things at once
- The same cart sent twice (`key`) is one order.
- `share_no` stops two phones from paying the same share: `share_paid`.
- A floor plan has a `version`. Saving an old one is refused: `floor_changed`. The editor does not save things that overlap.
- Every request is one transaction, so of two actions on the same order the first one wins.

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

## Menu by hand
- "Add a dish" and "Add a category" on the Menu tab. A new name in the category box of a dish makes that category too.
- A category has a name and may have a photo, shown above its dishes. Guests do not see an empty one. It can be deleted only when no dish uses it.
- Photos are shrunk to 1000 px on the owner's device, then kept in the database. Their names start with `u-`; the other names are the sample pictures. Guests get a smaller WebP copy: 400 px in lists, 800 px at full width.
- "Add many dish photos" takes many files at once, in the draft and on the menu. Each photo goes to the dish with the name of its file (`web/src/photo-match.js`, tested by `npm test` in `web/`). A small typo or a missing word is accepted when only one dish fits, and the owner is told to check it. Photos that fit no dish or several are listed and not added.

## Menu scan
- Groq (`GROQ_MODEL`) reads the photo. Gemini (`GEMINI_MODEL`) is asked only if Groq fails. Each is asked once per scan.
- To limit the cost: staff only, one scan at a time, 10 scans in 24 hours, photos shrunk to 1600 px, answers of 4000 tokens at most (about 45 dishes; scan a longer menu in parts).
- It also reads printed offers, today's special with its price, and dishes marked as recommended. The owner checks them in the draft. Publishing adds the offers; one with the same title is replaced. A photo with only offers leaves the menu as it is.
- A price that cannot be read is `null`, in `price_paise` or in the `extra_paise` of a size. Publishing is refused until the owner fills it in.
- The draft stays on the owner's device until it is published or thrown away. More photos and dishes can be added to it.
- Publishing switches the old dishes off. The owner can put them back one by one.
- Scan and publish error codes: `no_ai_key`, `scan_busy`, `scan_limit`, `photo_too_big`, `bad_photo`, `no_dishes`, `menu_too_long`, `scan_failed`, `price_missing`

## Menu helper
- The guest writes what they want, such as "4 adults, veg and non-veg". The answer is a short list with quantities, live prices and an estimated total. The guest adds dishes to the cart and sends the order as usual. The helper never orders.
- Groq (`CHATBOT_MODEL`, or else `GROQ_MODEL`) answers with its own key, `CHATBOT_API_KEY`. Without that key the helper is hidden.
- The AI gets the messages, its own last answers and the menu without sold-out dishes. It never gets names, tables, locations or device ids.
- The AI only picks dish ids, quantities and reasons. The server drops unknown and sold-out dishes and limits quantities to the stock. The phone takes names and prices from the menu.
- Vegetarian requests are recognised by words in the code (English, Hindi, Gujarati) and by the AI. Then the AI does not see other dishes, and dishes with `is_veg` false or null are dropped from the answer. This stays on for the chat until the guest asks for meat. Word rules cannot know every sentence, so unclear ones lean towards vegetarian and every dish shows its veg mark.
- A budget that the guest wrote is kept by the server: one portion of each dish that fits, in the AI's order, then as many more as fit. A dish counts with its cheapest required choice.
- It never says that a dish is safe for an allergy. Once a guest names an allergy or an ingredient to avoid, the page shows none of the AI's own words, only the dishes and a note to ask the staff. This stays on for the whole chat: the phone sends the guest's sentence back each time (`allergy`). In other chats, sentences that sound like such a promise are removed.
- To limit the cost: 300 characters per message, the last 6 messages, answers of 900 tokens and 8 dishes at most, 10 requests per guest in 10 minutes, 30 per table visit, 100 in 24 hours for the restaurant (Groq's own limit without a paid plan), 3 at once, 15 seconds each. Failed requests count too, except when Groq asks to wait (`bot_busy`).
- The whole menu is sent with each question: the first 60 characters of a description, and the choices of required options only. Without a paid plan Groq allows about 5 questions a minute with the 12 demo dishes and 2 with 60 dishes. Above about 130 dishes no question fits. `reset-demo` does not reset the 24 hours.
- The AI is asked outside the database transaction, so orders never wait for it.
- The chat is kept on the phone (`rb_chat`) and starts again with a new visit.
- Suggestions show the dish photos. "Add all to cart" leaves out dishes where the guest has to choose something first. After an answer there are quick replies such as "Make it cheaper"; each one counts as a question.
- The buddy is Marlo, the steam that rises from a brass bowl. It is drawn in `web/public/bot/` as five SVG layers: back of the bowl, steam, eyes, mouth and bowl.
- Error codes: `bot_off`, `bot_busy`, `bot_too_fast`, `bot_limit`, `bot_failed`

## Revenue calculator (owner panel)
From real orders:
- **Received:** all payments made
- **Pending:** bills of open tables minus what they have paid
- **Discounts given**
- **GST in these bills**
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
CREATE TABLE tables (
  id INTEGER PRIMARY KEY,
  label TEXT NOT NULL,
  reopen_at TEXT -- set when the bill is paid
);
CREATE TABLE floor (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  style TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  fixtures TEXT NOT NULL DEFAULT '[]',
  version INTEGER NOT NULL DEFAULT 1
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
  closed_at TEXT,
  terms TEXT, -- discounts and GST as JSON, fixed by the first payment
  people INTEGER -- how many share the bill, until the first payment
);
CREATE UNIQUE INDEX one_open_session ON sessions(table_id) WHERE closed_at IS NULL;
CREATE TABLE guests (
  id TEXT PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  device_id TEXT NOT NULL,
  name TEXT NOT NULL,
  card_id TEXT,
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
  active INTEGER NOT NULL DEFAULT 1,
  recommended INTEGER NOT NULL DEFAULT 0,
  special INTEGER NOT NULL DEFAULT 0,
  special_paise INTEGER,
  removed INTEGER NOT NULL DEFAULT 0 -- off the menu and gone from the owner's list; kept because bills refer to it
);
CREATE TABLE offers (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  percent INTEGER, -- NULL: only shown as text
  category TEXT, -- NULL: every dish
  min_paise INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  guest_id TEXT NOT NULL REFERENCES guests(id),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','cooking','ready','served')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  held INTEGER NOT NULL DEFAULT 0, -- a big order that staff have not accepted yet
  cancel_reason TEXT, -- set: the order is cancelled
  key TEXT -- made by the phone for each cart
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
CREATE TABLE cards (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE stamps (
  card_id TEXT NOT NULL REFERENCES cards(id),
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  guest_id TEXT UNIQUE REFERENCES guests(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (card_id, session_id)
);
CREATE TABLE rewards (
  session_id INTEGER PRIMARY KEY REFERENCES sessions(id),
  card_id TEXT NOT NULL REFERENCES cards(id),
  percent INTEGER NOT NULL,
  stamps INTEGER NOT NULL DEFAULT 8 -- what it cost
);
CREATE TABLE categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  image TEXT NOT NULL DEFAULT ''
);
CREATE TABLE pictures (
  id TEXT PRIMARY KEY,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE scans (
  id INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE suggestions ( -- one row for each question to the menu helper
  id INTEGER PRIMARY KEY,
  guest_id TEXT REFERENCES guests(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```
`order_items.price_paise` is the price of one portion with its extras already added.

At start the server adds any column of `schema.sql` that an older database does not have yet.

## API
Errors always look like `{"error": "message a person can read", "code": "short_code"}`.

### Before joining
| Call | Send | Get back |
|---|---|---|
| `GET /api/tables/{id}/public` | | `{"restaurant","table","open","opens_in":seconds or null,"wifi":{"name","password"} or null,"location_check":true}` |
| `GET /api/menu` | | `{"restaurant","items":[Item],"categories":[Category],"popular":[dish ids],"offers":[Offer],"gst":{"mode","percent"},"bot":true}` |
| `GET /api/pictures/{id}` | the id without `u-` | the owner's photo, JPG |
| `GET /api/pictures/{id}/{side}.webp` | `side` is 400 or 800 | a smaller copy of the photo |
| `POST /api/tables/{id}/join` | `{"device_id"}`, plus `"name"` to set or change it, plus `"lat","lng","accuracy"` when `location_check` is true | `{"guest_id"}` |

### Customer
After joining, send the header `X-Guest: <guest_id>`.

| Call | Send | Get back |
|---|---|---|
| `GET /api/me` | | `Me` |
| `POST /api/orders` | `{"items":[OrderLine]}`, plus `"confirmed":true` after `confirm_big`, and `"key"` to make a repeat safe | `{"order_id","waiting":false}` |
| `POST /api/call` | | `{"ok":true}` |
| `POST /api/suggest` | `{"messages":[{"role":"guest","text":"Dinner for 4"}],"veg":false,"allergy":""}`. `veg` and `allergy` come from the last answer. An answer of the bot goes back as `"role":"bot"` with its `items` | `{"message","items":[{"id","qty","reason"}],"veg","budget_paise","allergy"}` |
| `POST /api/spin` | | `{"percent":10}` |
| `GET /api/bill?n=3` | | `Bill` |
| `POST /api/split` | `{"n":3}`, for every phone of the table | `{"ok":true}` |
| `POST /api/pay` | `{"n":3,"method":"upi_demo"}`, plus `"amount_paise"` and `"share_no"` to refuse a bill that has changed | `Bill` |
| `POST /api/card` | `{"card":id or null}`: uses this card for the visit, or starts one | `Card` |
| `POST /api/card/reward` | | `Card`, and the reward is on the bill |
| `GET /api/cards/{id}` | no header needed | `Card` |
| `GET /api/cards/{id}/qr.png`, `GET /api/cards/{id}/wallet.pkpass` | no header needed | PNG image, Apple Wallet file |

### Staff
Send the header `X-Pin: <pin>`. The PIN comes from the `STAFF_PIN` environment variable.

| Call | Send | Get back |
|---|---|---|
| `GET /api/kitchen` | | `{"orders":[KitchenOrder],"calls":[{"id","table"}],"turnaround_min","now"}` |
| `PATCH /api/orders/{id}` | `{"status":"cooking"}`, which accepts a `new` or `waiting` order | `{"ok":true}` |
| `POST /api/orders/{id}/cancel` | `{"reason":"..."}`, which the guest reads | `{"ok":true}` |
| `POST /api/orders/{id}/back` | | `{"ok":true}`, one status back, not once the bill is being paid |
| `POST /api/calls/{id}/done` | | `{"ok":true}` |
| `GET /api/tables` | | `[{"id","label","open"}]` |
| `GET /api/visits` | | `[{"table_id","guests":["Asha"],"orders":[an order of Me plus "created_at"],"total_paise","paid_paise"}]`, open tables only |
| `POST /api/tables/{id}/open` | | `{"ok":true}` |
| `POST /api/tables/{id}/close` | | `{"ok":true}`, also stops the countdown. `table_busy` once it has ordered |
| `GET /api/tables/{id}/qr.png`, with `?pay=1` for the payment | public, no PIN | PNG image |
| `GET /api/floor` | | `Floor` |
| `PUT /api/floor` | `Floor`; a new table has `"id":null`, a table that is left out is removed | `Floor` |
| `POST /api/menu/scan` | the JPG itself as the body (3 MB at most) | `{"items":[Item without id],"offers":[Offer without id]}`, a draft, nothing published |
| `GET /api/menu/all` | | `{"items":[Item plus "active"],"categories":[Category]}`, also the dishes guests cannot see |
| `POST /api/menu` | `Item` without `id` | the new dish |
| `POST /api/categories`, `PUT /api/categories/{id}` | `{"name","image"}` | all categories, or `same_name` |
| `DELETE /api/categories/{id}` | | all categories, or `category_used` |
| `POST /api/pictures` | the JPG itself as the body | `{"image":"u-..."}`, for a dish or a category |
| `POST /api/menu/publish` | `{"items":[...],"offers":[...]}` | `{"count":18}`, replaces the active menu and adds the offers |
| `GET /api/offers`, `POST /api/offers` | `Offer` without `id` | all offers, or the new one |
| `PUT /api/offers/{id}`, `DELETE /api/offers/{id}` | `Offer` | `Offer`, or `{"ok":true}` |
| `PATCH /api/menu/{id}` | any of `name`, `description`, `category`, `is_veg`, `image`, `price_paise`, `stock`, `active`, `options`, `recommended`, `special`, `special_paise` | `Item` plus `active` |
| `DELETE /api/menu/off` | | `{"count":3}`, removes every dish that is off the menu from the owner's list for good. Old bills keep them |
| `GET /api/settings`, `PATCH /api/settings` | settings fields | settings |
| `GET /api/revenue` | | `Revenue` |
| `POST /api/reset-demo` | | clears sessions, orders, spins and payments, keeps the menu |

### Shapes
```json
{
  "Item": {"id":1,"name":"Paneer Tikka","description":"Grilled paneer with spices","category":"Starters","price_paise":22000,"is_veg":true,"image":"paneer","stock":20,"options":[],"recommended":true,"special":false,"special_paise":null},
  "Category": {"id":1,"name":"Starters","image":""},
  "Offer": {"id":1,"title":"Drinks deal","detail":"","percent":20,"category":"Drinks","min_paise":0,"active":true},
  "OrderLine": {"menu_item_id":1,"qty":2,"choices":[{"group":"Size","choice":"Full"}],"note":"no onion"},
  "Me": {"restaurant":"The Bestro Cafe","table":"Table 3","name":"Asha","open":true,"guests":["Asha","Ravi"],"number":1,"people":2,"paid":[],"spun":false,"reward_percent":10,"reward_name":"Wheel discount","loyalty_percent":20,"loyalty":{"title":"Loyalty card","needed":8,"ground":"#134e4a","foil":"#fb923c","shape":"star"},"card":null,"review_url":"https://...","orders":[{"id":5,"by":"Asha","status":"cooking","reason":null,"items":[{"name":"Paneer Tikka","qty":2,"choices":["Full"],"note":"no onion"}]}]},
  "Card": {"id":"secret","number":12,"name":"Asha","restaurant":"The Bestro Cafe","stamps":5,"needed":8,"full":false,"percent":20,"wallet":false},
  "Bill": {"items":[{"name":"Paneer Tikka","choices":["Full"],"qty":2,"amount_paise":68000}],"subtotal_paise":68000,"discount_paise":6800,"discounts":[{"name":"Wheel discount","amount_paise":6800}],"gst":{"mode":"off","percent":5,"amount_paise":0},"total_paise":61200,"n":3,"locked":false,"shares":[{"no":1,"amount_paise":20400,"paid":false}],"can_pay":true,"closed":false},
  "KitchenOrder": {"id":5,"table":"Table 3","by":"Asha","status":"new","created_at":"...","items":[{"name":"Paneer Tikka","qty":2,"choices":["Full"],"note":"no onion"}]},
  "Floor": {"version":1,"style":"wood","width":1200,"height":800,"tables":[{"id":1,"label":"Table 1","x":140,"y":160,"seats":2,"shape":"round","seating":"chairs","angle":90,"open":false}],"fixtures":[{"kind":"door","x":200,"y":808,"w":120,"h":15,"angle":180}]},
  "Revenue": {"received_paise":61200,"pending_paise":0,"discount_paise":6800,"gst_paise":0,"tables_served":1,"average_paise":61200,"by_dish":[{"name":"Paneer Tikka","qty":2,"amount_paise":68000}],"low_stock":[{"name":"Dal Makhani","stock":2}],"loyalty":{"cards":4,"stamps":9,"rewards":1}}
}
```
`is_veg` is `null` when unknown, and then no veg or non-veg mark is shown.

### Error codes the customer page must handle
`table_closed`, `location_needed`, `outside`, `out_of_stock`, `bad_choice`, `already_spun`, `not_served`, `bill_locked`, `bill_changed`, `bad_guest`, `too_many`, `too_fast`, `confirm_big`, `share_paid`, `table_full`, `too_many_requests`, `bad_card`, `card_not_full`, `reward_used`, `loyalty_off`, `bot_off`, `bot_busy`, `bot_too_fast`, `bot_limit`, `bot_failed`

## Floor plan
- The Tables tab shows a floor plan or buttons. The choice is kept on that device.
- The plan is a drawing in centimetres. `x`, `y` is the middle of a thing and `angle` is a multiple of 45.
- Tables have 2, 4, 6 or 8 seats, are round, square or long, and have chairs or booth sofas. An open table is filled, says "Open" and has its chairs pulled out.
- Once a table has ordered, it shows the status that needs attention first: Accept, Ready, New, Cooking, Served. The table has the colour of that status. Tapping it shows every order with its status, dishes, notes and the bill so far, kept up to date.
- Fixtures: wall, door, window, counter, kitchen, washroom, plant. Doors and windows jump into the closest outer wall.
- Edits stay on the device until "Save layout". If somebody else saved meanwhile, the save is refused.
- An open table can be moved and changed but not removed. The number of a removed table is never used again, so an old QR code cannot open another table.

## Location check
- It keeps people outside the restaurant from ordering. It is off until the owner saves the location, and the owner can switch it off.
- The menu, Wi-Fi label and other games work without it. Ordering, calling a waiter, orders, bill and wheel need it once per visit.
- The owner presses "Use my current location" on a phone at the venue. Radius starts at 200 m.
- Allow the join when `distance - min(accuracy, 100) <= radius_m`.
- If location is refused, unavailable or outside, the phone cannot order. It explains why, and staff can order from their own phone with the same QR.
- Phones allow location only on an `https` link or `localhost`.
- Location can be faked and is weak indoors. Since a paid table opens again by itself, somebody with an old link could order from home while the check is off. Switch it on, or close the tables after the last guests.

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
10. A spin or offer lowers the prices on the menu, and the bill shows the same amounts
11. An order of 15 portions asks the guest twice, then waits for the kitchen
12. Cancelling an order in the kitchen shows an alert with the reason on the guest's phone
13. With GST added at 5%, a 100 rupee bill becomes 105 rupees
14. An order without an answer for 3 minutes rings on the kitchen screen
15. Two phones split a bill: each pays its own share, and the table counts down from 2 minutes and opens again
16. Closing the page and opening `/order/` shows the same table and tab
17. The menu helper suggests only veg dishes for "veg dinner for 2", and ordering works while it thinks
