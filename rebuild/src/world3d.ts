// 3D 地圖層（Three.js）：主城與副本的立體地面/建築/物件，
// 角色、怪物、特效與 UI 仍由 Phaser/DOM 繪製在其上（2.5D 角色站在 3D 世界）。
// WebGL 不可用或載入失敗時 ready=false，主程式自動保留原本 2D 地面（不黑屏）。
import {DUNGEON_PROPS} from './dungeon-props';
import {worldTo3D,frustumHeight,CAM_PITCH,Z_COMP,TOWN_K,DUNGEON_K} from './coords';
export type WorldMode='town'|'forest'|'mist'|'ruins'|'ember'|'abyss';
export interface WorldFrame{mode:WorldMode;x:number;y:number;zoom:number;rot:number;crowd:{x:number;y:number}[];fpsCap?:number;phaserZoom?:number;viewW?:number;viewH?:number}
type Any=any;
// 統一比例標準（角色身高=1單位=2.1 個 3D 單位；主城世界 36px）：
// 門1.3、屋簷2.2、屋頂峰3.2、建築面寬5-7/進深4-5、路燈1.8、樹3-4、灌木岩石<=0.6。
// 玩家/NPC 同高（±5%），所有物件依此表，不得忽大忽小。詳見 ART_STANDARD.md。
export const SCALE={char:2.1,door:2.73,eave:5.6,roofPeak:6.6,buildingW:11,buildingD:6.5,lamp:3.78,tree:7.4,bush:1.3,rock:1.3};
// 座標權威見 coords.ts：wx/wz 一律經 worldTo3D（Z 軸補償），禁止各自偏移/縮放。
const wx=(x:number,K:number)=>worldTo3D(x,300,K).x, wz=(y:number,K:number)=>worldTo3D(400,y,K).z;
const K=TOWN_K;
export class World3D{
 ready=false;private THREE:Any;private renderer:Any;private scene:Any;private cam:Any;
 private town:Any;private dungeon:Any;private buildingMats:{x:number;y:number;mats:Any[]}[]=[];private crowdSprites:Any[]=[];private dungeonId='';
 private groundMats:Record<string,Any>={};private dungeonPropMats:{x:number;y:number;h:number;mat:Any}[]=[];private leafTexCache:Record<string,Any>={};private roofTexCache:Any;private lastRender=0;private targetPos={x:0,z:0};
 constructor(){void this.init();}
 private async init(){
  try{
   const url=new URL('../vendor/three.module.js',import.meta.url).href;
   this.THREE=await import(/* @vite-ignore */url);
   const T=this.THREE;
   this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
   // 手機效能：像素比上限 1.5、陰影 1024，避免高解析手機過熱掉幀。
   this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
   this.renderer.setSize(innerWidth,innerHeight);
   this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
   const el=this.renderer.domElement as HTMLCanvasElement;
   el.id='world3d';el.style.cssText='position:fixed;inset:0;z-index:0;pointer-events:none';
   document.body.prepend(el);
   this.scene=new T.Scene();this.scene.background=new T.Color(0x8fb8a4);
   this.scene.fog=new T.Fog(0x8fb8a4,150,340);
   this.cam=new T.OrthographicCamera(-10,10,10,-10,1,400); // 正交：地面投影線性，與 Phaser 2D 座標嚴格對齊
   this.scene.add(new T.HemisphereLight(0xfff2d8,0x5d7a4a,1.25));this.scene.add(new T.AmbientLight(0xfff4e0,.38));
   const sun=new T.DirectionalLight(0xffe8b8,1.55);sun.position.set(24,36,16);sun.castShadow=true;
   sun.shadow.mapSize.set(1024,1024);
   Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:110});
   this.scene.add(sun);this.scene.add(sun.target);
   this.town=this.buildTown();this.scene.add(this.town);
   this.dungeon=this.buildDungeon();this.dungeon.visible=false;this.scene.add(this.dungeon);
   addEventListener('resize',()=>{this.renderer.setSize(innerWidth,innerHeight);});
   this.ready=true;document.body.dataset.world3d='ready';
  }catch{this.ready=false;document.body.dataset.world3d='fallback';}
 }
 private tex(path:string){const t=new this.THREE.TextureLoader().load(import.meta.env.BASE_URL+path);
  t.colorSpace=this.THREE.SRGBColorSpace;t.anisotropy=4;return t;}
 private ground(path:string,w:number,h:number,repeat=1){
  const T=this.THREE,map=this.tex(path);
  if(repeat>1){map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(repeat,repeat);}
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:1}));
  m.rotation.x=-Math.PI/2;m.receiveShadow=true;return m;
 }
 private sprite(path:string,x:number,z:number,w:number,h:number,foot=.82){
  const T=this.THREE;
  const sp=new T.Sprite(new T.SpriteMaterial({map:this.tex(path),transparent:true,depthWrite:false}));
  sp.scale.set(w,h,1);sp.position.set(x,h*foot-h/2,z);
  const sh=new T.Mesh(new T.CircleGeometry(w*.17,18),new T.MeshBasicMaterial({color:0x14200f,transparent:true,opacity:.3,depthWrite:false}));
  sh.rotation.x=-Math.PI/2;sh.position.set(x,.03,z);sh.scale.y=Z_COMP;
  const g=new T.Group();g.add(sh,sp);return g;
 }
 private roofTexture(){
  if(this.roofTexCache)return this.roofTexCache;
  const T=this.THREE,c=document.createElement('canvas');c.width=c.height=256;
  const x=c.getContext('2d')!;x.fillStyle='#42566b';x.fillRect(0,0,256,256);
  for(let row=0;row<5;row++){for(let col=0;col<5;col++){
   const px=col*52+((row%2)*26-26),py=row*52;
   x.fillStyle=['#6d87a3','#526a84','#7a92ad','#5d7692','#496078'][(row*5+col)%5];
   x.beginPath();x.roundRect(px+1,py+1,50,56,10);x.fill();x.strokeStyle='rgba(20,30,42,.55)';x.lineWidth=3;x.stroke();
   x.fillStyle='rgba(255,255,255,.28)';x.fillRect(px+5,py+5,42,7);x.fillStyle='rgba(255,255,255,.12)';x.fillRect(px+5,py+16,42,5);
   x.fillStyle='rgba(0,0,0,.42)';x.fillRect(px+1,py+47,50,8);}}
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(4.5,2.2);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;this.roofTexCache=t;return t;
 }
 private leafTexture(pine=false){
  const key=pine?'pine':'leaf';if(this.leafTexCache[key])return this.leafTexCache[key];
  const T=this.THREE,c=document.createElement('canvas');c.width=c.height=256;
  const x=c.getContext('2d')!;let seed=pine?777:20261212;
  const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  const greens=['#2c5a2e','#386b36','#478745','#5a9a4e','#2f6131','#6fae5a'];
  if(pine){
   for(let tier=0;tier<4;tier++){
    const top=18+tier*52,half=34+tier*24;
    for(let i=0;i<90;i++){
     const px=128+(rnd()*2-1)*half,py=top+rnd()*58;
     x.fillStyle=greens[(rnd()*greens.length)|0];
     x.beginPath();x.ellipse(px,py,7+rnd()*13,4+rnd()*7,(rnd()-.5)*1.2,0,7);x.fill();}}
  }else{
   for(let i=0;i<340;i++){
    const a=rnd()*Math.PI*2,d=Math.sqrt(rnd())*104;
    const px=128+Math.cos(a)*d,py=126+Math.sin(a)*d*.86;
    x.fillStyle=greens[(rnd()*greens.length)|0];
    x.beginPath();x.ellipse(px,py,8+rnd()*17,5+rnd()*10,rnd()*3,0,7);x.fill();}
   x.fillStyle='rgba(255,244,190,.20)';
   for(let i=0;i<50;i++){const px=70+rnd()*90,py=45+rnd()*80;
    x.beginPath();x.ellipse(px,py,6+rnd()*10,3+rnd()*5,-.6,0,7);x.fill();}
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;this.leafTexCache[key]=t;return t;
 }
 private leafPlanes(w:number,h:number,pine=false){
  const T=this.THREE,g=new T.Group();
  const mat=new T.MeshStandardMaterial({map:this.leafTexture(pine),transparent:true,alphaTest:.28,side:T.DoubleSide,roughness:1});
  for(const ry of [0,Math.PI/3,2*Math.PI/3]){
   const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);
   m.rotation.y=ry;m.castShadow=true;g.add(m);}
  return g;
 }
 private tree3d(x:number,z:number,sc=1,pine=false){
  const T=this.THREE,g=new T.Group();
  const trunk=new T.Mesh(new T.CylinderGeometry(.34*sc,.52*sc,3.2*sc,7),
   new T.MeshStandardMaterial({color:0x5b3d24,roughness:1}));
  trunk.position.y=1.6*sc;trunk.castShadow=true;g.add(trunk);
  // 手繪葉簇交叉面（多層葉片貼圖），不用幾何球/錐體的棒棒糖感。
  const crown=this.leafPlanes(pine?4.6*sc:5.4*sc,pine?6.4*sc:5.2*sc,pine);
  crown.position.y=(pine?5.2:5.0)*sc;g.add(crown);
  const sh=new T.Mesh(new T.CircleGeometry(1.7*sc,18),
   new T.MeshBasicMaterial({color:0x14200f,transparent:true,opacity:.32,depthWrite:false}));
  sh.rotation.x=-Math.PI/2;sh.position.y=.03;g.add(sh);
  g.position.set(x,0,z);return g;
 }
 private cobbleTexture(){
  const T=this.THREE,c=document.createElement('canvas');c.width=c.height=512;
  const x=c.getContext('2d')!;x.fillStyle='#6f6350';x.fillRect(0,0,512,512);
  let seed=987654;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  const tones=['#c9b48c','#bfa87e','#d3bf98','#b39d72','#c4ae84','#a8946e','#cfb98f'];
  for(let row=0;row<8;row++)for(let col=-1;col<6;col++){
   const w=78+rnd()*26,h=54+rnd()*14,px=col*92+(row%2)*46+rnd()*8,py=row*64+rnd()*6;
   x.fillStyle=tones[(rnd()*tones.length)|0];
   x.beginPath();x.roundRect(px,py,w,h,16);x.fill();
   x.strokeStyle='rgba(84,70,50,.65)';x.lineWidth=3;x.stroke();
   x.fillStyle='rgba(255,246,220,.20)';x.beginPath();x.roundRect(px+6,py+5,w-14,12,6);x.fill();
   x.fillStyle='rgba(90,110,60,.20)';
   for(let i=0;i<5;i++){x.beginPath();x.ellipse(px+rnd()*w,py+h-6-rnd()*10,4+rnd()*8,2+rnd()*3,0,0,7);x.fill();}
  }
  for(let i=0;i<900;i++){x.fillStyle=rnd()>.5?'rgba(70,58,40,.25)':'rgba(255,248,225,.22)';
   x.fillRect(rnd()*512,rnd()*512,2,2);}
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(7,5.25);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
 }
 private buildTown(){
  const T=this.THREE,g=new T.Group();
  const grassTex=this.tex('assets/dungeons/forest.jpg');grassTex.wrapS=grassTex.wrapT=T.RepeatWrapping;grassTex.repeat.set(26,26);
  const grass=new T.Mesh(new T.PlaneGeometry(1700,1700),new T.MeshStandardMaterial({map:grassTex,color:0x9db98a,roughness:1}));
  grass.rotation.x=-Math.PI/2;grass.position.y=-.06;grass.receiveShadow=true;g.add(grass);
  const plazaTex=this.tex('assets/town/plaza.jpg');plazaTex.wrapS=plazaTex.wrapT=T.MirroredRepeatWrapping;plazaTex.repeat.set(1.35,1.35);
  const plaza=new T.Mesh(new T.PlaneGeometry(96,72*Z_COMP),new T.MeshStandardMaterial({map:plazaTex,roughness:1}));
  plaza.rotation.x=-Math.PI/2;plaza.position.y=.01;plaza.receiveShadow=true;g.add(plaza);
  const cobble=this.cobbleTexture();cobble.repeat.set(9,6.75);
  const overlay=new T.Mesh(new T.PlaneGeometry(96,72*Z_COMP),new T.MeshStandardMaterial({map:cobble,transparent:true,opacity:.30,roughness:1,depthWrite:false}));
  overlay.rotation.x=-Math.PI/2;overlay.position.y=.025;overlay.receiveShadow=true;g.add(overlay);
  // 廣場中央圓環石紋（打破平鋪重複感）＋草地邊緣融合環
  const ring=new T.Mesh(new T.RingGeometry(7.9,8.35,48),new T.MeshStandardMaterial({color:0x9a8a68,roughness:1,transparent:true,opacity:.55}));
  ring.rotation.x=-Math.PI/2;ring.scale.y=Z_COMP;ring.position.set(0,.035,wz(310,K));ring.receiveShadow=true;g.add(ring);
  // 廣場邊緣灌木列（遮石板與草地接縫，留四面出入口）
  for(let i=0;i<44;i++){
   const t=i/44*Math.PI*2,x=Math.cos(t)*50,z=Math.sin(t)*38*Z_COMP;
   if(Math.abs(Math.sin(t))<.16||Math.abs(Math.cos(t))<.16)continue;
   const bush=this.leafPlanes(2.6+((i*13)%30)/40,1.7);
   bush.position.set(x,.78,z);bush.rotation.y=i*.7;g.add(bush);
  }
  const buildings:[string,number,number][]=[['inn',150,190],['smith',650,190],['guild',150,500],['dungeon',650,500],['shop',400,118]];
  for(const [id,x,y] of buildings){
   const bx=wx(x,K),bz=wz(y,K);
   // 實心牆身盒體：GPT 立面只裁牆身部分（下半）貼牆，屋頂獨立幾何，
   // 不把含屋頂整張立面貼滿四面（舊版屋頂重疊破圖/細長破片/空殼）。
   const crop:Record<string,number>={inn:.44,smith:.47,guild:.47,dungeon:.47,shop:.50};
   const face=(side:string)=>{const t=this.tex('assets/town/buildings/'+id+'-'+side+'.png');
    t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.repeat.set(1,crop[id]??0.47);t.offset.set(0,0);
    return new T.MeshStandardMaterial({map:t,roughness:.95});};
   const wallTop=new T.MeshStandardMaterial({color:0xe8dcc4,roughness:.95,emissive:0x4a3a22,emissiveIntensity:.25});
   const box=new T.Mesh(new T.BoxGeometry(SCALE.buildingW,SCALE.eave,SCALE.buildingD),
    [face('right'),face('left'),wallTop,wallTop,face('front'),face('back')]);
   box.position.set(0,SCALE.eave/2,0);box.castShadow=box.receiveShadow=true;
   const grp=new T.Group();grp.add(box);
   // 斜面屋頂：兩片屋面板＋屋脊＋兩端山牆三角，屋簷出挑 0.7。
   // 屋頂用程式瓦片貼圖：舊版裁立面圖上半貼屋頂，透明區 RGB 為黑，
   // 屋面板側面/底面與山牆變成大片純黑破面。瓦片貼圖全不透明、無黑面。
   const roofMat=new T.MeshStandardMaterial({map:this.roofTexture(),roughness:.9,emissive:0x1c2733,emissiveIntensity:.35,transparent:true});
   const rise=SCALE.roofPeak-SCALE.eave,halfD=SCALE.buildingD/2+.38;
   const slopeLen=Math.hypot(rise,halfD),ang=Math.atan2(rise,halfD);
   for(const sgn of [1,-1]){
    const slab=new T.Mesh(new T.BoxGeometry(SCALE.buildingW+.76,.3,slopeLen),roofMat);
    slab.position.set(0,SCALE.eave+rise/2,sgn*halfD/2);slab.rotation.x=sgn*ang;
    slab.castShadow=slab.receiveShadow=true;grp.add(slab);
   }
   const ridge=new T.Mesh(new T.BoxGeometry(SCALE.buildingW+.76,.42,.72),new T.MeshStandardMaterial({map:this.roofTexture(),color:0xb8c8d8,roughness:.9,emissive:0x141e28,emissiveIntensity:.3}));
   ridge.position.set(0,SCALE.roofPeak+.1,0);ridge.castShadow=true;grp.add(ridge);
   const tri=new T.Shape();tri.moveTo(-SCALE.buildingD/2,0);tri.lineTo(SCALE.buildingD/2,0);tri.lineTo(0,rise);tri.closePath();
   for(const sgn of [1,-1]){
    const gable=new T.Mesh(new T.ShapeGeometry(tri),new T.MeshStandardMaterial({color:0xe6d3ae,roughness:.95,side:T.DoubleSide,emissive:0x4a3a22,emissiveIntensity:.28}));
    gable.position.set(sgn*SCALE.buildingW/2,SCALE.eave,0);gable.rotation.y=Math.PI/2;grp.add(gable);
   }
   for(const sgn of [1,-1]){ // 山牆木樑（手繪立面一致的木框層次）
    const beamMat=new T.MeshStandardMaterial({color:0x6b4a2f,roughness:.95,emissive:0x2a1c10,emissiveIntensity:.3});
    const post=new T.Mesh(new T.BoxGeometry(.3,rise,.3),beamMat);
    post.position.set(sgn*(SCALE.buildingW/2+.08),SCALE.eave+rise/2,0);grp.add(post);
    const cross=new T.Mesh(new T.BoxGeometry(.3,.3,SCALE.buildingD*.62),beamMat);
    cross.position.set(sgn*(SCALE.buildingW/2+.08),SCALE.eave+rise*.38,0);grp.add(cross);
   }
   for(const sgn of [1,-1]){
    const fascia=new T.Mesh(new T.BoxGeometry(SCALE.buildingW+.8,.34,.3),
     new T.MeshStandardMaterial({color:0x6b4a2f,roughness:.95,emissive:0x2a1c10,emissiveIntensity:.3}));
    fascia.position.set(0,SCALE.eave-.05,sgn*(SCALE.buildingD/2+.3));grp.add(fascia);
   }
   // 基座落地＋接觸陰影
   const base=new T.Mesh(new T.BoxGeometry(SCALE.buildingW+.8,.5,SCALE.buildingD+.8),new T.MeshStandardMaterial({color:0x9a8f78,roughness:1}));
   base.position.set(0,.25,0);base.receiveShadow=true;grp.add(base);
   grp.position.set(bx,0,bz);grp.scale.z=Z_COMP; // 佔地深度與碰撞盒同尺度
   const mats:Any[]=[];grp.traverse((o:Any)=>{if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach((m:Any)=>{m.transparent=true;if(!mats.includes(m))mats.push(m);});}});
   this.buildingMats.push({x,y,mats});
   if(y>300)grp.rotation.y=Math.PI; // 南側建築正門朝廣場（北）
   g.add(grp);
  }
  // 噴泉（立體）
  const stone=new T.MeshStandardMaterial({color:0xa79d86,roughness:.95,emissive:0x3a3428,emissiveIntensity:.22});
  const stoneDark=new T.MeshStandardMaterial({color:0x8a7f68,roughness:.95,emissive:0x2e2a20,emissiveIntensity:.22});
  const pool=new T.Mesh(new T.CylinderGeometry(2.6,2.85,1,28),stoneDark);
  pool.position.set(0,.5,wz(310,K));pool.castShadow=pool.receiveShadow=true;pool.scale.z=Z_COMP;g.add(pool);
  const rim=new T.Mesh(new T.TorusGeometry(2.62,.18,10,32),stone);
  rim.rotation.x=Math.PI/2;rim.position.set(0,1.02,wz(310,K));rim.castShadow=true;rim.scale.z=Z_COMP;g.add(rim);
  const water=new T.Mesh(new T.CylinderGeometry(2.35,2.35,.22,28),
   new T.MeshStandardMaterial({color:0x63c2e8,transparent:true,opacity:.88,roughness:.12,metalness:.1,emissive:0x1a4a66,emissiveIntensity:.35}));
  water.position.set(0,.96,wz(310,K));water.scale.z=Z_COMP;g.add(water);
  const pillar=new T.Mesh(new T.CylinderGeometry(.42,.68,2.2,12),stone);
  pillar.position.set(0,2,wz(310,K));pillar.castShadow=true;g.add(pillar);
  const tier=new T.Mesh(new T.CylinderGeometry(1.25,.55,.5,20),stoneDark);
  tier.position.set(0,3.15,wz(310,K));tier.castShadow=true;g.add(tier);
  const tierWater=new T.Mesh(new T.CylinderGeometry(1.08,1.08,.16,20),
   new T.MeshStandardMaterial({color:0x7fd0f0,transparent:true,opacity:.9,roughness:.12,emissive:0x1a4a66,emissiveIntensity:.4}));
  tierWater.position.set(0,3.42,wz(310,K));g.add(tierWater);
  const spout=new T.Mesh(new T.CylinderGeometry(.16,.3,.9,10),stone);
  spout.position.set(0,3.85,wz(310,K));spout.castShadow=true;g.add(spout);
  const orb=new T.Mesh(new T.SphereGeometry(.34,14,12),
   new T.MeshStandardMaterial({color:0xbfe8ff,roughness:.15,emissive:0x2a6a8a,emissiveIntensity:.5}));
  orb.position.set(0,4.5,wz(310,K));g.add(orb);
  // NPC 落地（腳底錨點校準＋接觸陰影）
  for(const [id,nx,ny] of [['innkeeper',150,246],['blacksmith',650,246],['guild',245,444],['gatekeeper',555,444],['merchant',400,176]] as const)
   g.add(this.sprite(`assets/npcs/${id}/s/00.png`,wx(nx,K),wz(ny,K),4.6,6.9,.79));
  // 樹木/路燈物件（GPT 物件圖 billboard＋陰影）
  const props:[string,number,number,number][]=[['tree',60,90,7.4],['pine',740,80,7.4],['tree',70,540,7.4],['pine',735,545,7.4],['lamp',300,250,3.9],['lamp',500,250,3.9],['lamp',300,390,3.9],['lamp',500,390,3.9],['bush',210,330,1.5],['bush',590,330,1.5],['rock',120,410,1.5],['rock',680,410,1.5]];
  for(const [n,x,y,h] of props)g.add(this.sprite('assets/props/'+n+'.png',wx(x,K),wz(y,K),h*.78,h,.94));
  // 廣場外圍樹林邊界：旋轉/縮放任何角度只看到樹林與霧，不露地面切邊/虛空。
  // 立體樹林兩圈（樹幹＋樹冠體積、落地陰影），不用平面貼圖列；
  // 外圈漸入霧中，地面貼圖延伸融合，無綠帶切割/接縫。
  for(let i=0;i<72;i++){
   const a=i/72*Math.PI*2,rx=56+((i*37)%11),rz=42+((i*53)%9);
   g.add(this.tree3d(Math.cos(a)*rx,Math.sin(a)*rz*Z_COMP,.95+((i*29)%40)/100,i%3===0));
  }
  for(let i=0;i<56;i++){
   const a=(i+.5)/56*Math.PI*2,rx=74+((i*41)%14),rz=56+((i*31)%11);
   g.add(this.tree3d(Math.cos(a)*rx,Math.sin(a)*rz*Z_COMP,1.25+((i*17)%45)/100,i%3===1));
  }
  // 50 假人（?crowd=50）：共用兩張貼圖的 sprite，位置由主程式同步
  for(let i=0;i<50;i++){
   const s=this.sprite(i%2?'assets/npcs/blacksmith/s/00.png':'assets/npcs/merchant/s/00.png',0,0,4.6,6.9,.79);
   s.visible=false;g.add(s);this.crowdSprites.push(s);
  }
  return g;
 }
 private buildDungeon(){
  const T=this.THREE,g=new T.Group();
  const underTex=this.tex('assets/dungeons/forest.jpg');underTex.wrapS=underTex.wrapT=T.RepeatWrapping;underTex.repeat.set(26,26);
  const under=new T.Mesh(new T.PlaneGeometry(1700,1700),new T.MeshStandardMaterial({map:underTex,color:0x8aa87c,roughness:1}));
  under.rotation.x=-Math.PI/2;under.position.y=-.08;under.receiveShadow=true;g.add(under);
  for(const id of ['forest','mist','ruins','ember','abyss']){
   const m=this.ground('assets/dungeons/'+id+'.jpg',193,178,7); // 場地5400x4050世界px的真實尺寸（193x145單位，深度Z補償）
   m.visible=id==='forest';this.groundMats[id]=m;g.add(m);
  }
  // 裝飾 3D 樹/岩石環已移除（2026-12-12）：不在碰撞清單內，角色/怪物會穿模站上樹冠；
  // 副本物件只用 DUNGEON_PROPS 單一來源，視覺=碰撞=遮擋。
  // 與 2D/碰撞共用 DUNGEON_PROPS：視覺佔地=碰撞，不站上石柱樹冠。
  const h3:Record<string,number>={tree:2.6,pine:2.6,pillar:2.1,lamp:1.5,rock:.85,bush:.8,stump:.8,fence:.75}; // 真實世界單位（舊值為相機距離寫死時的假尺寸）
  for(const pr of DUNGEON_PROPS){const h=h3[pr.name]??3;const grp=this.sprite('assets/props/'+pr.name+'.png',wx(pr.x,DUNGEON_K),wz(pr.y,DUNGEON_K),h*.78,h,.94);
   g.add(grp);const sp=grp.children.find((c:Any)=>c.isSprite);if(sp)this.dungeonPropMats.push({x:pr.x,y:pr.y,h:pr.h,mat:sp.material});}
  return g;
 }
 update(f:WorldFrame){
  if(!this.ready)return;
  const now=performance.now();
  // 幀數上限依設定 60/90/120（舊版寫死約30fps已移除）；高幀數略降 pixelRatio 保流暢。
  const cap=f.fpsCap??60;
  // 旋轉/移動中地面必須與 Phaser sprite 同幀，幀率上限不得讓地面落後造成相對旋轉。
  const moved=Math.abs(f.rot-((this as any)._lastRot??f.rot))>.0005||Math.abs(f.x-((this as any)._lastX??f.x))>.01||Math.abs(f.y-((this as any)._lastY??f.y))>.01;
  (this as any)._lastRot=f.rot;(this as any)._lastX=f.x;(this as any)._lastY=f.y;
  if(!moved&&now-this.lastRender<1000/cap-2)return;this.lastRender=now;
  const pr=Math.min(devicePixelRatio||1,cap>=120?1:cap>=90?1.25:1.5);
  if(Math.abs(this.renderer.getPixelRatio()-pr)>.01)this.renderer.setPixelRatio(pr);
  const isTown=f.mode==='town';
  this.town.visible=isTown;this.dungeon.visible=!isTown;
  // 玩家在高物件後方（北側）時物件半透明：Phaser 角色在 3D 畫布之上，
  // 不淡化會看起來站在樹冠/石柱上；淡化後正確讀作被遮擋。
  if(!isTown)for(const pm of this.dungeonPropMats){
   const behind=pm.h>=46&&f.y<pm.y+10&&pm.y-f.y<pm.h+40&&Math.abs(f.x-pm.x)<95;
   const target=behind?.22:1;pm.mat.opacity+=(target-pm.mat.opacity)*.6;}
  if(!isTown&&this.dungeonId!==f.mode){
   this.dungeonId=f.mode;
   for(const [id,m] of Object.entries(this.groundMats))m.visible=id===f.mode;
   const theme:Record<string,[number,number]>={forest:[0x9fc8e8,0xffffff],mist:[0x9db8a8,0xcfe4da],ruins:[0xb8c4c8,0xf0e2c0],ember:[0x8a5a4a,0xf2b28c],abyss:[0x3a3a5e,0xa79ae0]};
   const th=theme[f.mode]??theme.forest;
   this.scene.background.set(th[0]);this.scene.fog.color.set(th[0]);
   const gm=this.groundMats[f.mode];if(gm)gm.material.color.set(th[1]);
  }
  if(isTown){this.scene.background.set(0x8fb8a4);this.scene.fog.color.set(0x8fb8a4);}
  this.crowdSprites.forEach((s,i)=>{
   const c=f.crowd[i];s.visible=isTown&&!!c;
   if(c)s.position.set(wx(c.x,K),0,wz(c.y,K));
  });
  // 相機軌道：繞角色旋轉（rot）＋縮放（zoom），平滑跟隨避免跳動。
  const KK=isTown?K:DUNGEON_K;const tx=wx(f.x,KK),tz=wz(f.y,KK);
  if(isTown)for(const b of this.buildingMats){const behind=Math.abs(f.x-b.x)<95&&f.y<b.y+46&&f.y>b.y-170;for(const m of b.mats)m.opacity=behind?.42:1;}
  // 傳送/切場景時直接吸附，避免相機慢慢追角色造成脫節飛出感。
  this.targetPos.x=tx;this.targetPos.z=tz; // 輸入已是主相機平滑位置，不再二次平滑（雙重平滑造成2D/3D相對抖動）
  // 正交 frustum 依 Phaser zoom 校準：3D 地面每世界 px 螢幕位移 = Phaser zoom，
  // 2D sprite 腳底點與 3D 物件基座在螢幕上重合（座標根治，見 coords.ts）。
  const viewW=f.viewW??innerWidth,viewH=f.viewH??innerHeight;
  const fh=frustumHeight(viewH,f.phaserZoom??1.6,KK),fw=fh*viewW/Math.max(1,viewH);
  if(Math.abs(this.cam.top-fh/2)>.001||Math.abs(this.cam.right-fw/2)>.001){
   this.cam.left=-fw/2;this.cam.right=fw/2;this.cam.top=fh/2;this.cam.bottom=-fh/2;
   this.cam.updateProjectionMatrix();}
  const dist=90;
  // yaw 取負：Phaser 相機 rotation 與 Three 軌道方向相反，同號會讓 2D 角色與
  // 3D 地面反向旋轉、移動方向與畫面不一致（角色飛出 bug 根因）。
  const yaw=-f.rot,pitch=CAM_PITCH;
  this.cam.position.set(
   this.targetPos.x+Math.sin(yaw)*Math.cos(pitch)*dist,
   Math.sin(pitch)*dist,
   this.targetPos.z+Math.cos(yaw)*Math.cos(pitch)*dist);
  this.cam.lookAt(this.targetPos.x,0,this.targetPos.z); // 地面目標點投影=畫面中心，與 Phaser centerOn 一致
  this.renderer.render(this.scene,this.cam);
 }
}
