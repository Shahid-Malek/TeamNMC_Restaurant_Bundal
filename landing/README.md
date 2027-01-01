# Dineflows landing page

One page about Dineflows, apart from the app in `web/`. It builds to a single `dist/index.html` with the fonts, styles, scripts and drawings inside, so any plain host can serve it.

You need Node.js 22.23.4 or newer.

| Do this | Command, in `landing/` |
|---|---|
| Install | `npm ci` |
| Work on it | `npm run dev` |
| Build it | `npm run build` |
| Test it | `npm test` |

## Put in your links
Open `src/team.js` and put the LinkedIn and résumé addresses between the quotes, starting with `https://`. Until then those buttons say "soon" and cannot be clicked.

## Where things are
| File | What |
|---|---|
| `src/team.js` | The two makers and their links |
| `src/features.js` | The words of the eight features. Every statement comes from the README or `SPEC.md` of the project |
| `src/scenes.jsx`, `src/art.jsx`, `src/steam.js` | The pictures, all drawn in code |
| `src/Hero.jsx` | The three scenes, the misty wipe and the thumbnails |
| `src/index.css` | Colours, type and motion |
| `src/components/ui/` | shadcn/ui components |

- React is only in this folder. The app does not use it.
- Marlo and the ₹ sign come from `web/public/`, so keep both folders side by side when you build.
- For a screen recording, open the page with `?rec` for a bigger cursor.
- The design and its reasons: `docs/superpowers/specs/2027-01-01-landing-page-design.md`
