Build an AI suggestions bot for guests in our restaurant ordering app, on its own git branch.

A guest writes something like "Suggest dishes for a group of 4 adults, mixed veg and non-veg" and gets a short, sensible set of dishes from our real menu, with quantities and real prices, that they can add to their cart. The bot has an animated character made from my image.

- Repository: https://github.com/Shahid-Malek/TeamNMC_Restaurant_Bundal.git
- Bot image on this laptop: [PASTE THE FULL PATH TO THE IMAGE HERE]

If that path is still a placeholder, ask me for it before you start on the character. Look at the image before you design anything around it.

## Start

1. Clone the repository, or pull the newest `main` if it is already here. Create the branch `ai-suggestions-bot` from `main`. Never commit to `main`.
2. Read `SPEC.md`, `color-palette.md`, `backend/menu_scan.py`, `backend/guard.py`, `web/src/order.js`, `web/src/lib.js` and `web/src/styles.css`. `SPEC.md` says Person B does not edit `backend/` or `web/src/`. We agreed to lift that rule for this feature, on this branch.
3. Set up (Python 3.13 and a current Node):
   ```bash
   cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
   cd ../web && npm install && npx astro build
   ```
4. Copy `.env.example` to `.env`. I will fill in `STAFF_PIN` and the API key myself. Do not ask me to paste a key in chat, and never print, log or commit one.
5. Run the existing tests before changing anything. All 207 should pass:
   ```bash
   cd backend && .venv/bin/python -m pytest -q -p no:cacheprovider
   ```
6. Show me a short plan, then build it.

The backend is FastAPI with SQLite and serves the built site from `web/dist`. The pages are Astro, Tailwind 4 and plain JavaScript. Do not add a framework, an AI SDK or an animation library.

## API key

- Give the bot its own setting, `CHATBOT_API_KEY`, for a Groq key (https://console.groq.com/keys), and an optional `CHATBOT_MODEL` that defaults to `GROQ_MODEL`. This keeps the bot's usage apart from the owner's menu scan. Add both to `backend/config.py`, and to `.env.example` with empty values, because that file is public.
- The key stays on the server. The browser only talks to our own API.
- Call Groq the way `ask()` in `backend/menu_scan.py` does, with `urllib`. Check Groq's current documentation for the model name and JSON output.
- Without a key the bot is hidden and the rest of the app works as before.

## How it should behave

- Open the chat with a short greeting and a few tappable examples, such as "Dinner for 4, veg and non-veg", "Something light" and "Under ₹500 for 2". Typing is always possible.
- It understands group size, adults and children, veg, non-veg or mixed, budget, spice and what people feel like. If something important is missing, it makes a sensible assumption and says so, or asks one short question.
- For a mixed group it covers both sides, so vegetarians get a full meal and not only a side dish. It balances starters, mains, breads or rice, and drinks.
- Follow-ups such as "less spicy" or "cheaper" work. Keep the recent messages on the phone and send only the last few.
- Each suggested dish shows its name, veg or non-veg mark, quantity, price and a reason of a few words, with a button to add it. A dish with required options, such as Half or Full, opens the existing dish sheet so the guest chooses. Show an estimated total.
- The bot never sends an order. The guest reviews the cart and sends it as usual.
- It answers in the guest's language where it can, and politely declines questions that are not about the food here.
- It never promises that a dish is safe for an allergy or free of an ingredient. It tells the guest to ask the staff.
- While it thinks, show that. If the AI fails, say so plainly, keep what the guest typed and offer "Try again".

## Server rules

- Add one route, `POST /api/suggest`, for guests who have joined a table (`X-Guest` header) while that table is open.
- Send the AI only the guest's messages and the menu: id, name, description, category, price, veg flag, options, and the recommended, popular and special marks. Never send guest names, table, location or device ids.
- Treat both the guest's text and the AI's answer as untrusted. The AI returns JSON with dish ids, quantities, short reasons and a short message. The server drops unknown, inactive and sold-out dishes, limits quantities to the stock, and shortens long text. Names and prices always come from our database, never from the AI.
- Enforce diet in code as well as in the prompt. A vegetarian request must never return a dish whose `is_veg` is false or null.
- **Do not call the AI inside `transaction()`.** It holds the database's write lock, so one slow answer would freeze ordering for the whole restaurant. Read the menu, close the transaction, then call the AI.
- Use a timeout of about 15 seconds and allow only a few AI calls at once. Refuse the next one with a clear message.
- Limit cost: messages of 300 characters at most, a small answer limit, about 10 requests per guest in 10 minutes, and a daily limit for the restaurant. Store the counts in the database, as `scans` does, so a restart does not reset them.
- Errors use `ApiError`, which gives `{"error", "code"}`.

## The character

- Work from my image and keep it recognisable. Do not redraw it as something else or replace it with generated art.
- Save web copies in `web/public/bot/`, as WebP with a transparent background if the image allows it, under about 150 KB in total. Do not change my original.
- If the image separates cleanly into parts, such as head, eyes and arms, cut it into layers and animate those. If it does not, animate the whole image and add small effects around it. Tell me which one you did.
- Give it clear states: a calm idle movement with an occasional blink or tilt, a small greeting when the chat opens, thinking while it waits, talking when the answer arrives, and a short happy reaction when a dish goes into the cart.
- Use CSS animation of `transform` and `opacity` only, so it stays smooth on cheap phones. Respect `prefers-reduced-motion`.
- On the menu it is a round button above the bottom bar. It must not cover the cart button, dish prices or the bottom tabs, including on a 320 px wide phone. Chat opens in a sheet with a larger version of the character at the top.

## Things in this code that will catch you out

- `order.js` fetches every 2 seconds and rebuilds everything inside `#app` when something has changed. Put the floating character and the chat outside `#app`, or its animation restarts and typed text disappears.
- Build elements with `h()` from `lib.js`, which inserts text safely. Never use `innerHTML` with AI or guest text.
- Reuse `openDialog`, `once`, `toast`, `openDish`, `addToCart`, `priceNow` and `asDiner`. `asDiner` asks for the location when the restaurant requires it.
- The site's security policy blocks inline scripts and anything loaded from other websites.
- Write animations with separate properties (`animation-name`, `animation-duration` and so on) if you use `animation-timeline`. The build merges the short form into CSS that browsers ignore.
- `db.py` splits `schema.sql` at every semicolon, so do not put one in a comment. New columns need a default or must allow NULL. Do not add an index on a new column of an existing table.
- `test_every_staff_route_needs_the_pin` lists the public routes. Add the new one there.
- `/api/reset-demo` deletes visits in an order that respects foreign keys. Include any new table that refers to guests or sessions.
- Follow the existing design: forest green, copper and ivory, Rozha One for titles and Anek Latin for text. Never mention a discount or reward next to the Google review button.
- Keep the code small and the comments in plain English, like the rest of the project.

## Before you say it is done

- Write tests with a fake AI answer, as `backend/test_menu.py` does. Tests must never call the real AI. Cover: a normal answer, an invented dish id, a sold-out dish, a non-veg or unmarked dish in a vegetarian request, broken JSON, a timeout, no key, the limits, a closed table, and a guest message that tries to change the bot's instructions.
- Run the full test suite and build the site.
- Open it in a browser at 320 px and 375 px wide and on a desktop. Try the example at the top of this prompt, a follow-up, adding a dish with sizes, and a failed answer. Check that ordering from another phone still works while the AI is answering.
- With the real key, try at least 8 different requests, including one in Hindi, one vegetarian, one with a budget and one about an allergy. Report honestly what was good and what was not.
- Update `SPEC.md`: the feature list (it now says "AI food suggestions" is not included), the API table, the limits, the error codes and the file ownership rule.
- Check that no key, `.env` or `.db` file is in the commit. Commit on `ai-suggestions-bot`, push that branch and open a pull request to `main`. Do not merge it.

Finish with a short summary: what works, what you tested, what you could not test, and what I need to do.
