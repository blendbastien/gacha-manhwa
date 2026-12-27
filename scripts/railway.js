/* Le quai reste fixe dans le monde, le repère du rendu suit la locomotive.
 * La caméra se déplace dans les trois axes, avec quatre objectifs différents. */
import * as T from "../vendor/three-bundle.js";
import { buildTrain } from "./locomotive.js";
import { buildMist } from "./mist.js";
import { buildAurora } from "./aurora.js";
import { buildEmbers } from "./embers.js";
import { ramp, ease, kinematics, doorState } from "./journey.js";

const mix = (a,b,k) => a+(b-a)*k;
const sq = n => n*n;
const REFLECT = ["#3669a8", "#e7a260", "#8bd5ff", "#131b2b", "#afbbd5", "#6db3f3"];
function environment() {
  const env = new T.CubeTexture(REFLECT.map((tint,i) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const sky = g.createLinearGradient(0,0,0,128);
    sky.addColorStop(0, "#111728"); sky.addColorStop(.38, tint); sky.addColorStop(.5, "#141b29");
    sky.addColorStop(.55, "#111625"); sky.addColorStop(1,"#070b1a");
    g.fillStyle = sky; g.fillRect(0,0,128,128);
    g.fillStyle = "#fff"; g.fillRect(0,48,128,3); g.fillRect(0,36,128,1);
    g.fillStyle = "#accbff"; g.fillRect(0,95,128,3);
    if (i !== 3) { g.fillStyle = "#ffdcbd"; g.fillRect(12,10,26,38); }
    return c;
  }));
  env.colorSpace = T.SRGBColorSpace;
  env.needsUpdate = true;
  return env;
}

// Le défilement est local. Le déplacement dans l'axe reste net au centre de
// l'image, les rails proches et les reliefs en périphérie filent sous l'objectif.
function shutter(renderer,owned) {
  const target = new T.WebGLRenderTarget(1,1,{ depthBuffer:true, samples:Math.min(2, renderer.capabilities.maxSamples) });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,0,1);
  const geom = new T.PlaneGeometry(2,2);
  const uniforms = {
    image:{value:target.texture}, motion:{value:new T.Vector2()}, center:{value:new T.Vector2()},
    strength:{value:0}, pixel:{value:new T.Vector2()}
  };
  const shader = new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D image;
      uniform vec2 center, motion, pixel;
      uniform float strength;
      void main(){
        vec2 p=coord-.5;
        float border=smoothstep(.15,.64,length(p));
        vec2 trail=(motion+(coord-center)*strength) * (.07+.93*border);
        vec4 c=texture2D(image,coord);
        vec4 blur=c*0.32;
        blur+=texture2D(image,coord+trail*.22)*.24;
        blur+=texture2D(image,coord-trail*.27)*.20;
        blur+=texture2D(image,coord+trail*.65)*.14;
        blur+=texture2D(image,coord-trail*.85)*.10;
        vec2 r=vec2(4.,1.)*pixel;
        vec3 bloom=texture2D(image,coord+r).rgb+texture2D(image,coord-r).rgb;
        bloom+=texture2D(image,coord+3.*r).rgb+texture2D(image,coord-3.*r).rgb;
        bloom=max(vec3(0.),bloom*.25-.47)*.44;
        vec3 light=blur.rgb+bloom;
        // Hautes lumières comprimées et froid dans les ombres.
        light*=vec3(1.05,1.025,1.015)/(1.+light*.19);
        light+=vec3(.001,.003,.009)*blur.a;
        light*=1.-.33*dot(p,p);
        gl_FragColor=vec4(light,clamp(blur.a+max(bloom.r,bloom.b),0.,1.));
        #include <colorspace_fragment>
        gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(gl_FragColor.a));
      }
    `
  });
  scene.add(new T.Mesh(geom,shader));
  owned.push(target,geom,shader);
  return {
    resize(w,h) { target.setSize(w,h); uniforms.pixel.value.set(1/w,1/h); },
    render(world,cam,t,speed) {
      const flow=uniforms.motion.value, center=uniforms.center.value;
      const vel=speed/74;
      let amount=0;
      flow.set(0,0);
      if (t<2.85) {
        center.set(.48,.49);
        amount=.022+.062*ease(t,2.1,2.58);
      } else if(t<4.28) {
        center.set(.56,.47);
        flow.set(.021,.006);
        amount=.009;
      } else if(t<5.7) {
        center.set(.87,.49);
        flow.set(.022,.002);
        amount=.028;
      } else {
        flow.set(-.079*vel,0);
      }
      uniforms.strength.value=amount;
      renderer.setRenderTarget(target);
      renderer.render(world,cam);
      renderer.setRenderTarget(null);
      renderer.render(scene,camera);
    }
  };
}

// Une seule géométrie par motif répété, y compris les caténaires.
function track(scene, owned) {
  const tie = new T.Group(), arch = new T.Group(), quay = new T.Group(), viaduct = new T.Group();
  scene.add(tie, arch, quay, viaduct);
  const temp = new T.Object3D();
  function boxes(parent, count, step, pieces, lit = false) {
    const mat = lit ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial();
    const geo = new T.BoxGeometry();
    const mesh = new T.InstancedMesh(geo, mat, count * pieces.length);
    let id = 0;
    for (let j = 0; j < count; j++) for (const [x,y,z,sx,sy,sz,color,rot=0,spin=0] of pieces) {
      temp.position.set((j - Math.floor(count / 2)) * step + x, y, z);
      temp.rotation.set(rot,0,spin);
      temp.scale.set(sx,sy,sz);
      temp.updateMatrix();
      mesh.setMatrixAt(id,temp.matrix); mesh.setColorAt(id,new T.Color(color)); id++;
    }
    owned.push(mesh, geo, mat);
    parent.add(mesh);
    return mesh;
  }
  const lines = [], bars = [], supports = [], lamps = [], posts = [], piers = [];
  for (const s of [1,-1]) {
    lines.push([0,-.17,s*1.22,500,.3,.2,"#566880"],[0,-.41,s*1.22,500,.35,.15,"#24324d"],
      [0,-.13,s*2.35,500,.31,.2,"#25304a"],[0,-.81,s*2.12,500,.28,.26,"#161d30"],
      [0,-.59,s*2.27,500,.08,.14,"#7f7466"],[0,-1.47,s*1.87,500,.43,.48,"#152335"]);
    bars.push([0,-.13,s*2.47,500,.026,.05,"#62c4ec"],[0,-.012,s*1.22,500,.012,.14,"#acbbd4"]);
    // Fûts jumeaux, articulations et lampes de guidage à hauteur d'homme.
    for (const m of [-1,1]) {
      supports.push([.63*m,2.3,s*6.8,.29,8,.52,"#242b39"],
        [.63*m,7.89,s*5.18,.27,4.84,.42,"#374152",-.785*s],
        [.63*m,9.55,s*1.8,.27,.39,3.8,"#202a3a"]);
    }
    supports.push([0,2.7,s*6.82,1.3,6.52,.29,"#0e1520"], [0,.13,s*6.68,1.98,2.91,1.01,"#192532"],
      [0,-1.36,s*4.3,2.75,.71,6.02,"#252c3c"],[0,6.01,s*6.67,1.86,.94,.87,"#141828"],
      [0,8.17,s*4.86,1.32,5,.25,"#151b2d",-.785*s]);
    lamps.push([0,3.92,s*6.58,.13,3.74,.07,"#6deaff"],[0,8.22,s*4.55,.14,4.71,.078,"#98e2ff",-.785*s],
      [0,1.42,s*6.61,2.02,.08,1.07,"#f1a85c"],[0,5.96,s*6.19,.12,.19,.14,"#ff6f35"]);
    posts.push([0,-.67,s*1.96,.28,.73,.45,"#414961"]);
    piers.push([0,-12.15,s*2.2,2.95,21,1.29,"#1b2435"],[0,-4,s*2.9,1.08,4.69,.55,"#37415a",.51*s],
      [0,-2.62,s*1.8,5.22,2.66,1.62,"#242e40"],[0,-1.42,s*3.13,3.5,.7,2.4,"#283349"],
      [0,-2.93,s*1.93,19.5,.27,.18,"#3d4c61",0,s*.175]);
    for(const rot of [-.51,.51]) piers.push([0,-10.7,s*1.91,.73,19.8,.85,"#243048",0,rot]);
  }
  lines.push([0,-.92,0,500,.76,4.05,"#0e1527"]);
  supports.push([0,9.62,0,1.52,.3,7.32,"#131c29"]);
  lamps.push([0,9.37,0,.2,.04,5.65,"#afedff"]);
  boxes(scene,1,1,lines);
  boxes(scene,1,1,bars,true);
  boxes(tie,136,1.55,[[0,-.42,0,.32,.28,4.7,"#34496c"],...posts]);
  boxes(arch,11,27,supports);
  boxes(arch,11,27,lamps,true);
  boxes(tie,136,1.55,[[0,-.29,2.47,.33,.041,.06,"#eab174"]],true);
  boxes(viaduct,11,18,piers);
  boxes(viaduct,11,18,[[0,-1.6,4.34,2.26,.084,.085,"#f49647"],[0,-6,2.9,.09,3,.08,"#7eafdf"]],true);
  boxes(quay,1,1,[[0,.81,6.23,260,.32,7.62,"#222936"],[0,.93,2.53,260,.085,.24,"#b38b51"]]);
  boxes(quay,1,1,[[0,.98,2.72,260,.02,.034,"#ffce87"],[0,.98,2.94,260,.023,.014,"#bbe9ff"]],true);
  boxes(quay,54,3,[[0,.98,5.91,.018,.016,6.79,"#101426"],[.11,.98,2.85,.06,.02,.15,"#ecc896"],
    [.42,.986,3.37,.51,.02,.036,"#c6af8a"],[0,.98,4.97,3,.02,.008,"#101626"]]);
  boxes(quay,14,12,[[0,.991,3.03,1.6,.02,.039,"#ffd696"],[0,.99,5.31,.8,.03,.021,"#99e1ff"]],true);
  boxes(quay,14,12,[[0,5.19,-4.24,.4,12.4,.51,"#333e50"],[0,10.43,-1.5,.41,.38,6.14,"#253445"]]);
  return (t, d) => {
    tie.position.x = -(d % 1.55);
    arch.position.x = -(d % 27);
    viaduct.position.x = -(d % 18);
    viaduct.visible = t < 4.28;
    arch.visible = t < 2.85;
    quay.visible = t >= 5.7;
    quay.position.x = -(d % 12);
  };
}

export class Railway {
  constructor(canvas, opts) {
    this.owned = [];
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !opts.exporting, preserveDrawingBuffer: !!opts.exporting });
    if (!gl) throw Error("WebGL 2 indisponible");
    try {
      this.renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: false });
      this.renderer.setClearColor(0,0);
      this.shutter = shutter(this.renderer,this.owned);
      this.scene = new T.Scene();
      this.scene.fog = new T.FogExp2(0x1b2b43, .013);
      this.camera = new T.PerspectiveCamera(54,1,.06,205);
      const env = environment();
      this.owned.push(env);
      this.scene.environment = env;
      this.train = buildTrain(T,{ skin: opts.route?.skin, env });
      this.scene.add(this.train.root);
      this.mist = buildMist(T);
      this.aurora = buildAurora(T);
      this.embers = buildEmbers(T);
      this.scene.add(this.mist.root, this.aurora.root, this.embers.root);
      this.sun = new T.DirectionalLight(0xffdeba, 1.68);
      this.sun.position.set(8,6,2.9);
      const rim = new T.DirectionalLight(0x90dfff,4.0);
      rim.position.set(-5,3,-7);
      this.sweep = new T.PointLight(0x87eaff,0,17,1.65);
      this.scene.add(new T.HemisphereLight(0xc0daff,0x2c3754,.87), this.sun, rim, this.sweep);
      this.rails = track(this.scene,this.owned);
      this.tint = opts.tint;
      this.vector = new T.Vector3();
      this.resize(opts.width, opts.height);
    } catch (e) { this.destroy(); throw e; }
  }

  resize(w,h) {
    this.renderer.setSize(w,h,false);
    this.shutter.resize(w,h);
    this.camera.aspect = w/h;
  }

  // La matrice de projection place aussi les halos sur les vrais phares de la rame.
  project(x,y,z) { return this.vector.set(x,y,z).project(this.camera); }

  draw(t) {
    const { distance, speed, remaining } = kinematics(t);
    const cam = this.camera, a = cam.aspect, narrow = Math.max(1,1.41/a);
    let roll = 0;
    if (t < 2.85) {
      // Ras du ballast, la motrice nous dépasse en entrant dans le cadre.
      const k = ramp(t,1.45,2.85), x = 68 - 91*k;
      const side = 3.82 - .78*ease(k,.61,1);
      const u=ease(k,.58,.82);
      cam.fov = 24 + 44*ease(k,.22,.85);
      cam.position.set(x, .12 + .49*ease(k,.11,.73)+1.57*ease(k,.74,1), side*Math.min(1.6,narrow));
      cam.lookAt(Math.min(-.5,x-3.52),1.81+.4*u,mix(0,1.93,u));
      roll = -.14 + .26*ease(k,.18,.97);
    } else if (t < 4.28) {
      // La proue traverse le cadre. La caméra plonge vers le flanc en contre-jour.
      const k = ramp(t,2.85,4.28), u = ease(k,-.22,1.06);
      const x = mix(-38,6.35,u);
      cam.fov = 46 + 18*u;
      cam.position.set(x, mix(17,-.12,u)*Math.min(narrow,1.6),mix(31,3.63,u)*Math.min(1.67,narrow));
      cam.lookAt(mix(-17,-2.04,u),2.02,0);
      roll = .41 - .62*u;
    } else if (t < 5.7) {
      // Travelling à hauteur de rail, dépassement et changement d'axe.
      const k = ramp(t,4.28,5.7), u=ease(k,-.16,1.17);
      const x = -14.15+11.4*u;
      cam.fov = 76+7*u;
      cam.position.set(x,.17 + .54*u,2.75 + .65*Math.cos(u*6.28)**2);
      cam.lookAt(x+2.55-3.55*u,.92 + .4*u,1.39);
      roll = .1 - .25*u;
    } else {
      const door = doorState(t);
      const stop = ease(t,5.74,7.86);
      const width = Math.min(.63,.74*a);
      const stand = 2.35 / (2 * width * Math.tan(Math.PI/8));
      cam.fov = 45 + 19 * (1-stop);
      cam.position.set(-61 + remaining,2.60 - 1.01*(1-stop),2.04+stand/door.zoom-.66*(1-stop));
      cam.lookAt(-61 + remaining - 21*sq(1-stop),2.60+.14*(1-stop),2.04);
      roll = .065*(1-stop);
      this.train.open(door.open);
      this.train.light(this.tint, door.light * (1+1.25*door.open));
    }
    if (t < 7.98) {
      const amplitude = speed/74 * (t > 4.28 && t < 5.7 ? .014 : .005);
      cam.position.y += amplitude*Math.sin(91*t);
      roll += amplitude*Math.sin(54*t)*.4;
    }
    cam.rotateZ(roll);
    cam.updateProjectionMatrix();
    this.rails(t,distance);
    this.train.update(t,distance,speed);
    this.mist.update(t,distance,speed,this.tint);
    this.aurora.update(t,distance,speed,this.tint);
    this.embers.update(t,distance,speed,this.tint);
    this.sweep.position.set(cam.position.x+9-(distance%21),5,4.2);
    this.sweep.intensity = 87*(speed/74);
    const pulse=.5+.5*Math.cos(distance*.299);
    this.sun.intensity=1.67+.88*(speed/74)*pulse;
    this.shutter.render(this.scene,cam,t,speed);
  }

  destroy() {
    this.mist?.dispose();
    this.mist = null;
    this.aurora?.dispose();
    this.aurora = null;
    this.embers?.dispose();
    this.embers = null;
    this.train?.dispose();
    for (const r of this.owned) r.dispose();
    this.owned.length = 0;
    this.renderer?.dispose();
    if (this.renderer && !this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
    this.shutter = this.scene = this.train = this.renderer = this.camera = this.canvas = null;
  }
}
