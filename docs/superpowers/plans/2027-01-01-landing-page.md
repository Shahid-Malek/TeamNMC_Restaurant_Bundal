# Landing page implementation plan

**Goal:** Build the page in `docs/superpowers/specs/2027-01-01-landing-page-design.md`.

**Architecture:** React draws the page. One `requestAnimationFrame` loop in the hero moves the wipe and the live scene. CSS does the rest: the rail is a flex column whose sizes change, and scroll effects read one `--y` variable. Cards open with the browser's own view transitions, and the address decides which detail is open.

**Tech stack:** Vite, React, Tailwind 4, shadcn/ui (button, badge, dialog, breadcrumb), lucide icons, Node's test runner.

**Spec:** `docs/superpowers/specs/2027-01-01-landing-page-design.md`

## Files
| File | Job |
|---|---|
| `src/rules.js` | Pure functions: `ease(t)`, `wipeMask(p)`, `nextSlide(i)`, `splitBill(paise, people)`, `rupees(paise)`, `lookAt(closeup, picture)`, `dice(seed)` |
| `src/features.js` | The eight features: words, close-ups, facts |
| `src/team.js` | The two people and their links |
| `src/scenes.jsx` | The three hero scenes |
| `src/art.jsx` | The eight card pictures |
| `src/steam.js` | Draws the steam texture once |
| `src/Hero.jsx`, `src/Meal.jsx`, `src/Cards.jsx`, `src/Detail.jsx`, `src/Split.jsx`, `src/Team.jsx`, `src/Nav.jsx`, `src/Cursor.jsx` | The parts of the page |
| `src/App.jsx` | Puts them together and opens details |
| `src/index.css` | Colours, type and motion |
| `src/*.test.js` | Tests |

## Tasks
- [x] **1. Rules.** Write `src/rules.test.js`, see it fail, write `src/rules.js`, see it pass.
  - `wipeMask(p)` is opaque to `p*135-35`%, 60% at the middle and clear at `p*135`%, from the right.
  - `splitBill(100000, 3)` is `[33334, 33333, 33333]`. The shares always add up.
- [x] **2. Content.** Write `src/content.test.js`, see it fail, write `src/features.js` and `src/team.js`, see it pass.
  - Eight ids, each once. Three close-ups and four facts each, inside the part of the picture that the detail shows.
  - Every link is empty or starts with `https://`.
- [x] **3. Pictures.** Scenes, card pictures and steam. Look at each one in the browser.
- [x] **4. Hero.** Wipe, rail, caption, steam, pause, intro and scroll.
- [x] **5. Cards, details and team.** Flight, close-ups, split, Back button and keyboard.
- [x] **6. Check.** Build, tests, all sizes, "reduce motion", contrast and the Impeccable detector. Fix, then check once more.
