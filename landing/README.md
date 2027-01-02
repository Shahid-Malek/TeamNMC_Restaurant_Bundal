# Dineflows landing page

One page about Dineflows, apart from the app in `web/`. It builds to `dist/`: one `index.html` with the fonts, styles and scripts inside, and a `photos` folder. **Upload the whole `dist/` folder.** Any plain host can serve it.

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
| `src/Meal.jsx`, `src/stages.jsx` | The eight pages that lock, and what each one shows |
| `src/pages.js` | One push of the wheel is one page. `PULL` and `MOMENT` set how quick |
| `public/photos/` | Photos and real screens of the app |
| `src/art.jsx` | The pictures of the detail pages: photos with real screens on them |
| `src/Hero.jsx` | The three photos, the misty wipe and the thumbnails |
| `src/index.css` | Colours, type and motion |
| `src/components/ui/` | shadcn/ui components |

- React is only in this folder. The app does not use it.
- Marlo and the ₹ sign come from `web/public/`, so keep both folders side by side when you build.
- For a screen recording, open the page with `?rec` for a bigger cursor.
- The design and its reasons: `docs/superpowers/specs/2027-01-01-landing-page-design.md`

## Photos
All from Unsplash, free to use also for a business and without naming the source ([licence](https://unsplash.com/license)). `-s` files are for phones, `-t` files for the round thumbnails. No photo shows a person: only dishes, tables and kitchens.

| File | Photo |
|---|---|
| `spread` | https://unsplash.com/photos/gNgQzetQsmw |
| `samosa` (wide file mirrored) | https://unsplash.com/photos/ACVu-cqSmw4 |
| `wok` (brighter, mirrored, people cut off) | https://unsplash.com/photos/bbnuPWvdONg |
| `paper` (people cut off) | https://unsplash.com/photos/aVCyDXjU5rs |
| `thali` | https://unsplash.com/photos/wClFKcjhNcI |
| `dal` | https://unsplash.com/photos/bSnw2hGdmHo |
| `table` | https://unsplash.com/photos/CbrrI9_6czY |
| `tikka` | https://unsplash.com/photos/WmKXu-bzygo |
| `fire` | https://unsplash.com/photos/F8xZFOXw0m4 |
| `dinner` | https://unsplash.com/photos/YNMLJcE9sdk |
| `sweets` (people cut off) | https://unsplash.com/photos/Fgr1G8tEhoI |
| dishes inside `app-*` | https://unsplash.com/photos/jf7n1gidZ0Q and https://unsplash.com/photos/Kv-3EtUcUC4 |

The `app-*` files are screens of the real app with made-up orders. Take them again when the app looks different.
