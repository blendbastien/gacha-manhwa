/** Le Méridien. Unités en mètres, avant en +X et flanc du quai en +Z.
 * Chaque voiture réutilise les géométries d’un seul prototype. Aucun fichier
 * distant et aucune allocation de géométrie pendant le déplacement.
 *
 * T est le module Three. Le parent conserve la propriété de la cube map env.
 * Ajouter root à la scène puis appeler update(secondes, mètres, mètres/seconde).
 * open(0…1) anime les portes à (-61, 2.60, 2.04). light(couleur, intensité)
 * applique la teinte du lot. dispose() libère les ressources GPU de la rame.
 */
export function buildTrain(T, { skin, env } = {}) {
  const root = new T.Group(), resources = new Set(), cache = new Map();
  const tau = 2 * Math.PI, sin = Math.sin, cos = Math.cos;
  const gold = skin?.trim || "#edb35b", pale = "#ffe3a2", brass = "#975621";
  const light = skin?.lights || "#fff0bc", white = "#eadfc9", steel = "#74879d";
  const dark = "#080e1a", blue = "#223756", ice = "#81edff", rubber = "#030612";
  const hull = new T.Color("#102445").lerp(new T.Color(skin?.hull || "#102445"), Math.min(1, Number(skin?.hullK) || 0));
  if (skin?.frost) hull.lerp(new T.Color("#b5e3ff"),.33*Math.min(1,skin.frost));
  const store = v => { resources.add(v); return v; };
  const paint = store(new T.MeshPhongMaterial({
    vertexColors: true, specular: 0x746d65, shininess: 42, side: T.DoubleSide,
    envMap: env || null, reflectivity: .19, combine: T.AddOperation
  }));
  const lit = store(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  const beacon = store(new T.MeshBasicMaterial({ color: ice, side: T.DoubleSide }));
  const portal = store(new T.MeshBasicMaterial({ color: "#152443",vertexColors:true, side: T.DoubleSide }));
  let layer = new Map();
  function add(g, color, x, y, z, mat = paint, axis = "z", rz = 0, scale) {
    if (!layer.has(mat)) layer.set(mat, { p: [], n: [], c: [], i: [] });
    const data = layer.get(mat), pos = g.attributes.position, norm = g.attributes.normal;
    let col = cache.get(color);
    if (!col) { col = new T.Color(color); cache.set(color, col); }
    const shade=g.attributes.shade;
    const base = data.p.length / 3, cs = cos(rz), sn = sin(rz);
    for (let i = 0; i < pos.count; i++) {
      let px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      if (scale) { px *= scale[0]; py *= scale[1]; pz *= scale[2]; }
      let nx = norm.getX(i), ny = norm.getY(i), nz = norm.getZ(i);
      if (axis === "x") { [px,pz] = [pz,-px]; [nx,nz] = [nz,-nx]; }
      if (axis === "y") { [py,pz] = [pz,-py]; [ny,nz] = [nz,-ny]; }
      data.p.push(px*cs - py*sn + x, py*cs + px*sn + y, pz + z);
      data.n.push(nx*cs - ny*sn, ny*cs + nx*sn, nz);
      const k=shade?shade.getX(i):1;
      data.c.push(col.r*k, col.g*k, col.b*k);
    }
    const size = g.index?.count || pos.count;
    for (let i = 0; i < size; i++) data.i.push(base + (g.index ? g.index.getX(i) : i));
  }
  function finish() {
    const node = new T.Group();
    for (const [mat,d] of layer) {
      const g = store(new T.BufferGeometry());
      for (const [attr,key] of [["position","p"],["normal","n"],["color","c"]]) g.setAttribute(attr,new T.Float32BufferAttribute(d[key],3));
      g.setIndex(d.i);
      node.add(new T.Mesh(g, mat));
    }
    layer = new Map();
    return node;
  }
  const cube = new T.BoxGeometry();
  const box = (c,x,y,z,w,h,d,m,rot = 0) => add(cube,c,x,y,z,m,"z",rot,[w,h,d]);
  const cylinders = new Map();
  function disc(c,x,y,z,r,d,m,axis="z",n=20) {
    if (!cylinders.has(n)) cylinders.set(n,new T.CylinderGeometry(1,1,1,n).rotateX(Math.PI/2));
    add(cylinders.get(n),c,x,y,z,m,axis,0,[r,r,d]);
  }
  function line(c,x,y,X,Y,z,w,d,m) {
    box(c,(x+X)/2,(y+Y)/2,z,Math.hypot(X-x,Y-y),w,d,m,Math.atan2(Y-y,X-x));
  }
  // Loft de la coque. Chaque station indique x, plancher, sommet, demi-largeur.
  function shell(c, stations) {
    const points = [], indices = [];
    const loop = [[-1,.12],[-.99,.07],[-.86,0],[.86,0],[.99,.07],[1,.12],[1,.83],[.98,.89],[.9,.94],[.76,.97],[.48,.99],[0,1],[-.48,.99],[-.76,.97],[-.9,.94],[-.98,.89],[-1,.83]];
    const count = loop.length;
    for (let j = 0; j < stations.length; j++) {
      const [x,b,t,w] = stations[j];
      for (let k=0;k<count;k++) {
        const [u,v] = loop[k], i = j*count+k, a = j*count+(k+1)%count;
        points.push(x,b+v*(t-b),w*u);
        if (j) indices.push(i-count,a-count,i, a-count,a,i);
      }
    }
    const last = (stations.length-1)*count;
    for (let k=1;k<count-1;k++) indices.push(0,k+1,k,last,last+k,last+k+1);
    const g = new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(points,3));
    g.setIndex(indices); g.computeVertexNormals();
    add(g,c,0,0,0);
  }
  const wheels = [], rods = [];
  function bogie(x,springs=false) {
    box(dark,x,.61,0,3.8,.64,2.4);
    for (const side of [-1,1]) {
      const z=side*1.36;
      box(steel,x,.74,z,3.5,.18,.16);
      box(blue,x,.67,z,3.36,.24,.18);
      if (!springs) continue;
      for (const dx of [-.29,0,.29]) {
        disc(brass,x+dx,.58,z,.1,.52,paint,"y",8);
        for (let i=0;i<4;i++) disc(steel,x+dx,.39+i*.12,z,.13,.06,paint,"y",8);
      }
    }
  }
  function roll(x,r,spread) {
    for (const side of [-1,1]) {
      for (const dx of [-spread,spread]) wheels.push([x+dx,r,side*1.22,side]);
      rods.push([x,r,side*(1.22+.526*r),spread]);
    }
  }
  // Éléments de charpente suivant les courbes des panneaux.
  function rail(c,points,width,depth,mat=paint) {
    for(let i=1;i<points.length;i++) {
      const a=new T.Vector3(...points[i-1]), b=new T.Vector3(...points[i]);
      const mid=a.clone().lerp(b,.5), len=a.distanceTo(b);
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),b.sub(a).normalize());
      add(new T.BoxGeometry(len+.018,width,depth).applyQuaternion(q),c,mid.x,mid.y,mid.z,mat);
    }
  }
  // Motrice, proue carénée et verrière panoramique en verre fumé.
  const glass=skin?.glass || "#092339";
  const nose=[[-15.82,.94,3.8,1.77],[-15.56,.86,4.23,1.98],[-8,.86,4.23,1.98],[-7.85,.86,3.6,1.98],[-5.5,.86,3.46,1.98],[-3.4,.75,3.08,1.91],[-1.4,.54,2.52,1.61],[-.42,.78,2.36,1.04],[-.18,1.38,2.34,.66]];
  shell(hull,nose);
  shell(white,[[-3.6,2.73,3.23,1.86],[-3.13,2.59,3.07,1.82],[-1.4,2.12,2.74,1.62],[-.42,2.09,2.47,1.05],[-.23,2.1,2.37,.68]]);
  shell(glass,[[-8.37,3.13,4.42,1.98],[-7.3,2.94,4.43,2.01],[-5.65,2.88,4.4,2.01],[-4.82,2.8,4.21,1.99],[-3.56,2.58,3.59,1.92],[-3,2.55,3.06,1.87]]);
  shell(white,[[-8.6,4.05,4.39,1.91],[-7.8,4.01,4.58,2.05],[-6.1,4,4.57,2.06],[-5.56,4.05,4.48,2.04],[-5.26,4.08,4.38,2.01]]);
  shell(gold,[[-5.55,4.026,4.43,2.05],[-5.38,4.045,4.37,2.04]]);
  for(const [z,c,r] of [[0,gold,.115],[-.068,pale,.023],[.068,pale,.023]]) {
    rail(c,[[-5.43,4.4,z],[-4.82,4.23,z],[-3.56,3.61,z],[-2.98,3.088,z],[-1.4,2.76,z],[-.4,2.47,z]],.05,r);
  }
  box(gold,-10,1.05,0,11.4,.14,4.03);
  bogie(-13.54,true); bogie(-4.65,true);
  // Axes, essieux et contrepoids sous la caisse centrale.
  for(const x of [-10.13,-8.07]) disc(steel,x,.815,0,.155,2.52,paint,"z",10);
  box(dark,-9.1,.808,0,3.8,.618,1.92);
  for(const side of [-1,1]) {
    box(blue,-9.1,.843,side*1.035,3.8,.133,.088);
    box(brass,-9.1,.593,side*.974,3.32,.08,.046);
  }
  for (const side of [-1,1]) {
    const z=side*2;
    const inset=points=>points.map(([x,y,d])=>[x,y,d*side]);
    box(gold,-10.7,1.57,z,10.05,.10,.08);
    box(white,-10.7,1.78,z,10.05,.19,.09);
    box(ice,-10.7,1.41,z,10.05,.045,.095,lit);
    // Radiateur à lames et écopes latérales.
    box(rubber,-13.36,2.39,z,3.65,1.02,.04);
    for(let i=0;i<12;i++) box(steel,-14.9+i*.28,2.4,z,.096,.83,.135,paint,-.26);
    for(let i=0;i<3;i++) {
      const x=-9.58+i*.41;
      line(gold,x,1.95,x+1.36,3.16,z,.19,.11);
      line(pale,x,1.95,x+1.36,3.16,z*1.03,.026,.015,lit);
    }
    const crown=[[-5.71,4.33,1.67],[-4.82,4.11,1.79],[-3.56,3.49,1.78],[-3.12,3,1.83]];
    rail(gold,inset(crown),.086,.092);
    rail(steel,inset(crown.map(([x,y,d])=>[x,y+.035,d-.12])),.034,.044);
    for(const x of [-7.43,-6.18,-5.7]) line(gold,x+.2,2.9,x-.16,4.13,z*1.012,.099,.085);
    rail(gold,inset([[-5.48,4.38,.99],[-6.18,4.54,.99],[-7.76,4.55,.99],[-8.54,4.35,.99],[-14.99,4.26,.99]]),.077,.091);
    rail(steel,inset([[-3.21,3.067,1.33],[-1.46,2.675,1.01],[-.45,2.44,.47]]),.065,.08);
    // Filets de la proue, remontant de chaque côté de la boussole.
    const rib=[[-.21,1.88,.5],[-.49,1.92,1.23],[-1.43,2.1,1.68],[-3.4,2.47,1.97],[-5.6,2.67,2.05],[-7.73,2.9,2.05]];
    for(const [h,c,w] of [[0,gold,.14],[.22,white,.24],[-.16,ice,.046],[.39,gold,.058]]) {
      rail(c,inset(rib.map(([x,y,d])=>[x,y+h,d])),w,.075,c===ice?lit:paint);
    }
    const skirt=[[-5.73,1.56,2.01],[-4.69,1.45,2.02],[-2.93,1.08,1.9],[-1.39,.86,1.66],[-.47,1.04,1.17],[-.24,1.19,.54]];
    for(const [h,c,w] of [[0,gold,.1],[.21,white,.185],[-.145,ice,.041]]) {
      rail(c,inset(skirt.map(([x,y,d])=>[x,y+h,d])),w,.08,c===ice?lit:paint);
    }
    for(let i=0;i<5;i++) {
      const x=-5.6+i*.38;
      line(blue,x,1.98,x+.49,2.4,z,.18,.04);
      line(gold,x,1.98,x+.49,2.4,z*1.02,.036,.03);
    }
    for(let i=0;i<6;i++) {
      const x=-3.29+i*.226;
      line(steel,x,1.4+.033*(5-i),x+.32,1.96-.034*i,side*(1.935-.034*i),.063,.093);
    }
    // Projecteurs concentriques.
    for(const [r,x,c,m] of [[.444,-.53,blue,paint],[.409,-.36,gold,paint],[.36,-.31,dark,paint],[.299,-.25,ice,lit],[.216,-.222,"#ffffff",lit]]) {
      disc(c,x,1.46,side*1.195,r,.34,m,"x");
    }
    disc(brass,-11.2,3.55,side*1.65,.76,5.7,paint,"x");
    disc(blue,-11.14,3.55,side*1.65,.769,5.9,paint,"x");
    for(let j=0;j<7;j++) disc(j===5?ice:gold,-13.93+j*.89,3.55,side*1.65,.8,.084,j===5?lit:paint,"x");
    for(const [c,y,d] of [[pale,3.22,2.37],[gold,3.33,2.411],[gold,3.92,2.347]]) box(c,-11.39,y,side*d,5.25,.04,.045);
    disc(dark,-8.13,3.55,side*1.65,.63,.24,paint,"x");
    for(let j=0;j<3;j++) disc(j===1?dark:ice,-7.98+j*.05,3.55,side*1.65,.52-j*.13,.09,j===1?paint:lit,"x");
    disc(gold,-14.18,3.55,side*1.65,.644,.254,paint,"x");
    disc(ice,-14.29,3.55,side*1.65,.553,.173,lit,"x");
    for(let j=0;j<7;j++) {
      const a=j*tau/7;
      box(steel,-14.65,3.55+.606*sin(a),side*(1.65+.606*cos(a)),.68,.112,.112);
    }
  }
  shell(dark,[[-2.15,.42,1.26,1.45],[-1.28,.4,1.26,1.45],[-.57,.58,1.17,1.18],[-.24,.79,1.04,.42]]);
  for(const s of [-1,1]) {
    for(const [y,c] of [[.74,gold],[.855,steel],[.97,steel],[1.085,gold]]) {
      rail(c,[[-1.57,y-.16,s*1.47],[-.58,y-.06,s*1.21],[-.2,y+.038,s*.44],[-.2,y+.038,0]],.056,.065);
    }
  }
  for(const [r,c,m] of [[.82,brass,paint],[.77,gold,paint],[.72,dark,paint],[.63,ice,lit],[.59,hull,paint]]) disc(c,-.097-r*.14,1.99,0,r,.12,m,"x",36);
  // Rosace à quatre branches sur le nez.
  function star(goldColor,x,y,z,r,axis) {
    const vertices=[], idx=[];
    for (let k=0;k<8;k++) {
      const a=k*tau/8, rad=k%2?r*.27:r;
      vertices.push(rad*cos(a),rad*sin(a),0);
      idx.push(8,k,(k+1)%8);
    }
    vertices.push(0,0,.06);
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    g.setIndex(idx);g.computeVertexNormals();
    add(g,goldColor,x,y,z,lit,axis);
  }
  star(pale,-.061,1.99,0,.95,"x"); star("#ffffff",-.058,1.99,0,.64,"x");
  // Deux halos orientés vers la caméra avec une fine diffraction horizontale.
  const size=96, bytes=new Uint8Array(size*size*4);
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const x=(i+.5)*2/size-1,y=(j+.5)*2/size-1;
    const falloff=Math.max(0,1-Math.hypot(x,y));
    bytes.set([255,255,255,255*Math.min(1,falloff**3+.95*Math.exp(-y*y*750)*(1-Math.abs(x))**1.5)],4*(j*size+i));
  }
  const flareMap=store(new T.DataTexture(bytes,size,size));
  flareMap.magFilter=flareMap.minFilter=T.LinearFilter;
  flareMap.needsUpdate=true;
  const flare=store(new T.SpriteMaterial({map:flareMap,color:"#59dcff",blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
  for(const side of [-1,1]) {
    const sprite=new T.Sprite(flare);
    sprite.position.set(.085,1.46,side*1.195); sprite.scale.set(4.4,2.32,1); root.add(sprite);
  }
  for(let i=0;i<16;i++) box(i%5===0?gold:steel,-14.2+i*.37,4.46,0,.16,.12,1.33);
  for(let i=0;i<3;i++) {
    disc(blue,-11.65+i*2.35,4.5,0,.69,.27,paint,"y");
    disc(gold,-11.65+i*2.35,4.65,0,.56,.05,paint,"y");
    disc(ice,-11.65+i*2.35,4.68,0,.47,.035,lit,"y");
    disc(dark,-11.65+i*2.35,4.705,0,.394,.021,paint,"y");
  }
  root.add(finish());
  for(let i=0;i<6;i++) {
    const a=i*tau/6;
    add(new T.BoxGeometry(.23,.05,.101).rotateY(-a-.51),steel,.25*cos(a),0,.25*sin(a));
  }
  disc(gold,0,0,0,.122,.085,paint,"y",12);
  const rotor=finish(),fans=[];
  for(let i=0;i<3;i++) {
    const f=rotor.clone(); f.position.set(-11.65+i*2.35,4.732,0); fans.push(f);root.add(f);
  }
  roll(-13.54,.7,1.08);roll(-4.65,.7,1.08);roll(-9.1,.815,1.03);

  // Dégradés précalculés aux sommets des panneaux. On conserve les matériaux
  // existants sans texture ni appel de dessin supplémentaire par fenêtre.
  function panel(w,h,center,edge,half=3) {
    const n=2*half+1, g=new T.PlaneGeometry(w,h,n-1,n-1), a=[];
    for(let i=0;i<n*n;i++) {
      const d=Math.min(1,Math.hypot((i%n)-half,Math.floor(i/n)-half)/(half*1.1));
      a.push(center+(edge-center)*d);
    }
    g.setAttribute("shade",new T.Float32BufferAttribute(a,1));
    return g;
  }
  const inlay=panel(.992,2.963,2,.34), windowPane=panel(1,1.41,1.57,.29,2);
  // Voiture de salon.
  shell(hull,[[-8.75,1,4.41,1.83],[-8.57,.82,4.62,2],[8.57,.82,4.62,2],[8.75,1,4.41,1.83]]);
  box(dark,0,.76,0,16.75,.34,2.72);
  for(const s of [-1,1]) {
    bogie(s*6.28);
    for(const side of [-1,1]) for(const d of [-.93,.93]) {
      const X=s*6.28+d;
      disc(steel,X,.6,side*1.22,.6,.185,paint,"z",16);
      add(new T.CircleGeometry(.506,16),dark,X,.6,side*1.32);
      disc(gold,X,.6,side*1.422,.166,.081,paint,"z",8);
    }
    box(steel,s*8.74,2.32,0,.38,2.6,2.72);
    for(let i=0;i<3;i++)box(dark,s*(8.7+i*.11),2.35,0,.07,2.76,2.94);
    box(gold,s*8.4,2.63,0,.16,2.98,4.07);
    box(gold,0,4.55,s*1.09,16.7,.095,.13);
    for(let i=0;i<12;i++) box(steel,s*(2.5+i*.38),4.625,0,.22,.07,1.15);
    for(const side of [-1,1]) {
      const z=side*2, x=s*4.97;
      box(hull,s*4.93,2.6,z,7,3.28,.079);
      box(white,s*1.624,2.96,z*1.037,.217,1.88,.037);
      box(white,x,2.97,z*1.017,6.95,1.84,.06);
      box(gold,x,1.97,z*1.017,6.95,.13,.09);
      box(gold,x,3.93,z*1.017,6.95,.12,.08);
      box(gold,x,1.19,z*1.017,6.95,.07,.07);
      box(ice,x,1.34,z*1.017,6.95,.035,.075,lit);
      for(let k=0;k<5;k++) {
        const X=s*(2.3+k*1.32);
        box(brass,X,2.96,z*1.02,1.19,1.68,.06);
        box(dark,X,2.96,z*1.03,1.10,1.59,.05);
        add(windowPane,light,X,2.99,z*1.046,lit);
        box("#ffdb91",X,3.638,z*1.051,.91,.032,.006,lit);
        box("#513122",X,2.43,z*1.049,.996,.245,.01);
        for (const d of [-1,1]) {
          line(brass,X+d*.396,3.67,X+d*.504,2.756,z*1.052,.085,.014);
        }
        box(brass,X,3.4,z*1.055,1.03,.05,.036);
        box(brass,X,3.04,z*1.055,.035,1.42,.035);
        box(gold,X,2.19,z*1.04,1.2,.09,.09);
        line(gold,X-.53,1.82,X,1.46,z*1.026,.035,.05);
        line(gold,X+.53,1.82,X,1.46,z*1.026,.035,.05);
      }
      box(gold,s*1.36,2.6,z,.368,3.34,.302);
      box(blue,s*1.36,2.6,z*1.073,.28,3.225,.112);
      box(white,s*1.36,2.6,z*1.088,.22,3.175,.113);
      box(gold,s*1.36,2.6,z*1.115,.102,2.89,.051);
      box(brass,s*1.36,2.6,z*1.127,.074,2.727,.036);
      box(pale,s*1.36,2.6,z*1.137,.029,2.678,.008,lit);
      for(const d of [-1,1]) {
        box(gold,s*1.36,2.6+d*1.42,z*1.126,.149,.149,.042,paint,Math.PI/4);
        box(pale,s*1.36,2.6+d*1.42,z*1.139,.076,.076,.021,lit,Math.PI/4);
      }
      box(gold,0,s*1.66+2.6,z,3.084,.13,.31);
      box(pale,0,s*1.66+2.6,z*1.078,2.62,.026,.021,lit);
    }
  }
  const coach=finish();
  // Les vantaux glissent derrière le caisson des fenêtres. La rosace de la
  // troisième voiture se divise avec eux, jusqu’à découvrir le jour du seuil.
  const doors=[];
  function door(sign,active) {
    const x=sign*.59, glow=active?beacon:lit;
    box(dark,x,2.60,2.012,1.18,3.2,.007);
    box(gold,x,2.60,2.016,1.08,3.06,.007);
    box(blue,x,2.60,2.019,1.036,3.02,.007);
    add(inlay,hull,x,2.60,2.024,paint);
    for(const sy of [-1,1]) {
      const y=2.60+sy*1.25;
      line(gold,sign*.096,y,sign*1.102,2.6+sy*.27,2.027,.058,.004);
      line(pale,sign*.096,y+sy*.087,sign*1.102,2.6+sy*.357,2.028,.012,.003,lit);
      line(gold,sign*.096,y-sy*.36,sign*.98,2.6+sy*.034,2.026,.018,.002);
      line(brass,sign*.29,2.60+sy*1.46,sign*.98,2.6+sy*.762,2.029,.025,.002);
      box(gold,sign*.849,2.6+sy*1.223,2.029,.203,.203,.003,paint,Math.PI/4);
      box(dark,sign*.849,2.6+sy*1.223,2.032,.15,.15,.002,paint,Math.PI/4);
      box(pale,sign*.849,2.6+sy*1.223,2.034,.058,.058,.001,lit,Math.PI/4);
    }
    box(gold,sign*.049,2.6,2.032,.099,3.18,.004);
    box(ice,sign*.016,2.6,2.036,.032,3.18,.003,glow);
    const angle=sign===1?-Math.PI/2:Math.PI/2;
    const ring=(r,c,z,mat=paint)=>add(new T.CircleGeometry(r,28,angle,Math.PI),c,0,2.6,z,mat);
    ring(.582,gold,2.041);
    ring(.568,dark,2.043);
    ring(.538,gold,2.045);
    ring(.518,pale,2.047,lit);
    ring(.498,brass,2.049);
    ring(.467,dark,2.051);
    ring(.375,gold,2.054);
    ring(.362,blue,2.056);
    if(active) {
      for(let j=1;j<24;j++) {
        const a=angle+j*Math.PI/24, major=j%4===0;
        box(major?pale:gold,.425*cos(a),2.6+.425*sin(a),2.054,major?.083:.034,major?.019:.01,.002,major?lit:paint,a);
      }
    }
    for(const sy of [-1,1]) {
      line(gold,sign*.066,2.6+sy*.066,sign*.485,2.6+sy*.485,2.061,.026,.004);
      box(pale,sign*.485,2.6+sy*.485,2.063,.055,.055,.002,lit,Math.PI/4);
      for(const [w,h,d,z,m,c] of [[.703,.873,.147,2.067,paint,gold],[.638,.805,.116,2.072,glow,ice],[.312,.417,.05,2.075,lit,"#fcfffe"]]) {
        const pts=[0,0,0,d*sign,d*sy,0,0,h*sy,0,w*sign,0,0];
        const g=new T.BufferGeometry();
        g.setAttribute("position",new T.Float32BufferAttribute(pts,3));
        g.setIndex([0,1,2,0,3,1]);g.computeVertexNormals();
        add(g,c,0,2.6,z,m);
      }
    }
  }
  door(-1,false);door(1,false);
  const fixed=finish();
  const opposite=fixed.clone();opposite.rotation.y=Math.PI;
  coach.add(opposite);
  for (const s of [-1,1]) {
    door(s,true);
    const moving=finish();moving.position.x=-61;
    doors.push([moving,s]);root.add(moving);
  }
  // Diffusion de la lumière du rang dans l’embrasure.
  add(panel(2.42,3.24,2.55,.61),0xffffff,-61,2.6,2.007,portal);
  root.add(finish());
  const rimGlow=store(new T.SpriteMaterial({map:flareMap,color:ice,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:0}));
  const halo=new T.Sprite(rimGlow);
  halo.position.set(-61,2.6,2.092);halo.scale.set(6.4,4.4,1);root.add(halo);
  for(let j=0;j<6;j++) {
    const c=coach.clone(); c.position.x=-25-18*j;root.add(c);
    if (j!==2) {
      const d=fixed.clone(); d.position.x=c.position.x; root.add(d);
    }
  }
  // Seule la motrice utilise des roues à rayons et des bielles. Les roues
  // pleines des voitures sont fusionnées au châssis de leur prototype.
  disc(steel,0,0,0,1,.26,paint,"z",32);
  disc(dark,0,0,.15,.916,.09,paint,"z",28);
  add(new T.RingGeometry(.825,.866,32),gold,0,0,.2);
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/6;
    box(steel,0,0,.22,1.675,.11,.08,paint,a);
    box(blue,0,0,.262,1.544,.042,.008,paint,a);
  }
  for(let i=0;i<3;i++) {
    const a=i*tau/3 + Math.PI/12;
    add(new T.RingGeometry(.599,.628,7,1,a,.617),ice,0,0,.277,lit);
    add(new T.RingGeometry(.681,.742,7,1,a,.237),pale,0,0,.278,lit);
  }
  disc(brass,0,0,.28,.317,.108,paint,"z",16);
  disc(gold,0,0,.33,.278,.047,paint,"z",16);
  disc(blue,0,0,.36,.176,.045,paint,"z",12);
  disc(steel,0,0,.39,.118,.043,paint,"z",6);
  disc(gold,.51,0,.342,.109,.264,paint,"z",12);
  // Les deux couches partagent les mêmes matrices d’instance.
  const drives=finish().children.map(({geometry,material})=>store(new T.InstancedMesh(geometry,material,wheels.length)));
  drives[1].instanceMatrix=drives[0].instanceMatrix;
  box(steel,0,0,0,2,.157,.087);
  box(blue,0,.005,.044,2,.087,.013);
  box(gold,0,.011,.056,1.71,.025,.014);
  for(const s of [-1,1]) {
    disc(steel,s,0,0,.157,.13,paint,"z",12);
    disc(brass,s,0,.068,.107,.041,paint,"z",12);
    disc(pale,s,0,.097,.063,.029,paint,"z",6);
  }
  const rod = store(new T.InstancedMesh(finish().children[0].geometry,paint,rods.length));
  root.add(...drives,rod);
  const scratch = new T.Object3D();
  let prevDistance;
  function update(time,distance,speed) {
    for(const f of fans) f.rotation.y=time*2+distance*.19;
    flare.opacity=.65+Math.min(.33,Math.max(0,speed)*.005);
    if (distance===prevDistance) return;
    prevDistance=distance;
    for(let i=0;i<wheels.length;i++) {
      const [x,r,z,s]=wheels[i];
      scratch.position.set(x,r,z);
      scratch.rotation.set(0,s<0?Math.PI:0,-distance/r*s+(s<0?Math.PI:0));
      scratch.scale.setScalar(r);
      scratch.updateMatrix(); drives[0].setMatrixAt(i,scratch.matrix);
    }
    for(let i=0;i<rods.length;i++) {
      const [x,r,z,spread]=rods[i];
      scratch.position.set(x+r*.51*cos(distance/r),r-r*.51*sin(distance/r),z);
      scratch.rotation.set(0,z<0?Math.PI:0,0);
      scratch.scale.set(spread,1,1);
      scratch.updateMatrix(); rod.setMatrixAt(i,scratch.matrix);
    }
    drives[0].instanceMatrix.needsUpdate=rod.instanceMatrix.needsUpdate=true;
  }
  update(0,0,0);
  const standby=new T.Color("#56869d");
  return {
    root, update,
    open(k) {
      for(const [panel,sign] of doors) panel.position.x=-61+sign*Math.max(0,Math.min(1,k))*1.21;
    },
    light(color,k=1) {
      beacon.color.set(color).lerp(standby,Math.max(0,1-k));
      rimGlow.color.copy(beacon.color);
      rimGlow.opacity=Math.min(1,k*.92);
      portal.color.copy(beacon.color).multiplyScalar(k);
    },
    dispose() { for (const r of resources) r.dispose(); resources.clear(); }
  };
}
