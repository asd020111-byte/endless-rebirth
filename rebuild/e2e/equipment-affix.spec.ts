import {test,expect} from '@playwright/test';
test.setTimeout(240000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/equipment-affix-2026-12-12/';
test('legendary T5 job weapon + affix panel + job change conditions',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForTimeout(2500);
 if(await page.getByPlaceholder('冒險者').isVisible().catch(()=>false)){
  await page.getByPlaceholder('冒險者').fill('詞條驗收');
  await page.getByRole('button',{name:'建立角色'}).click();
 }
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  const item={id:'e2e-leg-staff',slot:'weapon',quality:'legendary',affixes:{},upgrade:0,refine:0,enchant:{},
   asset:'equipment/weapon/staff/legendary',equipTier:5,weaponKind:'staff',
   legacyData:{name:'星界雷霆',tier:4,affixes:[{key:'chain',val:8},{key:'crit',val:30},{key:'power',val:30},{key:'haste',val:30}]},
   skillAffix:{skill:'fireball',skillName:'烈焰火球',job:'mage',kind:'damage',value:1}};
  v.profile={...v.profile,job:'mage',character:{level:12,xp:0},records:{clears:{'forest:normal':1},forestKingKills:1},
   inventory:{items:[item],equipped:{weapon:item.id},materials:0,locked:[],nextSeq:1}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await page.waitForTimeout(3000);
 await page.getByRole('button',{name:'角色',exact:true}).click();await page.waitForTimeout(800);
 await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent?.trim()==='背包');b?.click();});await page.waitForTimeout(800);
 await page.screenshot({path:SHOTS+'qa-backpack-legendary-t5.png'});
 const txt=await page.evaluate(()=>document.body.innerText);
 console.log(txt.slice(0,1200));
 expect(txt).toContain('T5');
 expect(txt).toContain('法杖');
 // 點裝備格看詳情（傳說詞條）
 await page.evaluate(()=>{const c=document.querySelector('.backpack-cell') as HTMLElement;c?.scrollIntoView();c?.click();});
 await page.waitForTimeout(600);
 await page.evaluate(()=>{const p=document.querySelector('.town-panel') as HTMLElement;p?.scrollTo(0,p.scrollHeight);});await page.waitForTimeout(400);
 await page.screenshot({path:SHOTS+'qa-item-detail-legendary.png'});
 const txt2=await page.evaluate(()=>document.body.innerText);
 expect(txt2).toContain('傳說詞條');
 expect(txt2).toContain('烈焰火球');
});
