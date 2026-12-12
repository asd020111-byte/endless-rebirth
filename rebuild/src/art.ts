import {solve,poseRig,type BoneFrame,type Rig} from './rig';
export const directions=['s','sw','w','nw','n','ne','e','se'] as const;
export const actions={idle:4,walk:8,run:8,sit:4,attack:6,cast:6,hit:4,death:6} as const;
export type Direction=typeof directions[number];export type Action=keyof typeof actions;
export const layers=['body','face','hair','armor','gloves','boots','cape','weapon','helmet','accessory','offhand','belt','necklace','ring','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftHand','rightHand','leftThigh','rightThigh','leftShin','rightShin','leftFoot','rightFoot','neck','underwearTop','underwearBottom','outfitTop','outfitBottom'] as const;
export type Layer=typeof layers[number];
export type Frame={path:string;x:number;y:number;depth:number;angle?:number;scale?:number};
export type Clip={body:'male'|'female';direction:Direction;action:Action;poses?:BoneFrame[];frames:Partial<Record<Layer,Frame>>[]};
export type GearClip={asset:string;body:Clip['body'];direction:Direction;action:Action;layer:Layer;frames:Frame[]};
export type Manifest={schema:1;rigs?:Partial<Record<Clip['body'],Rig>>;gear?:GearClip[];clips:Clip[];monsters?:Record<string,string>;effects?:Record<string,string>;hair?:Record<string,string>};
export function direction(x:number,y:number,previous:Direction='s'):Direction{if(!x&&!y)return previous;return directions[(Math.round(Math.atan2(-x,y)/(Math.PI/4))+8)%8];}
// 選正式美術 clip：先精確比對動作；該動作尚無正式 clip 時不退回程式 Q 版，
// 移動中改用同方向 walk、靜止改用同方向 idle（之後該動作 clip 匯入後精確比對自動優先）。
// Attack：男角光頭 attack s/se/sw/e/w/ne/nw 已註冊（GPT 校正整合，sw/w/nw 鏡像），n 以最近方向替代；
// 舊有髮 attack 永不註冊（避免新舊版穿插）。
// 唯 death 例外：躺倒姿態沒有 walk／idle 可替代，維持回傳 null 由呼叫端畫 Q 版倒地。
const NEAREST_ATTACK:Partial<Record<Direction,Direction>>={se:'e',sw:'w',ne:'e',nw:'w',n:'s'};
export function selectClip(m:Manifest|null,body:Clip['body'],dir:Direction,action:Action,moving:boolean):Clip|null{
 if(!m)return null;
 const exact=m.clips.find(c=>c.body===body&&c.direction===dir&&c.action===action);
 if(exact)return exact;
 if(action==='death')return null;
 if(action==='attack'){const near=NEAREST_ATTACK[dir];const clip=(near&&m.clips.find(c=>c.body===body&&c.direction===near&&c.action==='attack'))??m.clips.filter(c=>c.body===body&&c.action==='attack').sort((a,b)=>{const d=(x:Direction)=>{const v=Math.abs(directions.indexOf(x)-directions.indexOf(dir));return Math.min(v,8-v);};return d(a.direction)-d(b.direction);})[0];if(clip)return clip;}
 if(moving){const walk=m.clips.find(c=>c.body===body&&c.direction===dir&&c.action==='walk');if(walk)return walk;}
 return m.clips.find(c=>c.body===body&&c.direction===dir&&c.action==='idle')??null;
}
export function validate(m:Manifest){if(m.schema!==1||!Array.isArray(m.clips))throw Error('Invalid manifest');const keys=new Set<string>();for(const c of m.clips){const k=c.body+'/'+c.direction+'/'+c.action;if(keys.has(k)||!['male','female'].includes(c.body)||!directions.includes(c.direction)||!Object.hasOwn(actions,c.action)||c.frames.length!==actions[c.action])throw Error('Invalid clip '+k);keys.add(k);if(c.poses){const rig=m.rigs?.[c.body];if(!rig||c.poses.length!==c.frames.length)throw Error('Invalid pose track');for(const p of c.poses)solve(poseRig(rig,p));}for(const f of c.frames){if(!f.body)throw Error('Missing body frame');for(const [layer,v] of Object.entries(f)){if(!layers.includes(layer as Layer)||!v||!/^assets\/[a-zA-Z0-9_/-]+\.png$/.test(v.path)||![v.x,v.y,v.depth,v.angle??0,v.scale??1].every(Number.isFinite)||(v.scale??1)<=0)throw Error('Invalid frame');}}}for(const r of Object.values(m.rigs??{}))if(r)solve(r);const gearKeys=new Set<string>();for(const g of m.gear??[]){const k=[g.asset,g.body,g.direction,g.action,g.layer].join('/');if(gearKeys.has(k)||!/^equipment\/[a-zA-Z0-9_/-]+$/.test(g.asset)||!['male','female'].includes(g.body)||!directions.includes(g.direction)||!Object.hasOwn(actions,g.action)||!layers.includes(g.layer)||g.layer==='body'||g.frames.length!==actions[g.action]||g.frames.some(v=>!v||!/^assets\/[a-zA-Z0-9_/-]+\.png$/.test(v.path)||![v.x,v.y,v.depth,v.angle??0,v.scale??1].every(Number.isFinite)||(v.scale??1)<=0))throw Error('Invalid gear clip');gearKeys.add(k);}for(const p of [...Object.values(m.monsters??{}),...Object.values(m.effects??{}),...Object.values(m.hair??{})])if(typeof p!=='string'||!/^assets\/[a-zA-Z0-9_/-]+\.(png|jpg)$/.test(p))throw Error('Invalid auxiliary asset');return {clips:keys.size,missing:128-keys.size};}
export function frameAt(c:Clip,time:number,fps=8){return c.frames[Math.floor(Math.max(0,time)*fps)%c.frames.length];}
export function ordered(f:Clip['frames'][number]){return Object.values(f).filter((v):v is Frame=>!!v).sort((a,b)=>a.depth-b.depth);}
