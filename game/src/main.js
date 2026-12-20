// Aurora Rescue — game loop, input, missions and screenshot scenes.
// Fly the Kestrel rescue seaplane: takeoff, aurora rings, a low rescue
// swoop, a gust front, and a lit-runway landing, on one tank of fuel.
// Every mission is flown, never scripted: fuel, hull and stall decide it.
import { BEACON, RINGS } from "./world.js";
import { newFlight, say, stepFlight } from "./flight.js";
import { drawScene } from "./render.js";
import { drawHud } from "./hud.js";
import { chime, startAudio, updateAudio } from "./audio.js";
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const state = {
  flight: newFlight(), mission: 0, ringsDone: new Set(), nextRing: 0,
  camera: "chase", paused: false, time: 0, stormFlash: 0, started: false,
};
const input = {
  pitchUp: false, pitchDown: false, rollLeft: false, rollRight: false,
  throttleUp: false, throttleDown: false, mousePitch: 0, mouseRoll: 0,
};
const KEYMAP = {
  KeyW: "pitchUp", ArrowUp: "pitchUp", KeyS: "pitchDown", ArrowDown: "pitchDown",
  KeyA: "rollLeft", ArrowLeft: "rollLeft", KeyD: "rollRight", ArrowRight: "rollRight",
  ShiftLeft: "throttleUp", ShiftRight: "throttleUp", ControlLeft: "throttleDown", ControlRight: "throttleDown",
};
addEventListener("keydown", (e) => {
  startAudio();
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === "KeyC") state.camera = state.camera === "chase" ? "cockpit" : "chase";
  if (e.code === "KeyP") state.paused = !state.paused;
  if (e.code === "KeyR") restart();
  if (e.code === "Space") { input.throttleUp = true; e.preventDefault(); }
});
addEventListener("keyup", (e) => {
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
  if (e.code === "Space") input.throttleUp = false;
});
canvas.addEventListener("pointermove", (e) => {
  const r = canvas.getBoundingClientRect();
  input.mouseRoll = ((e.clientX - r.left) / r.width - 0.5) * 1.5;
  input.mousePitch = (0.5 - (e.clientY - r.top) / r.height) * 1.2;
});
canvas.addEventListener("pointerdown", startAudio);
function restart() {
  state.flight = newFlight(); state.mission = 0;
  state.ringsDone = new Set(); state.nextRing = 0; state.paused = false;
}
function advanceMission() {
  const f = state.flight;
  if (state.mission === 0 && f.airborne && f.alt > 180) {
    state.mission = 1; f.score += 400; say(f, "Climb complete — thread the aurora rings"); chime("ring");
  } else if (state.mission === 1) {
    const ring = RINGS[state.nextRing];
    if (ring && Math.hypot(f.x - ring.x, f.y - ring.y) < 150 && Math.abs(f.alt - ring.alt) < 105) {
      state.ringsDone.add(state.nextRing); state.nextRing++;
      f.score += 500; say(f, `Ring ${state.nextRing} of 5 — clean through`); chime("ring");
      if (state.nextRing >= RINGS.length) { state.mission = 2; say(f, "All rings — dive to the rescue flare"); }
    }
  } else if (state.mission === 2) {
    if (Math.hypot(f.x - BEACON.x, f.y - BEACON.y) < 260 && f.alt < 190) {
      state.mission = 3; f.score += 900; say(f, "Survivor spotted — now ride the gust front home"); chime("ring");
    }
  } else if (state.mission === 3 && f.y < 4200) {
    state.mission = 4; f.score += 700; say(f, "Through the storm — line up on the lit runway"); chime("ring");
  }
  if (f.landed && !state.countedLanding) { state.countedLanding = true; chime("win"); }
}
// Screenshot scenes (?shot=1..4): real game states, posed mid-mission so
// the maker can capture honest renders of each phase of the sortie.
function poseShot(n) {
  const f = state.flight;
  if (n === 1) { // Cover: chase view, ring ahead, volcano isle, dawn aurora.
    Object.assign(f, { x: 4400, y: 2050, alt: 320, heading: -0.10, speed: 92, pitch: 0.16, roll: -0.28, throttle: 0.82, fuel: 88, hull: 100, airborne: true, score: 900, time: 64, wind: 9 });
    state.mission = 1; state.ringsDone = new Set(); state.nextRing = 0;
    say(f, "Thread the aurora rings");
  } else if (n === 2) { // Cockpit over Pine Crown, gauges lit.
    Object.assign(f, { x: 5600, y: 3700, alt: 540, heading: 0.35, speed: 108, pitch: 0.05, roll: 0.22, throttle: 0.74, fuel: 71, hull: 96, airborne: true, score: 2400, time: 150, wind: 12 });
    state.mission = 1; state.ringsDone = new Set([0, 1]); state.nextRing = 2; state.camera = "cockpit";
  } else if (n === 3) { // Low rescue swoop toward the flare, storm light.
    Object.assign(f, { x: 6380, y: 6180, alt: 265, heading: 0.70, speed: 118, pitch: -0.18, roll: 0.34, throttle: 0.9, fuel: 54, hull: 82, airborne: true, score: 3900, time: 230, wind: 24 });
    state.mission = 2; state.ringsDone = new Set([0, 1, 2, 3, 4]); state.nextRing = 5;
    say(f, "Rescue flare ahead — swoop low");
  } else if (n === 4) { // Final approach: lit runway, gentle descent.
    Object.assign(f, { x: 4360, y: 820, alt: 145, heading: 0.10, speed: 58, pitch: -0.10, roll: -0.06, throttle: 0.34, fuel: 38, hull: 82, airborne: true, score: 5500, time: 340, wind: 7 });
    state.mission = 4; state.ringsDone = new Set([0, 1, 2, 3, 4]); state.nextRing = 5;
    say(f, "Final approach — runway lights in sight");
  }
  state.time = f.time;
}
const shot = Number(new URLSearchParams(location.search).get("shot") || 0);
if (shot >= 1 && shot <= 4) poseShot(shot);
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!state.paused && !shot) {
    state.time += dt;
    stepFlight(state.flight, input, dt);
    advanceMission();
    updateAudio(state.flight);
    if (state.mission >= 2 && Math.random() < dt * 0.25) state.stormFlash = 1;
    state.stormFlash = Math.max(0, state.stormFlash - dt * 5);
  }
  drawScene(ctx, state.flight, state);
  drawHud(ctx, state.flight, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Exposed for local play-testing in the console; harmless in the browser.
window.auroraRescue = state;
