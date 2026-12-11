import {describe,it,expect} from 'vitest';
import {validate,directions,frameAt,ordered,type Manifest} from './art';
import manifestJson from '../public/assets/manifest.json';
// 讀取真正提交的 manifest（非內嵌快照），守住正式美術。
const manifest=manifestJson as unknown as Manifest;
describe('art manifest slices 1-3 + novice redo',()=>{
 it('has 8 male idle + 8 male walk + 8 female idle + 8 female walk clips, 192 frames, 96 clips still missing',()=>{
  const r=validate(manifest);
  expect(r.clips).toBe(32);expect(r.missing).toBe(96);
  const idle=manifest.clips.filter((c)=>c.action==='idle');
  const walk=manifest.clips.filter((c)=>c.action==='walk');
  expect(idle).toHaveLength(16);expect(walk).toHaveLength(16);
  expect(idle.filter((c)=>c.body==='male').map((c)=>c.direction).sort()).toEqual([...directions].sort());
  expect(idle.filter((c)=>c.body==='female').map((c)=>c.direction).sort()).toEqual([...directions].sort());
  expect(walk.filter((c)=>c.body==='male').map((c)=>c.direction).sort()).toEqual([...directions].sort());
  expect(walk.filter((c)=>c.body==='female').map((c)=>c.direction).sort()).toEqual([...directions].sort());
  for(const c of manifest.clips){
   expect(['male','female']).toContain(c.body);
   expect(c.frames).toHaveLength(c.action==='idle'?4:8);
   for(const f of c.frames){
    expect(Object.keys(f).sort()).toEqual(['body','outfitBottom','outfitTop']);
    for(const v of Object.values(f))
     expect(v?.path).toMatch(/^assets\/characters\/gpt\/(male|female)\/[a-z]+\/(idle|walk)\/(body|outfitTop|outfitBottom)\/\d\d\.png$/);
   }
  }
 });
 it('layers stack body under outfit in depth order',()=>{
  const idle=manifest.clips.find((x)=>x.direction==='s'&&x.action==='idle'&&x.body==='male')!;
  expect(ordered(frameAt(idle,0)).map(f=>f.path)).toEqual([
   'assets/characters/gpt/male/s/idle/body/00.png',
   'assets/characters/gpt/male/s/idle/outfitTop/00.png',
   'assets/characters/gpt/male/s/idle/outfitBottom/00.png']);
  const walk=manifest.clips.find((x)=>x.direction==='s'&&x.action==='walk'&&x.body==='male')!;
  expect(ordered(frameAt(walk,0)).map(f=>f.path)).toEqual([
   'assets/characters/gpt/male/s/walk/body/00.png',
   'assets/characters/gpt/male/s/walk/outfitTop/00.png',
   'assets/characters/gpt/male/s/walk/outfitBottom/00.png']);
  expect(frameAt(walk,7)).toBeTruthy();
  const female=manifest.clips.find((x)=>x.direction==='s'&&x.action==='idle'&&x.body==='female')!;
  expect(ordered(frameAt(female,0)).map(f=>f.path)).toEqual([
   'assets/characters/gpt/female/s/idle/body/00.png',
   'assets/characters/gpt/female/s/idle/outfitTop/00.png',
   'assets/characters/gpt/female/s/idle/outfitBottom/00.png']);
  expect(frameAt(female,3)).toBeTruthy();
 });
});
