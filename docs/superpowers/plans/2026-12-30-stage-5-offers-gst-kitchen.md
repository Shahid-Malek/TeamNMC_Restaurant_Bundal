# Stage 5: Offers, GST, Order Safety and Kitchen Plan

**Goal:** fix the four reported issues and add the six requested features.
**Spec:** `SPEC.md` is updated with the final rules. This plan records the choices and the order of work.

## Reported issues and their causes
| Issue | Cause | Fix |
|---|---|---|
| Offers and recommendations missing from the menu scan | The AI is never asked for them and the database cannot hold them | New prompt fields, `offers` table, dish marks, shown in the draft |
| Kitchen screen is plain | Every ticket looks the same; lateness and totals are not shown | "The pass": rail, live timers, late state, cook-now totals |
| Spin discount not on dish prices | Only the bill uses it | One price rule, used on the menu, dish sheet, cart and bill |
| Owner cannot add GST | No setting; the bill always says tax is included | Setting: off, included in prices, or added on top, with a rate |

## Choices made by the owner
| Question | Choice |
|---|---|
| Offers | Percent offers change the bill. Any other offer is shown as text only |
| Spin and offer together | The bigger one counts, never both |
| Big orders | The guest confirms, then staff approve or reject in the kitchen |
| Kitchen | "The pass", with a cancel button that alerts the guest |
| Offer screens | Full-screen cards on the guest's phone once after the scan, then a strip on the menu |
| Recommended | Owner and scan mark dishes "Recommended"; the 3 most-ordered show "Popular" |
| Today's special | Optional special price, stays until switched off |

## Choices this plan makes
| Question | Choice |
|---|---|
| Bigger one of what | Decided for each dish, so the price on the menu is exactly the price on the bill |
| Special price | It is that dish's price for now, so a spin or offer still comes off it |
| Offer with a minimum bill | Starts once the table's dishes, before discounts, reach the minimum |
| Prices after payment starts | Discounts and GST are stored with the first payment, so later changes never touch a paid bill |
| Amount changed while the payment screen is open | Refused with `bill_changed`, so nobody pays an amount they did not see |
| Order limit (not chosen) | 30 portions per order and 5 orders per table in 10 minutes |
| Big order | 15 portions or more |
| Who can change these three numbers | The owner, in Settings |
| When an order can be cancelled | Any time before it is served. Portions go back in stock |
| Cancelled orders | Not on the bill, not in revenue, still shown to the guest with the reason |
| GST on the bill | Shown as CGST and SGST, half each, worked out after discounts |
| Popular | At least 3 portions ordered, matched by dish name so it survives a new menu |
| Publishing a scan | Adds its offers. An old offer with the same title is replaced, others stay |
| Old databases | Missing columns are added at start, by comparing with `schema.sql` |

## Files
- `backend/schema.sql`, `db.py`: new columns, `offers` table, adding missing columns
- `backend/rules.py`: dish price, best percent, GST, frozen terms, order limits
- `backend/app.py`: offers, approve, cancel, new settings and menu fields
- `backend/menu_scan.py`: offers and marks from the photo
- `backend/test_offers.py`: tests for all of the above
- `web/src/prices.js`: the same price rule for display
- `web/src/order-offers.js`: offer screens and strip
- `web/src/order.js`: filters, specials, badges, prices, big-order check, cancel alert
- `web/src/owner-offers.js`, `owner-menu.js`, `owner.js`, `owner-revenue.js`: owner controls
- `web/src/kitchen.js`, `styles.css`: the pass

## Order of work
1. Failing backend tests, then rules and routes until they pass
2. Guest menu, then owner controls, then kitchen
3. One real menu scan of a test menu with printed offers
4. Walk every flow in the browser at phone and tablet size, on a copy of the database

## Not included
- A page for a restaurant TV
- `scroll-craft` as a landing page: only its swipe-and-snap idea is used, for the offer screens
- Offers by time of day, coupon codes, combos worked out by the server
