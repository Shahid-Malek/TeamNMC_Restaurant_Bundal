# Loyalty card in Apple Wallet

Apple only accepts cards signed with its own certificate. You need the paid Apple Developer Program. Everything in this folder except this file is ignored by git. Never share `key.pem`.

1. Join at https://developer.apple.com/programs/ and note your Team ID (under Membership details).
2. At https://developer.apple.com/account/resources/identifiers choose +, then **Pass Type IDs**. Pick an id such as `pass.in.yourname.loyalty`.
3. In this folder, make a key and a request:
   ```bash
   openssl req -new -newkey rsa:2048 -nodes -keyout key.pem -out request.csr -subj "/CN=Loyalty card"
   ```
4. Open the new Pass Type ID, choose **Create Certificate**, upload `request.csr`, and save the download here as `pass.cer`. Then:
   ```bash
   openssl x509 -inform DER -in pass.cer -out pass.pem
   ```
5. From https://www.apple.com/certificateauthority/ save the "Worldwide Developer Relations - G4" certificate here as `wwdr.cer`. Then:
   ```bash
   openssl x509 -inform DER -in wwdr.cer -out wwdr.pem
   ```
6. In `.env`, set `PASS_TYPE_ID` to the id of step 2 and `APPLE_TEAM_ID` to the id of step 1. `PUBLIC_URL` must be your https link.
7. Restart the server. Owner panel, Settings, Loyalty card now says that Apple Wallet is on.
8. Open a card on an iPhone in Safari and tap **Save to Apple Wallet**. If the iPhone refuses, check that the two ids in `.env` match the certificate.

The certificate expires after about a year. Make a new one with steps 3 and 4 before that.
Before you go public, replace the plain button in `web/src/card.js` with Apple's official "Add to Apple Wallet" badge, as Apple's guidelines ask.
