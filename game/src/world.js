// The archipelago: islands, runway, aurora rings and the rescue beacon.
// World units are metres on a flat map; altitude is metres above the sea.
export const WORLD = { size: 9000, seaLevel: 0 };
export const RUNWAY = { x: 4500, y: 1500, heading: 0, length: 900, width: 90 };
export const ISLANDS = [
  { x: 4500, y: 1900, r: 1050, h: 120, name: "Home Island", tone: "#2e6b4f" },
  { x: 3000, y: 3600, r: 900, h: 420, name: "Volcano Isle", tone: "#315c46" },
  { x: 6200, y: 4200, r: 1100, h: 300, name: "Pine Crown", tone: "#27624e" },
  { x: 4700, y: 6200, r: 1250, h: 520, name: "Aurora Peak", tone: "#3a6a58" },
  { x: 2100, y: 6600, r: 800, h: 240, name: "Gull Rock", tone: "#2b5f4b" },
  { x: 7200, y: 7000, r: 850, h: 360, name: "Storm Shelf", tone: "#2f6350" },
  { x: 6500, y: 1800, r: 620, h: 150, name: "Lantern Cay", tone: "#37755a" },
  { x: 1800, y: 2200, r: 700, h: 200, name: "Mist Shoal", tone: "#2c6650" },
];
export const RINGS = [
  { x: 4500, y: 2900, alt: 260, r: 95 },
  { x: 3900, y: 3900, alt: 380, r: 90 },
  { x: 4800, y: 5000, alt: 520, r: 90 },
  { x: 5900, y: 5600, alt: 460, r: 95 },
  { x: 6600, y: 6600, alt: 380, r: 100 },
];
export const BEACON = { x: 7250, y: 7150, alt: 40 };
export const MISSIONS = [
  { id: "takeoff", title: "1 · Dawn Takeoff", goal: "Throttle up, lift off and climb past 180 m" },
  { id: "rings", title: "2 · Aurora Rings", goal: "Thread all five glowing rings over the isles" },
  { id: "rescue", title: "3 · Rescue Beacon", goal: "Swoop low past the red flare on Storm Shelf" },
  { id: "storm", title: "4 · Storm Gate", goal: "Ride the gust front south — keep hull above 40%" },
  { id: "landing", title: "5 · Home Landing", goal: "Line up on the lit runway and touch down gently" },
];
export function terrainHeight(x, y) {
  let h = 0;
  for (const isle of ISLANDS) {
    const d = Math.hypot(x - isle.x, y - isle.y);
    if (d < isle.r) {
      const t = 1 - d / isle.r;
      h = Math.max(h, isle.h * t * t * (3 - 2 * t));
    }
  }
  // Flatten the home field so the runway sits on a meadow, not a hillside.
  const rd = Math.hypot(x - RUNWAY.x, y - (RUNWAY.y + 450));
  if (rd < 700) h = Math.min(h, 18 + rd * 0.04);
  return h;
}
export function nearestIslandName(x, y) {
  let best = "Open Sea", bd = 1e9;
  for (const isle of ISLANDS) {
    const d = Math.hypot(x - isle.x, y - isle.y) - isle.r;
    if (d < bd) { bd = d; best = d < 0 ? isle.name : "Open Sea"; }
  }
  return best;
}
export function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export const TREES = (() => {
  const rnd = seeded(20261219), out = [];
  for (const isle of ISLANDS) for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * isle.r * 0.92;
    const x = isle.x + Math.cos(a) * d, y = isle.y + Math.sin(a) * d;
    const h = terrainHeight(x, y);
    if (h > 25 && h < isle.h * 0.82) out.push({ x, y, h, s: 0.7 + rnd() * 0.9 });
  }
  return out;
})();
export const CLOUDS = (() => {
  const rnd = seeded(777), out = [];
  for (let i = 0; i < 70; i++) out.push({ x: rnd() * 9000, y: rnd() * 9000, alt: 620 + rnd() * 420, s: 90 + rnd() * 220 });
  return out;
})();
