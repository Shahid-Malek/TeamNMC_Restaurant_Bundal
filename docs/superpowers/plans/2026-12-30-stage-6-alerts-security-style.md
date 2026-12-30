# Stage 6: Kitchen Alerts, Security and Premium Styling Plan

**Goal:** late orders cannot be missed, the server survives abuse, and every page feels like one luxury restaurant.
**Spec:** `SPEC.md` has the final rules. This plan records the choices and the order of work.

## Kitchen alerts
| Question | Choice |
|---|---|
| Not answered | An order that is `new` or `waiting` 3 minutes after the guest sent it |
| Too slow | Any order not served within the owner's time (Settings, 20 minutes) |
| How it alerts | A bar that stays on screen with a button for each table, a pulsing ticket, the browser tab title, and a chime that repeats until someone acts |
| Sound | Browsers allow it only after a tap. Until then the screen shows a "Turn on sound" button |
| Wrong tablet clock | Times use the server's clock |

## Security
| Risk | Protection |
|---|---|
| Guessing the staff PIN | 10 wrong PINs a minute from one address, then a pause. A device that has already logged in is never locked out by others on the same Wi-Fi |
| Flooding the server | Limits per address and minute, separate for reading and writing |
| Huge requests | Refused above 4 MB |
| Filling a table with fake phones | 40 guests per visit |
| Page inside a hostile page, injected scripts | Security headers and a content policy on every answer |
| API manual open to everyone | Switched off |

## Overlap protection
| Two things at once | Protection |
|---|---|
| The same order sent twice (bad Wi-Fi, double tap) | Each cart has a key. The second one returns the first order |
| Two phones pay the same share | The phone says which share it pays. If that one is taken, it is refused |
| Two people edit the floor plan | The plan has a version. The later save is refused instead of erasing the first |
| Tables on top of each other in the plan | Cannot be saved |
| Two kitchen tablets press different buttons | The first wins, the second gets a clear message |

## Styling
- **Signature:** a jali, the carved lattice screen of Indian palaces, in copper hairlines. It opens as the guest scrolls into the menu.
- **Type:** Rozha One for large titles, Anek Latin for everything else. Both come from Indian foundries and have the rupee sign. Files are in `web/public/fonts`, so nothing loads from another company.
- **Motion:** native view transitions between tabs, tickets that travel to the next kitchen column, sheets that rise and fall, scroll-linked header. Nothing takes over the scroll wheel. All of it stops with "reduce motion".
- **Scroll:** a sticky bar of menu sections that follows along.
- **Games:** same layout, recoloured to the restaurant's palette.

## Order of work
1. Failing tests, then backend
2. Kitchen, then guest pages, owner pages and games
3. Attack a running server: PIN guessing, floods, headers, injection, races
4. Browser walk at phone and tablet size, code review, commit
