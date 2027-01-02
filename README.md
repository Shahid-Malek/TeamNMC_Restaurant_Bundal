<div align="center">

# 🍽️ Dineflows

**Turn a photo of a paper menu into a live table-ordering website.**

Guests scan a QR code, order from their own phones, play a game while they wait and split the bill.<br>
The kitchen and the owner see everything as it happens. No app to install and no login for guests.

![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)
![Astro](https://img.shields.io/badge/Astro_7-BC52EE?logo=astro&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?logo=tailwindcss&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)

Built by **Team NMC**. Third place at the Bundals hackathon, as "Restaurant Bundal".

[Features](#-features) · [Tech stack](#-tech-stack) · [How it works](#-how-it-works) · [Quick start](#-quick-start) · [Settings](#-settings) · [API](#-api) · [Tests](#-tests)

</div>

## 📸 Screenshots

| Menu on the guest's phone | Choosing a dish |
|:---:|:---:|
| <img src="docs/screenshots/menu.webp" width="270" alt="Guest menu for table 3 with search, categories, and veg and price filters"> | <img src="docs/screenshots/dish.webp" width="270" alt="Paneer Tikka with size, spice, extras and a note for the kitchen"> |

**Kitchen screen:** orders move from New to Cooking to Ready.

<img src="docs/screenshots/kitchen.webp" alt="Kitchen screen with order tickets in three columns: New, Cooking and Ready">

**Owner's floor plan:** each table has the colour of its order's status.

<img src="docs/screenshots/floor.webp" alt="Floor plan with six tables, some open and some with a new or ready order">

## ✨ Features

### For guests
- **Scan and order.** The QR code of an open table opens its menu straight away.
- **Find a dish.** Search, veg and non-veg filters, price filters, Popular and Recommended marks.
- **Make it yours.** Size, spice, extras and a note for the kitchen, with a live price.
- **Marlo, the AI menu helper.** An animated buddy that suggests dishes for a wish such as "Dinner for 4, veg and non-veg". It understands budgets and diets, and answers in the guest's language.
- **Follow the order** live, or call a waiter with one tap.
- **Play while waiting.** Tic-tac-toe, snake, a reaction game, and a wheel that can win up to 10% off.
- **Split the bill.** Everybody can pay their own share on their own phone.
- **Loyalty card.** One stamp for each paid visit. It also works with Apple Wallet.
- **Small comforts.** Wi-Fi details after the scan, dark mode, and a page that reopens where it was.

### For the kitchen
- **Three columns:** New, Cooking and Ready, with an undo button.
- **"Still to cook"** adds up the dishes of all tables.
- **Alerts** with a chime for orders that nobody has answered, and a warning for late ones.
- **Reject or cancel** an order with a reason that the guest can read.
- **Sold out?** Mark a dish and guests can no longer order it.

### For the owner
- **Menu from a photo.** AI reads dishes, prices, sizes and offers into a draft. The owner checks it before it is published.
- **Many photos at once.** Each photo finds its dish by file name, even with a small typo.
- **Floor plan editor** with live table status, and a QR code for each table.
- **Offers, today's special, stock and GST** (off, included or added).
- **Revenue in INR:** received, pending, average bill, sales by dish and low stock.
- **Location check** so that only people at the restaurant can order.
- **Loyalty card design:** name, colours, stamp shape and number of visits.

> [!NOTE]
> Payments are simulated. The payment screen says "Demo payment, no money moves".

## 🛠 Tech stack

| Part | Technology | What it does here |
|---|---|---|
| **Backend** | [Python](https://www.python.org/), [FastAPI](https://fastapi.tiangolo.com/) | The API, and serving the finished website |
| | [Uvicorn](https://github.com/Kludex/uvicorn) | Runs the app as one server process |
| | [Pydantic](https://docs.pydantic.dev/) | Checks everything that phones and tablets send |
| | [Pillow](https://python-pillow.org/) | Makes small WebP copies of dish photos for phones |
| **Database** | [SQLite](https://www.sqlite.org/) | One file, 20 tables, no separate database server and no ORM |
| **Frontend** | [Astro 7](https://astro.build/) | Builds the four pages into static files |
| | [Tailwind CSS 4](https://tailwindcss.com/) | Styling, with all colours as tokens in `theme.css` |
| | Plain JavaScript | All behaviour, without React or another UI framework |
| | HTML, CSS and JavaScript | The four games and the review page, one file each |
| **AI** | [Groq](https://groq.com/), Qwen model | Reads menu photos and powers the menu helper |
| | [Google Gemini](https://ai.google.dev/) | Backup for the menu photo when Groq fails |
| **QR codes** | [Segno](https://segno.readthedocs.io/) | Codes for tables, payments and loyalty cards |
| **Wallet** | Apple Wallet passes, OpenSSL | Signed loyalty cards for iPhone (optional) |
| **Tests** | [pytest](https://pytest.org/), Node.js test runner | Backend rules and API, and matching photos to dishes |

## 🧭 How it works

```mermaid
flowchart LR
    G["📱 Guest phone<br/>/order/"]
    K["👩‍🍳 Kitchen screen<br/>/kitchen/"]
    O["🧑‍💼 Owner panel<br/>/owner/"]
    subgraph S["One server process"]
        F["FastAPI<br/>API and built website"]
        R["Rules<br/>prices, stock, limits"]
        D[("SQLite<br/>data.db")]
        F --> R --> D
    end
    Q["Groq"]
    M["Gemini<br/>(backup for scans)"]
    G <-->|every 2 seconds| F
    K <-->|every 2 seconds| F
    O <-->|every 2 seconds| F
    F -->|menu scan, menu helper| Q
    F -.->|only if Groq fails| M
```

### From order to payment

```mermaid
flowchart LR
    A[Scan QR] --> B[New]
    A -->|big order| W[Waiting for staff]
    W -->|accepted| C
    B --> C[Cooking] --> D[Ready] --> E[Served] --> P[Bill paid]
    P -->|2 minutes| N[Table opens again]
```

### Design decisions
- **The server decides about money.** It works out every price, discount and share from the database, and picks the wheel result. A price from a browser is never trusted.
- **Money is whole paise.** There are no rounding surprises: ₹1000 split by 3 is ₹333.34, ₹333.33 and ₹333.33.
- **AI never has the last word.** A menu scan is only a draft. The menu helper picks dish ids, and names and prices come from the restaurant's own menu. It cannot place an order.
- **Polling, not websockets.** Pages ask for news every 2 seconds. That is simple and it recovers by itself after a bad connection.
- **Every request is one transaction.** Two phones cannot buy the last portion or pay the same share twice.

### Security
- Staff routes need a PIN. After 10 wrong PINs in a minute, that address has to wait for the next minute.
- Limits on requests, request size and orders per table.
- A strict Content Security Policy: outside the single-file games and review page, no inline scripts run.
- AI keys stay on the server, in `.env`, which git ignores.

## 🚀 Quick start

You need **Python 3** (tested with 3.13), **Node.js 22.23.4 or newer** and Git. AI keys are optional.

**1. Get the code**

```bash
git clone https://github.com/Shahid-Malek/Dineflows.git
cd Dineflows
```

**2. Make your settings file**

```bash
cp .env.example .env
```

Open `.env` and set `STAFF_PIN` to a long PIN. The server does not start without one.

**3. Install the backend**

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
```

**4. Build the website**

```bash
cd web
npm ci
npm run build
cd ..
```

**5. Start the app**

```bash
backend/.venv/bin/python -m uvicorn app:app --app-dir backend --port 8000
```

These commands are for macOS and Linux. On Windows, use `backend\.venv\Scripts\python` and `backend\.venv\Scripts\pip`.

The first start creates a demo restaurant with 6 tables and 12 dishes.

| Page | Link | For |
|---|---|---|
| Owner panel | http://localhost:8000/owner/ | Tables, menu, revenue and settings. Asks for the PIN |
| Order page | http://localhost:8000/order/?t=3 | A guest at table 3 |
| Kitchen | http://localhost:8000/kitchen/ | Orders and waiter calls. Asks for the PIN |

**Try it:** log in to the owner panel, open table 3, then open the order page in another window and send an order. It appears on the kitchen screen within about 2 seconds.

### Open it on a phone
A phone cannot open `localhost`. The easiest way is a tunnel, which gives the app an `https` link. For example, with [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) installed:

```bash
cloudflared tunnel --url http://localhost:8000
```

Put the link it shows into `.env` as `PUBLIC_URL` and restart the app, because the QR codes point there. The location check works only over `https` or on `localhost`. While the tunnel runs, anybody with the link can reach the app.

### Work on the frontend
Keep the backend running on port 8000 and start Astro's development server in a second window:

```bash
cd web
npm run dev
```

It passes calls to `/api` on to the backend.

## 🔧 Settings

All of these are in `.env`. The file [`.env.example`](.env.example) explains each one.

| Name | Needed? | Use |
|---|---|---|
| `STAFF_PIN` | **Yes** | PIN for the kitchen and owner pages |
| `PUBLIC_URL` | For QR codes | The link that guests open. `http://localhost:8000` if empty |
| `GROQ_API_KEY`, `GROQ_MODEL` | For menu scan | Reads menu photos |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional | Backup for the menu scan. Works alone too |
| `CHATBOT_API_KEY`, `CHATBOT_MODEL` | For the menu helper | A Groq key of its own. Without it the helper is hidden |
| `PASS_TYPE_ID`, `APPLE_TEAM_ID` | Optional | Apple Wallet. See [the steps](backend/pass_certs/README.md) |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Optional | Only for the AI comparison script |

Without any AI key, everything except the menu scan and the menu helper still works. The restaurant's name, Wi-Fi, GST, limits, location and review link are in the owner panel under **Settings**.

> [!WARNING]
> Never commit `.env` or the files in `backend/pass_certs/`. This repository is public.

## 🔌 API

There are 48 endpoints under `/api`. These are the main ones:

| Who | Header | Examples |
|---|---|---|
| Anyone | none | `GET /api/menu`, `GET /api/tables/{id}/public`, `POST /api/tables/{id}/join` |
| Guest | `X-Guest` | `POST /api/orders`, `POST /api/suggest`, `POST /api/spin`, `GET /api/bill`, `POST /api/pay` |
| Staff | `X-Pin` | `GET /api/kitchen`, `PATCH /api/orders/{id}`, `POST /api/menu/scan`, `PUT /api/floor`, `GET /api/revenue` |

Errors always have the same form:

```json
{"error": "message a person can read", "code": "short_code"}
```

The full list, with every request, answer and error code, is in [SPEC.md](SPEC.md#api).

## 🧪 Tests

```bash
backend/.venv/bin/python -m pytest -q backend
```

```bash
cd web && npm test
```

There are 323 backend tests and 5 web tests. They need no AI keys and cost nothing to run.

`backend/ai_test/compare.py` compares real AI services on a sample menu. It uses your keys, so it can cost money.

## 📁 Project structure

```text
├── backend/
│   ├── app.py            API routes
│   ├── rules.py          Prices, discounts, GST, stock, limits and location
│   ├── guard.py          Request limits and security headers
│   ├── menu_scan.py      Menu photo to draft, with Groq and Gemini
│   ├── suggest.py        AI menu helper
│   ├── loyalty.py        Stamps, rewards and Apple Wallet
│   ├── db.py, schema.sql Database
│   ├── seed.py           Demo restaurant
│   ├── config.py         Reads .env
│   └── test_*.py         Tests
├── web/
│   ├── src/pages/        Order, kitchen, owner and card pages
│   ├── src/*.js          What the pages do
│   └── public/           Theme, fonts, games, review page and menu helper pictures
├── docs/                 Demo plan, build plans and screenshots
└── SPEC.md               Full specification
```

## 🚧 Good to know
- **One restaurant and one server process.** Request limits are counted in memory, so a second process would count separately.
- **Your data is one file,** `backend/data.db`. Stop the app before you copy it as a backup.
- **Sample dish photos are not in this repository.** Demo dishes appear without a picture until the owner adds photos.
- **Not built yet:** real payments, email receipts, online two-player games and profit figures.

## 📚 More to read
- [SPEC.md](SPEC.md): every rule, the database and the whole API
- [Demo plan](docs/demo-plan.md): how to show the app in 7 minutes
- [Apple Wallet setup](backend/pass_certs/README.md)

## 👥 Team NMC
- [Shahid-Malek](https://github.com/Shahid-Malek)
- [saadshaikhh09](https://github.com/saadshaikhh09)

## 📄 Licence
This project has no licence file yet. The fonts Anek Latin and Rozha One are under the [SIL Open Font License](web/public/fonts/OFL.txt).
