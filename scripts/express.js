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

// Projection sur l'axe longitudinal de la rame, en mètres. Les pans de carrosserie
// se dessinent du fond vers la caméra, sans maillage ni texture en perspective.
const black = "#040914", hull = "#121f35", blue = "#395175", trim = "#bf9b63", ice = "#9cdaff";

function lens(g,w,h,soft,t,high) {
  const d = high ? ramp(t,2.85,4.28) : ramp(t,1.45,2.85);
  const u = soft ? (high ? .26+.13*d : .45+.16*d) : d;
  const zoom = high ? ease(u,-.02,1.18) : ease(u,.52,.9);
  const a = high ? 25-18*zoom : 4.77+1.24*zoom;
  const b = high ? 19-16*zoom : .36+2.6*zoom;
  const z = high ? -1-8*(1-zoom) : -55+80*u;
  const target = high ? 12-9*zoom : Math.max(2,z+4);
  const focus = high ? 2.4 : 2.15-.48*zoom;
  const yaw = Math.atan2(a,target-z), pitch = Math.atan2(focus-b,Math.hypot(target-z,a));
  const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch);
  const f = Math.min(w*(high ? .94 : 1.63),h*(high ? 1.21-.1*zoom : 1.66-.94*zoom));
  const jitter = soft ? 0 : .0012 + .0034*zoom;
  g.translate(0,h*jitter*Math.sin(t*84));
  g.rotate(soft ? 0 : high ? -.46+.49*zoom : .12-.35*zoom);
  // Réutiliser le même point pour les milliers de sommets des panneaux.
  // Seuls les repères de phares, de roues et de dégradés doivent être conservés.
  let px,py,k;
  function project(x,y,c) {
    const length=(c-z)*ca-(x-a)*sa;
    k=f/Math.max(.15,length*cb+(y-b)*sb);
    px=-k*((x-a)*ca+(c-z)*sa);
    py=k*(length*sb-(y-b)*cb);
  }
  function p(x,y,c) {
    project(x,y,c);
    return [px,py,k];
  }
  function face(fill,...pts) {
    g.beginPath();
    for(let i=0;i<pts.length;i+=3) {
      project(pts[i],pts[i+1],pts[i+2]);
      g.lineTo(px,py);
    }
    g.closePath();
    g.fillStyle=fill;
    g.fill();
  }
  function strip(fill,x,y,l,X,Y,r) {
    g.beginPath();
    project(x,y,l); g.moveTo(px,py);
    project(X,Y,l); g.lineTo(px,py);
    project(X,Y,r); g.lineTo(px,py);
    project(x,y,r); g.lineTo(px,py);
    g.closePath();
    g.fillStyle=fill;
    g.fill();
  }
  function grad(x,y,l,X,Y,r,...palette) {
    const [a,b]=p(x,y,l),[c,d]=p(X,Y,r);
    return linear(g,a,b,c,d,...palette);
  }
  return {p,face,strip,grad,b,z,near:z+.16-1.42*sa/ca,far:Math.hypot(w,h)*.55};
}

// Aile peinte en coordonnées locales du panneau. L'étoile et les trois
// rémiges restent solidaires de la caisse lors des changements de perspective.
function wing(g) {
  g.globalAlpha*=.89;
  const tint=linear(g,0,0,1,0,"#eefbff","#64e4ff","#6879ff","#d5a4ff42");
  const gilt=linear(g,0,0,.81,.04,"#fff4c4","#b7793e","#ffdb92","#fff4c4");
  for(let i=0;i<3;i++) {
    const y=.16*i;
    g.fillStyle=i===1 ? gilt : tint;
    g.beginPath();
    g.moveTo(.04,.04+y*.42);
    g.bezierCurveTo(.36,.09+y,.61,-.3+y,1-i*.17,-.48+y*1.41);
    g.quadraticCurveTo(.4,.14+y*1.5,.04,.04+y*.42);
    g.fill();
  }
  g.beginPath();
  g.moveTo(.02,0);
  g.bezierCurveTo(.29,-.23,.41,-.49,.77,-.44);
  g.bezierCurveTo(.48,-.41,.4,-.17,.02,0);
  g.fillStyle=gilt;g.fill();
  g.beginPath();
  g.moveTo(.06,.069);g.quadraticCurveTo(.29,.335,.54,.139);
  g.quadraticCurveTo(.29,.405,.06,.069);
  g.fill();
  glow(g,.04,0,.13,.61,cyan,.51);
  g.beginPath();
  g.ellipse(.044,0,.053,.286,0,0,TAU);
  g.strokeStyle=gilt;g.lineWidth=.006;g.stroke();
  poly(g,ivory,-.033,0,.027,-.064,.042,-.31,.058,-.064,.171,0,.058,.061,.042,.31,.027,.064);
  poly(g,"#128ac7",.018,0,.042,-.117,.067,0,.042,.117);
  poly(g,cyan,.028,0,.042,-.07,.058,0,.042,.07);
  poly(g,ivory,.26,-.335,.27,-.364,.277,-.478,.284,-.357,.326,-.335,.283,-.319,.277,-.226,.27,-.32);
}
function pennant(g,v,x,y,a,X,Y,b,h) {
  const [u,w,k]=v.p(x,y,a),[r,s,q]=v.p(X,Y,b);
  if(u< -v.far || r>v.far || u-r<9 || q>k*1.4) return;
  const [dx,dy]=v.p(x,y-h,a);
  g.save();
  g.transform(r-u,s-w,dx-u,dy-w,u,w);
  wing(g);
  g.restore();
}

// Une seule vapeur texturée de 192 × 96, réutilisée sur les quatre plans.
// Les bouffées se dilatent au lieu de demander un flou sur chaque image.
function plume() {
  const c=document.createElement("canvas");
  c.width=192;c.height=96;
  const g=c.getContext("2d");
  // Turbulences sur trois échelles. Une graine fixe évite le scintillement.
  const table=new Float32Array(4096);
  let seed=427;
  for(let i=0;i<table.length;i++) {
    seed=Math.imul(seed,1664525)+1013904223|0;
    table[i]=(seed>>>0)/4294967296;
  }
  function noise(x,y) {
    const i=Math.floor(x), j=Math.floor(y), p=i+64*j;
    x-=i;y-=j;
    x=x*x*(3-2*x); y=y*y*(3-2*y);
    return (table[p]*(1-x)+table[p+1]*x)*(1-y)+(table[p+64]*(1-x)+table[p+65]*x)*y;
  }
  const image=g.createImageData(192,96), rgba=image.data;
  for(let y=0;y<96;y++) for(let x=0;x<192;x++) {
    const u=x/22+3, v=y/16+1, k=(y*192+x)*4;
    const d=noise(u,v);
    const n=.53*d+.32*noise(u*2.6+d,v*2.6+d)+.15*noise(u*5.2,v*5.2);
    const edge=clamp(1-(x/96-1)**2-(y/48-1)**2);
    rgba[k]=89+147*n;rgba[k+1]=146+110*d;rgba[k+2]=255;
    rgba[k+3]=255*edge*edge*ease(n,.31,.72);
  }
  g.putImageData(image,0,0);
  return c;
}

const trails=[[.76,"#5c8cff"],[1.08,"#79feff"],[4.14,"#c1a6ff"]];
function wake(g,v,t,fog) {
  const start=Math.max(1.7,v.z-.35), distance=kinematics(t).distance;
  g.save();
  // Le sillage suit le point de fuite du convoi.
  for(let i=0;i<trails.length;i++) {
    const [y,tint]=trails[i], x=2.49+.12*i;
    const a=Math.max(i===2 ? 6.35 : 2.33,start);
    v.strip(tint+"25",x,y-.15,a+.32,x,y+.15,70);
    v.strip(tint,x,y-.022,a,x,y+.022,61);
    for(let d=(distance+i*4.6)%12;d<49;d+=12){
      const l=Math.max(a,d), r=d+3.3;
      if(r<=l) continue;
      v.strip("#eaffff",x,y-.046,l,x,y+.037,r);
      const [u,w,k]=v.p(x,y,r);
      if(Math.abs(u)<v.far+k*.6) glow(g,u,w,1.24*k,.38*k,tint,.86);
    }
    const [u,w,k]=v.p(x,y,a);
    if(Math.abs(u)<v.far+k*.6) glow(g,u,w,k*.98,.29*k,tint,.76);
  }
  for(let i=0;i<12;i++) {
    const a=fraction(i*.617+t*1.67), d=3+a*30;
    if(d<start) continue;
    const [u,w,k]=v.p(2.57,.5+.28*a,d);
    if(Math.abs(u)>v.far+k*2)continue;
    g.globalAlpha=.72*Math.sin(Math.PI*a)*(1-ease(v.z,d-2,d+.3));
    g.drawImage(fog,u-k*2.6,w-k,5.2*k,2*k);
  }
  g.restore();
}

// Ombre du pylône, puis lueur rasante réfléchie sur le flanc métallique.
function lightSweep(v,t,l,r,top,soft) {
  const {strip}=v;
  const pos=28*fraction((soft ? 1.7 : kinematics(t).distance)/28);
  for(let base=pos+28*Math.floor((l-pos)/28);base<r;base+=28) {
    if (base+4 < l) continue;
    const beam = (shade,from,to) => {
      const start=Math.max(base+from,l),end=Math.min(base+to,r);
      if (end>start) strip(shade,2.47,.74,start,2.47,top,end);
    };
    beam("#01081c68",0,1.37);
    beam("#cce8ff34",1.37,1.8);
    beam("#abceff20",1.8,2.49);
    beam("#cce8ff0d",2.49,4);
  }
}

function track(g,v,t,soft) {
  const {p,strip,face,z}=v;
  const d = soft ? t*2 : kinematics(t).distance;
  const l=v.near, r=196;
  // Travées parallèles au rail. Les montants opposés donnent l'échelle de la voie.
  for(let j=12;j>=0;j--) {
    const k=z+14*(j+fraction((d-z)/14));
    const [x,y,s]=p(-3.76,3.8,k);
    if(Math.abs(x)>v.far+3*s) continue;
    strip(black,-3.82,-1,k,-3.82,7.36,k+.45);
    strip(blue,-3.7,-1,k,-3.7,7.37,k+.082);
    face("#0b1628",-3.82,7.36,k,-3.82,6.8,k,-2.36,8.16,k,-2.36,8.71,k);
    strip(hull,-3.86,-1,k,2.76,-1,k+.46);
    strip("#496380",-3.64,4.92,k,-3.64,7.16,k+.33);
    strip("#d4efff",-3.61,4.92,k,-3.61,7.16,k+.14);
    strip("#e6b170",-3.73,2.86,k,-3.73,3.13,k+.49);
    if(j<5) glow(g,x,y-s*2.15,s*.38,s*2.2,ice,.47);
  }
  strip("#040a15",-2.65,-.16,l,2.65,-.16,r);
  strip("#071125",2.65,-.14,l,2.65,-1.06,r);
  strip(blue,2.65,-.48,l,2.65,-.54,r);
  strip("#93cdff",2.66,-.32,l,2.66,-.286,r);
  strip("#aa8f6c",2.65,-.94,l,2.65,-.99,r);
  for(let i=40;i>=0;i--) {
    const j = l+1.65*(i+fraction((d-l)/1.65));
    strip("#293a52",-2.59,-.121,j,2.59,-.121,j+.36);
    strip("#627f96",-2.59,-.111,j,2.59,-.111,j+.058);
    strip(i%4?"#709fce":"#d6eeff",2.66,-.51,j,2.66,-.71,j+.28);
  }
  for(const x of [-2.46,-1.46,1.32,2.26]) {
    strip("#121f38",x+.19,0,l,x+.19,-.17,r);
    strip("#698ca6",x,.015,l,x+.19,.015,r);
    strip(x<0?"#a4d5ff":"#b3d5ec",x+.03,.02,l,x+.105,.02,r);
    strip("#42a2ee",x+.19,-.03,l,x+.19,-.11,r);
  }
  const [x,y,s]=p(0,0,r);
  glow(g,x,y,43*s,14*s,"#8cbaf9",.68);
}

function cars(g,v,t,soft) {
  const {p,face,strip,z,b,grad}=v;
  for(let j=7;j>=0;j--) {
    const c=16+18*j,e=c+17.51;
    if(e<z-9) continue;
    const l=Math.max(z-10,c);
    const near=c-z<57, close=c-z<24;
    const coat=grad(2.28,5,l+5,2.28,.6,l+5,"#7f99b2","#202f47","#101a2b","#344360","#060914");
    strip(black,2.04,.23,l,2.04,4.22,e+.51);
    if (b>4.9) {
      strip(coat,-1.89,4.94,l,1.89,4.94,e);
      strip(blue,-1.86,4.95,l,-1.71,4.95,e);
      strip("#6a7891",1.62,4.95,l,1.76,4.95,e);
      strip("#17243b",-.95,4.97,l,.95,4.97,e);
      if(near) for(let d=c+2;d<e;d+=3.8) {
        strip(black,-.82,5,d,.82,5,d+2.8);
        for(let k=0;k<7;k++) strip(blue,-.81,5.02,d+k*.4,.81,5.02,d+k*.4+.17);
      }
    }
    strip(blue,1.85,4.96,l,2.34,4.36,e);
    strip("#9eb7ca",1.93,4.86,l,2.01,4.76,e);
    strip(coat,2.34,4.36,l,2.34,.86,e);
    strip("#0a1424",2.34,4.11,l,2.34,2.08,e);
    strip("#92cbf9",2.34,4.16,l,2.34,4.11,e);
    strip(trim,2.34,2.18,l,2.34,2.12,e);
    strip("#8195a5",2.34,1.11,l,2.34,1.05,e);
    strip("#354860",2.34,.85,l,2.12,.43,e);
    if(!near) {
      strip("#f3c491",2.35,3.42,l,2.35,2.66,e);
      strip("#0a1527a9",2.38,4.61,l,2.38,.73,e);
      continue;
    }
    for(let i=0;i<10;i++) {
      const d=c+.74+i*1.65, k=d+1.31;
      if(k<z-7) continue;
      const lit=(i+j*3)%5!==0;
      strip("#476081",2.35,3.89,d,2.35,2.36,k);
      strip("#0b1220",2.35,3.86,d+.034,2.35,2.43,k-.034);
      strip(lit?"#e0ad7b":"#335275",2.35,3.73,d+.11,2.35,2.56,k-.11);
      strip(lit?"#ffeac9":"#b5e3ff",2.35,3.59,d+.12,2.35,3.25,k-.12);
      strip("#201c30",2.35,3.76,d+.28,2.35,2.48,d+.34);
      strip("#31374c",2.35,2.9,d+.38,2.35,2.53,d+.75);
      if(!close) continue;
      face("#aff1ff65",2.36,2.61,d+.32,2.36,3.6,k-.39,2.36,3.6,k-.2,2.36,2.61,d+.58);
      strip(black,2.36,1.85,d,2.36,1.34,k);
      strip("#758699",2.36,1.78,d,2.36,1.71,k);
      strip(black,2.36,4.43,d-.19,2.36,1.05,d-.13);
      strip("#647897",2.36,4.44,d-.13,2.36,1.05,d-.09);
      strip("#111b27",2.24,4.49,d,2.28,4.44,k);
      if (lit) {
        const [x,y,s]=p(2.36,3.16,d+.64);
        glow(g,x,y,.84*s,1.1*s,"#ffd7a3",.33);
      }
    }
    for(const d of [c+.84,e-3.78]) {
      strip("#19314b",2.32,.68,d,2.32,.3,d+2.86);
      strip("#8ba8c7",2.36,.64,d,2.36,.57,d+2.86);
      strip("#8bd6ff",2.35,.49,d+.26,2.35,.42,d+.93);
    }
    if(close) for(let d=c+.56;d<e-4;d+=5.76) pennant(g,v,2.38,1.46,d,2.38,1.46,d+5.1,.89);
    lightSweep(v,t,l,e,4.4,soft);
  }
}

// Tablier profilé, carénage en trois volumes, verrière en pente et lames de phare.
function nose(g,v,t,soft) {
  const {p,grad,face,strip,z,b}=v;
  if (z>21.5) return;
  const shade=grad(2.26,4.52,10,2.26,.5,10,"#6e89a2","#344865","#1a2a3e","#132138","#080b1b","#324259");
  const glass=grad(0,4.77,6.51,0,2.34,1,"#e8faff","#6494bc","#1e405f","#142641","#080d19","#17294e");
  const crest=grad(0,4.9,7,0,2.4,.61,"#96b3c9","#475b6d","#1e2d46","#62788c","#1a2537");
  const prow=grad(0,2.8,.34,0,.24,.1,"#6c819b","#1d3453","#061127","#112037","#080e1a");
  // Compartiment moteur.
  strip(black,2.03,4.03,3.54,2.03,.12,16.3);
  face(black,0,.24,.012,1.83,.26,1.17,2.31,.53,5,2.31,4.21,6.31,1.8,4.77,6.31,0,4.88,6.22,0,2.76,.18);
  strip("#273445",2.01,.36,1.29,2.01,.08,16.06);
  for(const k of [3.4,4.75,7.23,8.58,12.76,14.11]) {
    const [x,y,s]=p(2.28,.49,k),[xr,yr]=p(2.28,.49,k+.51);
    if(Math.abs(x)>v.far+2*s || xr>x) continue;
    g.save();
    g.transform(xr-x,yr-y,0,.48*s,x,y);
    ring(g,1,"#070b1a","#455879",.08);
    ring(g,.76,"#141d2e","#28375a",.09);
    ring(g,.38,"#284067","#547e9a",.04);
    g.restore();
    strip(black,2.29,.89,k-.41,2.29,.58,k+.44);
    strip("#60799b",2.29,.82,k-.41,2.29,.77,k+.44);
  }
  strip(shade,2.31,4.18,6.19,2.31,.84,15.92);
  strip("#657d95",1.82,4.86,6.19,2.31,4.18,15.92);
  strip("#cddbe2",1.85,4.84,6.19,1.93,4.72,15.92);
  strip(black,2.31,3.89,6.42,2.31,2.31,15.61);
  strip(blue,2.31,3.73,6.5,2.31,2.43,15.59);
  for(let i=0;i<32;i++) {
    const d=6.67+i*.279;
    face("#091126",2.32,3.61,d,2.32,3.61,d+.19,2.32,2.54,d+.04,2.32,2.54,d-.15);
    face("#7891b4",2.32,3.61,d,2.32,3.61,d+.039,2.32,2.54,d-.11,2.32,2.54,d-.15);
    if(i%8===0) {
      strip("#090e1f",2.34,4.06,d-.26,2.34,1.2,d-.11);
      strip(blue,2.34,4.04,d-.11,2.34,1.23,d-.057);
      strip("#ace9ff",2.35,3.84,d-.22,2.35,2.57,d-.15);
    }
    strip(i%8?"#071021":"#eda459",2.32,1.87,d,2.32,1.48,d+.13);
    strip("#557085",2.32,1.87,d,2.32,1.85,d+.13);
  }
  strip(black,2.32,1.12,3,2.32,.56,15.92);
  strip(trim,2.32,1.07,3,2.32,1.02,15.92);
  strip("#8ad8ff",2.32,.92,3,2.32,.85,15.92);
  strip(trim,2.32,2.17,6.18,2.32,2.11,15.92);
  strip("#d6edff",2.32,4.22,6.18,2.32,4.17,15.92);
  for(const k of [6.8,9.04,11.28,13.52]){
    strip("#96b8d5",2.333,2.028,k,2.333,1.995,k+.38);
    strip("#3e5478",2.333,1.951,k,2.333,1.923,k+.57);
    strip(black,2.333,1.39,k,2.333,1.21,k+1.57);
    strip("#445269",2.333,1.21,k,2.333,1.17,k+1.57);
    for(let i=0;i<5;i++){
      const c=k+1.25+i*.12;
      strip("#93b0c1",2.34,2,c,2.34,1.92,c+.05);
    }
  }
  if (b>4.5) {
    strip(crest,-1.85,4.86,6.19,1.85,4.86,15.92);
    for(const x of [-1.57,1.45]) {
      strip(black,x,4.87,6.23,x+.28,4.87,15.93);
      strip("#89c8ef",x+.09,4.88,6.23,x+.17,4.88,15.93);
    }
    for(let i=0;i<2;i++) {
      const d=6.62+4.62*i;
      strip(black,-1.05,4.89,d,1.05,4.89,d+3.89);
      for(let k=0;k<15;k++) {
        const c=d+.08+k*.248;
        strip("#415a71",-.98,4.96,c,.98,4.96,c+.129);
        strip("#748da8",-.98,4.96,c,.98,4.96,c+.044);
      }
    }
  }
  for(let d=6.57; d<15; d+=4.5) pennant(g,v,2.36,1.59,d,2.36,1.62,d+4.33,.98);
  lightSweep(v,t,6.3,15.95,4.51,soft);
  if(z>12) return;
  // Les deux flancs suivent le même profil triangulé.
  function mirrored(sign) {
    return (fill,...pts)=>{
      if(sign<0) for(let i=0;i<pts.length;i+=3) pts[i]=-pts[i];
      face(fill,...pts);
    };
  }
  for(const s of [-1,1]) {
    const q=mirrored(s);
    q(shade,1.42,2.68,.55,2.31,4.18,6.3,2.31,.83,6.3,1.88,.29,1.17);
    q("#0a1422",1.56,2.15,.62,1.94,.37,1.14,1.86,.34,1.1,1.5,2.05,.48);
    q("#0a101b",1.61,1.86,.64,2.32,2.56,6.32,2.32,2.42,6.32,1.61,1.73,.64);
    q(trim,1.63,1.71,.64,2.32,2.21,6.32,2.32,2.11,6.32,1.63,1.64,.64);
    q("#a5c7de",1.76,1.14,.91,2.32,1.09,6.21,2.32,1.04,6.21,1.76,1.07,.91);
    q(black,1.84,.92,.89,2.32,.79,6.3,2.31,.42,6.3,1.88,.29,1.12);
    q(crest,1.42,2.66,.47,1.86,4.87,6.2,2.32,4.19,6.24,2.28,3.65,5.87,1.53,2.44,.68);
    q(grad(1.84,2.51,2,2.25,4.11,6,"#080f20","#203c56","#0e1e3d","#84b7da"),1.76,2.75,1.84,2.22,3.98,5.99,2.22,2.84,5.99,1.76,2.53,1.84);
    q("#bfe9ff",1.76,2.76,1.84,2.23,4.04,5.99,2.23,3.98,5.99,1.76,2.71,1.84);
    for(let i=0;i<3;i++) {
      const d=3.92+i*.63,x=2.01+i*.07;
      q(black,x,3.34+i*.19,d,x,3.39+i*.19,d+.083,x,2.68+i*.046,d+.083,x,2.68+i*.046,d);
    }
    q("#31465c",1.76,1.47,1.31,2.26,1.85,5.94,2.26,1.29,5.94,1.76,1.2,1.31);
    for(let i=0;i<14;i++) {
      const c=1.79+i*.272,x=1.82+i*.03;
      q(black,x,1.5+i*.022,c,x+.016,1.51+i*.022,c+.16,x+.016,1.3,c+.16,x,1.3,c);
    }
    q(crest,0,2.74,.22,0,4.98,6.2,1.9,4.91,6.2,1.48,2.4,.6);
    q(glass,.047,2.97,1.23,.085,4.89,6.12,1.75,4.78,6.12,1.45,2.75,1.49);
    q("#a8e8ff78",.12,4.31,4.67,.11,4.79,5.89,1.73,4.68,5.89,1.61,3.95,4.37);
    q("#bfdcff5c",.15,3.05,1.54,.59,3.36,2.29,1.62,4.24,4.84,1.12,3.82,3.67);
    q("#070f22",.008,2.89,1.06,.02,4.93,6.18,.084,4.93,6.18,.047,2.89,1.06);
    q(ice,.085,4.83,6.05,1.7,4.74,6.05,1.7,4.68,5.95,.072,4.79,5.95);
    q("#91a4b9",1.48,2.89,1.73,1.83,4.85,6.06,1.94,4.72,6.06,1.55,2.78,1.73);
  }
  pennant(g,v,1.77,1.41,1.32,2.28,1.41,6.02,.82);
  if(z>6) return;
  for(const s of [-1,1]) {
    const q=mirrored(s);
    q(prow,0,2.77,.16,1.56,2.53,.61,1.88,.35,1.18,0,.22,.02);
    q("#819ab3",0,2.74,.15,1.56,2.56,.61,1.55,2.47,.62,0,2.68,.14);
    q(black,0,2.56,.09,1.63,2.27,.64,1.61,1.72,.69,0,1.43,.04);
    q("#253349",0,1.32,.04,1.68,1.61,.71,1.84,.53,.98,0,.37,.11);
    q("#566e8d",.37,1.38,.26,1.65,1.57,.65,1.63,1.51,.65,.38,1.31,.26);
    q("#080e1e",0,1.26,.04,1.56,1.45,.64,1.71,.63,.94,0,.49,.11);
    q("#b89462",0,.48,.12,1.84,.53,1.05,1.83,.47,1.05,0,.42,.12);
    q("#7494a7",.27,1.37,.11,1.72,1.66,.72,1.73,1.61,.72,.24,1.31,.11);
    q("#63d8ff",.17,1.74,.09,1.58,2.26,.63,1.59,2,.63,.32,1.62,.17);
    q("#ffffff",.22,1.73,.09,1.55,2.2,.63,1.55,2.05,.63,.32,1.69,.17);
    for(let k=0;k<7;k++) {
      const y=.58+k*.09;
      q("#4b6074",.24,y,.14,1.48,y+.11,.86,1.48,y+.15,.86,.24,y+.029,.14);
    }
    q(black,0,.34,-.03,.39,.39,.19,.33,.92,.22,0,1.02,-.05);
    q("#9baec1",.29,.43,.13,.36,.44,.17,.31,.87,.17,.24,.92,.12);
    q(trim,0,2.68,.14,.08,2.64,.17,.045,1.05,.08,0,1,.08);
    if (z>-.5&&s<0) continue;
    const [x,y,k]=p(s*1.13,2.015,.48);
    if(Math.abs(x)>v.far+2*k) continue;
    const axis=p(s*1.02,1.07,-8.2);
    poly(g,linear(g,x,y,axis[0],axis[1],"#acdeff7a","#78c1ff17","#acdeff00"),x-k*.31,y,
         axis[0]-k*.96,axis[1]+1.46*k,axis[0]+k*.58,axis[1]-k*.41,x+k*.31,y);
    glow(g,x,y,k*1.18,k*.61,"#48cfff",.8);
    glow(g,x,y,k*.5,k*.15,"#ffffff",1);
    glow(g,x,y,k*4.9,k*.063,"#dcfcff",.96);
  }
  const [x,y,k]=p(0,1.91,-.01);
  star(g,x,y,.3*k,"#d4ebff");
}

function train(g,t,w,h,soft,high,fog) {
  g.save();
  const v=lens(g,w,h,soft,t,high);
  track(g,v,t,soft);
  cars(g,v,t,soft);
  nose(g,v,t,soft);
  if(fog) wake(g,v,t,fog);
  g.restore();
}
// Les manetons suivent les roues. Les deux bielles gardent une longueur fixe.
function chassis(g, phase, speed) {
  const brass=linear(g,0,-.8,0,.8,"#090e1f","#6e7c91","#10152a","#475a72","#a88868");
  const steel = linear(g,0,-.8,0,.8,"#7699bd","#243653","#a3bad2","#263e5e","#0c1424","#496581");
  const dx = .41 * Math.cos(phase), dy = .41 * Math.sin(phase);
  for (const x of [-2.08,0,2.08]) {
    g.save();
    g.translate(x,0);
    ring(g,.85,"#020410","#081329",.08);
    ring(g,.84,navy,steel,.095);
    ring(g,.75,"#040619",brass,.036);
    ring(g,.68,null,"#50607b",.025);
    ring(g,.782,null,"#5daaff7a",.046);
    ring(g,.79,null,ice,.011);
    g.save();
    g.rotate(phase);
    for(let i=0;i<10;i++) {
      g.rotate(TAU/10);
      poly(g,steel,.12,-.09,.73,-.052,.73,.067,.2,.08);
      poly(g,"#070f20",.16,-.05,.72,-.014,.72,.036,.16,.046);
      rect(g,"#607787",.74,-.034,.035,.068);
      rect(g,black,.43,-.033,.22,.07);
      rect(g,"#999694",.33,-.018,.038,.038);
    }
    ring(g,.79,null,cyan,.027,-2.61,-1.23);
    ring(g,.79,null,"#bf9aff",.026,.52,1.91);
    ring(g,.55,null,"#778fa9ad",.013,-2,0);
    ring(g,.63,null,"#a3c2d58a",.048,1,1.9);
    ring(g,.6,null,brass,.105,2.25,4.03);
    g.restore();
    ring(g,.34,steel,"#030617",.04);
    ring(g,.26,navy,brass,.05);
    ring(g,.19,"#13274d",steel,.02);
    ring(g,.102,"#1f314c",steel,.042);
    ring(g,.086,black,trim,.01);
    ring(g,.056,steel,null);
    g.save();
    g.rotate(phase);
    for(let i=0;i<8;i++){
      g.rotate(TAU/8);
      rect(g,"#657a94",.185,-.013,.028,.026);
    }
    g.restore();
    // Jets de limaille orientés à l'opposé du déplacement.
    if (speed) {
      glow(g,0,.87,1.37,.37,"#fd6e31",.48+.23*Math.sin(phase*1.73+x));
      glow(g,0,.87,.47,.088,"#fff4dd",.78);
      for (let k=0;k<16;k++) {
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
  for(let j=0;j<20;j++){
    const x=(j-10)*.207;
    rect(g,"#131e32",x,-.112,.031,.018);
    rect(g,"#637188",x,.081,.031,.018);
  }
  for(let i=0;i<3;i++) {
    g.save();
    g.translate((i-1)*2.08,0);
    ring(g,.206,brass,"#060a17",.031);
    ring(g,.14,navy,steel,.023);
    ring(g,.087,"#283752",steel,.019);
    ring(g,.043,"#061428","#6c7f95",.011);
    g.restore();
  }
  g.restore();
}

// Travelling au ras du rail.
function wheels(g,t,w,h,soft,fog) {
  const u = ramp(t,4.28,5.7), d = soft ? .51 : u;
  const phase = (soft ? 1.4 : 45) * u;
  const s = Math.min(w * .59, h * (.39 - d*.2 + d*d*.25));
  const span = (w + h) / s;
  g.save();
  g.rotate(soft ? 0 : -.174 + .28 * d);
  g.scale(s,s);
  g.translate((d-.5)*3.93, soft ? 0 : Math.sin(t*56)*.016);
  rect(g,"#040716",-span,-span,span*2,span+.65);
  rect(g,linear(g,0,-2.1,0,-.7,"#345579","#0b1831","#1f3a5e",navy),-span,-3,span*2,2.25);
  rect(g,blue,-span,-1.23,span*2,.087);
  rect(g,ivory,-span,-1.23,span*2,.019);
  rect(g,"#386688",-span,-.932,span*2,.14);
  rect(g,"#4f9ebc",-span,-.87,span*2,.022);
  for(let i=-9;i<=9;i++) {
    const x = i * 1.04;
    rect(g,"#071021",x-.35,-1.68,.7,.36);
    rect(g,"#6585b3",x-.32,-1.67,.64,.041);
    rect(g,"#795335",x-.32,-1.39,.64,.031);
    rect(g,black,x-.41,-1.14,.86,.16);
    for(let j=0;j<7;j++){
      rect(g,"#3e516b",x-.35+j*.102,-1.13,.027,.12);
      rect(g,"#a4a8ae",x-.32+j*.102,-1.102,.008,.072);
    }
    rect(g,"#8897a5",x-.43,-1.55,.026,.29);
    rect(g,trim,x-.32,-1.48,.21,.03);
    rect(g,"#294260",x-.18,-.78,.36,1.24);
    for(let j=0;j<7;j++) rect(g,j%2 ? "#152338" : "#486180",x-.22,-.62+j*.13,.44,.052);
  }
  rect(g,"#143259",-span,.865,span*2,.43);
  rect(g,linear(g,0,.88,0,1.14,"#d1efff","#4584ad",navy,"#539fd6"),-span,.88,span*2,.27);
  rect(g,cyan,-span,.88,span*2,.023);
  rect(g,"#477397",-span,1.18,span*2,.043);
  for(let i=-6; i<=6; i++) {
    const x = (i - fraction(phase*.56))*1.36;
    poly(g,"#28436c",x,1.29,x+.43,1.29,x-.43,1.73,x-.9,1.73);
    poly(g,"#76b1e2",x,1.29,x+.11,1.29,x-.78,1.73,x-.9,1.73);
  }
  chassis(g,phase,!soft);
  if(w>h*1.62 || d<.3 || d>.7) {
    for(const sign of [-1,1]){
      g.save(); g.scale(sign,1);
      const steel=linear(g,0,-.48,0,.47,"#0f1822","#70829b","#28384c","#101628");
      rect(g,steel,3.04,-.73,2.38,1.02);
      rect(g,black,3.17,-.55,2.08,.72);
      for(let j=0;j<20;j++)rect(g,steel,3.24+j*.096,-.46,.038,.57);
      rect(g,"#050917",3.41,.29,1.56,.36);
      rect(g,"#58788b",3.06,.31,2.34,.036);
      rect(g,trim,3.42,.51,1.53,.03);
      rect(g,"#334457",3.46,.55,1.48,.07);
      g.restore();
    }
  }
  if (!soft) {
    for(let i=0;i<29;i++) {
      const x = (fraction(i*.63 - u * (1.14 + i%3)) - .5) * span;
      const y = fraction(i*.27)*4 - 2;
      poly(g,i%4 ? "#83e5ff86" : "#ffecabce", x,y,x-.86-i%3*.39,y+.002,x,y+.012);
    }
    const sweep=span*(fraction(.97-u*3.1)-.5);
    rect(g,linear(g,sweep-.86,0,sweep+.86,0,"#03102400","#040819cf","#aacfff58","#8db4d700"),sweep-.86,-span,1.72,2*span);
    glow(g,sweep,.84,1.51,.18,ice,.61);
    rect(g,linear(g,0,-1.29,0,-.51,"#457def00","#35befe5b","#4768fa00"),-span,-1.29,span*2,.78);
    rect(g,cyan,-span,-.87,span*2,.02);
    for(let i=0;i<14;i++){
      const a=fraction(i*.618+u*2.7), x=4.4-8.8*a;
      const y=.77-.47*fraction(i*.19)*a+.084*Math.sin(17*a+i);
      g.globalAlpha=(.27+.32*a)*Math.sin(Math.PI*a);
      g.drawImage(fog,x-1.42,y-.39,2.84,.42+.83*a);
    }
  }
  g.restore();
}

function windowPanel(g) {
  rect(g,black,-.615,-.84,1.23,1.68);
  rect(g,linear(g,0,-.8,0,.8,"#3e5a78","#22354d","#aab4bb","#162436"),-.582,-.812,1.164,1.624);
  rect(g,black,-.564,-.79,1.128,1.58);
  rect(g,linear(g,0,-.71,0,.69,"#402e31","#edb66c","#ffebbe","#e5b57e","#65473e","#25243b"),-.499,-.72,.998,1.4);
  rect(g,"#f6d79d",-.496,-.57,.993,.027);
  rect(g,"#755041",-.495,-.46,.99,.043);
  for (const sign of [-1,1]) {
    g.save();
    g.scale(sign,1);
    poly(g,"#302238",.49,-.71,.42,-.71,.37,.017,.41,.69,.49,.69);
    poly(g,"#a06a4f",.455,-.68,.373,-.68,.411,-.047);
    poly(g,"#4d3540",.49,.18,.41,.29,.357,.69,.49,.69);
    poly(g,"#211e2c",.46,.69,.38,.27,.325,.203,.13,.203,.091,.69);
    rect(g,"#715349",.144,.22,.18,.018);
    rect(g,"#eebd8a",.274,.28,.022,.053);
    g.restore();
  }
  rect(g,"#443543",-.499,-.399,.998,.054);
  rect(g,"#202132",-.31,-.716,.029,1.4);
  poly(g,"#aaddff44",-.49,.11,.08,-.69,.34,-.69,-.49,.53);
  poly(g,"#bac8ff40",-.46,.69,.49,-.61,.49,-.47,-.338,.69);
  rect(g,"#8897a5",-.595,.745,1.19,.04);
  glow(g,0,-.16,.71,.63,"#ffc97b",.14);
}

// Un vitrage par instance, répété sans allocations pendant le freinage.
function paneTexture() {
  const c=document.createElement("canvas");
  c.width=224;c.height=286;
  const g=c.getContext("2d");
  g.setTransform(c.width/1.36,0,0,c.height/1.73,c.width/2,c.height/2);
  windowPanel(g);
  return c;
}

function carriage(g,extent,offset,pane,blur) {
  const steel=linear(g,0,-1.96,0,1.73,"#596e84","#1c2a43","#0c1421","#28334a","#0a1422","#243145","#060a13");
  const edge=linear(g,0,-1.6,0,1.62,"#8d9caa","#1e2d44","#4e607b","#0e1c2e","#485f7d");
  rect(g,black,-9.02,-2.05,18.04,3.88);
  rect(g,steel,-8.77,-2.02,17.54,3.84);
  rect(g,"#547392",-8.76,-1.981,17.52,.038);
  rect(g,black,-8.76,-1.856,17.52,.077);
  rect(g,"#c7e9fc",-8.76,-1.83,17.52,.021);
  rect(g,trim,-8.76,1.49,17.52,.028);
  rect(g,"#4b7f9b",-8.76,1.55,17.52,.043);
  for(const sign of [-1,1]) {
    if(sign*offset+1.15>extent) continue;
    g.save();
    g.scale(sign,1);
    rect(g,black,1.52,-1.4,6.98,2.1);
    rect(g,"#586f86",1.56,-1.395,6.91,.039);
    rect(g,trim,1.52,.56,6.94,.035);
    rect(g,"#6b7a89",1.52,.653,6.94,.051);
    rect(g,"#3c566d",1.52,.81,6.94,.035);
    for(let i=0;i<5;i++){
      const x=2.3+i*1.32;
      if(x-.74+offset*sign>extent+.2) break;
      if(x+.74+offset*sign<-extent-.2) continue;
      g.drawImage(pane,x-.68,-1.23,1.36,1.73);
      if(i===2 || (i===1 && sign<0)) rect(g,"#163456c9",x-.51,-1.077,1.02,1.383);
      rect(g,black,x-.624,.93,1.247,.354);
      rect(g,edge,x-.63,1.28,1.26,.04);
      rect(g,"#747e8c",x-.631,.95,1.26,.017);
      rect(g,black,x-.64,-1.62,.036,2.84);
      if(blur<.5) {
        for(let j=0;j<14;j++){
          const a=x-.546+j*.08;
          poly(g,"#2b3b53",a,.998,a+.021,.998,a-.033,1.217,a-.054,1.217);
        }
        for(const y of [-1.57,-1.498,1.347]) rect(g,"#657a94",x-.596,y,.033,.026);
      }
    }
    g.save();
    g.translate(1.8,1.12);g.scale(4.95,.71);
    wing(g);
    g.restore();
    rect(g,linear(g,0,.46,0,.94,"#3286ff00","#319fff57","#447eff00"),1.51,.46,6.93,.48);
    rect(g,cyan,1.51,.674,6.93,.017);
    rect(g,edge,8.35,-1.68,.12,3.31);
    rect(g,"#0b1325",8.65,-1.68,.36,3.44);
    rect(g,"#32516a",8.68,-1.68,.065,3.44);
    rect(g,"#223a51",8.82,-1.68,.05,3.44);
    if(blur) {
      // Un liseré continu aux vitesses élevées évite le scintillement des montants.
      g.globalAlpha=blur;
      rect(g,linear(g,0,-1.27,0,.49,"#0a1a33","#e2bd91","#f1b878","#b4714e","#11162f"),1.49,-1.27,6.9,1.77);
      g.globalAlpha=1;
    }
    rect(g,edge,1.18,-1.73,.34,3.47);
    rect(g,black,1.225,-1.62,.246,3.25);
    rect(g,edge,1.331,-1.62,.106,3.25);
    rect(g,trim,1.193,-1.61,.024,3.22);
    rect(g,ice,1.268,-1.34,.023,1.08);
    for(let j=0;j<7;j++) rect(g,"#7794b1",1.331,.88+.057*j,.106,.019);
    rect(g,"#0d1629",1.51,-.22,.173,.477);
    rect(g,"#6e899f",1.53,-.196,.13,.18);
    rect(g,ice,1.561,-.156,.062,.032);
    rect(g,"#79d7ff",1.56,.092,.032,.069);
    rect(g,"#e29c5f",1.61,.092,.023,.069);
    g.restore();
  }
  rect(g,edge,-1.52,-1.74,3.04,.14);
  rect(g,black,-1.52,1.6,3.04,.14);
  rect(g,"#a5c1d9",-1.49,-1.673,2.98,.023);
  rect(g,"#8395ab",-1.49,1.615,2.98,.019);
}

function doors(g,tint,open,light) {
  // La rosace de verrouillage se sépare avec les battants qui disparaissent
  // dans les montants du sas. Les commandes et repères du quai restent fixes.
  const satin=linear(g,-1.08,-1.31,1.1,1.62,"#434b58","#ceb587","#675442","#ffe5ae","#6a5a46","#aa8965");
  const steel=linear(g,0,-1.46,0,1.5,"#70839c","#21344f","#6e8498","#0c1625","#a9bdce","#445773");
  g.save();
  g.beginPath();
  g.rect(-1.175,-1.6,2.35,3.2);
  g.clip();
  if (open) {
    rect(g,linear(g,-1.18,0,1.18,0,tint,tint,"#f1f5ff",tint,tint),-1.18,-1.6,2.36,3.2);
  }
  for(const sign of [-1,1]) {
    if(open>=.973) break;
    g.save();
    g.scale(sign,1);
    g.translate(1.21*open,0);
    rect(g,black,0,-1.61,1.19,3.22);
    rect(g,steel,.025,-1.56,1.12,3.12);
    rect(g,linear(g,-.1,-1.34,1.12,1.5,"#253b56","#111e34","#0c1425","#1b253a","#050b17"),.058,-1.524,1.057,3.048);
    for(const sy of [-1,1]){
      g.save();
      g.scale(1,sy);
      poly(g,black,.058,.374,.319,.374,.944,.929,.944,1.441,.058,1.441);
      poly(g,steel,.076,.4,.306,.4,.927,.948,.927,1.414,.076,1.414);
      poly(g,linear(g,0,.4,0,1.4,"#20324e","#0c172d","#182237"),.09,.425,.304,.425,.894,.964,.894,1.392,.09,1.392);
      poly(g,satin,.125,.487,.648,.942,.648,.986,.125,.516);
      poly(g,"#495f79",.352,.441,1.014,.14,1.014,.18,.384,.471);
      poly(g,"#263b58",.436,.477,1.014,.219,1.014,.472,.641,.654);
      rect(g,black,.203,1.219,.538,.097);
      rect(g,"#5a6f88",.248,1.254,.39,.021);
      rect(g,trim,.68,1.254,.026,.021);
      rect(g,black,.99,.711,.069,.618);
      rect(g,steel,1.008,.838,.032,.328);
      for(const y of [.112,.218,.36,.484,1.382,1.473]) rect(g,"#6a7b94",1.026,y,.022,.022);
      for(let j=0;j<8;j++){
        const x=.136+j*.118;
        rect(g,j%3===0?trim:"#3c5269",x,1.469,.064,.021);
      }
      g.restore();
    }
    rect(g,ice,0,-1.6,.01,3.2);
    if(light) {
      g.globalAlpha=light;
      rect(g,tint,0,-1.6,.052,3.2);
      rect(g,tint,1.109,-1.5,.032,3);
      rect(g,tint,.025,-1.526,1.08,.031);
      rect(g,tint,.025,1.484,1.08,.031);
      rect(g,linear(g,0,0,.39,0,tint+"d9",tint+"24",tint+"00"),0,-1.6,.39,3.2);
      rect(g,"#ffffff",0,-1.6,.012,3.2);
      g.globalAlpha=1;
    }
    ring(g,.51,black,steel,.015,-Math.PI/2,Math.PI/2);
    ring(g,.473,null,satin,.029,-Math.PI/2,Math.PI/2);
    ring(g,.412,"#132440",steel,.034,-Math.PI/2,Math.PI/2);
    ring(g,.386,black,trim,.009,-Math.PI/2,Math.PI/2);
    for(let i=-16;i<=16;i++) {
      g.save();
      g.rotate(i*TAU/66);
      rect(g,i%4 ? "#99b3ce" : ivory,.297,0,i%4 ? .033 : .059,.009);
      g.restore();
    }
    poly(g,satin,0,-.59,.094,-.114,.419,0,.094,.114,0,.59);
    poly(g,steel,0,-.59,.094,-.114,0,0,.094,.114,0,.59);
    poly(g,ice,0,-.293,.046,-.057,.211,0,.046,.057,0,.293);
    if(light) {
      g.globalAlpha=light;
      ring(g,.418,null,tint,.039,-Math.PI/2,Math.PI/2);
      poly(g,tint,0,-.59,.094,-.114,.419,0,.094,.114,0,.59);
      poly(g,ivory,0,-.38,.054,-.057,.23,0,.054,.057,0,.38);
      glow(g,0,0,.61,.65,tint,.56);
      g.globalAlpha=1;
    }
    g.restore();
  }
  g.restore();
  if(light) {
    // Le halo central est déjà partagé par les deux modes dans voyage.js.
    for(const sign of [-1,1]) {
      glow(g,sign*1.144,0,.39,2.51,tint,.44*light);
      glow(g,0,sign*1.526,1.86,.34,tint,.36*light);
      if(open>.12) glow(g,sign*1.21*open,0,.44,.28,tint,light*.63);
    }
  }
}

function station(g,t,w,h,soft,tint,pane,fog) {
  const { zoom, open, light } = doorState(t,soft);
  const u = 1-ramp(t,5.7,8);
  const dx = soft ? -1.46*u*u : -kinematics(t).remaining;
  const s = Math.min(w*.74,h*.63) / 2.35 * zoom * (soft ? 1 : 1-.22*ease(u,0,1));
  const extent = w/(2*s), high = h/(2*s);
  g.save();
  g.scale(s,s);
  if(extent<1.17 && high<1.6) {
    doors(g,tint,open,light);
    g.restore();
    return;
  }
  if(!soft && u) {
    g.rotate(.034*u);
    g.translate(0,.23*u+.011*u*Math.sin(t*70));
  }
  // Écarter les voitures entièrement hors champ pendant le freinage.
  for(let i=Math.ceil((-extent-dx-9)/18); i<=Math.floor((extent-dx+9)/18);i++) {
    g.save();
    const x = dx + i*18;
    g.translate(x,0);
    if (high > 1.8) {
      rect(g,"#060815",-8.2,1.77,16.4,.39);
      for (const sign of [-1,1]) {
        if(Math.abs(x+sign*6.28)>extent+2.35) continue;
        g.save();
        g.translate(sign*6.28,2);
        g.scale(.68,.68);
        chassis(g,dx/.6,false);
        g.restore();
      }
    }
    carriage(g,extent,x,pane,soft ? 0 : .76*ease(u,.1,.69));
    if(Math.abs(x)<extent+1.5) doors(g,tint,open,light);
    if(u>.02 && !soft) {
      // Ombres des montants du quai réfléchies sur la voiture qui freine.
      const k=9.6*fraction((x+1.3)/9.6)-4.8;
      rect(g,linear(g,-k-1,0,-k+1,0,"#030b1700","#01061189","#b5deff37","#7994bc00"),-k-1,-1.91,2,3.57);
    }
    g.restore();
  }
  if(high>1.61){
    // Liseré fixe du quai. Les joints de dalle restent indépendants de la rame.
    const bottom=1.69+.38*u;
    const steel=linear(g,0,bottom,0,bottom+.62,"#8a9cac","#18253d","#0c172e","#233048");
    rect(g,steel,-extent-.6,bottom,2*extent+1.2,high);
    rect(g,"#ebbc74",-extent-.6,bottom+.08,2*extent+1.2,.027);
    rect(g,"#496687",-extent-.6,bottom+.19,2*extent+1.2,.024);
    for(let i=-Math.ceil(extent);i<=Math.ceil(extent);i++){
      poly(g,black,i,bottom,i+.009,bottom,i*2.2+.013,bottom+1,i*2.2,bottom+1);
    }
    if(light) glow(g,0,bottom,.77+open,.22,tint,light*.51);
  }
  if(fog && t<9.5) {
    const power=(.33+.63*ease(t,6.11,7.77))*(1-ease(t,8.23,9.5));
    for(let i=0;i<14;i++) {
      const a=fraction(t*.87+i*.619), sign=i%2?1:-1;
      const drift=fraction(i*.312+dx*.097);
      const x=sign*(1.16+a*1.78)+u*(drift-.5)*extent*2;
      const y=1.69-(.38+.22*Math.sin(i))*a;
      const size=1.11+a*2;
      g.globalAlpha=power*Math.sin(a*Math.PI)*.7*(1-u+u*Math.sin(Math.PI*drift));
      g.drawImage(fog,x-size*.5,y-size*.29,size,.54*size);
    }
    g.globalAlpha=1;
    for(const sign of [-1,1]) {
      glow(g,sign*1.28,1.5,1.32,.39,cyan,.63*power*(1-light)*(1-u));
      if(light) glow(g,sign*1.28,1.5,1.32,.39,tint,.76*power*light);
    }
  }
  if (u && !soft) {
    g.globalAlpha = Math.min(1,2*u);
    for(let j=0; j<14; j++) {
      const x = (fraction(j*.27+dx*.068)-.5) * (extent*2+2);
      const y = (fraction(j*.62)-.5)*3.76;
      poly(g,j%3 ? "#ffdea459" : "#97edff58",x,y,x-u*3,y+.01,x,y+.024);
    }
    glow(g,0,-.45,extent*1.85,.78,"#ffd287",u*.16);
    glow(g,0,1.42,extent*2,.25,ice,u*.31);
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
    this.fog = soft ? null : plume();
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
    if (t < 4.28) train(g,t,w,h,soft,t>=2.85,this.fog);
    else if (t < 5.7) wheels(g,t,w,h,soft,this.fog);
    else station(g,t,w,h,soft,this.tint,this.pane,this.fog);
  }

  destroy() {
    this.canvas = this.ctx = this.pane = this.fog = null;
  }
}
