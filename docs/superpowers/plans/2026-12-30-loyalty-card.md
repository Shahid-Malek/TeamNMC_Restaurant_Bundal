# Loyalty Card Plan (branch `loyalty-card`)

**Goal:** a luxury stamp card on the guest's phone that can also be saved in Apple Wallet.

## Choices
| Question | Choice |
|---|---|
| Earning | One stamp per visit, for the phone that pays a share |
| Full card | 8 stamps, one for each point of the star in the jali. Fixed, so that the Wallet pictures can be drawn ahead |
| Reward | A percent off one bill, set by the owner (20 at first). It competes with the wheel and the offers, the biggest counts for each dish |
| Using it | The guest taps "Use" before anybody pays. One reward per visit. It takes 8 stamps off the card |
| Who a card belongs to | Whoever has its secret link. No phone number or email is asked for |
| New phone | Scan the code on the back of the card, or in Wallet |
| Paid before having a card | The visit still counts when the card is started after paying |
| Review page | Never next to the card, so a review is never tied to a reward |
| Wallet without a certificate | The button is hidden and the web card is used |
| Updating the Wallet card | Saving it again replaces the old one. Automatic updates need Apple's push service and are left out |

## Order of work
1. Failing tests, then `backend/loyalty.py`, `backend/wallet.py` and routes
2. Pictures for the pass, drawn from the same star as the web card
3. `web/src/card.js`, `/card/` page, Bill tab, after paying, owner settings
4. Browser walk, then commit on this branch
