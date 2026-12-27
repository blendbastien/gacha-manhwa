/* Le quai reste fixe dans le monde, le repère du rendu suit la locomotive.
 * La caméra se déplace dans les trois axes, avec quatre objectifs différents. */
import * as T from "../vendor/three-bundle.js";
import { buildTrain } from "./locomotive.js";
import { ramp, ease, kinematics, doorState } from "./journey.js";

const mix = (a,b,k) => a+(b-a)*k;
const sq = n => n*n;
const REFLECT = ["#618cca", "#fff4d0", "#cae8ff", "#4062a8", "#fff9e8", "#6db3f3"];
function environment() {
  const env = new T.CubeTexture(REFLECT.map((tint,i) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const sky = g.createLinearGradient(0,0,0,128);
    sky.addColorStop(0, "#172d5a"); sky.addColorStop(.38, tint); sky.addColorStop(.5, "#303548");
    sky.addColorStop(.55, "#111625"); sky.addColorStop(1,"#070b1a");
    g.fillStyle = sky; g.fillRect(0,0,128,128);
    g.fillStyle = "#fff"; g.fillRect(0,48,128,3); g.fillRect(0,36,128,1);
    g.fillStyle = "#accbff"; g.fillRect(0,95,128,3);
    if (i !== 3) { g.fillStyle = "#fff9ee"; g.fillRect(12,10,26,38); }
    return c;
  }));
  env.colorSpace = T.SRGBColorSpace;
  env.needsUpdate = true;
  return env;
}

// Une seule géométrie par motif répété, y compris les caténaires.
function track(scene, owned) {
  const tie = new T.Group(), arch = new T.Group(), quay = new T.Group();
  scene.add(tie, arch, quay);
  const temp = new T.Object3D();
  function boxes(parent, count, step, pieces, lit = false) {
    const mat = lit ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial();
    const geo = new T.BoxGeometry();
    const mesh = new T.InstancedMesh(geo, mat, count * pieces.length);
    let id = 0;
    for (let j = 0; j < count; j++) for (const [x,y,z,sx,sy,sz,color,rot=0] of pieces) {
      temp.position.set((j - Math.floor(count / 2)) * step + x, y, z);
      temp.rotation.x = rot;
      temp.scale.set(sx,sy,sz);
      temp.updateMatrix();
      mesh.setMatrixAt(id,temp.matrix); mesh.setColorAt(id,new T.Color(color)); id++;
    }
    owned.push(mesh, geo, mat);
    parent.add(mesh);
    return mesh;
  }
  const lines = [], bars = [], supports = [], lamps = [], posts = [];
  for (const s of [1,-1]) {
    lines.push([0,-.17,s*1.22,500,.3,.2,"#8babd5"], [0,-.41,s*1.22,500,.35,.15,"#24324d"],
      [0,-.12,s*2.35,500,.33,.2,"#374360"], [0,-.72,s*2.12,500,.2,.24,"#202a42"]);
    bars.push([0,-.065,s*2.43,500,.065,.09,"#40cfff"], [0,-.01,s*1.22,500,.025,.17,"#d1e6ff"]);
    supports.push([0,2.1,s*5.2,.34,6.7,.32,"#283657"], [0,6.25,s*4.18,.37,3.04,.35,"#41587a",-.74*s],
      [0,1.4,s*5.16,.65,2.52,.62,"#283044"], [0,-.45,s*4.04,.31,.52,3.85,"#29385b"]);
    lamps.push([0,4.36,s*5.01,.36,2.20,.06,"#90f4ff"],[0,6.16,s*4.02,.37,2.9,.07,"#91e5ff",-.74*s],
      [0,2.7,s*5.1,.72,.07,.63,"#ffcf83"]);
    posts.push([0,-.7,s*1.97,.45,.48,.35,"#766344"]);
  }
  lines.push([0,-.75,0,500,.23,3.8,"#10192f"]);
  supports.push([0,7.37,0,.33,.34,6.55,"#253355"]);
  lamps.push([0,7.17,0,.34,.06,6.45,"#effaff"]);
  boxes(scene,1,1,lines);
  boxes(scene,1,1,bars,true);
  boxes(tie,260,1.55,[[0,-.47,0,.24,.25,4.7,"#34496c"],...posts]);
  boxes(arch,13,28,supports);
  boxes(arch,13,28,lamps,true);
  boxes(tie,260,1.55,[[0,-.23,2.46,.53,.05,.1,"#ffd9a1"]],true);
  boxes(quay,1,1,[[0,.81,4.68,260,.32,4.55,"#243352"],[0,.93,2.53,260,.085,.24,"#cd9752"]]);
  boxes(quay,1,1,[[0,.98,2.72,260,.03,.044,"#ffce87"],[0,.98,2.94,260,.03,.014,"#bbe9ff"]],true);
  boxes(quay,66,3,[[0,.98,4.69,.019,.016,4.07,"#121835"],[.11,.98,2.85,.06,.02,.15,"#ecc896"]]);
  return (t, d) => {
    tie.position.x = -(d % 1.55);
    arch.position.x = -(d % 28);
    arch.visible = t < 2.85;
    quay.visible = t >= 5.7;
    quay.position.x = -(d % 3);
  };
}

export class Railway {
  constructor(canvas, opts) {
    this.owned = [];
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !opts.exporting, preserveDrawingBuffer: !!opts.exporting });
    if (!gl) throw Error("WebGL 2 indisponible");
    try {
      this.renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
      this.renderer.setClearColor(0,0);
      this.scene = new T.Scene();
      this.scene.fog = new T.FogExp2(0x152340, .008);
      this.camera = new T.PerspectiveCamera(54,1,.08,238);
      const env = environment();
      this.owned.push(env);
      this.scene.environment = env;
      this.train = buildTrain(T,{ skin: opts.route?.skin, env });
      this.scene.add(this.train.root);
      this.sun = new T.DirectionalLight(0xffefd7, 2.45);
      this.sun.position.set(6,7,5);
      const rim = new T.DirectionalLight(0x9ce3ff,3.3);
      rim.position.set(-5,3,-7);
      this.sweep = new T.PointLight(0x87eaff,0,17,1.65);
      this.scene.add(new T.HemisphereLight(0xe4eeff,0x485a90,1.34), this.sun, rim, this.sweep);
      this.rails = track(this.scene,this.owned);
      this.tint = opts.tint;
      this.vector = new T.Vector3();
      this.resize(opts.width, opts.height);
    } catch (e) { this.destroy(); throw e; }
  }

  resize(w,h) {
    this.renderer.setSize(w,h,false);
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
      const k = ramp(t,1.45,2.85), x = 56 - 70*k;
      const side = 4.75 - 1.1 * ease(k,.65,1);
      cam.fov = 43 + 22*ease(k,.3,.96);
      cam.position.set(x, .55 + 2.35 * ease(k,.35,1), side*Math.min(1.7,narrow));
      cam.lookAt(Math.min(-2,x-4.1),2.1, x < 0 ? 1.6*ease(x,0,-12) : 0);
      roll = -.14 + .28*ease(k,.18,.91);
    } else if (t < 4.28) {
      // Vue aérienne oblique, la caméra contourne le nez en plongeant vers les rails.
      const k = ramp(t,2.85,4.28), u = ease(k,-.21,1.24);
      const x = mix(-21,14,u);
      cam.fov = 52 - 6*u;
      cam.position.set(x, (23-19*u)*narrow, 24-16*u);
      cam.lookAt(mix(-14,-3,u),2.1,0);
      roll = .41 - .7*u;
    } else if (t < 5.7) {
      // Travelling au niveau des essieux, juste au-dessus du rail.
      const k = ramp(t,4.28,5.7);
      cam.fov = 70;
      cam.position.set(-14.35 + k*11,.38 + .78*k,3.1 + .83*k);
      cam.lookAt(-12.4+k*10.45,.98 + .53*k,1.33);
      roll = -.08 + .14*k;
    } else {
      const door = doorState(t);
      const stop = ease(t,5.74,7.86);
      const width = Math.min(.63,.74*a);
      const stand = 2.35 / (2 * width * Math.tan(Math.PI/8));
      cam.fov = 45 + 11 * (1-stop);
      cam.position.set(-61 + remaining,2.60 + .54*(1-stop),2.04+stand/door.zoom+3.1*(1-stop));
      cam.lookAt(-61 + remaining - 20*sq(1-stop),2.60,2.04);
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
    this.sweep.position.set(cam.position.x+9-(distance%21),5,4.2);
    this.sweep.intensity = 62*(speed/74);
    this.renderer.render(this.scene,cam);
  }

  destroy() {
    this.train?.dispose();
    for (const r of this.owned) r.dispose();
    this.owned.length = 0;
    this.renderer?.dispose();
    if (this.renderer && !this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
    this.scene = this.train = this.renderer = this.camera = this.canvas = null;
  }
}
