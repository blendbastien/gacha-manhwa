/* Horloge unique pour le panorama, la rame (WebGL ou dessin 2D) et les éclats. */
import { Express, checker } from "./express.js";
import { DURATION, doorState, kinematics, ease, ramp } from "./journey.js";

const TAU = Math.PI*2;
const frac = x => x - Math.floor(x);
const draws = image => image?.complete && image.naturalWidth > 0;
const alpha = (g, n) => { g.globalAlpha = Math.min(1, Math.max(0,n)); };

function glow(g,x,y,w,h,tint,intensity) {
  if (intensity <= 0 || w < .01 || h < .01) return;
  g.save();
  g.translate(x,y);
  g.scale(w,h);
  const c = g.createRadialGradient(0,0,0,0,0,1);
  c.addColorStop(0,tint);
  c.addColorStop(.38,tint+"69");
  c.addColorStop(1,tint+"00");
  alpha(g,intensity);
  g.fillStyle = c;
  g.fillRect(-1,-1,2,2);
  g.restore();
}

// Les raccords changent aussi le cadrage du panorama, qui défile plus lentement
// que les rails. Une image encore en transit laisse voir le ciel de secours.
function panorama(g,w,h,t,sky,soft) {
  g.fillStyle = "#0e1e3d";
  g.fillRect(0,0,w,h);
  const start = t < 1.45, side = t >= 2.85 && t < 4.28;
  const u = soft ? .45+.012*t : start ? .5 : side ? .87-.74*ramp(t,2.85,4.28) :
    t < 2.85 ? .4+.35*ramp(t,1.45,2.85) : t < 5.7 ? .67-.45*ramp(t,4.28,5.7) : .49+.22*ease(t,5.7,7.36);
  if (draws(sky)) {
    const z = soft ? 1.08 : start ? 1.1 + .26*ease(t,1,1.45) : side ? 1.21 - .14*ease(t,2.85,4.28) : 1.22;
    const k = z * Math.max(w/sky.naturalWidth,h/sky.naturalHeight);
    const iw = sky.naturalWidth*k, ih = sky.naturalHeight*k;
    const v = side ? .87 - .76 * ease(t,2.85,4.28) : .24;
    g.drawImage(sky,(w-iw)*u,(h-ih)*(soft ? .46 : v),iw,ih);
  } else glow(g,w*.53,h*.42,w*.7,h*.72,"#3967a3",.96);
  g.fillStyle = start ? "#020a20a1" : "#03082824";
  g.fillRect(0,0,w,h);
  g.fillStyle = "#f4feff";
  const motion = soft ? t*.008 : kinematics(t).distance*.00075;
  for (let i=1;i<=86;i++) {
    const r = .5+(i%6)*.23;
    alpha(g,.42+.32*Math.sin(i+3*t));
    g.fillRect(frac(i*.61803-motion*(1+i%3))*w,frac(i*.32879)*h,r,r);
  }
  g.globalAlpha = 1;
}

// La perspective des traînées change avec l'objectif.
function wind(g,w,h,t) {
  if (t < 1.45 || t >= 7.72) return;
  g.save();
  const vel = kinematics(t).speed/74, side = t >= 2.85 && t < 4.28;
  const x = t < 2.85 ? w*.49 : side ? w*(.45-.67*ramp(t,2.85,4.28)) : t < 5.7 ? w*.89 : w*(.23-1.6*ease(t,6,7.55));
  const y = t < 2.85 ? h*.46 : side ? h*.63 : t < 5.7 ? h*.45 : h*.51;
  g.lineCap = "round";
  for (let j=0;j<68;j++) {
    const a = j*2.39996, phase = frac(t*(1.71+.123*(j%11))+j*.3931);
    const r = (.21 + phase*phase*.59);
    const dx = Math.cos(a)*w, dy=Math.sin(a)*h;
    const q = vel*(.018+r*.19);
    alpha(g,Math.sin(phase*Math.PI)*(.06 + (j%7)*.043)*vel);
    g.strokeStyle = j%7 ? "#ceefff" : "#ffda8b";
    g.lineWidth = (.45 + (j%4)*.35)*h/690;
    g.beginPath();
    g.moveTo(x+r*dx,y+r*dy);
    g.lineTo(x+(r+q)*dx,y+(r+q)*dy);
    g.stroke();
  }
  g.restore();
}

function brakes(g,w,h,t) {
  if (t < 4.28 || t > 8.72) return;
  g.save();
  if (t < 7.85) {
    const wheel = t < 5.7;
    const vel = kinematics(t).speed/74;
    const x = wheel ? w*.56 : w*.77, y = h*(wheel ? .81 : .94);
    g.lineWidth = Math.max(.85,.002*h);
    for (let i=0;i<58;i++) {
      const u = frac(i*.317+t*(2+i%4)), d = (.04+.265*u)*vel;
      const x1 = x+w*((frac(i*.458)-.5)*.8-d);
      const y1 = y-h*(Math.sin(u*2.4)*.22*frac(i*.196)+.08*Math.sin(i));
      alpha(g,(1-u)*vel*.92);
      g.strokeStyle = i%2 ? "#ffae3c" : "#fff3c1";
      g.beginPath();
      g.moveTo(x1,y1);
      g.lineTo(x1+w*vel*(.005+.004*(i%4)),y1+h*(.003+.01*Math.sin(i)));
      g.stroke();
    }
  }
  if (t>6.36) {
    const k = ease(t,6.36,7.84)*(1-ease(t,8,8.72));
    for (let i=0;i<9;i++) {
      const u = frac(t*.7+i*.618);
      glow(g,frac(i*.21+t*.12)*w,(1.05-.23*u)*h,.24*w,.35*h,"#d1ebff",.37*k*Math.sin(u*Math.PI));
    }
  }
  g.restore();
}

function radiance(g,w,h,t,tint,soft) {
  const { zoom, light, open } = doorState(t,soft);
  if (!light) return;
  const d = zoom*Math.min(.63*h,.74*w);
  g.save();
  g.translate(w/2,h/2);
  g.fillStyle=tint;
  alpha(g,light*.16);
  g.fillRect(-w/2,-h/2,w,h);
  glow(g,0,0,d*(.41+open*.82),d*1.1,tint,.85*light);
  glow(g,0,0,d*(.042+open*.68),d*.84,"#ffffff",light*(.49+.42*open));
  glow(g,0,0,d*1.6,d*.012,tint,.72*light);
  glow(g,0,0,d*.42,d*.03,"#ffffff",.86*light);
  if (!soft) {
    for (let j=0;j<19;j++) {
      g.rotate(TAU/19 + .017*Math.cos(t*2.2+j));
      const len = d*(.36+.18*(j%4))*(.36+open);
      const flare = g.createLinearGradient(0,0,len,0);
      flare.addColorStop(0,"#ffffff");
      flare.addColorStop(.39,tint+"83");
      flare.addColorStop(1,tint+"00");
      g.fillStyle=flare;
      alpha(g,light*(.12+open*.28));
      g.beginPath();
      g.moveTo(0,0);
      g.lineTo(len,-len*.012);
      g.lineTo(len,len*(.017+.022*(j%4)));
      g.fill();
    }
    for (let j=0;j<122;j++) {
      const k = frac(t*(.36+.061*(j%7))+j*.763);
      const a = j*2.39996, r = k*k*d*(.63+open*.94);
      const x = r*Math.sin(a), y = r*Math.cos(a);
      const size = .0016*d*(1+j%4);
      alpha(g,light*Math.sin(k*Math.PI));
      g.fillStyle = j%3 ? "#ffffff" : tint;
      g.fillRect(x-size*.32,y-size,size*.64,size*2);
      g.fillRect(x-size,y-size*.25,size*2,size*.5);
    }
  }
  g.restore();
}

export class Voyage {
  constructor(root, opts) {
    Object.assign(this,opts);
    this.back = root.querySelector(".gr-back").getContext("2d",{alpha:false});
    this.fx = root.querySelector(".gr-glint").getContext("2d");
    if (!this.back || !this.fx) throw Error("Canvas 2D indisponible");
    this.canvas = root.querySelector(".gr-journey");
    this.size = () => this.resize();
    this.resize();
    this.lost = () => { this.switchToDrawing = true; };
    this.ready = this.prepare();
  }

  resize() {
    const w = Math.max(1,this.canvas.clientWidth), h = Math.max(1,this.canvas.clientHeight);
    const factor = Math.min(1,Math.sqrt(1050000/(w*h)));
    this.width = Math.max(1,Math.round(w*factor));
    this.height = Math.max(1,Math.round(h*factor));
    for (const {canvas} of [this.back,this.fx]) {
      canvas.width = this.width;
      canvas.height = this.height;
    }
    this.train?.resize(this.width,this.height);
  }

  async prepare() {
    if (this.soft || !window.WebGL2RenderingContext) return;
    try {
      const { Railway } = await import("./railway.js");
      if (this.done || this.train) return;
      this.train = new Railway(this.canvas,this);
      this.canvas.addEventListener("webglcontextlost",this.lost);
      this.gpu = true;
    } catch { /* La version dessinée prend le relais au premier plan. */ }
  }

  fallback() {
    this.canvas.removeEventListener("webglcontextlost",this.lost);
    this.train?.destroy();
    const canvas = this.canvas.cloneNode(false);
    this.canvas.replaceWith(canvas);
    this.canvas = canvas;
    this.gpu = this.switchToDrawing = false;
    this.train = new Express(canvas,this);
  }

  draw(t) {
    const { width:w, height:h, fx:g, soft } = this;
    panorama(this.back,w,h,t,this.sky,soft);
    g.clearRect(0,0,w,h);
    if (t < 1.45) {
      const s = Math.min(w/960,h/900);
      g.save();
      g.translate(w/2,h/2);
      g.scale(s,s);
      checker(g,t*1.125,this.ticket,soft);
      g.restore();
    } else {
      if (!this.train || this.switchToDrawing) this.fallback();
      // La fausse alerte du MJ reste limitée au joint fermé.
      // Les deux battants s'ouvrent toujours dans la couleur du lot réel.
      this.train.tint = this.hint && t < 8.74 ? this.hint : this.tint;
      try { this.train.draw(t); }
      catch (err) {
        if (!this.gpu) throw err;
        this.fallback();
        this.train.draw(t);
      }
    }
    g.save();
    if (!soft) {
      wind(g,w,h,t);
      brakes(g,w,h,t);
    }
    g.globalCompositeOperation="lighter";
    radiance(g,w,h,t,this.train?.tint || this.tint,soft);
    g.globalCompositeOperation="source-over";
    if (!soft) {
      const flash = Math.max(0,1-Math.abs(t-1.45)*6);
      if (flash) {
        g.fillStyle="#d0f7ff";
        alpha(g,flash);
        g.fillRect(0,0,w,h);
      }
    }
    if (t>10.23) {
      g.fillStyle="#f8fcff";
      alpha(g,ease(t,10.23,DURATION));
      g.fillRect(0,0,w,h);
    }
    g.restore();
  }

  start(finish) {
    const start = performance.now();
    let last = 0, slow = 0;
    const tick = time => {
      if (this.done) return;
      const t = Math.max(0,time-start)/1000;
      if (t>=DURATION) return finish();
      if (time-last >= 15 || !last) {
        if (this.gpu && t>1.55 && time-last>74) slow++;
        else slow = Math.max(0,slow-1);
        if (slow>=3 || (this.gpu && last-start>1450 && time-last>250)) this.switchToDrawing = true;
        last = time;
        try { this.draw(t); }
        catch (e) { console.warn("Méridien",e); return finish(); }
      }
      this.raf = requestAnimationFrame(tick);
    };
    addEventListener("resize",this.size);
    tick(start);
  }

  destroy() {
    this.done = true;
    cancelAnimationFrame(this.raf);
    removeEventListener("resize",this.size);
    this.canvas.removeEventListener("webglcontextlost",this.lost);
    this.train?.destroy();
    this.train = this.canvas = this.back = this.fx = this.sky = this.ticket = null;
  }
}
