/* Le Méridien — train projeté sur le calque transparent de secours.
 * Le décor, le composteur et la révélation sont communs aux deux moteurs.
 * Origine au centre du cadre ; distances de la rame et des rails en mètres. */
import { DURATION, doorState, kinematics, ramp, ease } from "./journey.js";

const TAU = Math.PI * 2;
const clamp = x => Math.min(1, Math.max(0, x));
const fraction = x => x - Math.floor(x);
const cyan = "#8ff9ff", ivory = "#fff4d1", gold = "#ffc567", navy = "#080d23";

function colors(gradient, stops) {
  stops.forEach((v, i) => gradient.addColorStop(i / (stops.length - 1), v));
  return gradient;
}
function linear(g, x, y, X, Y, ...stops) {
  return colors(g.createLinearGradient(x, y, X, Y), stops);
}
function metal(g, r) {
  return linear(g, -r, -r, r, r, "#2c1b19", "#fcce76", "#fffbe2", "#99532e", "#6a3528", "#deb175", "#ffefb5", "#684027", "#ffcf76");
}
function poly(g, fill, ...p) {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
  g.fill();
}
function ring(g, r, fill, line, width = 1, a = 0, b = TAU) {
  g.beginPath();
  g.arc(0, 0, r, a, b);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (line) { g.lineWidth = width; g.strokeStyle = line; g.stroke(); }
}
function glow(g, x, y, w, h, color, k = 1) {
  if (k <= 0 || w <= 0 || h <= 0) return;
  g.save();
  g.translate(x, y);
  g.scale(w, h);
  g.globalAlpha *= Math.min(k, 1);
  g.fillStyle = colors(g.createRadialGradient(0, 0, 0, 0, 0, 1), [color, color + "65", color + "18", color + "00"]);
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}
function star(g, x, y, r, fill = ivory) {
  poly(g, fill, x, y - r, x + .19 * r, y - .18 * r, x + r * .8, y, x + .19 * r, y + .18 * r,
    x, y + r, x - .19 * r, y + .18 * r, x - r * .8, y, x - .19 * r, y - .18 * r);
}
function flare(g, x, y, r, color, k = 1) {
  g.save();
  g.globalAlpha *= clamp(k);
  g.globalCompositeOperation = "lighter";
  glow(g, x, y, r, r, color, .86);
  glow(g, x, y, 4 * r, r * .11, color);
  glow(g, x, y, r * 2.5, Math.min(2,r*.018), "#ffffff");
  star(g, x, y, r * .46, "#ffffff");
  g.restore();
}

// Ressorts, hourdis et repères gradués de la porte astronomique.
function dial(g, r, angle, accent) {
  const brass = metal(g, r);
  g.save();
  g.rotate(angle);
  ring(g, r + 39, null, "#b1edff6f", 1);
  ring(g, r + 30, null, brass, 3);
  ring(g, r, null, navy, 50);
  ring(g, r + 20, null, brass, 12);
  ring(g, r + 9, null, ivory, 1.5);
  ring(g, r - 19, null, brass, 5);
  ring(g, r - 30, null, accent, 1.5);
  for (let i = 0; i < 96; i++) {
    g.rotate(TAU / 96);
    g.fillStyle = i % 4 ? "#5099be" : ivory;
    g.fillRect(-1, -r - 4, 2, i % 4 ? 7 : 18);
    if (i % 12) continue;
    poly(g, brass, 0, -r - 55, 21, -r, 0, -r + 36, -21, -r);
    poly(g, navy, 0, -r - 38, 12, -r, 0, -r + 31, -12, -r);
    star(g, 0, -r, 15, accent);
    ring(g, r + 29, null, accent, 5, .12, .66);
    ring(g, r - 38, null, ivory, 1.5, .11, .38);
  }
  g.restore();
}

export function checker(g, t, ticket, soft) {
  const entry = 1 - Math.pow(1 - ramp(t, -.08, .68), 3);
  const punch = ease(t, .98, 1.15), open = ease(t, 1.19, 1.65);
  g.save();
  const scale = 1 + (soft ? .05 : 1.1) * open * open;
  g.scale(scale, scale);
  g.rotate(soft ? -.06 : -.19 + .18 * entry);
  glow(g, 0, 0, 800, 640, "#127aec", .73);
  ring(g, 318, colors(g.createRadialGradient(0, 0, 0, 0, 0, 317), [navy, "#081737", "#193c5c"]), metal(g, 315), 5);
  dial(g, 356, (soft ? .03 : .3) * t + open * .54, cyan);
  dial(g, 269, -.18 * t, gold);
  const brass = metal(g, 320);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    poly(g, brass, 247, -21, 390, -55, 912, -17, 404, 5, 312, 72);
    poly(g, navy, 269, -19, 390, -48, 862, -18, 409, -7, 326, 50);
    poly(g, cyan, 320, -8, 390, -36, 669, -24, 393, -27);
    poly(g, brass, 327, 84, 438, 14, 653, 10, 438, 36);
    g.restore();
  }
  glow(g, 0, 0, 420, 270, "#00caff", .83);
  g.save();
  const s = .91 + .09 * entry - open * .93 + .04 * punch;
  g.translate((entry - 1) * (soft ? 25 : 242), (1 - entry) * (soft ? 15 : 349) + 10 * Math.sin(t * 4));
  g.rotate((entry - 1) * (soft ? .06 : .61) + .05 - open * .27);
  g.scale(s, s * (.6 + .4 * entry));
  if (ticket?.naturalWidth && ticket.complete) {
    const h = 684 * ticket.naturalHeight / ticket.naturalWidth;
    g.drawImage(ticket, -342, -h / 2, 684, h);
  }
  else {
    g.fillStyle = brass;
    g.fillRect(-300, -148, 600, 296);
    g.fillStyle = linear(g, -285, -132, 285, 132, "#05224c", "#3175b8", "#121e4a");
    g.fillRect(-294, -142, 588, 284);
    g.strokeStyle = ivory; g.lineWidth = 2; g.strokeRect(-280, -128, 560, 256);
    ring(g, 95, null, brass, 7);
    star(g, 0, 0, 89);
    for (let i = -10; i <= 10; i++) { g.fillStyle = ivory; g.fillRect(201, i * 10, 3, 5); }
  }
  const scan = ease(t, .47, 1.11);
  flare(g, scan * 574 - 287, 0, 117, cyan, Math.sin(Math.PI * scan));
  glow(g, scan * 574 - 287, 0, 18, 234, "#fffced", Math.sin(Math.PI * scan));
  g.restore();
  if (punch) {
    ring(g, 90 + open * 390, null, "#fff7cd", 3);
    flare(g, 0, 0, 360 + open * 150, gold, (soft ? .45 : 1) * punch);
  }
  g.restore();
}


function rect(g, fill, x, y, w, h) {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
}

// Vue depuis la dernière voiture. Les feux rouges filent sous la caméra.
function tail(g, brass) {
  for (const sign of [-1,1]) {
    g.save();
    g.scale(sign,1);
    rect(g,navy,1.52,1.8,.46,.8);
    rect(g,"#4876a5",1.56,2.38,.38,.09);
    rect(g,"#13233b",.48,1.64,.95,.79);
    rect(g,"#6282a2",.48,2.3,.95,.038);
    g.restore();
  }
  poly(g, brass, -2.22, -1.65, -1.7,-2.36, 1.7,-2.36, 2.22,-1.65, 2.22,1.67, 1.94,2.14,-1.94,2.14,-2.22,1.67);
  poly(g, linear(g,0,-2.3,0,2.08,"#5d85a8","#192a4a",navy,"#121f38"), -2.14,-1.6,-1.63,-2.29,1.63,-2.29,2.14,-1.6,2.14,1.6,1.9,2.07,-1.9,2.07,-2.14,1.6);
  rect(g, navy,-2.12,-1.57,4.24,2.55);
  rect(g, brass,-2.12,-1.58,4.24,.08);
  rect(g, brass,-2.12,.96,4.24,.06);
  rect(g, cyan,-2.12,1.62,4.24,.05);
  for (const sign of [-1,1]) {
    g.save();
    g.scale(sign,1);
    rect(g, brass, .87,-1.32,.93,1.78);
    rect(g, linear(g,0,-1.3,0,.4,"#bc6740",ivory,gold,"#8a382f"), .93,-1.25,.81,1.66);
    rect(g, navy,.91,-.76,.86,.06);
    rect(g, navy,1.29,-1.26,.05,1.68);
    poly(g,brass,.05,-1.39,.75,-.71,.75,-.52,.05,-1.24);
    poly(g,brass,.05,.79,.75,.19,.75,.02,.05,.64);
    poly(g,brass,.05,1.86,1.06,1.14,1.12,1.19,.05,1.98);
    rect(g,brass,.035,-1.38,.05,2.73);
    g.translate(1.46,1.29);
    ring(g,.31,navy,brass,.06);
    ring(g,.21,"#ff5135","#ff9c6a",.05);
    flare(g,0,0,.93,"#ff3e1a");
    g.restore();
  }
  g.translate(0,-.3);
  ring(g,.56,navy,brass,.06);
  ring(g,.46,"#163254",cyan,.02);
  star(g,0,0,.82,ivory);
  flare(g,0,0,.59,cyan,.72);
}

function train(g, t, w, h, soft, rear) {
  const u = rear ? ramp(t, 1.45, 2.85) : ramp(t, 2.85, 4.28);
  const a = soft ? .4 + u * .13 : u;
  const f = Math.min(1.34 * h, .94 * w);
  const frame = Math.min(w, h);
  const x = w * (rear ? .11 + .16 * a : .29);
  const y = -frame * (rear ? .19 + .127 * Math.sin(Math.PI*a) - .13 * a : .05);
  const track = rear ? 2.3 + 4.8 * a : Math.min(7.6, .5 * w / f * 11 + 1.4);
  const height = rear ? 7.4 - 4.2 * a : 3.2 - 1.55 * a;
  const z = rear ? 18.2 - 15 * a - 15 * a * a : 24 - 15 * a * (2 - a) - 28 * a ** 6;
  const pace = soft ? t * .06 : t;
  // Repère orthonormé en mètres. L'origine verticale est sur les rails.
  const X = (a, c) => (a - track) * f / c;
  const Y = (b, c) => (height - b) * f / c;
  const side = (fill, a, b, d, m, n, e) => poly(g, fill,
    X(a, d), Y(b, d), X(a, e), Y(b, e), X(m, e), Y(n, e), X(m, d), Y(n, d));
  function panel(fill, a, b, d, m, n, e) {
    poly(g, fill, X(a, d), Y(b, d), X(m, e), Y(n, e), X(m, e), Y(5.15 - n, e), X(a, d), Y(5.15 - b, d));
  }
  // Régulateurs de bogies. La tranche fuit vers le point de fuite des rails.
  function bogie(c) {
    if (c < 2 || c > 36) return;
    g.save();
    const r = f / c * .54;
    g.translate(X(2.31, c), Y(.62, c));
    g.transform(5 * r / c, -(height - .62) * r / c, 0, r, 0, 0);
    ring(g, 1, "#070d23", "#4d7296", .12);
    ring(g, .81, "#151f36", "#edbc71", .06);
    ring(g, .65, null, cyan, .06);
    g.rotate((soft ? 1 : 7) * t);
    for (let k = 0; k < 6; k++) {
      g.rotate(TAU / 6);
      poly(g, "#6088b7", .04, 0, .32, -.61, .06, -.65, -.08, 0);
    }
    ring(g, .28, "#514632", "#fed489", .09);
    ring(g, .12, "#d0fdff", null);
    g.restore();
  }
  g.save();
  if (!rear) g.scale(-1, 1);
  g.translate(x, y);
  g.rotate(soft ? 0 : rear ? -.13 + .25 * a : .09 - .29 * a);
  const shine = linear(g, -w * .7, -h * .33, -w * .7, h * .33, "#fff8d6", "#d48736", "#fff4b1", "#94552c", "#e7b369");
  const steel = linear(g, 0, -h * .36, 0, h * .4, "#4594c4", "#1a426c", "#0c1a39", "#03051b", "#0c2243");
  const glass = linear(g, 0, -h * .15, 0, h * .026, "#b5dfff", "#fff7e2", "#fcce71", "#e98139");
  glow(g, 0, 0, w * .38, h * .26, "#80d9ff", .74);
  side("#092555", -2.6, 0, 1, 2.6, 0, 500);
  side("#071124", 2.6, 0, 1, 2.6, -.63, 500);
  side("#2da5f2", 2.64, -.4, 1, 2.64, -.29, 500);
  side("#ffdc99", 2.64, -.67, 1, 2.64, -.63, 500);
  if (!soft) {
    for (let i = 0; i < 16; i++) {
      const d = 2.6 + 38 * fraction(i * .15 - .61 * pace);
      const b = (i % 5) * 1.13 + 4.5;
      side(i % 3 ? "#96ecff66" : "#fcfaffaa", 1.8, b, d, 1.8, b + .022, d + 6);
    }
  }
  for (let j = 32; j >= 0; j--) {
    const d = 2.1 * (j + 1 - fraction(pace * 12));
    if (d > 2.5) side("#4888b8", -3.1, 0, d, 3.1, 0, d + .27);
  }
  for (const a of [-2.4, -1.7, 1.7, 2.4]) {
    side("#2386cd", a, .065, 1, a + .18, .065, 500);
    side(cyan, a, .12, 1, a + .085, .12, 500);
    if (!soft) {
      const d = 3 + 22*fraction(a*1.6+(rear ? -1 : 1)*t*1.33);
      flare(g,X(a,d),Y(.12,d),.42*f/d,cyan,.67);
    }
  }
  for (let j = 10; j >= 0; j--) {
    const d = z + (rear ? 0 : 4) + j * 13, e = d + 12.63, c = Math.max(1, d);
    if (e < 3) continue;
    // Carrosserie à pans coupés, suspensions, vitrage et marqueterie.
    if (height > 4.97) {
      side(steel, -1.68, 4.97, c, 1.68, 4.97, e);
      side(steel, -1.68, 4.97, c, -2.15, 4.33, e);
      for (const offset of [-1.4,1.32]) side(shine, offset, 5, c, offset + .08, 5, e);
      for (let k=0; k<10 && c < 39; k++) {
        const a = d + 1.2 + k * 1.06;
        if (a < 2) continue;
        side(navy,-.84,5,a,.84,5,a+.72);
        side(k % 3 ? "#78b2da" : cyan,-.84,5.04,a,.84,5.04,a+.13);
      }
    }
    side("#090c20", 1.68, 4.79, c, 1.68, .47, e + .4);
    side(steel, 1.68, 4.97, c, 2.15, 4.33, e);
    side("#d4f7f8", 1.68, 4.97, c, 1.91, 4.79, e);
    side(shine, 2.15, 4.36, c, 2.23, 4.18, e);
    side(steel, 2.23, 4.18, c, 2.23, .95, e);
    side(navy, 2.23, .95, c, 2.05, .32, e);
    side("#051028", 2.25, 4.1, c, 2.25, 2.14, e);
    side(shine, 2.25, 2.23, c, 2.25, 2.14, e);
    side("#407d99", 2.25, 2.07, c, 2.25, 2, e);
    side(shine, 2.26, 1.34, c, 2.26, 1.15, e);
    side(cyan, 2.26, 1.12, c, 2.26, 1.06, e);
    side("#71abed", 2.23, .74, c, 2.23, .64, e);
    if (c > 51) { side(glass, 2.27, 3.68, c, 2.27, 2.62, e); continue; }
    side("#e0fdff", 1.93, 4.66, c, 1.96, 4.62, e);
    side("#455885", 2.27, 1.47, c, 2.27, 1.4, e);
    side("#f2c573", 2.25, 4.08, c, 2.25, 4.05, e);
    for (let k = 0; k < 8; k++) {
      const a = d + .65 + k * 1.47;
      if (a < 1.6) continue;
      const b = a + 1.04;
      side(shine, 2.27, 3.91, a, 2.27, 2.48, b);
      side(glass, 2.27, 3.82, a + .05, 2.27, 2.56, b - .05);
      side("#252136", 2.28, 3.66, a, 2.28, 3.59, b);
      side("#152243", 2.28, 3.87, a + .26, 2.28, 2.51, a + .31);
      if (a > 26) continue;
      // Persiennes, rideaux et reflets du ciel dans la verrière.
      side("#49233d", 2.29, 3.8, a + .06, 2.29, 2.56, a + .14);
      side("#763b48", 2.29, 3.8, b - .15, 2.29, 2.56, b - .09);
      side("#623850", 2.28, 2.73, a + .13, 2.28, 2.56, a + .47);
      side("#472b41", 2.28, 2.7, b - .34, 2.28, 2.56, b - .1);
      poly(g, "#f7ffff76", X(2.29, a + .21), Y(2.61, a + .21), X(2.29, a + .8), Y(3.55, a + .8),
        X(2.29, a + .96), Y(3.55, a + .96), X(2.29, a + .39), Y(2.6, a + .39));
      side("#94aece", 2.29, 2.46, a - .04, 2.29, 2.41, b + .03);
      side("#234264", 2.28, 1.94, a, 2.28, 1.53, b);
      side("#071626", 2.28, 1.89, a + .05, 2.28, 1.58, b - .05);
      side("#c2a16b", 2.28, 1.76, a + .08, 2.28, 1.72, b - .08);
      side("#000f2c", 2.05, 4.53, a, 2.09, 4.43, b - .04);
      glow(g, X(2.26, a + .6), Y(3.53, a + .6), .74 * f / a, f / a, gold, .32);
    }
    for (const a of [d + .31, d + 6.29, e - .31]) {
      if (a < 2) continue;
      side("#346388", 2.28, 4.49, a, 2.28, .96, a + .11);
      side(shine, 2.3, 4.31, a, 2.3, 1.11, a + .04);
      star(g, X(2.3, a), Y(1.7, a), .32 * f / a);
      if (c < 25) glow(g, X(2.3, a), Y(1.7, a), .38 * f / a, .38 * f / a, gold, .5);
    }
    for (const a of [d + .9, e - 2.18]) {
      if (a < .9) continue;
      side("#050a1d", 2.18, .97, a, 2.18, .1, a + 1.12);
      bogie(a); bogie(a + 1.26);
      side("#5081b0", 2.31, .75, a, 2.31, .52, a + 1.26);
      side(cyan, 2.31, .66, a, 2.31, .59, a + 1.26);
    }
  }
  if (rear && z > 1) {
    g.save();
    g.translate(X(0,z), Y(2.6,z));
    g.scale(f/z, f/z);
    tail(g, metal(g, 2.4));
    g.restore();
  } else if (!rear && z > -2.5) {
    const d = Math.max(1, z), s = f / d;
    // Cabine vitrée et étrave en bec. Les baguettes se rejoignent sur un phare.
    panel(steel, 1.5, 4.01, d, 2.24, 4.35, z + 4.2);
    panel(linear(g, 0, -1.11 * s, 0, 1.91 * s, "#3684b9", "#163152", "#08162a", "#31638c"), 1.51, 3.64, d, 2.27, 4.19, z + 4.1);
    panel(shine, 1.51, 2.88, d, 2.29, 3.24, z + 4.11);
    panel("#0a1c3e", 1.51, 2.82, d, 2.3, 3.12, z + 4.11);
    panel("#123553", 1.51, 2.73, d, 2.31, 2.98, z + 4.1);
    const p = z + 4.1;
    if (z > 1) {
      side("#040d1d", 2.13, 1.28, z + 1.11, 2.1, .34, p);
      side("#255077", 2.19, .97, z + 1.21, 2.17, .81, p);
      bogie(z + 1.6); bogie(z + 2.9);
      side("#5788bd", 2.31, .75, z + 1.6, 2.31, .52, z + 2.9);
      side(cyan, 2.31, .66, z + 1.6, 2.31, .59, z + 2.9);
      // Vitre latérale avec montants et volets de refroidissement.
      poly(g, "#a9e3ff", X(1.55, d), Y(3.59, d), X(2.27, p), Y(4.09, p),
        X(2.27, p), Y(3.59, p), X(1.56, d), Y(3.05, d));
      const cab = linear(g, X(1.55, d), 0, X(2.27, p), 0, "#0b132c", "#1a4169", "#4b8cb3", "#132649", "#061632");
      poly(g, cab, X(1.55, d), Y(3.56, d), X(2.26, p), Y(4.05, p),
        X(2.26, p), Y(3.65, p), X(1.55, d), Y(3.11, d));
      for (let i = 0; i < 6; i++) {
        const c = z + 1.37 + i * .43, a = 1.55 + .17 * (c - z);
        side("#b1eeff91", a, 3.58 + (c - z) * .106, c, a, 3.1 + (c - z) * .128, c + .08);
        side("#0b142f", a, 2.11, c, a, 1.53, c + .21);
        side("#87c8d6", a, 2.09, c, a, 2.04, c + .18);
        side("#caa566", a, 1.54, c, a, 1.5, c + .2);
      }
      poly(g, cyan, X(1.5, d), Y(1.44, d), X(2.25, p), Y(1.3, p),
        X(2.25, p), Y(1.22, p), X(1.5, d), Y(1.38, d));
      flare(g, X(2.27, p), Y(4.27, p), s * .36, cyan, .72);
    }
    for (const side of [-1, 1]) {
      const a = 1.51 * side, b = 1.74 * side;
      poly(g, "#aafcff", X(a, d), Y(3.83, d), X(b, z + 4.1), Y(4.98, z + 4.1),
        X(0, z + 4.1), Y(5.14, z + 4.1), X(0, d), Y(3.98, d));
      poly(g, linear(g, 0, -2.1 * s, 0, -.49 * s, "#fffdee", "#4eaadd", "#081e46", "#07132c"),
        X(a, d), Y(3.68, d), X(b, z + 3.87), Y(4.78, z + 3.87), X(0, z + 3.87), Y(4.97, z + 3.87), X(0, d), Y(3.88, d));
      poly(g, shine, X(a, d), Y(3.86, d), X(b, z + 4.18), Y(4.93, z + 4.18),
        X(2.27 * side, z + 4.18), Y(4.18, z + 4.18), X(a, d), Y(3.61, d));
      poly(g, shine, X(.07 * side, d), Y(3.83, d), X(.11 * side, z + 4), Y(5.03, z + 4),
        X(0, z + 4), Y(5.16, z + 4), X(0, d), Y(3.95, d));
    }
    g.save();
    g.translate(X(0, d), Y(2.3, d)); g.scale(s, s);
    const edge = metal(g, 1.64);
    poly(g, edge, -1.53, -1.43, 0, -1.63, 1.53, -1.43, 1.55, .9, .92, 1.87, 0, 2, -.92, 1.87, -1.55, .9);
    poly(g, linear(g, 0, -1.51, 0, 1.88, "#286295", "#0b1c34", "#04101e", "#143552"), -1.47, -1.38, 0, -1.53, 1.47, -1.38, 1.49, .85, .86, 1.76, 0, 1.91, -.86, 1.76, -1.49, .85);
    for (const side of [-1, 1]) {
      g.save(); g.scale(side, 1);
      poly(g, edge, .1, .2, 1.83, -1.47, 1.51, -.51, .28, .44);
      poly(g, ivory, .1, .2, 1.83, -1.47, 1.72, -1.21, .22, .39);
      poly(g, cyan, .2, .4, 1.53, -.47, 1.51, -.27, .33, .53);
      for (let k = 0; k < 4; k++) {
        const a = .44 + k * .29;
        poly(g, edge, 0, a + .61, 1.61 - .19 * k, a - .49, 1.47 - .19 * k, a - .2, 0, a + .73);
      }
      poly(g, cyan, 0, -1.39, 1.16, -1.23, .05, -1.29);
      ring(g, .87, null, edge, .034, -1.57, -.52);
      ring(g, 1.14, null, "#84d9ff", .016, -1.57, -.88);
      star(g, 1.04, -.92, .17);
      flare(g, 1.04, -.92, .34, gold, .55);
      g.restore();
    }
    ring(g, .72, navy, edge, .084);
    ring(g, .56, "#105a96", ivory, .034);
    star(g, 0, 0, .85);
    g.restore();
    const lamp = X(0, d), light = Y(2.3, d);
    poly(g, linear(g, lamp, 0, lamp - 6 * s, 0, "#bffaff85", "#91eaff26", "#73daff00"),
      lamp, light, lamp - 6 * s, light - .12 * s, lamp - 6 * s, light + 4 * s);
    flare(g, X(0, d), Y(2.3, d), 1.77 * s, cyan);
  }
  if (!soft) {
    // Filés convergents, indépendants du nombre d’images par seconde.
    for (let i=0; i<56; i++) {
      const angle = 2.4 * i;
      const p = fraction(i * .618 + (rear ? 1 : -1) * pace * (.86 + (i % 5) * .35));
      const radius = (.13 + p * p) * frame;
      const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
      const k = .087 + .29 * p;
      poly(g, i % 4 ? "#83ddff5f" : "#ffda8aac", x, y, x * (1+k), y * (1+k), x-y*.002, y+x*.002);
    }
  }
  glow(g, 0, 0, f * .21, f * .15, "#9ed5ff", .66);
  g.restore();
}

// Les manetons suivent les roues. Les deux bielles gardent une longueur fixe.
function chassis(g, phase, speed) {
  const brass = metal(g, .93);
  const steel = linear(g,0,-.8,0,.8,"#a9d8fa","#49678e","#c9eef5","#263e5e","#112344","#6ec4f2");
  const dx = .41 * Math.cos(phase), dy = .41 * Math.sin(phase);
  for (const x of [-2.08,0,2.08]) {
    g.save();
    g.translate(x,0);
    ring(g,.85,"#020410","#081329",.08);
    ring(g,.84,navy,steel,.095);
    ring(g,.75,"#040619",brass,.036);
    ring(g,.68,null,"#4188ac",.025);
    g.save();
    g.rotate(phase);
    for(let i=0;i<10;i++) {
      g.rotate(TAU/10);
      poly(g,steel,.12,-.09,.73,-.052,.73,.067,.2,.08);
      poly(g,"#183156",.16,-.05,.72,-.014,.72,.036,.16,.046);
      rect(g,ivory,.74,-.034,.035,.068);
    }
    ring(g,.55,null,"#8ff9ffad",.013,-2,0);
    ring(g,.63,null,"#cef9ff8a",.048,1,1.9);
    ring(g,.6,null,brass,.105,2.25,4.03);
    g.restore();
    ring(g,.34,steel,"#030617",.04);
    ring(g,.26,navy,brass,.05);
    ring(g,.19,"#13274d",steel,.02);
    ring(g,.1,cyan,"#46799c",.05);
    // Jets de limaille orientés à l'opposé du déplacement.
    if (speed) {
      glow(g,0,.87,.94,.33,"#fd6e31",.77);
      flare(g,0,.87,.38,"#ff973d");
      for (let k=0;k<23;k++) {
        const d = fraction(k * .618 - phase * (.064 + (k%4) * .013) + x*.047);
        const j = -d * (1.4 + (k%5) * .32);
        const y = .86 - (k%7) * .26 * (d - d*d*.81) + d*d*.16;
        poly(g, k%3 ? "#ff9f4e" : "#ffebb6", j,y,j+.025,y+.011,j+.12+d*.18,y+.02+d*.04);
      }
    }
    g.restore();
  }
  g.save();
  g.translate(dx,dy);
  rect(g,"#040a17",-2.08,-.138,4.16,.313);
  rect(g,brass,-2.08,-.122,4.16,.246);
  rect(g,"#252b46",-2.08,-.069,4.16,.141);
  rect(g,steel,-2.08,-.052,4.16,.057);
  rect(g,ivory,-2.08,-.041,4.16,.009);
  for(let i=0;i<3;i++) {
    g.save();
    g.translate((i-1)*2.08,0);
    ring(g,.206,brass,"#060a17",.031);
    ring(g,.14,navy,steel,.023);
    ring(g,.087,"#7896ba",cyan,.019);
    g.restore();
  }
  g.restore();
}

// Travelling au ras du rail.
function wheels(g,t,w,h,soft) {
  const u = ramp(t,4.28,5.7), d = soft ? .51 : u;
  const phase = (soft ? 1.4 : 27) * u;
  const s = Math.min(w * .47, h * (.31 - d*.1 + d*d*.205));
  const span = (w + h) / s;
  g.save();
  g.rotate(soft ? 0 : -.095 + .21 * d);
  g.scale(s,s);
  g.translate((d-.55)*1.44, soft ? 0 : Math.sin(t*56)*.011);
  rect(g,"#040716",-span,-span,span*2,span+.65);
  rect(g,linear(g,0,-2.1,0,-.7,"#345579","#0b1831","#1f3a5e",navy),-span,-3,span*2,2.25);
  rect(g,metal(g,1.9),-span,-1.23,span*2,.087);
  rect(g,ivory,-span,-1.23,span*2,.019);
  rect(g,"#386688",-span,-.932,span*2,.14);
  rect(g,cyan,-span,-.87,span*2,.028);
  for(let i=-5;i<=5;i++) {
    const x = i * 1.04;
    rect(g,"#071021",x-.35,-1.68,.7,.36);
    rect(g,"#6585b3",x-.32,-1.67,.64,.041);
    rect(g,"#795335",x-.32,-1.39,.64,.031);
    star(g,x,-1.02,.108,gold);
    rect(g,"#294260",x-.18,-.78,.36,1.24);
    for(let j=0;j<7;j++) rect(g,j%2 ? "#254770" : "#6383a1",x-.22,-.62+j*.13,.44,.052);
  }
  rect(g,"#143259",-span,.865,span*2,.43);
  rect(g,linear(g,0,.88,0,1.14,"#d1efff","#4584ad",navy,"#539fd6"),-span,.88,span*2,.27);
  rect(g,cyan,-span,.88,span*2,.023);
  rect(g,cyan,-span,1.18,span*2,.043);
  for(let i=-6; i<=6; i++) {
    const x = (i - fraction(phase*.56))*1.36;
    poly(g,"#28436c",x,1.29,x+.43,1.29,x-.43,1.73,x-.9,1.73);
    poly(g,"#76b1e2",x,1.29,x+.11,1.29,x-.78,1.73,x-.9,1.73);
  }
  chassis(g,phase,!soft);
  if (!soft) {
    for(let i=0;i<29;i++) {
      const x = (fraction(i*.63 - u * (1.14 + i%3)) - .5) * span;
      const y = fraction(i*.27)*4 - 2;
      poly(g,i%4 ? "#83e5ff86" : "#ffecabce", x,y,x-.86-i%3*.39,y+.002,x,y+.012);
    }
    flare(g,(.54-u)*12,.84,.62,cyan,.73);
  }
  g.restore();
}

function windowPanel(g) {
  rect(g,metal(g,1),-.595,-.84,1.19,1.68);
  rect(g,"#070b1b",-.555,-.795,1.11,1.59);
  rect(g,linear(g,0,-.71,0,.69,"#da9355",ivory,"#fff5b7","#ffd47f","#ea9355","#b5563e"),-.49,-.71,.98,1.4);
  for (const sign of [-1,1]) {
    g.save();
    g.scale(sign,1);
    poly(g,"#643443",.49,-.71,.33,-.71,.405,-.18,.49,.21);
    poly(g,"#a55b4b",.45,-.71,.38,-.71,.46,-.08);
    poly(g,"#8a4240",.49,.19,.41,.29,.357,.69,.49,.69);
    poly(g,"#442642",.44,.69,.37,.45,.32,.412,.18,.412,.16,.69);
    rect(g,"#ad7752",.18,.41,.15,.051);
    g.restore();
  }
  rect(g,"#493038",-.49,-.43,.98,.054);
  rect(g,"#493038",-.022,-.71,.044,1.4);
  poly(g,"#f2fdff5a",-.49,.11,.08,-.69,.34,-.69,-.49,.53);
  poly(g,"#fffefa5a",-.46,.69,.49,-.61,.49,-.47,-.338,.69);
  rect(g,"#ffd683",-.595,.745,1.19,.088);
  glow(g,0,-.07,.73,.84,gold,.29);
}

// Un seul vitrage précalculé, répété sur chaque voiture sans stocker la rame.
function paneTexture() {
  const c = document.createElement("canvas");
  c.width = 224;
  c.height = 286;
  const g = c.getContext("2d");
  g.setTransform(c.width/1.36,0,0,c.height/1.73,c.width/2,c.height/2);
  windowPanel(g);
  return c;
}

function carriage(g,extent,offset,pane,blur) {
  const brass = metal(g,1.65);
  const trim = linear(g,0,-1.83,0,1.78,"#754127","#ffe3a3","#ad6b37","#ffeeb4","#795239","#e8ba6e");
  rect(g,linear(g,0,-2.05,0,1.84,"#405678","#264064","#101d38","#070e20","#14294b","#050a19"),-8.74,-2.05,17.48,3.87);
  rect(g,linear(g,0,-2.05,0,-1.72,"#87afcf","#253957","#192749","#090d21"),-8.74,-2.05,17.48,.33);
  for (const [y,thickness,color] of [[-1.96,.025,"#bbdef6"],[-1.81,.048,brass],[-1.48,.022,"#172c45"],[1.4,.045,cyan],[1.49,.084,brass],[1.72,.05,"#445574"]]) {
    rect(g,color,-8.65,y,17.3,thickness);
  }
  for(const sign of [-1,1]) {
    if (sign*offset + 1.15 > extent) continue;
    g.save();
    g.scale(sign,1);
    rect(g,linear(g,0,-1.34,0,.59,"#b8b2a1","#fdf4d7","#bfab8f","#797060","#d4c6a9"),1.49,-1.34,6.94,1.93);
    rect(g,brass,1.4,-1.43,7.04,.092);
    rect(g,brass,1.4,.58,7.04,.134);
    rect(g,ivory,1.4,.582,7.04,.023);
    for (let i=0;i<5;i++) {
      const x = 2.3 + i*1.32;
      if (x-.72+offset*sign > extent) break;
      if (x+.72+offset*sign < -extent) continue;
      g.drawImage(pane,x-.68,-1.23,1.36,1.73);
      poly(g,brass,x-.56,.78,x,1.111,x+.56,.78,x+.56,.85,x,1.205,x-.56,.85);
      poly(g,"#5283aa",x-.56,.896,x,1.245,x+.56,.896,x+.56,.932,x,1.283,x-.56,.932);
      star(g,x,.91,.129,ivory);
    }
    rect(g,trim,8.35,-1.68,.12,3.31);
    rect(g,"#0b1325",8.65,-1.68,.361,3.44);
    rect(g,"#32516a",8.68,-1.68,.065,3.44);
    rect(g,"#223a51",8.82,-1.68,.05,3.44);
    if (blur) {
      // Filé horizontal pour atténuer le scintillement des montants à grande vitesse.
      g.globalAlpha = blur;
      rect(g,linear(g,0,-1.27,0,.49,"#281d32","#ffdda1","#ffce87","#d1895d","#562539"),1.49,-1.27,6.9,1.77);
      g.globalAlpha = 1;
    }
    rect(g,trim,1.18,-1.73,.31,3.47);
    rect(g,"#1e2d49",1.24,-1.62,.19,3.25);
    rect(g,linear(g,0,-1.53,0,1.55,"#a59582",ivory,"#bca889",ivory,"#87634a"),1.27,-1.55,.13,3.1);
    star(g,1.335,0,.065,navy);
    g.restore();
  }
  rect(g,brass,-1.49,-1.74,2.98,.14);
  rect(g,brass,-1.49,1.6,2.98,.14);
  rect(g,ivory,-1.47,-1.641,2.94,.035);
  rect(g,ivory,-1.47,1.605,2.94,.035);
}

function doors(g, tint, open, light) {
  // Chaque demi-rosace part avec son vantail, dans l'épaisseur des montants.
  const metalTrim = metal(g, 1.42);
  g.save();
  g.beginPath();
  g.rect(-1.175,-1.6,2.35,3.2);
  g.clip();
  if (open) {
    rect(g,tint,-1.18,-1.6,2.36,3.2);
    glow(g,0,0,1.56,2.21,"#ffffff",.91);
    rect(g,linear(g,-1.18,0,1.18,0,tint+"d9","#ffffff00","#ffffff80","#ffffff00",tint+"d9"),-1.18,-1.6,2.36,3.2);
  }
  for(const sign of [-1,1]) {
    g.save();
    g.scale(sign,1);
    g.translate(1.21*open,0);
    rect(g,"#070d1d",0,-1.61,1.19,3.22);
    rect(g,metalTrim,.026,-1.53,1.107,3.06);
    rect(g,linear(g,-.1,-1.34,1.12,1.5,"#29486f","#0c1c37","#0b152a","#142747","#070e20"),.095,-1.47,.982,2.94);
    for (const y of [-1,1]) {
      g.save();
      g.scale(1,y);
      poly(g,metalTrim,.09,1.2,1.09,.27,1.09,.36,.09,1.29);
      poly(g,ivory,.09,1.35,1.09,.42,1.09,.449,.09,1.38);
      poly(g,"#3d5a78",.36,1.47,1.09,.79,1.09,.85,.427,1.47);
      poly(g,"#273c59",.09,1.075,.967,.26,.893,.26,.09,1.01);
      star(g,.872,1.242,.105,metalTrim);
      g.restore();
    }
    rect(g,cyan,0,-1.6,.02,3.2);
    if(light) {
      g.globalAlpha = light;
      rect(g,tint,0,-1.6,.075,3.2);
      rect(g,tint,1.109,-1.5,.044,3);
      rect(g,tint,.025,-1.526,1.08,.04);
      rect(g,tint,.025,1.484,1.08,.04);
      rect(g,linear(g,0,0,.39,0,tint+"d9",tint+"24",tint+"00"),0,-1.6,.39,3.2);
      rect(g,"#ffffff",0,-1.6,.017,3.2);
      g.globalAlpha = 1;
    }
    ring(g,.543,metalTrim,null,0,-Math.PI/2,Math.PI/2);
    ring(g,.492,navy,ivory,.013,-Math.PI/2,Math.PI/2);
    ring(g,.421,"#0a1a34",metalTrim,.047,-Math.PI/2,Math.PI/2);
    ring(g,.334,null,cyan,.009,-Math.PI/2,Math.PI/2);
    poly(g,ivory,0,-.72,.13,-.137,.489,0,.13,.137,0,.72);
    poly(g,cyan,0,-.72,.13,-.137,0,0,.13,.137,0,.72);
    if (light) {
      g.globalAlpha = light;
      ring(g,.418,null,tint,.057,-Math.PI/2,Math.PI/2);
      poly(g,tint,0,-.72,.13,-.137,.489,0,.13,.137,0,.72);
      poly(g,ivory,0,-.54,.085,-.092,.345,0,.085,.092,0,.54);
      glow(g,0,0,.89,1.02,tint,.73);
      g.globalAlpha = 1;
    }
    g.restore();
  }
  g.restore();
  if (light) {
    glow(g,0,0,2.9,2.9,tint,.22*light);
    for(const sign of [-1,1]) {
      glow(g,sign*1.144,0,.42,2.55,tint,.49*light);
      glow(g,0,sign*1.526,2.14,.42,tint,.38*light);
      flare(g,sign*1.21*open,0,.42,tint,light*.42);
    }
  }
}

function station(g,t,w,h,soft,tint,pane) {
  const { zoom, open, light } = doorState(t,soft);
  const u = 1-ramp(t,5.7,8);
  const dx = soft ? -1.46*u*u : -kinematics(t).remaining;
  const s = Math.min(w*.74,h*.63) / 2.35 * zoom;
  const extent = w/(2*s), high = h/(2*s);
  g.save();
  g.scale(s,s);
  // Seule la voiture dont les portes s'ouvrent est tracée une fois au centre.
  for(let i=Math.ceil((-extent-dx-9)/18); i<=Math.floor((extent-dx+9)/18);i++) {
    g.save();
    const x = dx + i*18;
    g.translate(x,0);
    if (high > 1.8) {
      rect(g,"#060815",-8.2,1.77,16.4,.39);
      for (const sign of [-1,1]) {
        g.save();
        g.translate(sign*6.28,2);
        g.scale(.68,.68);
        chassis(g,dx/.6,false);
        g.restore();
      }
    }
    carriage(g,extent,x,pane,soft ? 0 : .67*ease(u,.07,.63));
    if (Math.abs(x) < extent+1.5) doors(g,tint,open,light);
    g.restore();
  }
  if (high > 2.58) {
    rect(g,"#0a1322",-extent,2.59,extent*2,.29);
    rect(g,cyan,-extent,2.59,extent*2,.025);
    rect(g,"#497b9e",-extent,2.73,extent*2,.054);
  }
  if (u && !soft) {
    g.globalAlpha = Math.min(1,2*u);
    for(let j=0; j<14; j++) {
      const x = (fraction(j*.27+dx*.068)-.5) * (extent*2+2);
      const y = (fraction(j*.62)-.5)*3.76;
      poly(g,j%3 ? "#ffdea459" : "#97edff58",x,y,x-u*3,y+.01,x,y+.024);
    }
    glow(g,0,-.45,extent*1.85,.78,"#ffd287",u*.28);
    glow(g,0,1.42,extent*2,.25,cyan,u*.48);
  }
  g.restore();
}

export class Express {
  constructor(canvas, { soft = false, tint = gold } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: true });
    if (!this.ctx) throw Error("Canvas 2D indisponible");
    this.soft = soft;
    this.tint = tint;
    this.pane = paneTexture();
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    const factor = Math.min(1, Math.sqrt(1050000 / (w*h)));
    this.canvas.width = Math.round(w * factor);
    this.canvas.height = Math.round(h * factor);
    this.w = Math.max(975, 900 * w/h);
    this.h = this.w * h/w;
    this.ctx.setTransform(this.canvas.width / this.w, 0, 0, this.canvas.height / this.h, this.canvas.width/2, this.canvas.height/2);
  }

  draw(t) {
    const { ctx: g, w, h, soft } = this;
    g.clearRect(-w/2-1,-h/2-1,w+2,h+2);
    if (t < 1.45 || t > DURATION) return;
    if (t < 4.28) train(g,t,w,h,soft,t<2.85);
    else if (t < 5.7) wheels(g,t,w,h,soft);
    else station(g,t,w,h,soft,this.tint,this.pane);
  }

  destroy() {
    this.canvas = this.ctx = this.pane = null;
  }
}
