/* Le Méridien. Les filets sont dans le repère du train et passent derrière
 * les montants du viaduc. Un ruban rassemble la lueur diffuse et le fil à vif.
 * Toutes les courbes et leurs normales sont calculées une seule fois. */
import { ease } from "./journey.js";

const TAU=Math.PI*2;
const {sin,cos}=Math;
const wake=0, flank=1, wheel=2, gate=3;
const blue=[.014,.36,1], ice=[.045,.82,1], amethyst=[.36,.095,1], gold=[1,.51,.103];

export function buildAurora(T) {
  const pos=[], axis=[], colour=[], detail=[], index=[];
  // Un chemin est une succession de centres, épaissis dans leur plan local.
  function strip(kind,points,radius,hue,luminosity,seed=0) {
    const start=pos.length/3, n=points.length-1;
    let length=0;
    for(let i=0;i<=n;i++) {
      const [x,y,z]=points[i], a=points[Math.max(0,i-1)], b=points[Math.min(n,i+1)];
      const dx=b[0]-a[0], dy=b[1]-a[1], r=radius/Math.max(.0001,Math.hypot(dx,dy));
      length+=Math.hypot(x-a[0],y-a[1],z-a[2]);
      for(const s of [-1,1]) {
        pos.push(x,y,z);
        axis.push(-dy*r*s,dx*r*s,s);
        colour.push(...hue,luminosity);
        detail.push(kind,length,i/n,seed);
      }
      if(i) {
        const k=start+i*2;
        index.push(k-2,k-1,k,k,k-1,k+1);
      }
    }
  }
  function arc(kind,x,y,z,r,from,span,w,c,k,seed=0) {
    const n=Math.ceil(Math.abs(span)*13);
    strip(kind,Array.from({length:n+1},(_,i)=>{
      const a=from+span*i/n;
      return [x+r*cos(a),y+r*sin(a),z];
    }),w,c,k,seed);
  }
  // Onde d'étrave à la base de la verrière. Les rayons extérieurs
  // se décollent du toit, en gardant les deux sources au niveau des phares.
  for(const s of [-1,1]) {
    const side=path=>path.map(([x,y,z])=>[x,y,z*s]);
    strip(flank,side([[.048,1.927,.33],[-.105,1.98,1.10],[-.305,2.052,1.53],
      [-.843,2.18,1.889],[-1.56,2.34,2.079],[-2.26,2.47,2.13]]),.337,blue,1.43);
    strip(flank,side([[.02,2.035,.34],[-.27,2.28,1.51],[-.59,2.399,1.73],
      [-1.4,2.59,2.013],[-3.73,2.805,2.14],[-5.95,2.85,2.09],[-7.12,2.86,2.17]]),.212,ice,.87);
    strip(flank,side([[.039,.51,.23],[-.035,.44,.95],[-.415,.402,1.55],[-1.31,.445,1.986],
      [-2.4,.51,2.1],[-4.67,.708,2.16],[-6.71,.812,2.148],[-15.72,.918,2.1]]),.245,blue,1.12);
    strip(flank,side([[-1.04,2.81,1.27],[-3.18,4.102,1.75],[-4.31,4.22,1.99],
      [-7.87,4.51,1.86],[-15.66,4.56,1.83]]),.21,blue,.83,.47);
    for(let j=0;j<6;j++) {
      const roof=j<3, f=j%3;
      const path=Array.from({length:137},(_,i)=>{
        const d=i*.34, u=1-Math.exp(-d*.21);
        const base=roof ? 2.27+(2.67+.26*f)*u+.64*sin(d*.28+.15*f)*u :
          .6+(.55+.35*f)*u+.56*sin(d*.26+f*.26)*u;
        return [-.55-d,base,s*(1.92+(.61+.153*f)*u+.29*u*sin(d*.25+f*.54))];
      });
      strip(wake,path,[.64,.24,.122][f],[blue,amethyst,ice][f],f===0?1.36:.98,f*.87);
    }
  }
  // Les roues sont mécaniquement liées à la distance parcourue. Les segments
  // fins sous les bielles laissent voir les rayons en rotation.
  for(const [x,r,span] of [[-13.54,.7,1.08],[-9.1,.815,1.03],[-4.65,.7,1.08]]) {
    for(const d of [-span,span]) {
      const z=1.22+r*.276;
      arc(wheel,x+d,r,z,r*.777,0,TAU,.085,ice,.92,r);
      arc(wheel,x+d,r,z+.045,r*.593,0,TAU,.039,blue,.64,r);
      arc(wheel,x+d,r,z+.122,r*.243,0,TAU,.046,gold,.78,r);
    }
  }
  const engineCount=index.length;
  // Les traverses défilent, mais ces feux restent solidaires des voitures.
  for(let j=0;j<6;j++) {
    const x=-25-18*j;
    for(const s of [-1,1]) {
      const a=x+s*8.46, b=x+s*1.54;
      strip(flank,[[a,1.342,2.13],[b,1.342,2.13]],.203,ice,.86,j);
      strip(flank,[[a,3.98,2.12],[b,3.98,2.12]],.156,blue,.66,j);
    }
  }
  const sideCount=index.length;
  // Le sas capture le courant au freinage. Seul le cadre fixe reste éclairé
  // lors de l'ouverture, les deux vantaux emmènent leur propre décor.
  for(const s of [-1,1]) {
    const x=-61+s*1.308;
    strip(gate,[[x,1.11,2.282],[x,4.09,2.282]],.134,ice,.77);
    arc(gate,-61,2.6,2.091,.506,s*Math.PI/2,Math.PI,.074,ice,.77,1);
    arc(gate,-61,2.6,2.075,.869,s*Math.PI/2,Math.PI,.043,gold,.62,1);
  }

  const total=index.length;
  const geo=new T.BufferGeometry();
  for(const [name,array,size] of [["position",pos,3],["axis",axis,3],["hue",colour,4],["track",detail,4]]) {
    geo.setAttribute(name,new T.Float32BufferAttribute(array,size));
  }
  geo.setIndex(index);
  const phase={value:0}, vel={value:0}, travel={value:0}, charge={value:0},
    seal={value:0}, tint={value:new T.Color()}, dock={value:0};
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    forceSinglePass:true,premultipliedAlpha:true,
    uniforms:{phase,vel,travel,charge,seal,tint,dock},
    vertexShader:`
      attribute vec3 axis;
      attribute vec4 hue,track;
      uniform float phase,vel,travel,charge,seal,dock;
      uniform vec3 tint;
      varying vec3 emission;
      varying vec3 ray;
      void main(){
        vec3 p=position;
        float id=track.x, d=track.y, seed=track.w;
        float power=hue.a;
        vec3 colour=hue.rgb;
        float w=1., wave=0.;
        if(id < .5){
          float amplitude=smoothstep(.15,7.,d);
          float angle=d*.39-phase*3.35+seed*.46;
          p.y+=amplitude*(.28*sin(angle)+.18*cos(.26*d-phase*1.7));
          p.z+=sign(p.z)*amplitude*.21*sin(angle*.63+phase);
          p.y=mix(p.y,position.y,.32);
          w=(.38+.62*amplitude)*(.90+.39*sin(angle*.86));
          power*=vel*smoothstep(0.,4.7,d)*(1.-smoothstep(20.,45.,d));
          wave=d*.083-phase*1.31+seed;
          colour=mix(colour,vec3(.39,.086,1.),.43+.4*sin(angle*.47));
        }else if(id < 1.5){
          power*=(.24+.76*vel)*(1.-.91*charge);
          wave=-p.x*.091-phase*1.73+seed;
        }else if(id < 2.5){
          power*=vel;
          wave=track.z+travel/(seed*6.283185);
        }else{
          power*=dock*(1.-.43*charge);
          if(seed>.5) power*=seal;
          colour=mix(colour,tint,charge);
          wave=track.z-phase*.8;
        }
        p.xy+=axis.xy*w;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        power*=smoothstep(.26,1.19,-mv.z)*(1.-smoothstep(42.,86.,-mv.z));
        ray=vec3(axis.z,wave,power);
        emission=colour;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 emission,ray;
      void main(){
        float x=abs(ray.x), y=1.-x;
        float b=y*y;
        float edge=b*b;
        float aa=min(1.,.52*fwidth(ray.x));
        float core=(1.-smoothstep(.008,.106+aa,x))*(.106/(.106+aa));
        float pulse=1.-smoothstep(.012,.185,abs(fract(ray.y)-.5));
        float a=(.68+.46*pulse)*ray.z;
        vec3 rgb=emission*(.12*b+.35*edge)+core*(emission+vec3(.33,.56,.58));
        gl_FragColor=vec4(rgb*a,min(1.,(edge*1.24+core)*a));
      }`
  });
  const root=new T.Mesh(geo,mat);
  root.name="Méridien · courants astraux";
  root.renderOrder=1;
  function update(t,distance,speed,color) {
    phase.value=t;
    travel.value=distance;
    vel.value=speed/74;
    dock.value=ease(t,6.8,7.77);
    charge.value=ease(t,8.1,8.91);
    seal.value=1-ease(t,8.98,9.15);
    tint.value.set(color);
    root.visible=t<10.07;
    const first=t>8.85 ? sideCount : t>6.92 ? engineCount : 0;
    geo.setDrawRange(first,total-first);
  }
  return {root,update,dispose(){
    root.removeFromParent();
    geo.dispose();
    mat.dispose();
  }};
}
