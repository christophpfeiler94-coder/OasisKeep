// Maths that gives the same bits in every browser. + - * / and Math.sqrt are exact by the standard; sin, cos, atan2, hypot
// and ** are not, and in an online battle every player's computer must reach exactly the same result.
// Accurate to about 1e-9, far finer than anything in the simulation needs.
export const sq = (x) => x * x;
export const hypot = (x, y) => Math.sqrt(x * x + y * y);
const PI = Math.PI, TAU = PI * 2, H = PI / 2;
export function sin(a) {
  a -= TAU * Math.floor(a / TAU + 0.5); // -pi..pi
  if (a > H) a = PI - a; else if (a < -H) a = -PI - a;
  const z = a * a;
  return a * (1 + z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 + z * (-1 / 39916800 + z * (1 / 6227020800)))))));
}
export const cos = (a) => sin(a + H);
function atan(x) { // any x: folded twice into |x| <= tan(pi/12)
  const s = x < 0; if (s) x = -x;
  const inv = x > 1; if (inv) x = 1 / x;
  const red = x > 0.2679491924311227; if (red) x = (x * 1.7320508075688772 - 1) / (x + 1.7320508075688772);
  const z = x * x; let r = x * (1 + z * (-1 / 3 + z * (1 / 5 + z * (-1 / 7 + z * (1 / 9 + z * (-1 / 11 + z * (1 / 13 - z / 15)))))));
  if (red) r += PI / 6; if (inv) r = H - r;
  return s ? -r : r;
}
export function atan2(y, x) {
  if (x > 0) return atan(y / x);
  if (x < 0) return y >= 0 ? atan(y / x) + PI : atan(y / x) - PI;
  return y > 0 ? H : y < 0 ? -H : 0;
}
