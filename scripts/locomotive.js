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
  const gold = skin?.trim || "#b89a6c", pale = "#f3deb7", brass = "#705138";
  const light = skin?.lights || "#ffd2a0", steel = "#435467", silver = "#8394a3";
  const dark = "#080d19", blue = "#192637", ice = "#9dedff", rubber = "#030611";
  const hull = new T.Color("#293b56").lerp(new T.Color(skin?.hull || "#293b56"), Math.min(1, Number(skin?.hullK) || 0));
  if (skin?.frost) hull.lerp(new T.Color("#c1d9ed"),.36*Math.min(1,skin.frost));
  const store = v => { resources.add(v); return v; };
  const alloy = (shine, gloss, reflect) => store(new T.MeshPhongMaterial({
    vertexColors: true, specular: shine, shininess: gloss, side: T.DoubleSide,
    envMap: env || null, reflectivity: reflect, combine: T.AddOperation
  }));
  const paint = alloy(0x5d6570,58,.045);
  const canopy = alloy(0x183048,49,.09);
  const inset = store(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const lit = store(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  const beacon = store(new T.MeshBasicMaterial({ color: ice, side: T.DoubleSide }));
  const portal = store(new T.MeshBasicMaterial({ color: "#152443",vertexColors:true, side: T.DoubleSide }));
  let layer = new Map();
  function surface(color,mat) {
    if (!layer.has(mat)) layer.set(mat, { p: [], n: [], c: [], i: [], uv: [] });
    let col = cache.get(color);
    if (!col) { col = new T.Color(color); cache.set(color,col); }
    return [layer.get(mat),col];
  }
  function add(g, color, x, y, z, mat = paint, axis = "z", rz = 0, scale) {
    const [data,col] = surface(color,mat), pos = g.attributes.position, norm = g.attributes.normal;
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
      if (mat.map) data.uv.push(g.attributes.uv.getX(i),g.attributes.uv.getY(i));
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
      if (d.uv.length) g.setAttribute("uv",new T.Float32BufferAttribute(d.uv,2));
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
  const wheels = [], rods = [];
  function bogie(x,springs=false) {
    box(dark,x,.61,0,3.8,.64,2.4,inset);
    for (const side of [-1,1]) {
      const z=side*1.36;
      box(steel,x,.74,z,3.5,.18,.16);
      box(blue,x,.67,z,3.36,.24,.18);
      if (!springs) continue;
      box(brass,x,.825,side*1.52,1.04,.086,.2);
      box(steel,x,.293,side*1.49,1.04,.091,.2);
      box(dark,x,.54,side*1.46,1,.48,.12,inset);
      for (const dx of [-.29,0,.29]) {
        disc(brass,x+dx,.58,side*1.56,.077,.52,paint,"y",8);
        for (let i=0;i<6;i++) disc(steel,x+dx,.39+i*.073,side*1.56,.116,.032,paint,"y",8);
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
  const bar = new T.BoxGeometry(), transform=new T.Matrix4(), position=new T.Vector3(), rotation=new T.Quaternion(), span=new T.Vector3();
  const axisX=new T.Vector3(1,0,0), first=new T.Vector3(), last=new T.Vector3();
  function rail(c,points,width,depth,mat=paint) {
    for(let i=1;i<points.length;i++) {
      first.fromArray(points[i-1]); last.fromArray(points[i]);
      position.copy(first).lerp(last,.5);
      span.set(first.distanceTo(last)+.018,width,depth);
      rotation.setFromUnitVectors(axisX,last.sub(first).normalize());
      transform.compose(position,rotation,span);
      bar.attributes.position.copyArray(cube.attributes.position.array);
      bar.attributes.normal.copyArray(cube.attributes.normal.array);
      bar.applyMatrix4(transform);
      add(bar,c,0,0,0,mat);
    }
  }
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
  // Coque à pans coupés. La cassure des normales différencie arêtes,
  // chamfreins et surfaces principales sans une boîte par face.
  // Chaque face convexe est directement versée dans son lot.
  const norm=new T.Vector3(), edgeA=new T.Vector3(), edgeB=new T.Vector3();
  function facet(c,points,mat=paint) {
    const [data,col]=surface(c,mat);
    const base=data.p.length/3;
    first.fromArray(points[0]);
    edgeA.fromArray(points[1]).sub(first);
    edgeB.fromArray(points[2]).sub(first);
    norm.crossVectors(edgeA,edgeB).normalize();
    for(const point of points) {
      data.p.push(...point); data.n.push(norm.x,norm.y,norm.z); data.c.push(col.r,col.g,col.b);
    }
    for (let i=2;i<points.length;i++) data.i.push(base,base+i-1,base+i);
  }
  function shell(c,stations,m=paint) {
    const edges = [[-1,.11],[-.985,.062],[-.86,0],[.86,0],[.985,.062],[1,.11],[1,.81],[.978,.87],[.873,.953],[.69,1],[-.69,1],[-.873,.953],[-.978,.87],[-1,.81]];
    const rings=stations.map(([x,b,t,w])=>edges.map(([u,v])=>[x,b+v*(t-b),w*u]));
    facet(c,rings[0],m);
    facet(c,rings.at(-1).slice().reverse(),m);
    for(let i=1;i<rings.length;i++) for(let j=0;j<edges.length;j++) {
      const k=(j+1)%edges.length;
      facet(c,[rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j]],m);
    }
  }

  // Un seul atlas pour les vitres, marquages et plaques techniques.
  // Les objets de décor sont dessinés une fois, à la création du train.
  const sheet=document.createElement("canvas");
  sheet.width=sheet.height=1024;
  const g=sheet.getContext("2d");
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
  function label(color,text,x,y,size,weight=600) {
    g.font=weight+" "+size+"px 'Segoe UI', sans-serif";
    g.fillStyle=color;
    g.fillText(text,x,y);
  }
  function gradient(y,h,...colors) {
    const grad=g.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
    return grad;
  }
  // Salons éclairés, silhouettes de fauteuils et stores de hauteurs différentes.
  for (let k=0;k<4;k++) {
    g.save();
    g.translate(k*256,0);
    rect("#101b2c",0,0,256,256);
    rect(gradient(10,236,"#131e29",light,"#865539","#1d2535"),9,9,238,238);
    rect("#fff3d8",23,39,210,6);
    rect("#fff3d83e",33,49,190,6);
    rect("#3f2a2a",19,68,218,122);
    rect(gradient(71,122,light,"#be8158","#5a4345"),24,72,208,122);
    for(let i=0;i<2;i++) {
      const x=34+i*105;
      rect("#221f28",x,90,81,84);
      rect(gradient(94,77,"#775945","#b38563","#4d3e40"),x+4,94,73,77);
      rect("#e7bd9169",x+5,95,71,7);
    }
    const shade=[9,44,78,108][k];
    rect("#1d2b37",9,9,238,shade);
    for(let j=17;j<shade+5;j+=5) rect("#475974",11,j,234,1);
    rect("#c39f75",9,9+shade,238,3);
    for(let i=0;i<3;i++) {
      const x=7+(k*15)%39+i*87;
      const y=147+(i+k)%2*16;
      rect("#3d3437",x,y,54,23);
      rect("#efca9460",x,y,54,3);
      rect("#23212c",x-3,y+22,61,57);
    }
    rect("#19263d",0,220,256,38);
    rect("#dfb68a",0,217,256,3);
    rect("#261e2b",16,1,7,213);
    rect("#4a2d21",223,1,12,217);
    rect("#11223d2b",0,0,256,256);
    if(k===3)rect("#0a234f70",0,0,256,256);
    g.restore();
  }
  // Identifiant de flotte, repères de maintenance et indicateur de voiture.
  rect("#152336",0,256,1024,256);
  for(let k=0;k<4;k++) {
    g.save();g.translate(k*256,256);
    rect("#263c51",6,6,244,244);
    rect("#16263b",12,12,232,232);
    rect("#101a29",22,20,212,212);
    rect(k%2?gold:ice,22,20,212,4);
    const ink=k%2?pale:ice;
    label(ink,["M  •  07","III","07","MÉRIDIEN"][k],32,119,[51,94,98,37][k]);
    label("#b3c5d0",["EXPRESS","CLASSE","SERIE","ORBITAL"][k],34,151,21);
    for(let i=0;i<24;i++) rect("#8998a8",34+i*7.6,173,i%3+1,19);
    rect("#66778a",34,204,182,2);
    g.restore();
  }
  // Portes gravées. Chaque panneau a son propre graphisme orienté.
  for(let k=0;k<2;k++) {
    g.save();
    g.translate(k*256,512);
    rect(gradient(0,512,"#233248","#111d2c","#2a3c56","#0b172a"),0,0,256,512);
    const draw=(paths,color,lineWidth=1)=>{
      g.lineWidth=lineWidth;g.strokeStyle=color;g.beginPath();
      for(const path of paths) {
        g.moveTo(...path[0]);
        for(let i=1;i<path.length;i++)g.lineTo(...path[i]);
      }
      g.stroke();
    };
    if (k) {g.translate(256,0);g.scale(-1,1);}
    const seams=[[[12,21],[127,21],[244,144]],[[12,22],[12,481],[62,481],[244,322]],
      [[30,48],[94,48],[210,160]],[[32,465],[134,373],[236,373]],
      [[40,100],[93,100],[236,232]],[[25,459],[105,389]],[[12,437],[61,389],[61,304],[109,256],[109,227],[53,178],[13,178]]];
    draw(seams,"#58687b",5);draw(seams,"#09101e",3);
    for(let j=0;j<2;j++) {
      rect("#0a1422",19,207+j*68,35,47);
      rect("#384b5c",25,212+j*68,23,37);
      for(let i=0;i<6;i++) rect("#14233a",27,215+j*68+i*6,20,3);
    }
    for(let i=0;i<7;i++) {
      rect("#060f19",21,89+i*53,4,4);
      rect("#8396a3",22,91+i*53,3,2);
      rect("#060f19",172+i*9,466,5,11);
      rect(i<3?gold:"#304159",173+i*9,467,4,9);
    }
    if(k) {g.scale(-1,1);g.translate(-256,0);}
    for(let i=0;i<7;i++) rect("#556372",k?112:102,73+i*3,40-i*3,1);
    g.restore();
  }
  // Grilles de ventilation, carter rayé et panneau d'accès de la première unité.
  rect("#0b1423",512,512,512,512);
  for(let i=0;i<18;i++) {
    rect(gradient(516+i*14,12,"#4a627b","#222d40","#121826"),520,516+i*14,496,12);
  }
  for(let i=0;i<12;i++) rect("#111d2d",526+i*42,512,7,256);
  rect("#1b2b42",512,768,512,256);
  rect("#324558",519,773,498,246);
  rect("#142339",521,777,494,238);
  label("#d2b383","MÉRIDIEN",540,882,79,500);
  label("#94aab9","M  0 7    /    O R B I S     A S T R A",546,939,23);
  rect("#637889",546,964,423,2);
  for(let i=0;i<16;i++) rect("#a9bdd0",546+i*6,980,i%3+1,9);
  const texture=store(new T.CanvasTexture(sheet));
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=2;
  const artwork=store(new T.MeshBasicMaterial({ map:texture,side:T.DoubleSide, vertexColors:true }));
  const print=store(new T.MeshPhongMaterial({ map:texture, vertexColors:true,side:T.DoubleSide, specular:0x404961, shininess:42 }));
  const sheets=[[0,0],[1,0],[2,0],[3,0],[0,1],[1,1],[2,1],[3,1],[0,2,1,2],[1,2,1,2],[2,2,2],[2,3,2]];
  const panels=sheets.map(([u,v,w=1,h=1])=>{
    const plane=new T.PlaneGeometry(1,1);
    const uv=plane.attributes.uv;
    for(let i=0;i<4;i++)uv.setXY(i,(u+.014+uv.getX(i)*(w-.028))*.25,1-(v+.014+(1-uv.getY(i))*(h-.028))*.25);
    return plane;
  });
  function decal(k,x,y,z,w,h,m=artwork,color=0xffffff) {
    add(panels[k],color,x,y,z,m,"z",0,[z>0?w:-w,h,1]);
  }

  // Verrière, brise-lames et étrave en V. Echelle des marches, mains
  // courantes, persiennes et vitres commune à la motrice et aux voitures.
  const glass=skin?.glass || "#061528";
  shell(hull,[[-15.98,1.03,4.06,1.81],[-15.68,.87,4.48,1.986],[-7.42,.87,4.48,1.986],[-6.94,.87,4.42,1.986],[-5.58,.87,4.24,1.95],[-3.73,.87,3.9,1.885],[-2.08,.72,3.19,1.82],[-1.42,.66,2.81,1.62],[-.64,.69,2.46,1.17],[-.17,.77,2.1,.29]]);
  shell(blue,[[-4.53,.39,1.17,1.7],[-2.39,.33,1.17,1.87],[-1.72,.29,1.17,1.79],[-.38,.22,1.16,.85],[-.08,.28,.98,.18]]);
  shell(dark,[[-3.04,.21,.56,1.73],[-1.72,.13,.53,1.77],[-.21,.12,.43,.65],[-.05,.17,.42,.18]],inset);
  shell(steel,[[-15.54,4.27,4.53,1.32],[-7.27,4.29,4.53,1.32],[-5.31,4.11,4.37,1.47],[-4.32,3.95,4.26,1.64],[-3.29,3.64,4.05,1.68]]);
  shell(glass,[[-6.93,2.82,4.202,1.999],[-4.72,2.8,4.04,1.987],[-3.41,2.66,4.02,1.96],[-3.18,2.59,3.99,1.934],[-1.316,2.41,2.95,1.69],[-.976,2.4,2.69,1.47]],canopy);
  shell(blue,[[-4.16,4.032,4.21,1.782],[-3.08,3.93,4.09,1.707],[-2.76,3.78,3.876,1.55]]);
  shell(dark,[[-3.5,2.12,2.82,1.963],[-1.45,1.53,2.617,1.815],[-.62,1.43,2.38,1.455],[-.114,1.41,2.162,.45]],inset);
  shell(hull,[[-4.62,.92,2.56,2],[-2.42,.76,2.2,1.973],[-1.48,.67,1.97,1.853],[-.59,.608,1.62,1.472],[-.106,.64,1.661,.46]]);
  shell(steel,[[-2.59,2.57,2.79,1.66],[-1.03,2.42,2.79,1.581],[-.38,2.19,2.5,1.326],[-.09,2.02,2.27,.41]]);
  shell(hull,[[-1.15,1.51,2.794,.49],[-.35,1.422,2.509,.55],[-.04,1.1,2.275,.31],[-.011,1.19,2.225,.158]]);
  // Sous le châssis, essieux, suspension et canalisations.
  bogie(-13.54,true); bogie(-4.65,true);
  box(dark,-9.1,.808,0,3.8,.618,1.92,inset);
  for (const x of [-10.13,-8.07]) disc(steel,x,.815,0,.155,2.52,paint,"z",10);
  for (const side of [-1,1]) {
    const z=side*2;
    const path=(c,p,w,d,m)=>rail(c,p.map(([x,y,d])=>[x,y,d*side]),w,d,m);
    // Plastron avant sculpté, feu diurne et projecteurs directionnels.
    path(steel,[[-5.8,2.86,2.024],[-3.67,2.84,2.007],[-1.399,2.639,1.874],[-.673,2.471,1.566],[-.470,2.382,1.397],[-.076,2.114,.353]],.115,.107);
    path(ice,[[-5.32,2.81,2.084],[-3.67,2.77,2.059],[-1.399,2.567,1.91],[-.634,2.39,1.587],[-.391,2.28,1.423],[-.038,2.034,.353]],.036,.057,lit);
    const head=[[-1.81,2.386,1.939],[-1.37,2.315,1.873],[-.708,2.124,1.656],[-.369,2.023,1.397],[-.124,1.916,.533]];
    path(rubber,head,.387,.165,inset);
    for(const dy of [-.068,.068]) {
      path(ice,head.map(([x,y,z])=>[x+.035,y+dy,z+.073]),.075,.078,lit);
      path("#fcfdff",head.map(([x,y,z])=>[x+.07,y+dy,z+.106]),.033,.04,lit);
    }
    for(let i=0;i<4;i++) box(blue,-.088-.067*i,1.961+i*.03,side*(.68+.21*i),.071,.322,.042);
    const skirt=[[-5.4,.899,1.984],[-3.8,.864,2.055],[-1.677,.61,1.939],[-.413,.604,1.373],[-.082,.681,.476]];
    path(steel,skirt,.196,.137);
    path(gold,skirt.map(([x,y,z])=>[x,y+.107,z+.036]),.028,.116);
    path(blue,[[-4.11,1.856,2.04],[-2.415,1.553,2.014],[-1.28,1.29,1.855],[-.45,1.14,1.35],[-.042,1.042,.351]],.233,.134);
    path(gold,[[-4.11,1.856,2.115],[-2.415,1.553,2.094],[-1.28,1.29,1.941],[-.45,1.14,1.427],[-.042,1.042,.386]],.035,.051);
    for(let i=0;i<4;i++) {
      const h=.23+i*.067;
      path(i?steel:dark,[[-1.87,h,1.795],[-.546,h,1.142],[-.066,h,.345]],.035,.07);
    }
    path(gold,[[-4.81,4.305,1.37],[-3.195,4.101,1.413],[-1.038,2.8,1.208],[-.412,2.54,.99]],.042,.045);
    path(blue,[[-4.19,4.178,1.71],[-3.22,4.024,1.721],[-1.43,2.901,1.68],[-1.17,2.691,1.57]],.165,.159);
    // Cadres de la cabine panoramique, montants de la porte technique.
    for(const [x,X,y] of [[-6.79,-6.79,4.281],[-5.34,-5.117,4.16],[-3.758,-3.09,4.014]]) {
      line(blue,X,2.8,x,y,side*1.99,.148,.105);
      line(steel,X,2.8,x,y,side*2.045,.031,.011);
    }
    path(steel,[[-7.75,4.388,1.77],[-5.689,4.237,1.886],[-4.373,4.091,1.938],[-3.361,4.078,1.794]],.108,.163);
    path(gold,[[-8.23,4.422,1.806],[-5.76,4.301,1.89],[-4.36,4.187,1.922],[-3.4,4.138,1.873]],.026,.041);
    for(let i=0;i<6;i++) {
      const x=-3.812+i*.24;
      line(rubber,x,1.951-.04*i,x+.199,2.426-.034*i,z,.122,.075,inset);
      line(steel,x+.062,1.951-.04*i,x+.263,2.426-.034*i,z*1.021,.031,.011);
    }
    // Chaîne de traction. Segments de blindage indépendants et prises d'air.
    box(dark,-10.51,.91,z,10.07,.106,.133,inset);
    box(steel,-10.53,1.028,z,10.16,.089,.132);
    box(blue,-10.557,1.116,z,10.18,.081,.163);
    for(let i=0;i<3;i++) {
      const x=-14.62+i*2.38;
      box(blue,x,2.63,z,2.318,2.873,.145);
      box(dark,x,3.018,side*2.08,2.13,1.389,.133,inset);
      for(let j=0;j<14;j++) {
        const X=x-.997+j*.145;
        line(steel,X,2.46,X+.113,3.62,side*2.162,.039,.096);
      }
      decal(10,x,3.049,side*2.184,2.127,1.215);
      box(hull,x,3.757,side*2.089,2.255,.115,.194);
      box(steel,x,2.299,side*2.099,2.129,.085,.135);
      box(dark,x,1.589,side*2.086,2.226,.391,.038,inset);
      for(let j=0;j<3;j++) box(steel,x,1.475+j*.111,side*2.113,2.153,.047,.044);
      box(gold,x,3.877,side*2.093,2.25,.04,.071);
      box(i===1?gold:ice,x-.61,2.231,side*2.157,.884,.04,.061,lit);
    }
    decal(6,-7.728,2.322,side*2.166,.374,.426);
    decal(11,-5.214,1.646,side*2.079,1.918,.629);
    box(blue,-7.76,2.52,z,1.682,2.713,.158);
    box(steel,-7.723,2.672,z*1.043,1.089,2.262,.036);
    box(hull,-7.723,2.672,z*1.052,1.016,2.188,.02);
    box(glass,-7.723,3.227,z*1.063,.693,.778,.024,canopy);
    for(const s of [-1,1]) box(silver,-7.72+.633*s,2.06,2.116*side,.045,1.63,.045);
    for(let i=0;i<3;i++) box(steel,-7.723,.796+i*.267,z,1.138,.046,.277);
    for(let i=0;i<2;i++) {
      box(i?steel:brass,-9.824,.762-i*.122,side*1.781,9.694,.055,.052);
      box(i?brass:dark,-8.118,1.248+i*.059,side*2.051,8.558,.03,.044);
    }
    for(const x of [-14.632,-11.628,-9.93,-7.051,-5.061]) {
      box(dark,x,.755,side*1.678,.14,.341,.216);
      box(steel,x,.744,side*1.821,.123,.345,.051);
      box(brass,x,.853,side*1.848,.048,.045,.032);
    }
    line(dark,-5.796,.979,-4.808,.928,side*1.995,.213,.119);
    line(steel,-5.807,1.103,-4.737,1.061,side*2.034,.063,.078);
    line(gold,-5.776,.968,-4.767,.931,side*2.066,.022,.021);
    box(gold,-5.307,.867,side*2.064,.041,.108,.054);
    box(steel,-11.23,4.531,side*1.22,8.04,.08,.134);
    box(ice,-10.76,4.503,side*1.306,6.835,.034,.023,lit);
    for(let i=0;i<11;i++) box(blue,-15.08+i*.72,4.523,side*1.225,.163,.164,.243);
    // Nervures du carénage.
    for(let i=0;i<7;i++) line(i===6?gold:blue,-6.861+i*.199,1.89,-6.41+i*.199,2.71,side*2.058,.084,.085);
  }
  rail(blue,[[-4.52,4.263,0],[-3.129,4.125,0],[-1.129,2.847,0],[-.355,2.55,0]],.088,.121);
  rail(gold,[[-4.52,4.313,0],[-3.129,4.178,0],[-1.129,2.897,0],[-.349,2.598,0]],.021,.077);
  // Écusson fendu dans l'épaisseur de l'étrave.
  for(const sign of [-1,1]) {
    facet(gold,[[.016,1.68,0],[.016,1.967,sign*.166],[.016,1.68,sign*.093],[.016,1.18,0]]);
    facet(ice,[[.018,1.64,0],[.018,1.887,sign*.113],[.018,1.626,sign*.061],[.018,1.346,0]],lit);
  }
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
    sprite.position.set(-.219,2.035,side*1.393); sprite.scale.set(4.2,1.66,1); root.add(sprite);
  }
  for(let i=0;i<16;i++) box(i%5===0?gold:steel,-14.2+i*.37,4.568,0,.16,.081,1.33);
  for(let i=0;i<3;i++) {
    disc(blue,-14.08+i*2.65,4.549,0,.723,.27,paint,"y");
    disc(steel,-14.08+i*2.65,4.65,0,.56,.05,paint,"y");
    disc(rubber,-14.08+i*2.65,4.68,0,.47,.035,lit,"y");
    disc(dark,-14.08+i*2.65,4.705,0,.394,.021,paint,"y");
  }
  root.add(finish());
  for(let i=0;i<6;i++) {
    const a=i*tau/6;
    add(new T.BoxGeometry(.23,.05,.101).rotateY(-a-.51),steel,.25*cos(a),0,.25*sin(a));
  }
  disc(gold,0,0,0,.122,.085,paint,"y",12);
  const rotor=finish(),fans=[];
  for(let i=0;i<3;i++) {
    const f=rotor.clone(); f.position.set(-14.08+i*2.65,4.732,0); fans.push(f);root.add(f);
  }
  roll(-13.54,.7,1.08);roll(-4.65,.7,1.08);roll(-9.1,.815,1.03);

  // Voiture de salon. Les sièges derrière les fenêtres varient en hauteur.
  shell(hull,[[-8.75,1,4.41,1.83],[-8.57,.82,4.62,2],[8.57,.82,4.62,2],[8.75,1,4.41,1.83]]);
  box(dark,0,.76,0,16.75,.34,2.72);
  for(const s of [-1,1]) {
    bogie(s*6.28);
    for(const side of [-1,1]) for(const d of [-.93,.93]) {
      const X=s*6.28+d;
      disc(steel,X,.6,side*1.22,.6,.185,paint,"z",16);
      add(new T.CircleGeometry(.506,16),dark,X,.6,side*1.32);
      disc(brass,X,.6,side*1.422,.166,.081,paint,"z",8);
    }
    box(steel,s*8.74,2.32,0,.38,2.6,2.72);
    for(let i=0;i<3;i++)box(dark,s*(8.7+i*.11),2.35,0,.07,2.76,2.94);
    box(steel,s*8.4,2.63,0,.13,2.89,4.124);
    box(blue,0,4.608,s*1.19,16.7,.095,.13);
    for(let i=0;i<11;i++) box(blue,s*(2.5+i*.38),4.625,0,.22,.07,1.15);
    for(const side of [-1,1]) {
      const z=side*2,x=s*4.97;
      box(blue,s*4.93,2.6,z,7,3.011,.089);
      box(steel,x,2.97,z*1.02,6.85,1.49,.045);
      box(rubber,x,2.97,z*1.036,6.83,1.44,.029);
      box(gold,x,2.186,z*1.031,6.88,.038,.06);
      box(steel,x,3.77,z*1.025,6.88,.113,.11);
      box(gold,x,3.91,z*1.024,6.88,.052,.09);
      box(steel,x,1.189,z*1.016,6.95,.072,.077);
      box(ice,x,1.341,z*1.027,6.94,.027,.039,lit);
      for(let k=0;k<5;k++) {
        const X=s*(2.357+k*1.31);
        box(steel,X,3,z*1.048,1.142,1.262,.04);
        const key=(k+(s<0?2:0))%4;
        decal(key,X,3,z*1.062,1.104,1.216,artwork,k===1?"#c3d6e5":0xffffff);
        box(blue,X,1.771,z*1.031,1.295,.633,.041);
        box(steel,X,2.039,z*1.046,1.221,.023,.022);
        if(k===0) decal(s<0?4:7,X,1.773,z*1.048,.427,.431);
        if(k===4) decal(10,X,1.751,z*1.048,1.056,.411);
      }
      box(rubber,s*1.372,2.6,z,.407,3.328,.28);
      box(steel,s*1.371,2.6,z*1.073,.278,3.267,.128);
      box(blue,s*1.37,2.6,z*1.101,.193,3.14,.086);
      box(gold,s*1.266,2.6,z*1.119,.038,3.011,.039);
      box(brass,s*1.439,2.6,z*1.119,.028,2.845,.041);
      box(ice,s*1.305,2.6,z*1.122,.013,2.984,.019,lit);
      for(const d of [-1,1]) {
        box(blue,s*1.367,2.6+d*1.422,z*1.12,.238,.246,.05);
        box(gold,s*1.367,2.6+d*1.422,z*1.134,.169,.069,.021);
        box(pale,s*1.367,2.6+d*1.422,z*1.141,.088,.019,.013,lit);
      }
      box(blue,0,s*1.66+2.6,z,3.084,.13,.31);
      box(gold,0,s*1.676+2.6,z*1.078,2.829,.035,.021);
      box(pale,0,s*1.63+2.6,z*1.078,1.68,.016,.018,lit);
    }
  }
  // Seul le sas du quai est articulé, décliné en deux vantaux.
  const doors=[];
  function door(sign) {
    const x=sign*.59, glow=beacon;
    box(dark,x,2.60,2.012,1.18,3.2,.007);
    box(steel,x,2.60,2.016,1.138,3.126,.007);
    box(brass,x,2.60,2.019,1.084,3.061,.007);
    decal(sign===1?9:8,x,2.60,2.024,1.066,3.03,print);
    for(const sy of [-1,1]) {
      const y=2.60+sy*1.25;
      line(steel,sign*.096,y,sign*1.102,2.6+sy*.27,2.028,.051,.003);
      line(gold,sign*.096,y,sign*1.102,2.6+sy*.27,2.031,.023,.003);
      line(blue,sign*.096,y+sy*.078,sign*1.102,2.6+sy*.348,2.027,.049,.004);
      line(silver,sign*.089,y+sy*.081,sign*1.105,2.6+sy*.34,2.031,.012,.002);
      line(brass,sign*.074,y-sy*.35,sign*.971,2.6+sy*.014,2.029,.011,.003);
      box(steel,sign*.849,2.6+sy*.147,2.029,.126,.068,.003);
      box(dark,sign*.849,2.6+sy*.147,2.032,.105,.05,.002);
      box(gold,sign*.849,2.6+sy*.147,2.034,.063,.029,.001);
        for(let i=0;i<5;i++) {
          const X=.904-.07*i;
          box(i===0?gold:steel,sign*X,2.6+sy*1.382,2.033,.036,.091,.005,paint,-sign*sy*.49);
        }
        for(let i=0;i<3;i++) {
          const u=.18+i*.105, dx=sy*(.632-i*.105);
          box(steel,sign*u,2.6+dx,2.038,.056,.025,.004,paint,-sign*sy*.79);
        }
    }
    box(steel,sign*.042,2.6,2.032,.088,3.18,.004);
    box(gold,sign*.033,2.6,2.034,.045,3.18,.004);
    box(ice,sign*.011,2.6,2.036,.022,3.18,.003,glow);
    const angle=sign===1?-Math.PI/2:Math.PI/2;
    const ring=(r,c,z,mat=paint)=>add(new T.CircleGeometry(r,28,angle,Math.PI),c,0,2.6,z,mat);
    ring(.582,steel,2.041);
    ring(.568,dark,2.043);
    ring(.538,gold,2.045);
    ring(.517,blue,2.047);
    ring(.506,ice,2.049,glow);
    ring(.496,brass,2.051);
    ring(.486,dark,2.054);
    ring(.373,steel,2.056);
    ring(.363,blue,2.058);
    ring(.329,gold,2.061);
    ring(.32,dark,2.063);
      for(let j=1;j<48;j++) {
        const a=angle+j*Math.PI/48, major=j%6===0;
        box(major?pale:gold,.425*cos(a),2.6+.425*sin(a),2.057,major?.074:.033,major?.016:.007,.003,major?lit:paint,a);
      }
    for(const sy of [-1,1]) {
      line(gold,sign*.054,2.6+sy*.054,sign*.45,2.6+sy*.45,2.066,.018,.004);
      box(ice,sign*.45,2.6+sy*.45,2.067,.036,.036,.002,glow,Math.PI/4);
      for(const [w,h,d,z,m,c] of [[.645,.762,.165,2.067,paint,steel],[.61,.737,.122,2.072,paint,gold],[.554,.697,.082,2.075,glow,ice],[.165,.192,.025,2.077,lit,"#fcfffe"]]) {
        const pts=[0,0,0,d*sign,d*sy,0,0,h*sy,0,w*sign,0,0];
        const g=new T.BufferGeometry();
        g.setAttribute("position",new T.Float32BufferAttribute(pts,3));
        g.setIndex([0,1,2,0,3,1]);g.computeVertexNormals();
        add(g,c,0,2.6,z,m);
      }
    }
  }
  // Les portes fermées des autres voitures sont fusionnées aux panneaux.
  // Une seule variante du prototype reste ouverte pour le sas animé.
  function stationary(side) {
    box(steel,0,2.60,side*2.012,2.351,3.19,.011);
    for(const s of [-1,1]) {
      decal(s*side===1?9:8,s*.577,2.60,side*2.024,1.142,3.12);
      for(const sy of [-1,1]) line(gold,s*.063,2.6+1.25*sy,s*1.11,2.6+.25*sy,side*2.035,.035,.01);
    }
    box(gold,0,2.6,side*2.033,.088,3.18,.007);
    box(ice,0,2.6,side*2.04,.024,3.18,.007,lit);
    for (const [radius,color,z] of [[.565,gold,2.05],[.538,dark,2.056],[.33,steel,2.062]]) add(new T.CircleGeometry(radius,24),color,0,2.6,side*z);
    for (const s of [-1,1]) for (const sy of [-1,1]) {
      facet(ice,[[0,2.6,side*2.068],[s*.121,2.6+sy*.121,side*2.068],[0,2.6+sy*.72,side*2.068]],lit);
      facet(ice,[[0,2.6,side*2.068],[s*.121,2.6+sy*.121,side*2.068],[s*.579,2.6,side*2.068]],lit);
    }
  }
  stationary(-1);
  const carriageData=layer;
  const stationCoach=finish();
  layer=carriageData;
  stationary(1);
  const coach=finish();
  for (const s of [-1,1]) {
    door(s);
    const moving=finish();moving.position.x=-61;
    doors.push([moving,s]);root.add(moving);
  }
  // Diffusion de la couleur du lot le plus rare dans l’embrasure.
  add(panel(2.42,3.24,2.55,.61),0xffffff,-61,2.6,2.007,portal);
  root.add(finish());
  const rimGlow=store(new T.SpriteMaterial({map:flareMap,color:ice,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:0}));
  const halo=new T.Sprite(rimGlow);
  halo.position.set(-61,2.6,2.092);halo.scale.set(6.4,4.4,1);root.add(halo);
  for(let j=0;j<6;j++) {
    const c=j===2?stationCoach:coach.clone();
    c.position.x=-25-18*j;
    root.add(c);
  }
  // Seule la motrice utilise des roues à rayons et des bielles. Les roues
  // pleines des voitures sont fusionnées au châssis de leur prototype.
  disc(steel,0,0,0,1,.26,paint,"z",32);
  disc(dark,0,0,.15,.916,.09,paint,"z",28);
  add(new T.RingGeometry(.825,.895,32),steel,0,0,.2);
  add(new T.RingGeometry(.766,.786,32),brass,0,0,.2);
  add(new T.RingGeometry(.543,.645,32),blue,0,0,.2);
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/6;
    box(steel,0,0,.22,1.675,.195,.08,paint,a);
    box(blue,0,0,.262,1.544,.042,.008,paint,a);
  }
  for(let i=0;i<3;i++) {
    const a=i*tau/3 + Math.PI/12;
    add(new T.RingGeometry(.619,.628,7,1,a,.729),ice,0,0,.277,lit);
    add(new T.RingGeometry(.675,.69,7,1,a,.184),gold,0,0,.278,lit);
    for(let i=0;i<4;i++) {
      const u=a+i*tau/12;
      box(silver,.714*cos(u),.714*sin(u),.288,.057,.044,.026,paint,u);
    }
  }
  disc(brass,0,0,.28,.317,.108,paint,"z",16);
  disc(steel,0,0,.33,.278,.047,paint,"z",16);
  disc(blue,0,0,.36,.176,.045,paint,"z",12);
  disc(steel,0,0,.39,.118,.043,paint,"z",6);
  disc(brass,.51,0,.342,.109,.264,paint,"z",12);
  // Les deux couches partagent les mêmes matrices d’instance.
  const drives=finish().children.map(({geometry,material})=>store(new T.InstancedMesh(geometry,material,wheels.length)));
  drives[1].instanceMatrix=drives[0].instanceMatrix;
  box(steel,0,0,0,2,.157,.087);
  box(blue,0,.005,.044,2,.087,.013);
  box(brass,0,.011,.056,1.71,.025,.014);
  for(let i=0;i<12;i++) box(blue,i*.061-.332,.01,.067,.017,.089,.014,paint,-.41);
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
  const standby=new T.Color("#72c8df");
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
