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
    const z = soft ? 1.08 : start ? 1.1 + .26*ease(t,1,1.45) : side ? 1.42 - .13*ease(t,2.85,4.28) :
      t < 2.85 ? 1.39-.2*ease(t,1.5,2.85) : 1.28;
    const k = z * Math.max(w/sky.naturalWidth,h/sky.naturalHeight);
    const iw = sky.naturalWidth*k, ih = sky.naturalHeight*k;
    const v = side ? .87 - .76 * ease(t,2.85,4.28) : .24;
    const roll = soft || start ? 0 : side ? .22-.34*ease(t,2.84,4.36) :
      t < 2.85 ? -.08+.13*ease(t,1.48,2.84) : t<5.7 ? .052 : .045*(1-ease(t,5.7,7.56));
    const a = Math.abs(Math.sin(roll));
    const x = w * (1-Math.cos(roll)) + h*a, y = h * (1-Math.cos(roll)) + w*a;
    const m = Math.max(1,(w+x)/iw,(h+y)/ih);
    g.save();
    g.translate(w/2,h/2);
    g.rotate(roll);
    g.drawImage(sky,-(w+x)/2+(w+x-iw*m)*u,-(h+y)/2+(h+y-ih*m)*(soft ? .46 : v),iw*m,ih*m);
    g.restore();
  } else glow(g,w*.53,h*.42,w*.7,h*.72,"#3967a3",.96);
  g.fillStyle = start ? "#020a20a1" : "#050c223d";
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

// Les phares passent d'un point très lointain à un éclat hors champ. La
// diffraction est attachée à la position de la lentille sur la locomotive.
function lamps(g,w,h,t,train) {
  if (!train?.project || t > 6.14 || t < 1.45 || (t>2.54 && t<3.86) || (t>4.28 && t<5.7)) return;
  const intensity = t<2.85 ? ease(t,1.46,1.83)*(1-ease(t,2.407,2.518)) :
    t<4.28 ? ease(t,3.83,4.21) : .93*(1-ease(t,5.89,6.12));
  if(!intensity)return;
  g.save();
  g.globalCompositeOperation="lighter";
  for (const sign of [-1,1]) {
    const p=train.project(-.204,2.035,sign*1.423);
    if(p.z>1 || p.z<0 || Math.abs(p.x)>1.24 || (sign<0 && train.camera.position.x<6))continue;
    const x=w*(1+p.x)*.5, y=h*(1-p.y)*.5;
    const d=h*(.12+.31*intensity);
    glow(g,x,y,d*1.9,d*.076,"#2ab6ff",.52*intensity);
    glow(g,x,y,d,d*.65,"#079eff",.39*intensity);
    glow(g,x,y,d*.39,d*.23,"#96edff",.59*intensity);
    glow(g,x,y,d*1.47,d*.009,"#e8fdff",intensity);
    glow(g,x,y,d*.075,d*.082,"#ffffff",intensity);
    if(sign>0) {
      glow(g,w*.88-x*.76,h*.88-y*.76,h*.14,h*.09,"#249bff",.14*intensity);
      glow(g,w*1.31-x*1.62,h*1.31-y*1.62,h*.065,h*.055,"#ff8b4e",.18*intensity);
    }
  }
  g.restore();
}

// Traînées tangentielles pour la prise latérale, fuite radiale à hauteur de rail.
function wind(g,w,h,t) {
  if (t < 1.45 || t >= 7.72) return;
  g.save();
  const vel=kinematics(t).speed/74, side=t>=2.85 && t<4.28;
  const axial = t<2.85 || t>=4.28 && t<5.7;
  const x = t<2.85 ? w*.49 : w*(1.06-1.6*ease(t,4.73,5.94));
  const y = t<2.85 ? h*.46 : h*.51;
  const angle=side ? .31-.63*ease(t,2.85,4.28):-.1*vel;
  if (!axial) {
    g.translate(w/2,h/2);
    g.rotate(angle);
  }
  for (let j=0;j<82;j++) {
    const phase=frac(t*(1.33+.113*(j%11))+j*.3931);
    const r=.18+phase*phase*.62;
    const width=(.42+(j%5)*.49)*h/690;
    const q=vel*(.028+r*.38);
    let x1,y1,x2,y2;
    if(axial) {
      const a=j*2.39996, dx=Math.cos(a)*w, dy=Math.sin(a)*h;
      x1=x+r*dx; y1=y+r*dy;
      x2=x1+q*dx; y2=y1+q*dy;
    } else {
      x1=(phase-.71)*w*1.52;
      y1=(frac(j*.68239)-.5)*h*1.29;
      x2=x1+q*w;
      y2=y1+.007*h*Math.sin(j);
    }
    const edge=Math.min(1,Math.abs(y1-(axial ? .5*h:0))/h*2.9);
    alpha(g,Math.sin(phase*Math.PI)*(.09+(j%7)*.069)*vel*edge);
    g.fillStyle=j%4 ? "#83deff" : "#ffda8b";
    g.beginPath();
    g.moveTo(x1,y1);g.lineTo(x2,y2);
    g.lineTo(x2+width*.35,y2+width);g.fill();
  }
  g.restore();
  // Reflets des lampes du viaduc, rasants au passage devant l'objectif.
  if(t>2.2 && t<6.95) {
    const pass=frac((t-2.2)*2.65);
    const f=vel*.43*Math.sin(pass*Math.PI);
    const edge=pass*(w*1.68)-.34*w;
    glow(g,edge,.045*h,.45*w,.145*h,"#96dfff",f);
    glow(g,w-edge,.93*h,.45*w,.05*h,"#ffa361",.63*f);
  }
}

function grade(g,w,h,t) {
  const pulse=ease(t,1.24,2.25)*(1-ease(t,7.6,9.3));
  if(pulse<=0)return;
  g.save();
  g.scale(w,h);
  const c=g.createRadialGradient(.5,.46,.12,.5,.5,.69);
  c.addColorStop(0,"#00091a00");
  c.addColorStop(.58,"#01091913");
  c.addColorStop(1,"#010611c2");
  g.fillStyle=c;
  alpha(g,pulse);g.fillRect(0,0,1,1);
  // Les bandes s'écartent à l'arrêt, avant l'ouverture de la porte.
  const k=.061*pulse;
  g.fillStyle="#030711";g.fillRect(0,0,1,k);g.fillRect(0,1-k,1,k);
  g.restore();
}

function brakes(g,w,h,t) {
  if (t < 4.28 || t > 8.72) return;
  g.save();
  if (t < 7.85) {
    const wheel = t < 5.7;
    const vel = kinematics(t).speed/74;
    const x = wheel ? w*.59 : w*.77, y = h*(wheel ? .85 : .91);
    g.lineWidth = Math.max(.85,.002*h);
    const ignition = wheel ? .28+.72*ease(t,4.9,5.6) : ease(t,5.89,6.42);
    glow(g,x,y,h*.42,h*.098,"#ff8339",.52*vel*ignition);
    for (let i=0;i<86;i++) {
      const u = frac(i*.317+t*(2+i%4)), d = (.04+.265*u)*vel;
      const x1 = x+w*((frac(i*.458)-.5)*.8-d);
      const y1 = y-h*(Math.sin(u*2.4)*.22*frac(i*.196)+.08*Math.sin(i));
      alpha(g,(1-u)*vel*1.2*ignition);
      g.strokeStyle = i%2 ? "#ffae3c" : "#fff3c1";
      g.beginPath();
      g.moveTo(x1,y1);
      g.lineTo(x1+w*vel*(.006+.009*(i%4)),y1+h*(.003+.01*Math.sin(i)));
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
    this.skyDrawn=false;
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
    if (t < 8.1 || !this.skyDrawn) {
      panorama(this.back,w,h,t,this.sky,soft);
      this.skyDrawn=t>=8 && draws(this.sky);
    }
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
      // Une fausse alerte éventuelle ne concerne que le joint fermé.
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
      lamps(g,w,h,t,this.train);
      brakes(g,w,h,t);
      grade(g,w,h,t);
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
        // Un pic isolé à la compilation des shaders ne condamne pas tout le trajet.
        if (this.gpu && (slow>=3 || (slow>=2 && time-last>250))) this.switchToDrawing = true;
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
