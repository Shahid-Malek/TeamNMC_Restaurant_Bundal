# Dineflows landing page: design

Approved on 1 January 2027. Source: a cinematic travel-site prompt ("Krung Travel"), turned into a page for Dineflows.

## Goal
One page that shows what Dineflows does and who made it. A visitor should think: "One photo, and the whole restaurant runs from it." There is no live demo, so the page never offers one.

## Decisions
- **Place:** `landing/`, apart from the app. It builds to one `index.html` with fonts, styles and scripts inside.
- **Stack:** Vite, React, Tailwind 4 and shadcn/ui. React is only in this folder. The app in `web/` stays without it.
- **Pictures:** every picture is drawn in code. The steam is a texture computed in the browser. Marlo is the drawing from `web/public/bot/`.
- **Look:** peach `#f7d9c6` to `#fdf0e7`, mauve sunset, Urbanist and Gilda Display, as in the prompt. From `theme.css`: terracotta `#C2410C` for the main button, teal `#0F766E` for staff, the status colours, and the eight-pointed jali star.
- **No files from other companies:** the fonts are inside the page.
- **No made-up facts:** no ratings, reviews, prices of Dineflows, bookings or customers.
- **Motion:** never takes over scrolling, stops with "reduce motion", and the moving hero has a pause button.

## The page
1. **Nav.** Logo, "How it works", "Team", and a GitHub pill. Clear over the hero, solid peach after 30% of the screen height.
2. **Hero.** Three scenes, changed by a misty wipe from right to left:

   | # | Title | Scene | Caption | Lit thumbnail |
   |---|---|---|---|---|
   | 1 | FROM PAPER TO PLATE | Riverside city at sunset, a paper menu and a phone on a terrace wall | Meet Dineflows | bottom, menu |
   | 2 | ORDER AT THE TABLE | Dining room with jali screens, open to the sunset, a QR stand on each table | For the guests | middle, QR code |
   | 3 | KITCHEN / IN SYNC | Kitchen pass from below, with order tickets, pans and lamps | For the kitchen | top, tickets |

   Three round thumbnails on thin rings at 85.5% of the width. The clouds of the prompt are steam here. One white bar holds one sentence and one button, **See how it works**.
3. **One meal, start to finish.** Eight cards in the order of a visit: menu photo, table code, Marlo, order, kitchen, games, split bill, loyalty card. A pill names who uses it.
4. **Detail page.** The picture flies from the card. Three square close-ups move the main picture to that spot. Name, text, four facts, a GitHub button and the next four cards. The bill page has a working split with the app's own rule. Each detail has its own address, so Back works.
5. **Team.** Shahid Malek and Saad Shaikh, each with LinkedIn, GitHub and résumé. Links that are not known yet show "soon" and are not clickable. They are filled in `src/team.js`.

## Left out of the prompt, and why
- Booking bar, calendar and guest pop-ups: nothing to book, and the hero has one clear button.
- Hearts, stars, reviews, "Book Now", host: they would be fake.
- "Visitors" menu, "Become a host", user menu, globe: no such things here.
- The rail starts below the title and not beside it, so that it covers no letter.
- The peach band of a detail page fades out, because a hard edge would cut through the text.
- A soft shade sits behind the caption, because white on the sunset was hard to read.

## Sizes
Up to 1000 px: no nav links, two columns of cards, details in one column. Up to 640 px: logo and GitHub only, titles wrap within 80vw, no caption or connector, the button fills the bar. Never any sideways scrolling.

## Tests
`npm test` covers the rules that can be wrong without anybody seeing it: the wipe mask, the slide order, the bill split and the content (ids, close-ups, links). Everything else is checked in a real browser at 1440, 1024, 768, 390 and 360 px.
