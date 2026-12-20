// Chase / cockpit renderer. Everything is projected from world coordinates
// relative to the aircraft, so islands, rings and the runway are really
// where the flight model says they are — screenshots are honest renders.
import { BEACON, CLOUDS, ISLANDS, RINGS, RUNWAY, TREES, terrainHeight } from "./world.js";
import { clamp } from "./flight.js";
const W = 1280, H = 720;
export function project(f, x, y, alt) {
  const dx = x - f.x, dy = y - f.y;
  const sin = Math.sin(f.heading), cos = Math.cos(f.heading);
  const fwd = dx * sin + dy * cos;
  const right = dx * cos - dy * sin;
  if (fwd < 18) return null;
  const scale = 760 / fwd;
  return {
    x: W / 2 + right * scale - f.roll * 46,
    y: H * 0.52 - f.pitch * 92 + (f.alt - alt) * scale,
    scale, fwd,
  };
}
export function drawScene(ctx, f, state) {
  drawSky(ctx, f, state);
  drawSea(ctx, f);
  drawIslands(ctx, f);
  drawRunway(ctx, f);
  drawTrees(ctx, f);
  drawRings(ctx, f, state);
  drawBeacon(ctx, f, state);
  drawClouds(ctx, f);
  if (state.camera === "cockpit") drawCockpit(ctx, f, state);
  else drawAircraft(ctx, f, state);
  if (state.stormFlash > 0) { ctx.fillStyle = `rgba(210,230,255,${state.stormFlash * 0.35})`; ctx.fillRect(0, 0, W, H); }
}
function drawSky(ctx, f, state) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, "#0b1e4b"); g.addColorStop(0.42, "#274b7a");
  g.addColorStop(0.72, "#c96f4a"); g.addColorStop(1, "#f2b879");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Stars fading into dawn, fixed to the heading so turning sweeps the sky.
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 130; i++) {
    const sx = ((i * 173.3 - f.heading * 420) % W + W) % W;
    const sy = (i * 67.7) % 250;
    ctx.globalAlpha = 0.25 + ((i * 37) % 60) / 90;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Aurora ribbons: the namesake, three translucent sine curtains.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = 66 + band * 44 + Math.sin(x / 210 + state.time * 0.35 + band * 1.7 - f.heading) * 30;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = W; x >= 0; x -= 16) {
      const y = 150 + band * 44 + Math.sin(x / 210 + state.time * 0.35 + band * 1.7 - f.heading) * 30;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = ["rgba(64,255,190,.20)", "rgba(90,200,255,.15)", "rgba(190,120,255,.12)"][band];
    ctx.fill();
  }
  // Low sun disc with halo, ahead-left at dawn.
  const sunX = W * 0.72 - Math.sin(f.heading) * 260, sunY = H * 0.50 - f.pitch * 92;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, "rgba(255,226,170,.95)"); halo.addColorStop(0.25, "rgba(255,180,110,.45)");
  halo.addColorStop(1, "rgba(255,160,90,0)");
  ctx.fillStyle = halo; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = "#ffe9bd"; ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, 7); ctx.fill();
}
function drawSea(ctx, f) {
  const horizon = H * 0.52 - f.pitch * 92 + clamp((f.alt - 260) * 0.10, -26, 60);
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, "#e8a06a"); g.addColorStop(0.18, "#3d6f8e");
  g.addColorStop(0.55, "#17456b"); g.addColorStop(1, "#0a2c4e");
  ctx.fillStyle = g; ctx.fillRect(0, horizon, W, H - horizon);
  // Sun glitter path and moving wave flecks give the sea its speed.
  ctx.fillStyle = "rgba(255,205,140,.5)";
  for (let i = 0; i < 90; i++) {
    const y = horizon + 8 + ((i * 53 + f.time * 60) % Math.max(40, H - horizon - 16));
    const spread = 30 + (y - horizon) * 0.55;
    const x = W * 0.72 - Math.sin(f.heading) * 260 + Math.sin(i * 91.7) * spread;
    ctx.globalAlpha = 0.16 + ((i * 29) % 50) / 90;
    ctx.fillRect(x, y, 14 + (y - horizon) * 0.10, 2.4);
  }
  ctx.globalAlpha = 1;
  return horizon;
}
function islandPolygon(ctx, f, isle) {
  // A fan of projected rim + peak points: a recognisable volcanic cone.
  const pts = [];
  for (let i = 0; i <= 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const x = isle.x + Math.cos(a) * isle.r, y = isle.y + Math.sin(a) * isle.r;
    pts.push(project(f, x, y, terrainHeight(x, y)));
  }
  const peak = project(f, isle.x, isle.y, isle.h);
  if (!peak || pts.some((p) => !p)) return; // overhead / behind: sea and runway stay readable
  for (let i = 0; i < 22; i++) {
    const a = pts[i], b = pts[i + 1];
    const shade = 0.72 + 0.28 * Math.cos(i / 22 * Math.PI * 2 - 0.8);
    ctx.fillStyle = shadeColor(isle.tone, shade);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(peak.x, peak.y); ctx.closePath(); ctx.fill();
  }
  // Snow / ash cap and a sandy shoreline ring.
  if (peak.fwd > 1700) {
    ctx.fillStyle = isle.h > 380 ? "rgba(240,246,255,.92)" : "rgba(255,214,150,.55)";
    ctx.beginPath();
    ctx.ellipse(peak.x, peak.y + isle.h * peak.scale * 0.14, Math.max(5, isle.r * peak.scale * 0.13), Math.max(2.5, isle.h * peak.scale * 0.13), 0, 0, 7);
    ctx.fill();
  }
  if (peak.fwd < 5200) {
    ctx.fillStyle = "rgba(235,248,255,.92)";
    ctx.font = `600 ${clamp(15 * peak.scale * 8, 11, 19)}px Georgia`;
    ctx.textAlign = "center";
    ctx.fillText(isle.name, peak.x, peak.y - 14);
  }
}
function drawIslands(ctx, f) {
  const sorted = [...ISLANDS].sort((a, b) =>
    Math.hypot(b.x - f.x, b.y - f.y) - Math.hypot(a.x - f.x, a.y - f.y));
  for (const isle of sorted) islandPolygon(ctx, f, isle);
}
function drawRunway(ctx, f) {
  const corners = [
    [RUNWAY.x - RUNWAY.width / 2, RUNWAY.y], [RUNWAY.x + RUNWAY.width / 2, RUNWAY.y],
    [RUNWAY.x + RUNWAY.width / 2, RUNWAY.y + RUNWAY.length], [RUNWAY.x - RUNWAY.width / 2, RUNWAY.y + RUNWAY.length],
  ].map(([x, y]) => project(f, x, y, terrainHeight(x, y) + 2));
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = "#39424e";
  ctx.beginPath(); corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
  // Centreline dashes and edge lights, lit for the dawn approach.
  for (let i = 0; i < 12; i++) {
    const y = RUNWAY.y + 40 + i * 72;
    const a = project(f, RUNWAY.x, y, terrainHeight(RUNWAY.x, y) + 3);
    const b = project(f, RUNWAY.x, y + 36, terrainHeight(RUNWAY.x, y + 36) + 3);
    if (a && b) {
      ctx.strokeStyle = "#f5f2df"; ctx.lineWidth = Math.max(1.5, 9 * a.scale);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (const side of [-1, 1]) {
      const p = project(f, RUNWAY.x + side * RUNWAY.width / 2, y, terrainHeight(RUNWAY.x, y) + 6);
      if (p) { ctx.fillStyle = "#ffd977"; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 7 * p.scale), 0, 7); ctx.fill(); }
    }
  }
}
function drawTrees(ctx, f) {
  ctx.fillStyle = "#173d2a";
  for (const t of TREES) {
    const p = project(f, t.x, t.y, t.h);
    if (!p || p.fwd > 2600 || p.fwd < 260) continue;
    const s = clamp(46 * p.scale * t.s, 1.5, 26);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x - s * 0.36, p.y); ctx.lineTo(p.x + s * 0.36, p.y);
    ctx.closePath(); ctx.fill();
  }
}
function drawRings(ctx, f, state) {
  RINGS.forEach((ring, i) => {
    const p = project(f, ring.x, ring.y, ring.alt);
    if (!p) return;
    const done = state.ringsDone.has(i), next = i === state.nextRing;
    const r = Math.max(9, ring.r * p.scale);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = done ? "rgba(120,255,190,.35)" : next ? "#ffe27a" : "rgba(110,240,255,.85)";
    ctx.lineWidth = clamp(r * 0.10, 3, 13);
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = next ? 26 : 12;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${clamp(r * 0.42, 12, 30)}px Georgia`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(done ? "✓" : String(i + 1), 0, 1);
    ctx.restore();
    if (next) drawGuideArrow(ctx, p);
  });
}
function drawGuideArrow(ctx, p) {
  const x = clamp(p.x, 70, W - 70), y = clamp(p.y - 90, 90, H - 190);
  ctx.fillStyle = "#ffe27a";
  ctx.beginPath(); ctx.moveTo(x, y + 18); ctx.lineTo(x - 13, y - 8); ctx.lineTo(x + 13, y - 8); ctx.closePath(); ctx.fill();
}
function drawBeacon(ctx, f, state) {
  const p = project(f, BEACON.x, BEACON.y, BEACON.alt);
  if (!p || state.mission < 2) return;
  const pulse = 1 + Math.sin(state.time * 5) * 0.25;
  ctx.fillStyle = "rgba(255,70,60,.9)";
  ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(5, 26 * p.scale * pulse), 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(255,120,100,.75)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(14, 90 * p.scale * pulse), 0, 7); ctx.stroke();
  // Flare smoke column so the rescue point reads from far away.
  ctx.fillStyle = "rgba(255,90,70,.35)";
  const hgt = Math.max(24, 320 * p.scale);
  ctx.fillRect(p.x - 4, p.y - hgt, 8, hgt);
}
function drawClouds(ctx, f) {
  for (const c of CLOUDS) {
    const p = project(f, c.x, c.y, c.alt);
    if (!p || p.fwd > 6500) continue;
    const s = clamp(c.s * p.scale, 8, 130);
    ctx.fillStyle = "rgba(255,240,230,.34)";
    for (const [ox, oy, r] of [[0, 0, 1], [-0.7, 0.12, 0.66], [0.72, 0.10, 0.72], [0.1, -0.28, 0.6]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.4, s * r, s * r * 0.34, 0, 0, 7); ctx.fill();
    }
  }
}
export function drawAircraft(ctx, f, state) {
  // The Kestrel rescue seaplane, chase view: cream fuselage, orange wings,
  // spinning prop disc, pontoons, tail stripe — banked with the roll input.
  const cx = W / 2, cy = H * 0.635 + Math.sin(state.time * 2.1) * 3;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(f.roll * 0.55);
  const s = 1.02;
  ctx.scale(s, s);
  // Wings with dihedral and orange tips.
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(side * 30, 0, side * 300, 0);
    grad.addColorStop(0, "#f7ead2"); grad.addColorStop(0.72, "#f0b269"); grad.addColorStop(1, "#e86a2e");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 26, -6); ctx.lineTo(side * 298, -44 - Math.abs(f.roll) * 8);
    ctx.lineTo(side * 306, -24); ctx.lineTo(side * 40, 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(90,40,20,.45)"; ctx.lineWidth = 2; ctx.stroke();
    // Aileron line + navigation light.
    ctx.strokeStyle = "rgba(120,60,30,.5)";
    ctx.beginPath(); ctx.moveTo(side * 190, -34); ctx.lineTo(side * 196, -8); ctx.stroke();
    ctx.fillStyle = side < 0 ? "#ff4444" : "#38ff88";
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(side * 300, -34, 6, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    // Struts and pontoon.
    ctx.strokeStyle = "#5a4632"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(side * 52, 34); ctx.lineTo(side * 96, 92); ctx.stroke();
    ctx.fillStyle = "#d8542e";
    ctx.beginPath(); ctx.ellipse(side * 104, 102, 62, 13, side * 0.05, 0, 7); ctx.fill();
    ctx.fillStyle = "#f7ead2"; ctx.fillRect(side * 104 - 58, 94, 116, 5);
  }
  // Tailplane and fin behind the fuselage.
  ctx.fillStyle = "#e86a2e";
  ctx.beginPath(); ctx.moveTo(-92, 58); ctx.lineTo(92, 58); ctx.lineTo(70, 78); ctx.lineTo(-70, 78); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, 62); ctx.lineTo(8, 62); ctx.lineTo(14, 6); ctx.lineTo(-14, 6); ctx.closePath(); ctx.fill();
  // Fuselage, canopy glass, rescue stripe and exhaust shimmer.
  const body = ctx.createLinearGradient(-52, 0, 52, 0);
  body.addColorStop(0, "#c9b18c"); body.addColorStop(0.42, "#fff3da"); body.addColorStop(1, "#b98d5f");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 18, 54, 86, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(90,55,25,.5)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#e8542e"; ctx.fillRect(-54, 34, 108, 13);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 13px Georgia"; ctx.textAlign = "center";
  ctx.fillText("RESCUE", 0, 45);
  const glass = ctx.createLinearGradient(-30, -58, 30, -6);
  glass.addColorStop(0, "#bfe9ff"); glass.addColorStop(0.5, "#2c6f9e"); glass.addColorStop(1, "#123a5e");
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -34, 34, 40, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#6b4a2c"; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.beginPath(); ctx.ellipse(-13, -50, 10, 20, -0.5, 0, 7); ctx.fill();
  // Propeller disc ahead of the nose, blurred by throttle.
  ctx.save(); ctx.translate(0, -92);
  ctx.fillStyle = `rgba(240,240,235,${0.10 + f.throttle * 0.16})`;
  ctx.beginPath(); ctx.ellipse(0, 0, 118, 20, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(255,244,220,.55)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 118, 20, 0, 0, 7); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#7a4a26"; ctx.beginPath(); ctx.arc(0, -92, 13, 0, 7); ctx.fill();
  ctx.restore();
}
function drawCockpit(ctx, f, state) {
  // Instrument coaming: lit gauges are drawn by the HUD; here the frame,
  // windscreen pillars and the nose with its spinning prop.
  ctx.fillStyle = "#1d2733";
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.74); ctx.quadraticCurveTo(W / 2, H * 0.62, W, H * 0.74);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#0d141d"; ctx.lineWidth = 20;
  ctx.beginPath(); ctx.moveTo(96, H); ctx.lineTo(300, H * 0.34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 96, H); ctx.lineTo(W - 300, H * 0.34); ctx.stroke();
  ctx.fillStyle = "#e86a2e";
  ctx.beginPath(); ctx.ellipse(W / 2, H * 0.715, 150, 34, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "rgba(240,240,235,.16)";
  ctx.beginPath(); ctx.ellipse(W / 2, H * 0.625, 215, 26, 0, 0, 7); ctx.fill();
}
function shadeColor(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round((n >> 16) * k), 0, 255);
  const g = clamp(Math.round((n >> 8 & 255) * k), 0, 255);
  const b = clamp(Math.round((n & 255) * k), 0, 255);
  return `rgb(${r},${g},${b})`;
}
