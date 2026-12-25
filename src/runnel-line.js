// Where the water of the date grove stands and runs, as measured in tools/civic/datefarm.py: 10 units a tile, x to the right, z to the front.
export const RUNNEL = { loop: 11, bend: 1.4, half: .56, level: .22, pool: .19, reach: 2.3 };
export const POOLS = [[-15, 5], [-15, -5], [-5, 15], [5, 15]]; // the four palms being watered

// The closed line of the runnel round the yard: position and outward direction.
export function runnelLine() {
  const line = [], { loop, bend } = RUNNEL, straight = loop - bend;
  for (let side = 0; side < 4; side++) {
    const c = [0, 1, 0, -1][side], s = [-1, 0, 1, 0][side], tx = -s, tz = c;
    for (let i = 0; i <= 12; i++) { const q = -straight + 2 * straight * i / 12; line.push([c * loop + tx * q, s * loop + tz * q, c, s]); }
    for (let i = 1; i < 5; i++) {
      const a = i * Math.PI / 10, ox = c * Math.cos(a) + tx * Math.sin(a), oz = s * Math.cos(a) + tz * Math.sin(a);
      line.push([(c + tx) * straight + ox * bend, (s + tz) * straight + oz * bend, ox, oz]);
    }
  }
  return line;
}
