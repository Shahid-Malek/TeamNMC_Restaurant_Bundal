# Dineflows landing page: design

Approved on 1 January 2027. Section 3 was redone the same day as pages that lock (see "The scroll section"). Source: a cinematic travel-site prompt ("Krung Travel"), turned into a page for Dineflows.

## Goal
One page that shows what Dineflows does and who made it. A visitor should think: "One photo, and the whole restaurant runs from it." There is no live demo, so the page never offers one.

## Decisions
- **Place:** `landing/`, apart from the app. It builds to `index.html` and `team.html`, each with fonts, styles and scripts inside, and a `photos` folder next to them.
- **Stack:** Vite, React, Tailwind 4 and shadcn/ui. React is only in this folder. The app in `web/` stays without it.
- **Pictures:** free photos and real screens of the app, everywhere. No photo shows a person: only dishes, tables and kitchens. Only Marlo in the footer is drawn, and he comes from `web/public/bot/`. The drawings of the first version are gone, because they looked computer-made.
- **Look:** peach `#f7d9c6` to `#fdf0e7`, mauve sunset, Urbanist and Gilda Display, as in the prompt. From `theme.css`: terracotta `#C2410C` for the main button, teal `#0F766E` for staff, the status colours, and the eight-pointed jali star.
- **No files from other companies:** the fonts are inside the page.
- **No made-up facts:** no ratings, reviews, prices of Dineflows, bookings or customers.
- **Motion:** in the scroll section one push is one page, because that was asked for. Nowhere else does motion touch the scrolling. It stops with "reduce motion". A click on a thumbnail stops the change of scenes.

## The page
1. **Nav.** Logo, "How it works", "Team", and a GitHub pill. Clear over the hero, in the colours of each scroll page, solid peach after them.
2. **Hero.** Three scenes, changed by a misty wipe from right to left:

   | # | Title | Photo |
   |---|---|---|
   | 1 | FROM PAPER TO PLATE | A full table from above: curry, naan, yellow rice |
   | 2 | ORDER AT THE TABLE | A paratha and samosas on a blue table |
   | 3 | KITCHEN IN SYNC | A wok on a restaurant stove, full of flames |

   The words stand below, on a dark shade: the title, one line, and one button, **See how it works**. Nothing else is on the button. Three round thumbnails choose a scene, and a chosen scene stays. Nothing follows the mouse, there is no pause button, and the hero scrolls freely.
3. **One meal, start to finish.** Eight full-screen pages in the order of a visit: menu photo, table code, Marlo, order, kitchen, games, split bill, loyalty card. Each page locks, and the next one takes its place. See "The scroll section".
4. **Detail page.** It opens from **Look closer** on a page. Between details the picture flies from the card. Three square close-ups move the main picture to that spot. Name, text, four facts, a GitHub button and the next four cards. The bill page has a working split with the app's own rule. Each detail has its own address, so Back works.
5. **Team.** MD. SHAHID MALEK and SAAD SHAIKH, in capitals, each with LinkedIn, GitHub and résumé. A link that is not known yet has a "Soon" badge and is not clickable. They are filled in `src/team.js`. At the end stands a round button with an arrow that keeps rising. It leads back to the top. There is no footer text. Next to it Marlo makes faces: blinks, winks, looks aside, is amazed, laughs, rolls the eyes. Marlo starts when somebody can see it, and keeps still with "reduce motion".
6. **Team page** (`team.html`, a page of its own, behind "Team" in the nav). Two paper menus on turmeric, like the one of the first scroll page. Each one says what the person built here, taken from the commits, and shows three public projects. No studies, jobs or numbers that we could not check.

## The scroll section
The answers of the user: free photos and the real app; "hot and loud"; all three big moments, each on its own page; separate scenes and not one journey.

**In one sentence:** it's the site where a paper menu gets scanned and lands in the phone while you scroll.

| Page | Feeling | What moves | Colour | How it comes in |
|---|---|---|---|---|
| Menu from a photo | Surprise. **The peak** | A red beam reads the paper, and the dishes fly into the phone | Turmeric | Slides up |
| A code on every table | Arriving | The phone rises next to the code | Magenta | Circle opens |
| Ask Marlo | Hunger | A full thali turns | Chilli red | Slides up |
| Order your way | Appetite, close up | Slow zoom into the tikka | Char | Opens like a door |
| The kitchen knows | Heat | The ticket flies from the phone to the kitchen screen | Fire | Slides up |
| Play while you wait | Play | The wheel of the app spins | Mint | Slanted wipe |
| Split the bill | Relief | The bill tears into three shares | Tomato | Slides up |
| Come back for the stamp | Warm goodbye | The card turns over, and the sixth star lands on it | Plum | Circle opens |

- **A ribbon across the corner** says who a page is for: Owner (indigo), Guest (terracotta) or Kitchen (teal). On a page it is below at the right, because the nav is above. The detail pictures and the small cards have it above at the right.
- The big moments (menu, table code, kitchen, bill, stamp) keep their page locked for one screen more. So there are 13 stops for 8 pages.
- **The code builds itself:** the three corner squares are there first, and the other squares fill in with the scroll, on the table and in the camera of the phone. Then the menu opens. The finished code is real.
- **Two taps:** on "Order your way" a finger presses the plus of Paneer Tikka, the dish opens, and it presses "Half". It repeats every 6.5 seconds. All screens are from the running app.
- **The phone in the kitchen** floats all the time, and kicks back when it sends the order.
- **The end is elastic:** a push against the end of the page lifts all of it, and it springs back. Only for the wheel and the trackpad. Phones have their own.
- Everything follows the scroll position, in both directions. CSS does the movement, from three numbers for each page.
- Fingers and keys use the scroll stops of the browser. A mouse wheel cannot: one tick is too short, and the browser jumps back. So `src/pages.js` turns one push into one page. Zoom, sideways scrolling and the detail pages are left alone.
- **It must feel light.** The first version moved on a fixed curve that began slowly. A push showed only after 0.23 to 0.38 seconds, and the next push had to wait. Now a spring pulls the page: it shows after about 0.07 seconds, slows down softly, and a new push on the way (also back) changes its direction without a jerk.
- What moves has its own layer, shadows are simple box shadows, and the hero moves without restyling. In Chrome at double resolution that is 60 pictures a second with none dropped.
- On a low screen (under 600 px) and with "reduce motion" nothing locks. The pages are normal sections that show the end of their scene.
- The screens were photographed in the running app with made-up orders. The photos in them are free photos too.

## Left out of the prompt, and why
- Booking bar, calendar and guest pop-ups: nothing to book, and the hero has one clear button.
- Hearts, stars, reviews, "Book Now", host: they would be fake.
- "Visitors" menu, "Become a host", user menu, globe: no such things here.
- The rail starts below the title and not beside it, so that it covers no letter.
- The peach band of a detail page fades out, because a hard edge would cut through the text.
- A soft shade sits behind the caption, because white on the sunset was hard to read.

## Sizes
Up to 1000 px: no nav links, details in one column. On a tall screen the scroll pages have the words above and the scene below. Up to 640 px: logo and GitHub only, titles wrap within 80vw, no caption or connector, the button fills the bar. Never any sideways scrolling.

## Tests
`npm test` covers the rules that can be wrong without anybody seeing it: the wipe mask, the slide order, the bill split, the place of each scroll page, what counts as one push of the wheel, and the content (ids, close-ups, links). Everything else is checked in a real browser at widths from 320 to 2560 px, upright and sideways.
