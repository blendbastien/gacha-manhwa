/* Vapeur du Méridien. Les évents sont en coordonnées locales du train.
 * Un seul dessin instancié, sans simulation à conserver entre deux images. */
import { ease } from "./journey.js";

// Champ de turbulence périodique partagé par les trois prises de vue et le quai.
// Les octaves sont calculées une seule fois. La carte ne contient aucune couleur.
let field;
function turbulence(T) {
  const N=128, mask=N-1;
  if (!field) {
    const grid=new Float32Array(N*N), sum=new Float32Array(N*N);
    let seed=38188;
    for(let i=0;i<grid.length;i++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      grid[i]=seed/4294967296-.5;
    }
    const fade=t=>t*t*(3-2*t);
    for(let n=4,k=.64; n<=N; n*=2,k*=.61) {
      const corners=n-1;
      for(let y=0;y<N;y++) {
        const yy=y*n/N, a=Math.floor(yy), row=a*N, next=((a+1)&corners)*N;
        const v=fade(yy-a);
        for(let x=0;x<N;x++) {
          const xx=x*n/N, i=Math.floor(xx), j=(i+1)&corners, u=fade(xx-i);
          const lo=grid[row+i]+u*(grid[row+j]-grid[row+i]);
          const hi=grid[next+i]+u*(grid[next+j]-grid[next+i]);
          sum[y*N+x]+=k*(lo+v*(hi-lo));
        }
      }
    }
    const data=new Uint8ClampedArray(N*N*4);
    for(let y=0;y<N;y++) for(let x=0;x<N;x++) {
      const i=y*N+x;
      data[4*i]=128+sum[i]*276;
      data[4*i+1]=128+sum[((y+47)&mask)*N+((x+87)&mask)]*276;
      data[4*i+2]=128+sum[((y+91)&mask)*N+((x+39)&mask)]*276;
      data[4*i+3]=128+(sum[((y+2)&mask)*N+x]-sum[((y-2)&mask)*N+x])*480;
    }
    field=new Uint8Array(data.buffer);
  }
  const map=new T.DataTexture(field,N,N);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipMapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

export function buildMist(T) {
  const count=78, map=turbulence(T);
  const geo=new T.InstancedBufferGeometry();
  // Octogone tangent à la volute. Les coins transparents ne sont pas rasterisés.
  const k=.415;
  geo.setAttribute("position",new T.Float32BufferAttribute([
    -1,-k,0, -k,-1,0, k,-1,0, 1,-k,0, 1,k,0, k,1,0, -k,1,0, -1,k,0
  ],3));
  geo.setIndex([0,1,2, 0,2,3, 0,3,4, 0,4,5, 0,5,6, 0,6,7]);
  function buffer(name) {
    const attr=new T.InstancedBufferAttribute(new Float32Array(4*count),4);
    attr.setUsage(T.DynamicDrawUsage);
    geo.setAttribute(name,attr);
    return attr;
  }
  const center=buffer("vent"), shape=buffer("extent"), sweep=buffer("drift");
  const lit=new T.Color();
  const mat=new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{ gust:{value:map}, tint:{value:lit}, light:{value:0} },
    vertexShader:`
      attribute vec4 vent, extent, drift;
      uniform vec3 tint;
      uniform float light;
      varying vec2 local, wind;
      varying vec3 hue;
      varying float density;
      void main(){
        vec4 mv=modelViewMatrix*vec4(vent.xyz,1.);
        float farSide=1.-smoothstep(24.,84.,-mv.z);
        density=vent.w*farSide*smoothstep(.35,1.48,-mv.z);
        if(density<.004){gl_Position=vec4(0.,0.,2.,1.);return;}
        local=position.xy;
        // Réduire la portée de la traînée dans l’axe de la voie.
        vec2 axis=modelViewMatrix[0].xy;
        float reach=.22+.78*length(axis);
        vec2 dx=normalize(vec2(.4+axis.x,axis.y));
        dx+=vec2(-dx.y,dx.x)*extent.z;
        mv.xy+=dx*(local.x*extent.x*reach)+vec2(-dx.y,dx.x)*(local.y*extent.y);
        gl_Position=projectionMatrix*mv;
        vec3 cold=mix(vec3(.16,.62,1.),vec3(.52,.38,1.),extent.w);
        hue=mix(cold,tint,light);
        wind=drift.xy+local*drift.zw;
      }
    `,
    fragmentShader:`
      uniform sampler2D gust;
      varying vec2 local, wind;
      varying vec3 hue;
      varying float density;
      void main(){
        vec2 twist=texture2D(gust,wind*.64).gb-.5;
        vec4 cloud=texture2D(gust,wind+.28*twist);
        float envelope=max(0.,1.-dot(local,local));
        float mist=envelope*smoothstep(.12,.86,cloud.r+.15*envelope);
        float edge=smoothstep(.45,.97,cloud.a);
        float opacity=mist*(.48+.52*mist+edge*.42)*density;
        vec3 shade=hue*(.22+.53*cloud.r)+vec3(.54,.65,.79)*edge;
        gl_FragColor=vec4(shade,min(.78,opacity));
      }
    `
  });
  const root=new T.Mesh(geo,mat);
  root.frustumCulled=false;
  root.renderOrder=3;
  root.visible=false;
  root.name="Méridien · vapeur";
  let size=0;
  function puff(x,y,z,w,h,angle,a,id,u) {
    if (a<.006 || size>=count) return;
    center.setXYZW(size,x,y,z,a);
    shape.setXYZW(size,w,h,angle,(id*.371)%1);
    sweep.setXYZW(size,(id*.382)%4+.18*u,(id*.763)%4-.22*u,.42+.14*Math.min(2,w/h),.4);
    size++;
  }
  function update(t,distance,speed,tint) {
    size=0;
    const run=speed/74;
    const glow=ease(t,8.1,8.95);
    mat.uniforms.light.value=glow;
    if (glow) lit.set(tint);
    // Turbulences sous la motrice, aux ouïes et le long de la rame.
    if(t<5.7) {
      const close=t>=4.28;
      for(let i=0;i<(close?10:36);i++) {
        const id=i+1;
        const u=(distance*.028+id*.61803)%1;
        const x=-1.42-((id%3)*1.8+u*12)-Math.floor(i/10)*13;
        const y=.18+.19*Math.sin(id*8.15+u*3)+.29*u;
        puff(x,y,1.66+.48*u,1.2+2.5*u,.22+.71*u,-.05,
          Math.sin(Math.PI*u)*(close ? .63 : .79),id,u);
      }
      for(let i=0;i<(close?9:18);i++) {
        const u=(i*.618+distance*.023)%1;
        const roof=i%3===0;
        const y=roof?4.47+u*.68:1.04+u*.47;
        puff(-(roof?7.2:3.85)-20*u,y,roof?1.26:2.22,1.2+4*u,.16+1.05*u,-.07,
          Math.sin(Math.PI*u)*(roof ? .72 : .34),i+41,u);
      }
      // Sillage déployé de part et d’autre de l’étrave.
      if(!close) for(let j=0;j<20;j++) {
        const s=j%2 ? 1 : -1;
        const u=(distance*.055+j*.619)%1;
        const z=1.86+u*1.25;
        puff(-1.36-u*9,.50+u*.44,z*s,1.37+u*2,.24+.7*u,-.11,
          .66*Math.sin(Math.PI*u),j+53,u);
      }
    } else {
      // Décharge des freins au niveau du quai. Les volutes s'élèvent à l'arrêt.
      const brake=ease(t,5.72,6.42)*(1-ease(t,7.87,8.45));
      if(brake>0) for(let i=0;i<40;i++) {
        const u=(t*.84+distance*.014+i*.618)%1;
        const x=-5-2.1*i-5*u*run;
        puff(x,1.14+u*.52,2.26+u*.42,1.7+run*2.7+u,.29+u*.83,-.06,
          brake*.77*Math.sin(u*Math.PI),i+18,u);
      }
      const stop=ease(t,7.59,8.02)*(1-ease(t,9.43,10.06));
      for(let i=0;i<14 && stop>0;i++) {
        const s=i%2?1:-1;
        const u=(t*.77+i*.618)%1;
        const x=-61+s*(.82+2.1*u+.24*Math.cos(i));
        const y=1.04+u*u*(1.55+.45*Math.sin(i*1.267));
        puff(x,y,2.26+.50*u,.40+u*1.22,.23+u*1.18,s*.16,
          Math.sin(Math.PI*u)*stop*.85,i+29,u);
      }
    }
    root.visible=!!size;
    geo.instanceCount=size;
    if(size) center.needsUpdate=shape.needsUpdate=sweep.needsUpdate=true;
  }
  function dispose() {
    root.removeFromParent();
    geo.dispose();
    map.dispose();
    mat.dispose();
  }
  return { root, update, dispose };
}
