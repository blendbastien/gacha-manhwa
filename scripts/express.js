/* Le Méridien — ouverture autonome, sans dépendance au pack vidéo ou à WebGL.
 * Coordonnées en unités du cadre, origine au centre. Les distances de la rame et
 * des rails sont projetées à chaque image. Les nébuleuses sont précalculées. */
const TAU = Math.PI * 2;
const clamp = x => Math.min(1, Math.max(0, x));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const ease = (t, a, b) => { const p = ramp(t, a, b); return p * p * (3 - 2 * p); };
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
  if (k <= 0 || w < .1 || h < .1) return;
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
  glow(g, x, y, r * 2.5, 2, "#ffffff");
  star(g, x, y, r * .46, "#ffffff");
  g.restore();
}

function sky(g, bg, w, h, offset) {
  if (bg?.complete && bg.naturalWidth) {
    const s = 1.2 * Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
    const bw = bg.naturalWidth * s, bh = bg.naturalHeight * s;
    g.drawImage(bg, -bw * .5 + (.95 - offset) * .067 * w, -bh * .5 - offset * h * .04, bw, bh);
    return;
  }
  // Réseau lent ou hors ligne, l'ouverture n'attend pas l'illustration.
  g.fillStyle = linear(g, 0, -h / 2, 0, h / 2, "#030713", "#16275b", "#180e34", "#030213");
  g.fillRect(-w / 2, -h / 2, w, h);
  g.fillStyle = "#b1d5ff";
  for (let j = 0; j < 220; j++) {
    g.fillRect((fraction(13.5871 * j - offset * .1) - .5) * w, (fraction(2.8978 * j) - .5) * h, 1 + j % 3, 1 + j % 3);
  }
}

function planet(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.rotate(-.29);
  glow(g, .0, .0, 305, 305, "#4cc9ff", .62);
  const band = linear(g, -425, 0, 375, 0, "#558cff00", "#89eafe", "#fce0ff", "#46b4ff22");
  function rings(a) {
    g.save();
    g.scale(1, .14);
    for (const [radius, thickness] of [[322, 6], [351, 27], [375, 7], [410, 2]]) ring(g, radius, null, band, thickness, a, a + Math.PI);
    g.restore();
  }
  rings(Math.PI);
  ring(g, 184, colors(g.createRadialGradient(54, 63, 24, 45, 37, 235),
    ["#040b23", "#0a1746", "#1a3871", "#2986be", "#c5f7ff"]), "#c9f3ff", 1.5);
  g.save();
  g.clip();
  for (let j = 0; j < 19; j++) {
    const d = j * 18 - 164;
    g.fillStyle = j % 3 ? "#aadfff0a" : "#0a012522";
    g.beginPath();
    g.ellipse(32, d, 260, 3 + j % 4 * 3, .04, 0, TAU);
    g.fill();
  }
  g.restore();
  rings(0);
  flare(g, -148, -109, 68, "#95fdff", .5);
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

function checker(g, t, ticket, soft) {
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

// Travelling à hauteur des aiguillages. Le pas est constant dans l'espace,
// donc les traverses et arceaux proches accélèrent naturellement vers les bords.
function tracks(g, t, w, h, soft) {
  const turn = (soft ? .1 : 1) * Math.sin((t - 1.8) * 2.8);
  const x = .105 * w * turn, y = -.07 * h, speed = (t + (t - 1.48) ** 2) * (soft ? 1 : 5);
  g.save();
  g.translate(x, y);
  g.rotate(-.08 * turn);
  glow(g, 0, 0, 650, 330, "#3faaff", .83);
  for (let j = 14; j >= 0; j--) {
    const z = j + 1 - fraction(speed * .48), r = 630 / z;
    if (r > 1400) continue;
    g.globalAlpha = clamp(.2 + r / 480);
    ring(g, r, null, "#00132a", r * .05);
    ring(g, r * 1.02, null, "#efb26d", r * .009);
    ring(g, r * .975, null, cyan, Math.max(r * .012, 1));
    for (let k = 0; k < 6; k++) {
      const a = k * TAU / 6 + .15 * j;
      ring(g, r * 1.13, null, cyan, r * .01, a, a + .63);
      if (j < 5) star(g, r * .98 * Math.cos(a), r * .98 * Math.sin(a), r * .052, ivory);
    }
  }
  g.globalAlpha = 1;
  poly(g, "#031330e0", 0, 0, 2100, 1900, -2100, 1900);
  for (let j = 42; j >= 0; j--) {
    const d = 1340 / (j + 1 - fraction(speed * 2.4));
    if (d > h) continue;
    poly(g, "#b8dcff87", -1.35 * d, d, 1.35 * d, d, 1.4 * d, d * 1.033, -1.4 * d, d * 1.033);
    poly(g, "#1992c0", -.27 * d, d, 0, d * .89, .27 * d, d, 0, d * .94);
  }
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    poly(g, "#079ce5", 0, 0, 1020, 1100, 723, 1100);
    poly(g, "#e5ffff", 0, 0, 923, 1100, 803, 1100);
    poly(g, "#fff3c0", 0, 0, 1600, 1100, 1575, 1100);
    poly(g, "#2db4ff", 0, 0, 1720, 1100, 1690, 1100);
    g.restore();
  }
  flare(g, 0, 0, 193 + ease(t, 2.42, 2.84) * 490, cyan, .95);
  g.restore();
}

function train(g, t, w, h, soft) {
  const u = ramp(t, 2.64, 5);
  const x = w * .295, y = -.08 * h;
  const f = Math.min(1150, w * .69), track = 7.3;
  const z = soft ? 17 - 9 * ease(u, 0, 1) : 33 - 23 * ease(u, .018, .53) - 109 * Math.pow(ramp(u, .48, 1), 2);
  // Repère orthonormé en mètres. L'origine verticale est sur les rails.
  const X = (a, c) => (a - track) * f / c;
  const Y = (b, c) => (2.96 - b) * f / c;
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
    g.transform(5 * r / c, -2.34 * r / c, 0, r, 0, 0);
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
  g.translate(x, y);
  g.rotate(soft ? -.08 : -.05 - .17 * ease(u, .05, .6));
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
      const d = 2.6 + 38 * fraction(i * .15 - .61 * t);
      const b = (i % 5) * 1.13 + 4.5;
      side(i % 3 ? "#96ecff66" : "#fcfaffaa", 1.8, b, d, 1.8, b + .022, d + 6);
    }
  }
  for (let j = 32; j >= 0; j--) {
    const d = 2.1 * (j + 1 - fraction(t * (soft ? .6 : 8)));
    if (d > 2.5) side("#4888b8", -3.1, 0, d, 3.1, 0, d + .27);
  }
  for (const a of [-2.4, -1.7, 1.7, 2.4]) {
    side("#2386cd", a, .065, 1, a + .18, .065, 500);
    side(cyan, a, .12, 1, a + .085, .12, 500);
  }
  for (let j = 10; j >= 0; j--) {
    const d = z + 4 + j * 13, e = d + 12.63, c = Math.max(1, d);
    if (e < 3) continue;
    // Carrosserie à pans coupés, suspensions, vitrage et marqueterie.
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
  if (z > -2.5) {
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
  glow(g, 0, 0, f * .21, f * .15, "#9ed5ff", .66);
  g.restore();
}

function vault(g, t, color, soft) {
  const turn = ease(t, 4.77, 5.79), open = ease(t, 5.6, 6.37);
  const zoom = soft ? .97 : .7 + turn * .37 + 1.21 * open ** 2;
  g.save();
  g.scale(zoom, zoom);
  const brass = metal(g, 445);
  glow(g, 0, 0, 950, 850, color, .43);
  ring(g, 436, "#050e24", brass, 8);
  ring(g, 394, "#121c37", "#5588ac", 36);
  dial(g, 405, (soft ? .12 : -1.08) * turn, color);
  for (let j = 0; j < 12; j++) {
    g.rotate(TAU / 12);
    poly(g, brass, 0, -343, 60, -455, 30, -517, 0, -708, -30, -517, -60, -455);
    poly(g, navy, 0, -356, 49, -453, 0, -637, -49, -453);
    poly(g, color, 0, -426, 8, -460, 0, -580, -8, -460);
    star(g, 0, -403, 22, ivory);
  }
  g.save();
  ring(g, 348, color, null);
  g.clip();
  glow(g, 0, 0, 460, 430, "#ffffff");
  g.rotate(turn * (soft ? .03 : .48));
  for (let i = 0; i < 10; i++) {
    g.rotate(TAU / 10);
    g.save();
    g.translate(0, -open * 430);
    g.rotate(open * .35);
    const blade = linear(g, 10, -95, 220, -248, "#0b1c34", "#2a4262", "#182139", "#152943", "#091628");
    poly(g, blade, -16, -24, -98, -191, 8, -495, 351, -439, 66, -94, 15, 2);
    poly(g, brass, -9, -23, -100, -188, -30, -371, -83, -193);
    poly(g, color, -6, -14, -86, -183, -51, -137);
    poly(g, "#c2eeff65", -42, -331, -65, -212, 7, -75, -49, -217);
    poly(g, "#040923", 34, -335, -21, -220, 22, -137, 124, -331);
    poly(g, color, 51, -335, -9, -229, 5, -194, 5, -222);
    star(g, 39, -244, 22, ivory);
    g.restore();
  }
  g.restore();
  dial(g, 324, .53 - turn * .82, color);
  if (open < .7) {
    g.save();
    const s = 1 - open;
    g.scale(s, s);
    g.rotate(turn * 1.57);
    ring(g, 105, navy, brass, 15);
    ring(g, 89, "#182750", color, 2);
    ring(g, 57, "#152853", brass, 9);
    star(g, 0, 0, 118, brass);
    star(g, 0, 0, 82, color);
    g.restore();
  }
  flare(g, 0, 0, 74 + turn * 104 + open * 430, color, .7 + .28 * turn);
  g.restore();
}

function trails(g, t, w, h, line) {
  g.save();
  g.globalCompositeOperation = "lighter";
  for (let j = 0; j < 71; j++) {
    const a = j * 2.4, r = fraction(j * 9.11 + t * (.66 + j % 3 * .3));
    const dx = Math.cos(a) * w, dy = Math.sin(a) * h;
    const k = .08 + r * r;
    g.globalAlpha = .1 + .68 * r;
    const color = j % 3 ? cyan : gold;
    if (line && j % 3) {
      poly(g, color, dx * k, dy * k, dx * (k + .13), dy * (k + .13), dx * k - 1.2 * Math.sin(a), dy * k + 1.2 * Math.cos(a));
    } else star(g, dx * k, dy * k, 1 + (j % 7) * r, color);
  }
  g.restore();
}

/** Une seule boucle temporelle, libérée dès le premier lot, même en cas d'erreur GPU. */
export class Express {
  constructor(canvas, { ticket, sky, soft, tint, hint }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    if (!this.ctx) throw Error("Canvas 2D indisponible");
    this.ticket = ticket;
    this.soft = soft;
    this.tint = tint;
    this.hint = hint;
    this.bg = sky;
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    const factor = Math.min(1, Math.sqrt(1050000 / (w * h)));
    this.canvas.width = Math.round(w * factor);
    this.canvas.height = Math.round(h * factor);
    this.w = Math.max(975, 900 * w / h);
    this.h = this.w * h / w;
    this.ctx.setTransform(this.canvas.width / this.w, 0, 0, this.canvas.height / this.h, this.canvas.width / 2, this.canvas.height / 2);
  }

  draw(t) {
    const { ctx: g, w, h, soft, bg } = this;
    const late = ease(t, 4.69, 5);
    const moving = ease(t, 1.35, 2.94) + ease(t, 2.96, 4.82);
    const offset = (soft ? .05 : 1) * moving;
    sky(g, bg, w, h, offset);
    planet(g, (.29 - offset * .32) * w, h * (-.16 + offset * .026), Math.min(h / 860, w / 1470));
    if (t <= 1.64) checker(g, t, this.ticket, soft);
    else if (t < 2.8) tracks(g, t, w, h, soft);
    else if (t < 4.86) train(g, t, w, h, soft);
    else vault(g, t, t < 5.96 && this.hint ? this.hint : this.tint, soft);
    if (!soft) trails(g, t, w, h, (t > 1.41 && t < 2.84) || t > 5.84);
    const flash = Math.max(1 - Math.abs(t - 1.64) / .24, 1 - Math.abs(t - 2.8) / .19, 1 - Math.abs(t - 4.86) / .19, ease(t, 6.12, 6.4));
    if (flash > 0) {
      g.globalAlpha = flash * (soft ? .22 : .99);
      g.fillStyle = late ? "#fff6e2" : "#ccf5ff";
      g.fillRect(-w / 2, -h / 2, w, h);
      g.globalAlpha = 1;
    }
  }

  start(done) {
    this.tick = time => {
      const t = Math.max(0, (time - this.origin) * .001);
      if (t >= 6.4) return done();
      if (time - this.last >= (this.soft ? 39 : 19)) {
        this.last = time;
        try { this.draw(t); }
        catch (error) { console.warn("Gacha Manhwa | Voyage interrompu", error); return done(); }
      }
      this.raf = requestAnimationFrame(this.tick);
    };
    this.origin = performance.now();
    this.last = -Infinity;
    this.resizer = () => this.resize();
    window.addEventListener("resize", this.resizer);
    this.tick(this.origin);
  }

  destroy() {
    if (this.raf != null) cancelAnimationFrame(this.raf);
    if (this.resizer) window.removeEventListener("resize", this.resizer);
    this.ticket = this.bg = this.canvas = this.ctx = this.tick = null;
  }
}
