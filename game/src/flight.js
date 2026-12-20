// Flight model: throttle, pitch, bank, stall, fuel, hull and touchdown.
// Deliberately forgiving at low speed, honest about energy: climb bleeds
// speed, dives buy it back, and a slow steep turn stalls the wing.
import { RUNWAY, terrainHeight } from "./world.js";
export function newFlight() {
  return {
    x: RUNWAY.x, y: RUNWAY.y - 260, alt: 22, heading: 0, speed: 0,
    pitch: 0, roll: 0, throttle: 0, vertical: 0, fuel: 100, hull: 100,
    airborne: false, crashed: false, landed: false, stall: false,
    score: 0, time: 0, wind: 0, gust: 0, message: "", messageT: 0,
  };
}
export function stepFlight(f, input, dt) {
  f.time += dt;
  if (f.crashed || f.landed) return;
  const throttleRate = input.throttleUp ? 0.55 : input.throttleDown ? -0.8 : 0;
  f.throttle = clamp(f.throttle + throttleRate * dt, 0, 1);
  if (f.fuel <= 0) f.throttle = 0;
  f.fuel = Math.max(0, f.fuel - f.throttle * dt * 0.55);
  const pitchTarget = (input.pitchUp ? 1 : 0) - (input.pitchDown ? 1 : 0) + input.mousePitch;
  const rollTarget = (input.rollRight ? 1 : 0) - (input.rollLeft ? 1 : 0) + input.mouseRoll;
  f.pitch += (clamp(pitchTarget, -1, 1) - f.pitch) * Math.min(1, dt * 3.2);
  f.roll += (clamp(rollTarget, -1, 1) - f.roll) * Math.min(1, dt * 3.8);
  // Storm Shelf gust front: stronger in the north-east, pulsing with time.
  const storm = clamp((f.y - 5200) / 2600, 0, 1) * clamp((f.x - 4200) / 2600, 0, 1);
  f.gust = storm * (Math.sin(f.time * 1.7) + Math.sin(f.time * 4.3) * 0.5);
  f.wind = 6 + storm * 22;
  const thrust = f.throttle * 46;
  const drag = 0.0016 * f.speed * f.speed + Math.abs(f.roll) * 2.2;
  const gravityAlongPath = -f.pitch * 15;
  f.speed = Math.max(0, f.speed + (thrust - drag + gravityAlongPath) * dt);
  f.stall = f.airborne && f.speed < 34 && f.pitch > 0.15;
  const lift = clamp((f.speed - 26) / 38, 0, 1.25);
  f.vertical = f.airborne || f.speed > 42
    ? f.pitch * f.speed * 0.42 * lift - (f.stall ? 13 : 0) + f.gust * 2.4
    : 0;
  const turnRate = f.roll * clamp(f.speed / 90, 0.25, 1) * 0.62;
  if (f.airborne) f.heading += turnRate * dt;
  else f.heading += f.roll * clamp(f.speed / 60, 0, 0.5) * dt;
  const vx = Math.sin(f.heading) * f.speed + f.wind * 0.35;
  const vy = Math.cos(f.heading) * f.speed;
  f.x = clamp(f.x + vx * dt, 120, 8880);
  f.y = clamp(f.y + vy * dt, 120, 8880);
  f.alt += f.vertical * dt;
  const ground = terrainHeight(f.x, f.y) + 14;
  if (!f.airborne && f.speed > 46 && f.pitch > 0.12) {
    f.airborne = true; say(f, "Airborne — climb through the dawn");
  }
  if (f.alt <= ground) {
    f.alt = ground;
    const onRunway = Math.abs(f.x - RUNWAY.x) < RUNWAY.width
      && f.y > RUNWAY.y - 80 && f.y < RUNWAY.y + RUNWAY.length;
    if (f.airborne) {
      const gentle = f.vertical > -9 && Math.abs(f.roll) < 0.45 && f.speed < 78;
      if (onRunway && gentle && f.time > 25) {
        f.landed = true; f.score += 1500 + Math.round(f.hull * 6 + f.fuel * 4);
        say(f, "Touchdown — the rescue crew is home");
      } else if (gentle && f.speed < 55) {
        f.airborne = false; f.hull -= 6; say(f, "Rough field landing — throttle up to fly again");
      } else {
        f.crashed = true; f.hull = Math.max(0, f.hull - 70);
        say(f, onRunway ? "Hard arrival — too fast or too steep" : "Crashed into the terrain");
      }
    }
    if (!f.airborne) f.speed = Math.max(0, f.speed - dt * (f.throttle > 0.1 ? 1.5 : 14));
  }
  if (f.stall) f.hull = Math.max(0, f.hull - dt * 1.2);
  if (f.hull <= 0) { f.crashed = true; say(f, "Hull gone — the Kestrel comes down"); }
  if (f.messageT > 0) f.messageT -= dt;
}
export function say(f, text) { f.message = text; f.messageT = 4.5; }
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function headingDeg(f) {
  return Math.round(((f.heading * 180 / Math.PI) % 360 + 360) % 360);
}
export function knots(f) { return Math.round(f.speed * 1.94); }
export function feet(f) { return Math.round(f.alt * 3.28); }
