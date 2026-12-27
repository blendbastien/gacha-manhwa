/* Étoiles entraînées par la rame. Les sommets sont animés sur le GPU.
 * Les éclats du sas se resserrent au moment où le joint s'illumine. */
import { ease } from "./journey.js";

export function buildEmbers(T) {
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geo.setIndex([0,1,2,0,2,3]);
  const count=178, seeds=new Float32Array(count*4);
  // Même répartition et mêmes instants de passage chez les spectateurs.
  const fract=x=>x-Math.floor(x);
  for(let i=0;i<count;i++) {
    seeds.set([fract(i*.618034+.07),fract(i*.358267+.13),fract(i*.14159265),i%7===0?1:0],4*i);
  }
  geo.setAttribute("spark",new T.InstancedBufferAttribute(seeds,4));
  const clock={value:0}, distance={value:0}, velocity={value:0}, end={value:0},
    tint={value:new T.Color()}, dock={value:0};
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    premultipliedAlpha:true,uniforms:{clock,distance,velocity,end,tint,dock},
    vertexShader:`
      attribute vec4 spark;
      uniform float clock,distance,velocity,end,dock;
      uniform vec3 tint;
      varying vec2 uvStar;
      varying vec3 spectral;
      varying float exposed;
      void main() {
        vec3 p;
        float age, size, lum, speed;
        float big=spark.w;
        float rand=spark.y;
        vec3 colour=spark.z<.34?vec3(1.,.51,.13):mix(vec3(.045,.6,1.),vec3(.52,.28,1.),rand);
        if(dock<.5) {
          age=fract(spark.x+distance*(.008+.009*rand));
          float d=age*36.;
          float y=spark.z<.5 ? .68+spark.z*2.35 : 3.48+spark.z*1.41;
          p=vec3(-.26-d,y+sin(rand*54.+age*4.)*(.46+.84*age),1.87+age*1.46+rand*.73);
          size=(.055+rand*.041+big*.245)*(.48+age);
          lum=1.31;
          speed=1.;
        } else {
          age=fract(spark.x+clock*(.32+.43*rand));
          float side=spark.z<.5?1.:-1.;
          p=vec3(-61.+side*(.91+rand*3.86+sin(age*4.+spark.z*31.)*.38),1.+age*(1.22+3.3*rand),2.3+spark.z*.92);
          p.x+=velocity*4.*(1.-age);
          size=.031+.023*rand+.122*big;
          lum=smoothstep(6.88,7.63,clock)*(1.-smoothstep(8.9,9.97,clock));
          colour=mix(colour,tint,end);
          speed=velocity;
        }
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float z=-mv.z;
        float pulse=.51+.49*sin(clock*6.4+rand*89.);
        exposed=lum*min(1.,.49+.32*big+.48*pulse)*smoothstep(.73,2.,z)*(1.-smoothstep(26.,50.,z))
          *smoothstep(0.,.21,age)*(1.-smoothstep(.68,1.,age));
        float r=min(.069*max(z,0.),max(.0035*z,size*(.58+.42*pulse)));
        vec2 axis=modelViewMatrix[0].xy;
        float lean=dot(axis,axis);
        vec2 dir=normalize(vec2(1.,.33*axis.y)+axis*.55);
        vec2 extrude=dir*position.x*(1.+speed*lean*(big>.5?.79:3.85))+vec2(-dir.y,dir.x)*position.y;
        mv.xy+=r*extrude;
        uvStar=position.xy;
        spectral=colour;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 uvStar;
      varying vec3 spectral;
      varying float exposed;
      void main(){
        vec2 a=abs(uvStar);
        float d=dot(a,a);
        float l=1.-max(a.x,a.y);
        float crossLight=1.-smoothstep(.003,.085,min(a.x,a.y));
        float glint=max(crossLight*l*l,1.-smoothstep(.005,.082,d));
        float core=(1.-smoothstep(.0,.013,d))+.76*glint;
        float glow=.037/(.091+d)*l;
        gl_FragColor=vec4((spectral*(glint+glow)+vec3(core*.71))*exposed,min(1.,(core+glow)*exposed));
      }`
  });
  const root=new T.Mesh(geo,mat);
  root.renderOrder=2;
  root.frustumCulled=false;
  root.name="Méridien · poussière stellaire";
  return {root,update(t,d,speed,color){
    root.visible=t<5.7 || (t>6.88 && t<9.97);
    geo.instanceCount=t<4.28?count:t<5.7?102:74;
    clock.value=t;
    distance.value=d;
    velocity.value=speed/74;
    dock.value=t>=5.7?1:0;
    end.value=ease(t,8.1,8.91);
    tint.value.set(color);
  },dispose(){
    root.removeFromParent();
    geo.dispose();
    mat.dispose();
  }};
}
