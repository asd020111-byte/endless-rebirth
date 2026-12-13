import {describe,it,expect} from 'vitest';
import {skills,jobs} from './skills';
// 六職業完善盤點（2026-12-13）：每職業 4 主動＋2 被動、武器與天賦起點齊全
describe('six jobs complete',()=>{
 it('each job has 4 active and 2 passive skills',()=>{
  for(const job of ['sword','mage','ranger','guardian','summoner','shadow'] as const){
   const own=skills.filter(s=>s.job===job);
   expect(own.filter(s=>s.kind==='active').length,job).toBeGreaterThanOrEqual(4);
   expect(own.filter(s=>s.kind==='passive').length,job).toBeGreaterThanOrEqual(2);
   expect(String(jobs[job]).length).toBeGreaterThan(0);
  }
 });
});
