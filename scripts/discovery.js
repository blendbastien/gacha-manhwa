/* Le Méridien — révélation d'un lot. Une seule horloge synchronise mise en
 * scène, silhouette et inscription. Le dernier dessin reste affiché au repos. */
import { esc } from "./data.js";

const TAU = Math.PI * 2;
const { sin, cos, pow, min, max } = Math;
const clamp = x => min(1, max(0, x));
const frac = x => x - Math.floor(x);
const out = u => 1 - pow(1 - clamp(u), 3);
const fade = (x, a, b) => {
  const t = clamp((x-a)/(b-a));
  return t*t*(3-2*t);
};
const validHue = value => /^#[a-f\d]{6}$/i.test(value) ? value : "#d7eaff";
const accent = "#ffd98e";
const snow = "#f4fbff";
const depth = "#03081a";

const star = `<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M15 0 18.5 10 29 6 22 15 29 24 18.5 20 15 30 11.5 20 1 24 8 15 1 6 11.5 10Z"/><path fill="#fff5c9" d="M15 0 16 13 27 8 18 15 27 22 16 17 15 30 14 17 3 22 12 15 3 8 14 13Z"/></svg>`;
const seal = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M12 1 23 12 12 23 1 12Z"/><path d="m12 4 2.5 5.5L20 12l-5.5 2.5L12 20l-2.5-5.5L4 12l5.5-2.5Z" fill="currentColor" stroke="none"/></svg>`;

export function presentation({x, art, stars, status, profile}) {
  const hue = validHue(profile.color);
  const rarity = x.rar || x.cat || "Rang " + x.r;
  return `<div class="gr-present" style="--gr-ray:${hue}">
    <canvas class="gr-skies" aria-hidden="true"></canvas>
    <div class="gr-relic" aria-hidden="true">${art}</div>
    <div class="gr-glare" aria-hidden="true"></div>
    <div class="gr-ident" role="status" aria-atomic="true">
      <div class="gr-series"><b class="gr-badge" aria-label="Rang ${esc(x.r)}">${esc(x.r)}</b>
        <span class="gr-kind">${x.rar && x.cat ? `<small>${esc(x.cat)}</small>` : ""}${esc(rarity)}</span></div>
      <h2 class="${x.n?.length > 58 ? "gr-long" : x.n?.length > 32 ? "gr-wide" : ""}">${esc(x.n)}</h2>
      <div class="gr-stars" aria-label="${stars} étoiles">${star.repeat(stars)}</div>
      <span class="gr-stamp">${seal}${x.feat ? "✦ " : ""}${esc(status)}</span>
    </div>
  </div>`;
}

function polygon(g, color, ...points) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(points[0],points[1]);
  for (let i=2;i<points.length;i+=2) g.lineTo(points[i],points[i+1]);
  g.closePath();
  g.fill();
}

function arc(g, r, color, width=1, start=0, end=TAU) {
  g.beginPath();
  g.arc(0,0,r,start,end);
  g.lineWidth=width;
  g.strokeStyle=color;
  g.stroke();
}
function glow(g,x,y,w,h,tint,alpha) {
  if (alpha<=0 || w<.2 || h<.2) return;
  g.save();
  g.globalAlpha *= clamp(alpha);
  g.translate(x,y);
  g.scale(w,h);
  const c=g.createRadialGradient(0,0,0,0,0,1);
  c.addColorStop(0,tint);
  c.addColorStop(.24,tint+"95");
  c.addColorStop(.61,tint+"2c");
  c.addColorStop(1,tint+"00");
  g.fillStyle=c;
  g.fillRect(-1,-1,2,2);
  g.restore();
}
function spark(g,x,y,r,tint=snow) {
  const u=r*.17;
  polygon(g,tint,x,y-r,x+u,y-u,x+r*.78,y,x+u,y+u,x,y+r,x-u,y+u,x-r*.78,y,x-u,y-u);
}
function flare(g,x,y,r,color) {
  glow(g,x,y,r*1.6,r*1.6,color,.74);
  glow(g,x,y,r*4,r*.13,color,.9);
  glow(g,x,y,r*.58,r*.58,snow,1);
  spark(g,x,y,r,snow);
}
function head(g, x,y,angle,r, tint) {
  g.save();
  g.translate(x,y);
  g.rotate(angle);
  const beam=g.createLinearGradient(-r*13,0,0,0);
  beam.addColorStop(0,tint+"00");
  beam.addColorStop(.78,tint+"bb");
  beam.addColorStop(1,snow);
  polygon(g,beam,0,-r*.22,-r*13,-r*.95,-r*10,r*.29,0,r*.18);
  polygon(g,beam,0,0,-r*10,-r*.42,-r*8,-r*.28);
  polygon(g,beam,0,0,-r*8,r*.4,-r*12,r*.78);
  flare(g,0,0,r,tint);
  g.restore();
}

// Poussières et lignes de fuite. La profondeur est stable entre deux images.
function field(g,p,u,v,d) {
  const n=28+p.level*11+(p.special?28:0);
  const pulse=sin(v*Math.PI);
  const k=1-u+.34*pow(1-v,4);
  g.save();
  for(let i=0;i<n;i++) {
    const a=2.399963*i, t=frac(.7383*i+.21);
    const r=80+t*(d+30);
    const z=frac(t+.17*u);
    const x=cos(a), y=sin(a);
    const b=r*(.96-.19*u+out(v)*.36);
    g.globalAlpha=(.28+.67*pow(z,2))*(1-.46*v);
    if(k>.005){
      const size=.6+1.6*z;
      const len=b*k*(.02+.32*z);
      polygon(g,i%6 ? snow:p.color, x*b,y*b,x*(b+len)-size*y,y*(b+len)+size*x,x*(b+len)+size*y,y*(b+len)-size*x);
    }
    const s=1+z*2.7;
    if(i%6) {
      g.fillStyle=i%4 ? snow:p.color;
      g.fillRect(x*b,y*b,s,s);
    } else spark(g,x*b,y*b,(s*2.7+6*pulse)*(.53+.47*sin(t*31+u*4+v*5)),snow);
  }
  g.restore();
}

// Paliers de rareté. Une lueur, des éclats, une constellation, les aiguilles
// d'une couronne, puis les rayons qui jaillissent autour des reliques.
function halo(g,p,u,v) {
  const l = p.level;
  const bloom=pow(1-v,3)*u;
  const push=out(v*1.8);
  const r=115+61*u+96*push;
  glow(g,0,0,r*2.2,r*2.2,p.color,.58);
  glow(g,0,0,r*1.05,r*1.05,snow,.73);
  glow(g,0,0,62+bloom*674,500+p.level*100,p.color,.17+.36*bloom);
  if(l>0 || p.special) {
    // Impulsion de la lentille.
    g.save();
    g.rotate(-.29);
    glow(g,0,0,1100,7,p.color,.4+.5*bloom);
    glow(g,0,0,640,2.4,snow,.39+.5*bloom);
    g.restore();
  }
  if(l>=4) {
    g.save();
    g.globalAlpha=.19+bloom*.34;
    g.rotate(u*.46+v*.19);
    const ray=g.createLinearGradient(0,-620,0,-175);
    ray.addColorStop(0,snow+"00");
    ray.addColorStop(.77,p.color+"75");
    ray.addColorStop(1,snow);
    for(let i=0;i<38;i++) {
      g.rotate(TAU/38);
      const f=frac(.614*i);
      polygon(g,ray,0,0,-3-f*24,-620,3+f*62,-660);
    }
    g.restore();
  }
  if(l>=2) {
    g.save();
    g.rotate(1.7*u+.28*out(v));
    const q=r*1.375, count=l>=3?12:7;
    g.globalAlpha=.25;
    g.lineWidth=1.2;
    g.strokeStyle=p.color;
    g.beginPath();
    for(let i=0;i<count;i++) {
      const a=i*(l>=3?5:3)*TAU/count;
      g.lineTo(q*cos(a),q*sin(a));
    }
    g.closePath();
    g.stroke();
    g.globalAlpha=.71;
    for(let i=0;i<count;i++) {
      g.rotate(TAU/count);
      spark(g,q,0,6+3*(i%3),i%2?p.color:snow);
    }
    g.restore();
  }
  if(l>=3 || p.special) {
    g.save();
    g.rotate(-1.85*u-.38*out(v));
    const q=r*1.18;
    arc(g,q,p.color+"71",1.3);
    arc(g,q-12,snow+"4b",1);
    for(let i=0;i<72;i++) {
      g.rotate(TAU/72);
      g.fillStyle=i%6?p.color+"8f":snow+"aa";
      if(i%6) g.fillRect(q-7,-.65,5,1.3);
      else polygon(g,snow+"9c",q-18,0,q-9,-3,q+9,0,q-9,3);
    }
    g.restore();
  }
}
function shock(g,p,v) {
  if(v<=0 || v>=.96) return;
  const k=out(v*1.06);
  const r=64+k*(344+p.level*42+(p.special?106:0));
  g.save();
  g.globalAlpha=(1-v)*.81;
  arc(g,r-10,p.color+"85",20*(1-v));
  arc(g,r,snow,1.8);
  arc(g,r+13,p.color,.9);
  const n=18+p.level*11+(p.special?28:0);
  for(let i=0;i<n;i++) {
    const f=frac(.367*i+.1);
    const b=r*(.69+.87*f);
    const x=cos(i*2.4)*b,y=sin(i*2.4)*b;
    g.save();
    g.translate(x,y);
    g.rotate(i*2.4+.12*v+f*2.21);
    const size=(2+f*8)*(1.2-v);
    polygon(g,i%4?p.color:accent,-3*size,0,size*1.3,-size,3*size,0,0,size);
    polygon(g,snow+"dc",-3*size,0,size*1.3,-size,3*size,0,0,0);
    g.restore();
  }
  g.restore();
}

// B – une comète tranche le champ en diagonale.
function comet(g,p,u,v) {
  g.save();
  g.rotate(-.48);
  const x=800*(u-1)+out(v*1.34)*1000;
  const fall=1-fade(v,.18,.77);
  if(fall>0) {
    head(g,x,0,0,62*fall,p.color);
    head(g,x-89,42,0,19*fall,snow);
    head(g,x-190,-47,0,22*fall,p.color);
  }
  glow(g,0,0,960,56,p.color,.42);
  glow(g,0,0,1160,4,snow,.91);
  for (const sign of [-1,1]) {
    const r=290+56*out(v);
    flare(g,r*sign,0,20,p.color);
    g.rotate(Math.PI);
    const d=76*out(v)+22;
    polygon(g,p.color+"59",-760,-d-6,367,-d+3,-401,-d+8);
  }
  g.restore();
}

// A – trois chemins inclinés se ferment en orbite autour du lot.
function orbits(g,p,u,v) {
  const r=515-346*out(u)+238*out(v*1.3);
  for(let i=0;i<3;i++) {
    const a=u*4.8+i*TAU/3+.39+out(v)*2.1;
    g.save();
    g.rotate(-1.4+u*1.1+v*.21+i*Math.PI/3);
    g.scale(1,.38+.13*sin(i+u*3));
    const hue=i===1?snow:p.color;
    arc(g,r,hue+"70",2);
    arc(g,r+13,hue+"45",1);
    arc(g,r,hue,5,a-1.42,a);
    arc(g,r-8,hue,1.5,a-2.5,a-.8);
    g.translate(r*cos(a),r*sin(a));
    g.scale(1,1/(.38+.13*sin(i+u*3)));
    flare(g,0,0,27+19*(1-v),hue);
    g.restore();
  }
}

// S – disque sombre, perle en mouvement sur le limbe, puis éruption solaire.
function eclipse(g,p,u,v) {
  const r=295-132*pow(u,2)+118*out(v);
  g.save();
  glow(g,0,0,r*1.9,r*1.9,accent,.5);
  g.rotate(u*TAU*.69+out(v)*.69);
  for(let i=0;i<85;i++) {
    g.rotate(TAU/85);
    const a=frac(i*.6813);
    polygon(g,i%5 ? accent+"60" : snow+"bb",r-28,-5,r*(1+.44*a),1,r-3,6);
  }
  g.fillStyle=depth;
  g.beginPath();
  g.arc(0,0,r,0,TAU);
  g.fill();
  arc(g,r,accent+"32",24);
  arc(g,r,accent+"7b",8);
  arc(g,r,snow,3);
  arc(g,r+71,accent+"9c",1.1,1.1,5.5);
  arc(g,r+80,p.color,1.6,1.52,5.15);
  g.rotate(.83*u);
  flare(g,r,0,57+sin(Math.PI*u)*33,accent);
  flare(g,-r,0,32,p.color);
  glow(g,0,0,r*1.1,r*1.1,p.color,.73);
  g.restore();
}

// SS – deux étoiles spiralent vers le centre et la collision laisse deux lobes.
function binary(g,p,u,v) {
  const angle=u*TAU*.72+out(v)*.9;
  const r=426*(1-u*u)+357*out(v);
  // Les deux astres éjectent des arcs de plasma en se rapprochant.
  const plasma=fade(u,.29,.88)*(1-fade(v,.09,.48));
  if(plasma) {
    g.save();
    g.rotate(angle);
    g.globalAlpha=plasma;
    for(let i=0;i<5;i++) {
      const t=frac(i*.67+u*5+v);
      g.beginPath();
      g.moveTo(-r,0);
      for(let j=1;j<=16;j++) {
        const f=j/16, k=1-Math.abs(2*f-1);
        g.lineTo(r*(2*f-1),k*(123*sin(t*12)+48*sin(j*27+t*6)));
      }
      g.strokeStyle=i%2 ? accent+"60" : p.color+"60";
      g.lineWidth=7;
      g.stroke();
      g.lineWidth=1.5;
      g.strokeStyle=snow;
      g.stroke();
    }
    g.restore();
  }
  for(let i=0;i<2;i++) {
    const c=i?p.color:accent;
    g.save();
    g.rotate(angle+Math.PI*i);
    g.lineCap="round";
    const x0=cos(-2.18)*(r+78),y0=sin(-2.18)*(r+78);
    const wave=g.createLinearGradient(x0,y0,r,0);
    wave.addColorStop(0,c+"00");
    wave.addColorStop(.74,c+"aa");
    wave.addColorStop(1,snow);
    g.beginPath();
    g.moveTo(x0,y0);
    g.bezierCurveTo(r*.39,-r*1.5,r*1.13,-r*.92,r,0);
    g.strokeStyle=c+"29";
    g.lineWidth=43;
    g.stroke();
    g.strokeStyle=wave;
    g.lineWidth=9;
    g.stroke();
    arc(g,r+31,c+"97",1,-2.16,-.06);
    arc(g,r+46,c,2,-1.34,-.2);
    glow(g,r,0,153-61*v,153-61*v,c,.73);
    glow(g,r,0,69-41*v,69-41*v,snow,.73);
    flare(g,r,0,74-34*v,c);
    spark(g,r,0,66-32*v);
    g.restore();
  }
  g.save();
  g.rotate(-.97);
  glow(g,0,0,45+v*89,1160,snow,fade(u,.8,1)*(1-v));
  glow(g,0,0,6,1090,p.color,.76);
  g.restore();
}

// SSS – le sceau brise ses chaînes de lumière. Les deux ailes se déplient
// plume par plume, comme les pages métalliques d'un livre.
function wings(g,p,u,v) {
  const bloom=fade(u,.62,1)*.52+out(v*1.25)*.48;
  const r=198+106*out(v);
  g.save();
  glow(g,0,0,174,1130,accent,.65);
  glow(g,0,0,10+75*(1-v),1400,snow,fade(u,.22,.73));
  glow(g,0,0,830,46,accent,.39);
  for(const s of [-1,1]) {
    g.save();
    g.scale(s,1);
    g.rotate((1-bloom)*(-.93));
    for(let i=11;i>=0;i--) {
      const k=fade(bloom,.12+i*.031,.56+i*.037);
      if(!k)continue;
      g.save();
      g.rotate(-.63+.103*i-.6*(1-k));
      g.translate(r*.68,0);
      g.scale(k,k);
      const n=440-i*14;
      const c=g.createLinearGradient(0,0,n,0);
      c.addColorStop(0,accent+"25");
      c.addColorStop(.28,p.color+"a0");
      c.addColorStop(.7,accent+"ca");
      c.addColorStop(1,snow);
      polygon(g,c,-53,18,89,-18,n*.61,-17,n,-34,n*.69,10,n*.61,8,n*.51,24,71,29);
      polygon(g,snow+"d2",37,17,n*.61,-17,n,-34,n*.67,-10);
      polygon(g,"#2e203455",90,28,n,-34,n*.7,6,n*.62,4,n*.54,19);
      polygon(g,accent,0,14,n*.68,-8,n*.56,-1,35,16);
      polygon(g,snow+"bd",n+10,-37,n+59,-62,n+24,-32,n+4,-28);
      g.restore();
    }
    g.restore();
  }
  g.rotate(-1.07*u-.28*v);
  g.beginPath();
  g.arc(0,0,r,0,TAU);
  g.fillStyle="#050923";
  g.fill();
  glow(g,0,0,r,r,p.color,.9);
  arc(g,r,snow,2);
  arc(g,r+13,accent,1);
  arc(g,r+24,accent+"97",1);
  for(let i=0;i<8;i++) {
    g.rotate(TAU/8);
    const q=r+7;
    const h=65+68*fade(u,.18,.81)+53*(i%2);
    polygon(g,accent+"a6",q-27,0,q+9,-21,q+h,0,q+9,21);
    polygon(g,snow,q-28,0,q+9,-15,q+h,0,q+9,3);
    polygon(g,depth,q-18,0,q+4,-13,q+44,0,q+4,13);
    spark(g,q+5,0,14,accent);
    arc(g,r+37,snow+"b0",1,.14,.64);
    arc(g,r+41,accent+"90",2,.26,.56);
  }
  g.rotate(2.6*out(u));
  arc(g,r-30,p.color,1.8);
  for(let i=0;i<16;i++) {
    g.rotate(TAU/16);
    polygon(g,accent+"8f",r-3,0,r-24,5,r*.41,0,r-24,-5);
    flare(g,r-17,0,7+7*(i%2),accent);
  }
  g.restore();
}

const acts={ B:comet, A:orbits, S:eclipse, SS:binary, SSS:wings };

export function animateDiscovery(el,profile,soft=false) {
  const scene=el.querySelector(".gr-present");
  const canvas=scene.querySelector(".gr-skies");
  const g=canvas.getContext("2d");
  const item=scene.querySelector(".gr-relic");
  const text=scene.querySelector(".gr-ident");
  const light=scene.querySelector(".gr-glare");
  const stars=scene.querySelectorAll(".gr-stars svg");
  profile={ ...profile, color: validHue(profile.color) };
  const { delay,duration,special }=profile;
  const act=Object.hasOwn(acts,special) && acts[special];
  const start=performance.now();
  let time=0,frame=0,dead=false,portrait,w,h,scale;
  const size=()=>{
    w=max(1,scene.clientWidth);
    h=max(1,scene.clientHeight);
    portrait=w/h<=.9;
    scale=min(portrait?w/930:w/1590,h/(portrait?1670:1070));
    const q=min(devicePixelRatio || 1,Math.sqrt(1280000/(w*h)));
    canvas.width=max(1,Math.round(w*q));
    canvas.height=max(1,Math.round(h*q));
  };
  function draw(ms) {
    if(dead) return;
    time=min(duration,max(0,ms));
    const u=delay>0?min(1,time/delay):1;
    const v=clamp((time-delay)/max(1,duration-delay));
    const shift=fade(v,0,.58);
    const drift=act ? shift : 1;
    const cx=w*(portrait ? .5 : .5+.181*drift);
    const cy=h*(portrait ? .46-.161*drift : .49);
    if(g) {
      g.setTransform(1,0,0,1,0,0);
      g.clearRect(0,0,canvas.width,canvas.height);
      g.scale(canvas.width/w,canvas.height/h);
      g.translate(cx,cy);
      g.scale(scale,scale);
      field(g,profile,u,v,max(w,h)/scale);
      halo(g,profile,u,v);
      if(act) act(g,profile,u,v);
      shock(g,profile,v);
    }
    // Une silhouette suffit à l'anticipation. La mise au point reprend le
    // même élément DOM après l'impact, y compris si son image arrive tard.
    const z=v===0 ? .43+.32*out(u) : 1-.25*(1-out(v*6))+.16*sin(Math.PI*min(1,v*2.7));
    const tilt= v===0 ? (1-u)*-18 : 6*sin(Math.PI*v*2)*pow(1-v,2);
    const px=scale*645*z;
    item.classList.toggle("gr-shadow",time<delay);
    item.style.opacity=String(fade(u,.09,.63));
    item.style.transform=`translate3d(${cx}px,${cy}px,0) translate(-50%,-50%) scale(${px/itemSize}) rotate(${tilt}deg)`;
    const flare=fade(u,.9,1)*(1-fade(v,0,.31));
    light.style.opacity=String((act ? .92 : .46)*flare);
    const show=fade(v,.18,.56);
    scene.style.setProperty("--gr-read",show);
    text.style.opacity=String(show);
    text.style.transform=portrait?`translateY(${(1-show)*21}px)`:`translate(${(show-1)*52}px,-50%)`;
    for(let i=0;i<stars.length;i++) {
      const k=fade(v,.34+.06*i,.54+.06*i);
      stars[i].style.opacity=String(k);
      stars[i].style.transform=`scale(${k*(1+.45*sin(Math.PI*k))}) rotate(${(1-k)*67}deg)`;
    }
  }
  let itemSize;
  function fit() {
    size();
    itemSize=max(1,item.clientWidth);
    draw(time);
  }
  function tick(now) {
    if(dead)return;
    const dt=now-start;
    if(dt>=duration || dt-time>=15) draw(dt);
    if(time<duration) frame=requestAnimationFrame(tick);
  }
  function seek(ms) {
    cancelAnimationFrame(frame);
    draw(ms);
  }
  function dispose() {
    dead=true;
    cancelAnimationFrame(frame);
    removeEventListener("resize",fit);
  }
  dispose.finish=()=>seek(duration);
  dispose.seek=seek;
  if(soft) time=duration;
  fit();
  addEventListener("resize",fit);
  if(!soft) frame=requestAnimationFrame(tick);
  return dispose;
}
