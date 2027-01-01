// The eight features, in the order of a visit. Every statement here is in README.md or SPEC.md.

/** Pictures are 406 x 536. A detail shows the top of them, this much. */
export const SEEN = { width: 406, height: 353 };

export const FEATURES = [
  {
    id: "menu-photo", name: "Menu from a photo", who: "Owner", line: "One photo in. One menu out.",
    about: "Every restaurant already has a menu. It is on paper. Take a photo of it, and AI reads the dishes, prices, sizes and offers into a draft. Nobody types in fifty dishes.",
    closeups: [
      { x: 206, y: 153, size: 200, text: "The paper you already have" },
      { x: 22, y: 120, size: 140, text: "Every dish, with its price" },
      { x: 232, y: 50, size: 160, text: "A dish, ready to order" },
    ],
    facts: [
      "It is only a draft. The owner checks it, then publishes.",
      "A price that AI cannot read stays empty, and the menu waits until someone fills it in.",
      "Add many dish photos at once. Each finds its dish by file name.",
      "If a scan fails, the published menu stays as it was.",
    ],
  },
  {
    id: "table-code", name: "A code on every table", who: "Guest", line: "Scan it. The menu opens.",
    about: "Each table has its own QR code. Scan the code of an open table and its menu is there. No app to install, no login and no form.",
    closeups: [
      { x: 48, y: 126, size: 154, text: "A real code. Try it" },
      { x: 62, y: 74, size: 120, text: "It knows the table" },
      { x: 240, y: 44, size: 140, text: "The menu, already open" },
    ],
    facts: [
      "The owner draws the floor plan and gets a code for each table.",
      "The Wi-Fi name and password show right after the scan.",
      "An optional location check keeps out orders from home.",
      "Staff can order for a guest with the same code.",
    ],
  },
  {
    id: "marlo", name: "Ask Marlo", who: "Guest", line: "Say what you want. Get dishes.",
    about: "Marlo is the menu helper: steam with a face, rising from a brass bowl. Tell it “Dinner for 4, veg and non-veg” and it picks the dishes. You add them to the cart.",
    closeups: [
      { x: 222, y: 58, size: 120, text: "Steam with a face" },
      { x: 14, y: 8, size: 186, text: "Ask in your own words" },
      { x: 206, y: 140, size: 150, text: "Dishes from this menu" },
    ],
    facts: [
      "Names and prices come from the restaurant's menu, never from AI.",
      "It keeps to your budget and your diet, and answers in your language.",
      "Mention an allergy and it sends you to the staff. It never guesses.",
      "It cannot order. Only you can.",
    ],
  },
  {
    id: "order", name: "Order your way", who: "Guest", line: "Less spice. More cheese. Done.",
    about: "Pick the size, the spice and the extras, and leave a note for the kitchen. The price follows every tap. The order goes straight to the kitchen.",
    closeups: [
      { x: 236, y: 62, size: 128, text: "See it first" },
      { x: 222, y: 156, size: 74, text: "Half or full" },
      { x: 218, y: 206, size: 90, text: "As hot as you like" },
    ],
    facts: [
      "Search the menu, or filter it by veg, non-veg and price.",
      "Sold out means sold out, on every phone at the table.",
      "Follow the order live, or call a waiter with one tap.",
      "The server works out every price. A price from a phone is never trusted.",
    ],
  },
  {
    id: "kitchen", name: "The kitchen knows", who: "Kitchen", line: "New, cooking, ready. No shouting.",
    about: "Each order lands on the kitchen screen within about two seconds. One button moves the ticket on, and the guest's phone follows.",
    closeups: [
      { x: 16, y: 134, size: 128, text: "New. Waiting for a yes" },
      { x: 139, y: 134, size: 128, text: "Cooking" },
      { x: 262, y: 134, size: 128, text: "Ready to serve" },
    ],
    facts: [
      "“Still to cook” adds up the dishes of all tables.",
      "A chime when nobody has answered an order. A warning when one is late.",
      "Reject or cancel with a reason that the guest can read.",
      "Wrong tap? Undo is there for 8 seconds.",
    ],
  },
  {
    id: "games", name: "Play while you wait", who: "Guest", line: "Four games. One pays you back.",
    about: "Tic-tac-toe, snake, a reaction game and a wheel. The wheel can win up to 10% off, and the discount is on the bill by itself.",
    closeups: [
      { x: 63, y: 14, size: 280, text: "Spin for 0, 5 or 10% off" },
      { x: 4, y: 220, size: 130, text: "Three in a row" },
      { x: 272, y: 220, size: 130, text: "Tap when the lights go out" },
    ],
    facts: [
      "One spin for each phone.",
      "The server picks the prize, so nobody can cheat the wheel.",
      "Play tic-tac-toe against the phone, or the person opposite.",
      "Only the best discount counts. They do not stack.",
    ],
  },
  {
    id: "split-bill", name: "Split the bill", who: "Guest", line: "Everybody pays their own share.",
    about: "Say how many people are paying and the bill splits itself. Everybody can pay on their own phone. When the last share is in, the table closes.",
    closeups: [
      { x: 130, y: 46, size: 140, text: "One table, one bill" },
      { x: 134, y: 140, size: 140, text: "Three people, three shares" },
      { x: 150, y: 216, size: 110, text: "And your part of it" },
    ],
    facts: [
      "Money is counted in whole paise, so the shares always add up.",
      "GST is off, included or added. The owner decides.",
      "Two phones cannot pay the same share.",
      "Payments are a demo today. No money moves.",
    ],
  },
  {
    id: "loyalty", name: "Come back for the stamp", who: "Guest", line: "One paid visit, one stamp.",
    about: "Every guest who pays gets a stamp on a card that lives on their phone. Fill the card, and the next bill is smaller.",
    closeups: [
      { x: 30, y: 70, size: 190, text: "The owner's own design" },
      { x: 76, y: 88, size: 190, text: "Five visits so far" },
      { x: 196, y: 156, size: 130, text: "Three to go" },
    ],
    facts: [
      "The owner picks the name, two colours, the stamp and the number of visits.",
      "A full card takes 20% off one bill, or whatever the owner sets.",
      "No phone number and no email. The card has a random code.",
      "It also works with Apple Wallet.",
    ],
  },
];
