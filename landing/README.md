# Dineflows landing page

Two pages about Dineflows, apart from the app in `web/`: `index.html`, and `team.html` about the two makers. They build to `dist/`, each with its fonts, styles and scripts inside, next to a `photos` folder. **Upload the whole `dist/` folder.** Any plain host can serve it.

You need Node.js 22.23.4 or newer.

| Do this | Command, in `landing/` |
|---|---|
| Install | `npm ci` |
| Work on it | `npm run dev` |
| Build it | `npm run build` |
| Test it | `npm test` |

## Put it online
The page belongs at https://projects.shahidmalek.com/dineflows/, on Cloudflare. Sign in once with `npx wrangler@4 login`, then:

```bash
npm run deploy
```

It tests, builds and uploads. `wrangler.jsonc` takes only the path `/dineflows`, so other projects on the same address are left alone. `_headers` holds the security rules. The picture that LinkedIn and WhatsApp show is `public/preview.jpg`.

## Put in your résumé
Open `src/team.js` and put the address between the quotes, starting with `https://`. Until then the button has a "Soon" badge and cannot be clicked. The words of the team page are in the same file.

## Where things are
| File | What |
|---|---|
| `src/team.js` | The two makers: links, what they built, other projects |
| `src/TeamPage.jsx`, `team.html` | The team page |
| `src/Marlo.jsx` | Marlo and the list of faces that Marlo makes |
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
