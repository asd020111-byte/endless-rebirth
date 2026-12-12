import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/ui-optimize-2026-12-12/';
test('passive buff HUD seconds and skill FX',async({page})=>{
 const errors:string[]=[];page.on('pageerror',x=>errors.push(x.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 if(await page.getByPlaceholder('冒險者').isVisible().catch(()=>false)){
  await page.getByPlaceholder('冒險者').fill('增益驗收');
  await page.getByRole('button',{name:'建立角色'}).click();
 }
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(2500);
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),skillLoadout:['brave','whirl','power','training'],
   run:{id:'e2e-buff',phase:'active',progress:{level:6,xp:12},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:5,skills:{brave:2,whirl:2,power:2,training:2},carryCards:{}}};
  v.battle={player:{x:400,y:360},enemies:[
   {x:345,y:360,hp:9999,maxHp:9999,type:0,cd:99},
   {x:455,y:360,hp:9999,maxHp:9999,type:2,cd:99},
   {x:400,y:440,hp:9999,maxHp:9999,type:6,cd:99}],
   drops:[],chests:[],time:30,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,
   miniBosses:0,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},
   report:{player:500},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.battle-timer')).toBeVisible({timeout:30000});
 await page.waitForTimeout(1200);
 await page.screenshot({path:SHOTS+'qa-skill-fx-buff.png'});
 const chips=await page.evaluate(()=>[...document.querySelectorAll('.skill-chip')].map(c=>({
  text:c.textContent,cls:c.className})));
 console.log('chips',JSON.stringify(chips));
 expect(chips.some(c=>c.text?.includes('力量強化'))).toBe(true);
 expect(chips.some(c=>c.cls.includes('buff-active'))).toBe(true);
 expect(errors).toEqual([]);
});
