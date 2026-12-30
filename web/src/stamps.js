// The stamps of the loyalty card: eight stars of the jali. Used by the web card and by draw-pass.mjs for Apple Wallet.

/** One star in a 64 × 64 square. Neighbours touch, which makes the lattice. The same as --jali in styles.css. */
export const STAR = "M64 32L54.6 41.4V54.6H41.4L32 64L22.6 54.6H9.4V41.4L0 32L9.4 22.6V9.4H22.6L32 0L41.4 9.4H54.6V22.6Z";
export const COPPER = ["#F0CDA4", "#C68B52", "#8F5C2E"];

/** Every star of a lattice that fills width × height with the eight stamps in the middle, two rows of four. */
export function lattice(width, height) {
  const left = width / 2 - 128, top = height / 2 - 64;
  const across = Math.ceil(left / 64), down = Math.ceil(top / 64);
  const stars = [];
  for (let row = -down; row < 2 + down; row++) {
    for (let column = -across; column < 4 + across; column++) {
      const isStamp = row >= 0 && row < 2 && column >= 0 && column < 4;
      stars.push({ x: left + column * 64, y: top + row * 64, stamp: isStamp ? row * 4 + column : null });
    }
  }
  return stars;
}
