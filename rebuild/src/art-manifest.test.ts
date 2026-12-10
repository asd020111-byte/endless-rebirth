import {describe,it,expect} from 'vitest';
import {validate,directions,frameAt,ordered,type Manifest} from './art';
import manifestJson from '../public/assets/manifest.json';
// 讀取真正提交的 manifest（非內嵌快照），守住第一片正式美術。
const manifest=manifestJson as unknown as Manifest;
describe('art manifest slice 1',()=>{
 it('has 8 male idle clips, 32 frames, 120 clips still missing',()=>{
  const r=validate(manifest);
  expect(r.clips).toBe(8);expect(r.missing).toBe(120);
  expect(manifest.clips.map((c)=>c.direction).sort()).toEqual([...directions].sort());
  for(const c of manifest.clips){
   expect(c.body).toBe('male');expect(c.action).toBe('idle');
   expect(c.frames).toHaveLength(4);
   for(const f of c.frames){
    expect(Object.keys(f).sort()).toEqual(['body','outfitBottom','outfitTop']);
    for(const v of Object.values(f))
     expect(v?.path).toMatch(/^assets\/characters\/gpt\/male\/[a-z]+\/idle\/(body|outfitTop|outfitBottom)\/\d\d\.png$/);
   }
  }
 });
 it('layers stack body under outfit in depth order',()=>{
  const c=manifest.clips.find((x)=>x.direction==='s')!;
  expect(ordered(frameAt(c,0)).map(f=>f.path)).toEqual([
   'assets/characters/gpt/male/s/idle/body/00.png',
   'assets/characters/gpt/male/s/idle/outfitTop/00.png',
   'assets/characters/gpt/male/s/idle/outfitBottom/00.png']);
 });
});
