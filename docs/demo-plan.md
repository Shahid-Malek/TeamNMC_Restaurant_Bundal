# Demo plan

One laptop runs the app. A Cloudflare tunnel called `bundals` connects it to https://bundals.shahidmalek.com, so any phone can open it on its own mobile data. The link never changes, so the QR codes can be printed.

## Once, the day before
1. Put `CHATBOT_API_KEY` in `.env`. Use a key from a **different Groq account** than `GROQ_API_KEY`: Groq counts its limits per organisation, so a menu scan would use up Marlo's minute. Without this key Marlo is hidden.
2. The tunnel is set up on this laptop only: its settings and secret files are in `~/.cloudflared`. Never share those or put them on GitHub. `PUBLIC_URL` in `.env` is `https://bundals.shahidmalek.com`.
3. Owner panel, Settings: put in the real Google review link (it is only `https://www.google.com/maps` now), the Wi-Fi name and password, and GST.
4. Do the whole run below once with two real phones on mobile data.

## 30 minutes before
1. Plug the laptop in and stop it from sleeping. Have a phone hotspot ready in case the Wi-Fi is bad.
2. Copy `backend/data.db` to a safe place while the app is stopped.
3. Start the app: `backend/.venv/bin/python -m uvicorn app:app --app-dir backend --port 8000`
4. Start the tunnel in a second window and leave both open: `cloudflared tunnel --config ~/.cloudflared/bundals.yml run`
5. Open https://bundals.shahidmalek.com/owner/ to check the link.
6. Owner panel, Settings, **Delete all visits**. This also closes every table and does not refill the stock. Then set the stock and open the tables you need.
7. Scan one QR code with a phone and ask Marlo one question.

## The demo, about 7 minutes
| Screen | Show | Say |
|---|---|---|
| Laptop, `/owner/` | Menu tab, **Scan a menu photo**, choose the menu picture | "A restaurant starts with a photo of its paper menu." It takes about 5 seconds |
| Laptop | Check the draft, **Add many dish photos**, choose all photos | Photos find their dish by file name. It asks you to check Margarita: rename it to Margherita Pizza and mark it Veg |
| Laptop | **Publish**, then Tables: the floor plan and the QR code of table 3 | "That was the whole setup." |
| Phone 1 | Scan the QR code. The menu opens, no app and no login | Show search, the veg filter and dark mode |
| Phone 1 | Marlo: **Dinner for 4, veg and non-veg**, then **Add all to cart**, **View cart**, send | Names and prices come from the menu, never from the AI |
| Phone 2 | Scan the same code and order a drink | One table, one bill |
| Tablet or second window, `/kitchen/` | Accept, cooking, ready, served | Phone 1 changes with every tap |
| Phone 1 | Games tab: spin the wheel | The discount is on the bill |
| Both phones | Bill, split in two, each pays its share | The payment is a demo, no real money |
| Laptop | Revenue tab. The table counts down 2 minutes and opens again | |

Wait a minute between the scan and a second scan. Ask Marlo at most 3 or 4 questions in one minute.

## If something goes wrong
| Problem | Do this |
|---|---|
| The scan fails | The published menu is still there. Say so and go on from the QR code |
| Marlo is busy | Order from the menu, ask again after a minute |
| The tunnel stops | Run the tunnel command again. The link and the QR codes stay the same |
| No internet at all | Everything except the scan and Marlo works on the laptop at `http://localhost:8000/order/?t=3` |

Record the whole run on video beforehand, as the last backup.

## After the demo
Press Ctrl+C in the tunnel window. While it runs, anybody can open the app and the PIN screen of the owner page.

## Later: real hosting
Measured on 1 January 2027 on an Apple M2 with the real menu (17 dishes, 51 photos). Each simulated guest asked for news every 2 seconds, like the order page, and about a quarter of them ordered. The slow run used only the efficiency cores, as a stand-in for a small server. It is an estimate, not a test on the real host.

| Guests at once | Normal: CPU of one core, 95% of answers within | Slow cores: CPU of one core, 95% of answers within | Most memory |
|---|---|---|---|
| 10 | 5%, 6 ms | 11%, 12 ms | 71 MB |
| 50 | 21%, 12 ms | 50%, 83 ms | 77 MB |
| 100 | 28%, 7 ms | 92%, 776 ms | 80 MB |
| 200 | 39%, 11 ms | not tested | 84 MB |

- Memory reached 199 MB when every photo was made smaller at once, so plan for 512 MB.
- One guest uses about 0.2 MB a minute, without photos. The start takes 1.5 seconds on the slow cores.
- **Needed:** 1 shared CPU, 512 MB of memory, 1 GB of disk that survives a restart, and no sleeping.
- **Suggested:** a small Oracle Cloud Always Free server, with a Cloudflare tunnel as on the laptop. Then the code should need no changes, only a service that starts the app and the tunnel.
- On a host without its own disk or behind another proxy, these are needed first: a setting for where the database is, a start file, and trusting the host's proxy so that guests are not all counted as one address.
