/** Décor du Méridien. Les formes sont peintes dans l’atlas de la rame,
 * puis drapées sur la proue et sur les panneaux mobiles du sas. */
export function paintLivery(g, trim, hull, glass) {
  const cream="#fff4c4", ice="#adfaff", ink="#06132c", lapis="#133466";
  const tau=Math.PI*2;
  const ramp=(x,y,w,h,...cs)=>{
    const a=g.createLinearGradient(x,y,x+w,y+h);
    cs.forEach((c,i)=>a.addColorStop(i/(cs.length-1),c));
    return a;
  };
  const gild=ramp(0,0,430,40,"#83533a",cream,trim,cream,"#c28f56");
  function paint(d,c,stroke,width=1) {
    const p=new Path2D(d);
    if(c){g.fillStyle=c;g.fill(p);}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p);}
  }
  function star(x,y,r,c=cream) {
    g.save();g.translate(x,y);g.scale(r,r);
    paint("M0 -1Q.08 -.12 .92 0Q.08 .12 0 1Q-.08 .12 -.92 0Q-.08 -.12 0 -1",c);
    g.restore();
  }
  function orbit(x,y,rx,ry,a,c,w) {
    g.beginPath();g.ellipse(x,y,rx,ry,a,0,tau);
    g.lineWidth=w;g.strokeStyle=c;g.stroke();
  }
  function pane(x,y,w,h) {
    g.save();
    g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();
    g.fillStyle=ramp(0,0,0,h,hull,lapis,ink,"#09142b",hull,ink);
    g.fillRect(0,0,w,h);
    for(let i=0;i<Math.round(w*h/1600);i++){
      const u=(i*.618034+.3)%1*w,v=(i*.214845+.5)%1*h;
      star(u,v,i%12===1?6:i%6===4?3.7:1.75,i%3?"#b5e3ffd9":"#fff7dd");
    }
  }
  // Ramiges longues. Les soies suivent le galbe de l’aile et s'effilent
  // sur le bord de fuite. La teinte du métal reprend la finition du MJ.
  function wing(x,y,sx,sy) {
    g.save();g.translate(x,y);g.scale(sx,sy);
    const gold=ramp(-780,0,756,0,trim,"#fff9ce","#9f6b3f",cream,trim,cream);
    const silver=ramp(-650,-165,580,172,"#87f7ff","#428fd2","#2b637c","#92eafb","#fff7c6");
    for(let i=4;i>=0;i--) {
      g.save();g.translate(-10*i,i*6);g.rotate(-.083*i);g.scale(1-.15*i,1);
      paint("M0 0C-254 -182 -461 -40 -800 -204Q-710 -112 -512 -89L-549 -94C-356 -15 -256 -106 0 0Z",i%2?silver:gold,ink,4);
      paint("M-9 -5C-220 -138 -560 -60 -780 -193Q-724 -153 -638 -133L-662 -141C-477 -74 -253 -108 -9 -5Z",i%2?ice:cream);
      paint("M-1 0C-245 -135 -543 -46 -765 -181Q-669 -115 -441 -87C-233 -69 -178 -89 -1 0",ink);
      paint("M-92 -45C-240 -117 -502 -79 -645 -136Q-553 -93 -383 -87Q-216 -86 -92 -45",i%2?gold:silver);
      g.restore();
    }
    paint("M-890 -267C-560 -46 -192 -234 0 0C-235 -208 -573 -47 -890 -267",gold);
    paint("M-710 -277C-374 -102 -237 -271 -43 -71C-280 -260 -401 -80 -710 -277",silver);
    orbit(-45,-21,87,68,.49,gold,5);
    orbit(-45,-21,72,54,.49,"#6defff",2);
    paint("M-165 -22L-54 -38L-46 -138L-29 -39L76 -17L-34 -8L-46 79L-60 -7Z",ink,gold,4);
    star(-46,-22,91,cream);star(-46,-22,43,"#1997e4");star(-46,-22,27,ice);
    g.restore();
  }
  // Capot. Les rayures forment un seul dessin continu jusqu’à l’étrave.
  pane(0,1024,1024,352);
  paint("M-20 305C262 396 527 154 1034 271V365H-20Z",lapis);
  paint("M-28 249C309 401 571 158 1047 291C592 192 291 437 -28 249",ramp(0,0,947,0,trim,cream,trim,"#ffd97e",ice));
  paint("M-18 126Q310 416 1030 230Q442 372 -18 126","#46bfffaa");
  wing(773,206,.93,.87);
  paint("M812 206L1024 190L1024 203Z",gild);
  paint("M0 34Q404 -39 988 218Q460 27 0 78Z","#c0edff20");
  g.restore();
  // Sous les fenêtres. La naissance du motif encadre le numéro de voiture.
  pane(0,1376,1024,144);
  wing(871,90,.93,.34);
  orbit(900,70,113,51,-.17,gild,2);
  orbit(900,70,108,49,.24,ice,1.1);
  paint("M990 75Q700 95 332 123Q799 101 990 75",cream);
  g.restore();
  // Voilure en dégradé et glace teintée de la cabine.
  pane(0,1520,1024,240);
  g.fillStyle=ramp(0,0,0,240,"#77c5fc",lapis,glass,"#142144",glass);
  g.fillRect(0,0,1024,240);
  paint("M0 156L1024 33L1024 0H0Z","#3684b74a");
  paint("M0 148L1024 27V33Z","#adf3ff");
  for(let i=0;i<4;i++) {
    g.save();g.translate(i*300-44,0);
    paint("M155 -22L220 -22L65 245L-24 245Z","#8bdaff29");
    paint("M235 -22L246 -22L91 245L80 245Z","#90dcff26");
    g.restore();
  }
  g.restore();
  // La comète passe à travers le treillis des radiateurs.
  pane(0,1760,1024,288);
  wing(908,194,1,.76);
  for(let i=0;i<52;i++){
    const x=i*20;
    g.fillStyle="#030814a8";g.fillRect(x,0,5,288);
    g.fillStyle="#a5cee83a";g.fillRect(x+5,0,2,288);
  }
  g.restore();
  // Le sas est peint en deux moitiés pour garder un vrai jour à l’ouverture.
  for(let i=0;i<2;i++){
    pane(i*256,512,256,512);
    if(i){g.translate(256,0);g.scale(-1,1);}
    const brass=ramp(0,0,0,509,"#79573c",cream,trim,"#faf5c2",trim,cream,"#654529");
    const aura=g.createRadialGradient(246,256,70,246,256,244);
    aura.addColorStop(0,"#1243aa");aura.addColorStop(.4,"#0089ee6e");aura.addColorStop(1,"#1649a000");
    g.fillStyle=aura;g.fillRect(0,0,256,512);
    for(const sy of [1,-1]){
      g.save();
      if(sy<0){g.translate(0,512);g.scale(1,-1);}
      paint("M5 234V11H234Q26 57 5 234",ink,brass,2);
      paint("M16 152V23H152Q36 41 16 152","#183256",trim,2);
      paint("M18 189Q43 57 246 20Q61 67 18 189",cream);
      paint("M13 236Q60 89 255 48Q94 93 13 236",brass);
      paint("M17 243Q97 107 255 70Q119 109 17 243","#95eaff");
      paint("M255 10Q32 95 17 244Q61 84 255 10",trim);
      star(46,45,33,cream);star(46,45,13,ice);
      star(134,94,15,cream);star(94,149,10,ice);
      g.restore();
    }
    for(const i of [1,-1])orbit(255,256,220,86,.49*i,brass,1.7);
    for(let k=0;k<2;k++)orbit(255,256,201+k*9,141+k*6,0,k?brass:ice,k?3:1.25);
    for(let k=0;k<31;k++){
      const a=k*Math.PI/30;
      star(255-190*Math.sin(a),256+135*Math.cos(a),k%5?2.9:9,k%5?cream:ice);
    }
    star(32,256,36,cream);star(32,256,17,"#38aaff");
    g.restore();
  }
}
