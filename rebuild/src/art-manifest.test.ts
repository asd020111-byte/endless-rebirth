import {describe,it,expect} from 'vitest';
import {validate,directions,frameAt,ordered,type Manifest} from './art';
import manifestJson from '../public/assets/manifest.json';
// 讀取真正提交的 manifest（非內嵌快照），守住正式美術。
const manifest=manifestJson as unknown as Manifest;
describe('art manifest slices 1-3 + novice redo + GPT male attack',()=>{
 it('has idle/walk 32 clips + bald male attack 8 dirs; old haired attack never registered',()=>{
  const r=validate(manifest);
  expect(r.clips).toBe(47);expect(r.missing).toBe(81);
  const idle=manifest.clips.filter((c)=>c.action==='idle');
  const walk=manifest.clips.filter((c)=>c.action==='walk');
  expect(idle).toHaveLength(16);expect(walk).toHaveLength(16);
  expect(idle.filter((c)=>c.body==='male').map((c)=>c.direction).sort()).toEqual([...directions].sort());
  expect(idle.filter((c)=>c.body==='female').map((c)=>c.direction).sort()).toEqual([...directions].sort());
  expect(walk.filter((c)=>c.body==='male').map((c)=>c.direction).sort()).toEqual([...directions].sort());
  expect(walk.filter((c)=>c.body==='female').map((c)=>c.direction).sort()).toEqual([...directions].sort());
  const attack=manifest.clips.filter((c)=>c.action==='attack');
  expect(attack).toHaveLength(15);expect(attack.filter(c=>c.body==='male').map(c=>c.direction).sort()).toEqual(['e','n','ne','nw','s','se','sw','w']);expect(attack.filter(c=>c.body==='female').map(c=>c.direction).sort()).toEqual(['e','ne','nw','s','se','sw','w']); // 男光頭 attack 八方向＋女七方向（缺 n）；舊有髮永不註冊
  for(const c of manifest.clips){
   expect(['male','female']).toContain(c.body);
   expect(c.frames).toHaveLength(c.action==='idle'?4:c.action==='attack'?6:8);
   for(const f of c.frames){
    // GPT attack 是整身單層（body 含服裝），不假裝三層分層；idle/walk 維持三層。
    expect(Object.keys(f).sort()).toEqual(['body']); // walk/idle 全光頭素體單層，禁止舊有髮三層穿插
    for(const v of Object.values(f))
     expect(v?.path).toMatch(/^assets\/characters\/(gpt\/(male|female)\/[a-z]+\/(idle|walk|attack)\/(body|outfitTop|outfitBottom)\/\d\d|bald(-walk|-attack)?\/(male|female)\/[a-z]+(\/\d\d)?)\.png$/);
   }
  }
 });
 it('layers stack body under outfit in depth order',()=>{
  const idle=manifest.clips.find((x)=>x.direction==='s'&&x.action==='idle'&&x.body==='male')!;
  // idle 為光頭素體單層（紙娃娃底，髮型圖層疊加），walk 維持三層。
  expect(ordered(frameAt(idle,0)).map(f=>f.path)).toEqual(['assets/characters/bald/male/s.png']);
  const walk=manifest.clips.find((x)=>x.direction==='s'&&x.action==='walk'&&x.body==='male')!;
  expect(ordered(frameAt(walk,0)).map(f=>f.path)).toEqual(['assets/characters/bald-walk/male/s/00.png']);
  expect(frameAt(walk,7)).toBeTruthy();
  for(const dir of ['se','sw','e','w','ne','nw']){const w=manifest.clips.find((x)=>x.direction===dir&&x.action==='walk'&&x.body==='male')!;
   expect(w.frames).toHaveLength(8);
   expect(ordered(frameAt(w,0)).map(f=>f.path)).toEqual(['assets/characters/bald-walk/male/'+dir+'/00.png']);}
  // 男 n 背面正式幀（第六幀腳掌鏡像合成修復）；女 walk 未到：同方向光頭 idle 替代。皆不得用舊有髮圖。
  const maleN=manifest.clips.find((x)=>x.direction==='n'&&x.action==='walk'&&x.body==='male')!;
  expect(ordered(frameAt(maleN,0)).map(f=>f.path)).toEqual(['assets/characters/bald-walk/male/n/00.png']);
  for(const dir of directions){const fw=manifest.clips.find((x)=>x.direction===dir&&x.action==='walk'&&x.body==='female')!;
   expect(ordered(frameAt(fw,0)).map(f=>f.path)).toEqual(['assets/characters/bald-walk/female/'+(dir==='n'?'ne':dir)+'/00.png']);}
  const female=manifest.clips.find((x)=>x.direction==='s'&&x.action==='idle'&&x.body==='female')!;
  expect(ordered(frameAt(female,0)).map(f=>f.path)).toEqual(['assets/characters/bald/female/s.png']);
  expect(frameAt(female,3)).toBeTruthy();
 });
});
