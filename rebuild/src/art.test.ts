import {describe,it,expect} from 'vitest';import {direction,validate,actions,frameAt,ordered,selectClip,type Clip,type Manifest} from './art';
describe('art',()=>{it('maps directions',()=>{expect(direction(1,0)).toBe('e');expect(direction(0,-1)).toBe('n');expect(direction(0,0,'sw')).toBe('sw');});it('reports missing clips',()=>{expect(validate({schema:1,clips:[]}).missing).toBe(128);});it('validates frames and ordering',()=>{const c:Clip={body:'male',direction:'s',action:'idle',frames:Array.from({length:actions.idle},()=>({body:{path:'assets/body.png',x:0,y:0,depth:1}}))};expect(validate({schema:1,clips:[c]}).clips).toBe(1);expect(ordered(frameAt(c,0))).toHaveLength(1);expect(()=>validate({schema:1,clips:[{...c,frames:[]}]})).toThrow();});});

it('accepts independent base clothing layers without changing legacy clips',()=>{const body={path:'assets/body.png',x:0,y:0,depth:0};const c:Clip={body:'male',direction:'s',action:'idle',frames:Array.from({length:4},()=>({body,underwearTop:{...body,path:'assets/underwear.png',depth:1},outfitTop:{...body,path:'assets/novice.png',depth:2}}))};expect(validate({schema:1,clips:[c]}).clips).toBe(1);expect(ordered(c.frames[0]).map(f=>f.path)).toEqual(['assets/body.png','assets/underwear.png','assets/novice.png']);});

describe('selectClip fallback',()=>{
 const mk=(action:Clip['action'],n:number):Clip=>({body:'male',direction:'s',action,frames:Array.from({length:n},()=>({body:{path:'assets/body.png',x:0,y:0,depth:1}}))});
 const m:Manifest={schema:1,clips:[mk('idle',4),mk('walk',8)]};
 it('prefers the exact action clip when present',()=>{expect(selectClip(m,'male','s','idle',false)?.action).toBe('idle');expect(selectClip(m,'male','s','walk',true)?.action).toBe('walk');});
 it('falls back to walk while moving and idle while still for missing actions',()=>{expect(selectClip(m,'male','s','attack',true)?.action).toBe('walk');expect(selectClip(m,'male','s','cast',true)?.action).toBe('walk');expect(selectClip(m,'male','s','attack',false)?.action).toBe('idle');expect(selectClip(m,'male','s','hit',false)?.action).toBe('idle');});
 it('uses nearest-direction attack for missing male directions, never cross-body',()=>{
  const atk=(dir:Clip['direction']):Clip=>({body:'male',direction:dir,action:'attack',frames:Array.from({length:6},()=>({body:{path:'assets/body.png',x:0,y:0,depth:0}}))});
  const m2:Manifest={schema:1,clips:[...m.clips,atk('s'),atk('e'),atk('w')]};
  expect(selectClip(m2,'male','s','attack',false)?.direction).toBe('s');
  expect(selectClip(m2,'male','se','attack',false)?.direction).toBe('e');
  expect(selectClip(m2,'male','sw','attack',true)?.direction).toBe('w');
  expect(selectClip(m2,'male','ne','attack',false)?.direction).toBe('e');
  expect(selectClip(m2,'male','nw','attack',false)?.direction).toBe('w');
  expect(selectClip(m2,'male','n','attack',false)?.direction).toBe('e'); // 無 n clip 時最近方向（正式 manifest 男角八方向齊全）
  // 女角尚無 attack：不拿男圖冒充，照舊 idle/walk fallback（此 manifest 無女 clip 故 null）
  expect(selectClip(m2,'female','s','attack',false)).toBeNull();
 });
 it('never falls back for death',()=>{expect(selectClip(m,'male','s','death',true)).toBeNull();expect(selectClip(m,'male','s','death',false)).toBeNull();});
 it('returns null when neither the action nor any fallback exists',()=>{expect(selectClip({schema:1,clips:[]},'male','s','walk',true)).toBeNull();expect(selectClip(null,'male','s','idle',false)).toBeNull();expect(selectClip(m,'female','s','walk',true)).toBeNull();});
});

describe('foot anchor calibration',()=>{
 it('all shipped clips share one foot baseline offset (no idle/walk jump)',async()=>{
  const m=(await import('../public/assets/manifest.json')).default as unknown as Manifest;
  const ys=new Set<number>();
  for(const c of m.clips)for(const f of c.frames)for(const v of Object.values(f))if(v)ys.add(v.y);
  // idle/attack (192x288, feet bbox bottom 228, scale .52) and walk (192x230,
  // feet bbox bottom 182, scale .65) both have 31.2px transparent below feet;
  // y=33 puts feet at character y+~2 (shadow centre) for every action/direction.
  expect([...ys]).toEqual([33]);
 });
});
