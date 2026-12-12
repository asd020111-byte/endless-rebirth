import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/monster-levels-2026-12-12/';
test('monster levels + dungeon drop info + codex drop detail + nameplate Lv',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 if(await page.getByPlaceholder('冒險者').isVisible().catch(()=>false)){
  await page.getByPlaceholder('冒險者').fill('等級驗收');
  await page.getByRole('button',{name:'建立角色'}).click();
 }
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.waitForTimeout(1500);
 await page.getByRole('button',{name:'副本',exact:true}).click();await page.waitForTimeout(800);
 const txt=await page.evaluate(()=>document.body.innerText);
 expect(txt).toContain('怪物 Lv.1-10');
 expect(txt).toContain('掉落一覽');
 expect(txt).toContain('翠木長劍');
 expect(txt).toContain('0.4%');
 await page.evaluate(()=>{const p=document.querySelector('.town-panel section') as HTMLElement;p?.scrollTo(0,1100);});
 await page.waitForTimeout(400);await page.screenshot({path:SHOTS+'qa-dungeon-drop-info.png'});
 // 圖鑑點怪物看掉落
 await page.getByRole('button',{name:'城鎮',exact:true}).click();await page.waitForTimeout(600);await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent?.trim()==='成就');b?.click();});
 await page.waitForTimeout(800);
 await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent?.includes('史萊姆｜擊殺'));b?.click();const d=document.querySelector('.codex-drop-detail') as HTMLElement;d?.scrollIntoView({block:'center'});});
 await page.waitForTimeout(500);
 const codexTxt=await page.evaluate(()=>document.body.innerText);
 expect(codexTxt).toContain('翠凝膠');
 await page.screenshot({path:SHOTS+'qa-codex-drop-detail.png'});
 // 戰鬥名字牌等級：注入含 level 的怪物
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),run:{id:'e2e-lv',phase:'active',progress:{level:5,xp:0},gold:40,hp:9999,maxHp:9999,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:4,skills:{},carryCards:{}}};
  v.battle={player:{x:400,y:360},enemies:[{x:280,y:430,hp:9999,maxHp:9999,type:0,level:3,cd:0},{x:520,y:430,hp:9999,maxHp:9999,type:2,level:5,elite:true,cd:0},{x:400,y:470,hp:9999,maxHp:9999,type:2,level:7,boss:true,phase:0,cd:0}],drops:[],chests:[],time:180,spawn:99,attack:0,kills:10,region:0,dungeonId:'forest',difficulty:'normal',affix:null,miniBosses:1,bigBossSpawned:false,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForTimeout(9000);
 await page.screenshot({path:SHOTS+'qa-nameplate-levels.png'});
});
