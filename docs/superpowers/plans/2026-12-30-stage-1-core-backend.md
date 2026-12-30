# Stage 1: Core Backend Plan

**Goal:** the ordering API from SPEC.md, running on seeded data.
**Spec:** `SPEC.md` version 2 is the design. This plan only records file layout and what the spec leaves open.

## Files
- `backend/config.py`: reads `.env`
- `backend/db.py`: the spec's tables, one transaction per request, seed call
- `backend/seed.py`: 6 tables, 12 dishes, settings
- `backend/rules.py`: option prices, split, bill, revenue (no HTTP)
- `backend/app.py`: routes and request checks
- `backend/test_app.py`: tests through the real API and a real SQLite file

## Order of work
1. Tests against an empty app; watch them fail
2. Config, database, seed
3. Rules and routes until the tests pass
4. Run the live server and walk one table from open to paid
5. Code review, fix findings

## Decisions the spec leaves open
| Question | Choice |
|---|---|
| Join without a code before Stage 4 | `outside`, so the customer page shows the code box |
| Same phone joins twice | Same guest, name updated |
| Opening an open table | Returns the current code; guests are not thrown out |
| A second payer sends a different `n` | `bill_locked`, so nobody pays an amount they did not see |
| Which share a payment covers | The lowest unpaid share |
| Discount with a part paisa | Rounded down |
| Dish removed from the menu but still in a cart | `out_of_stock` with a clear message |
| Revenue scope | By dish and discounts count every order, so dishes - discounts = received + pending |
| Low stock | 5 or fewer |
| Times | ISO with `Z`, so browsers do not read them as local time |

## Not in Stage 1
Location join, menu scan, publish, menu edits and settings (Stages 3 and 4).
