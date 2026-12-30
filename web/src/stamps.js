// The stamps of the loyalty card. Used by the web card and by draw-pass.mjs for Apple Wallet.

/** One star in a 64 × 64 square. Neighbours touch, which makes the lattice. The same as --jali in styles.css. */
export const STAR = "M64 32L54.6 41.4V54.6H41.4L32 64L22.6 54.6H9.4V41.4L0 32L9.4 22.6V9.4H22.6L32 0L41.4 9.4H54.6V22.6Z";

/** What the owner can choose, each in the same square. */
export const SHAPES = {
  star: STAR,
  heart: "M32 58C13 45 4 34.5 4 21.5C4 12 11 5.5 19 5.5C25 5.5 29.5 8.5 32 13.5C34.5 8.5 39 5.5 45 5.5C53 5.5 60 12 60 21.5C60 34.5 51 45 32 58Z",
  cup: "M7 12H48V18H50.5C58 18 62 23 62 29.5S57 41.5 49.5 41.5H46C43 49.5 36.5 54 27.5 54C14 54 7 44 7 27ZM48 25V34.5H49.5C53 34.5 55 32.5 55 29.7S53 25 50 25Z",
};

/** The card as it is until the owner changes it. backend/loyalty.py and schema.sql have the same values. */
export const LOOK = { needed: 8, title: "Loyalty card", ground: "#134e4a", foil: "#fb923c", shape: "star" };

/** White or near-black, whichever is easier to read on this colour (WCAG luminance). The same rule as in loyalty.py. */
export function inkOn(colour) {
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue < 0.18 ? "#ffffff" : "#1c1917";
}

/** Every star of a lattice that fills width × height with the stamps in the middle, in two rows. */
export function lattice(width, height, count = 8) {
  const columns = count / 2;
  const left = width / 2 - columns * 32, top = height / 2 - 64;
  const across = Math.ceil(left / 64), down = Math.ceil(top / 64);
  const stars = [];
  for (let row = -down; row < 2 + down; row++) {
    for (let column = -across; column < columns + across; column++) {
      const isStamp = row >= 0 && row < 2 && column >= 0 && column < columns;
      stars.push({ x: left + column * 64, y: top + row * 64, stamp: isStamp ? row * columns + column : null });
    }
  }
  return stars;
}
