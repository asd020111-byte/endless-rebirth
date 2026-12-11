import {test,expect,type Page} from '@playwright/test';
test.setTimeout(120000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/settlement-fix-2026-12-11/';
const errorsOf=(page:Page)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return errors;};
const snap=()=>JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
const localDate=(d:Date)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>localDate(new Date());
const quietAch=()=>({kills:1,eliteKills:0,bossKills:0,chests:0,maxRunLevel:1,bestDps:0,bestKills:0,bestTime:0,monsterKills:{'0':1},unlocked:{'awaken':Date.now(),'boss-5':Date.now(),'chest-10':Date.now(),'clear-1':Date.now(),'clear-abyss':Date.now(),'clear-all':Date.now(),'clear-fast':Date.now(),'clear-hard':Date.now(),'codex-3':Date.now(),'codex-7':Date.now(),'daily-3':Date.now(),'dps-100':Date.now(),'elf-hunter':Date.now(),'elite-10':Date.now(),'first-blood':Date.now(),'job-change':Date.now(),'kill-100':Date.now(),'kill-1000':Date.now(),'kill-500':Date.now(),'kill-5000':Date.now(),'level-20':Date.now(),'login-3':Date.now(),'login-7':Date.now(),'pet-3':Date.now(),'pet-8':Date.now(),'run-kills-30':Date.now(),'runlevel-10':Date.now(),'runlevel-20':Date.now(),'set-2':Date.now(),'set-4':Date.now(),'set-full':Date.now(),'talent-20':Date.now(),'timed-clear':Date.now()},titles:[],daily:{date:today(),progress:{},claimed:{clear:true,kills:true,chest:true,elite:true,boss:true,runLevel:true}},history:[],loginStreak:1,lastLoginDate:today()});

async function createCharacter(page:Page){
  await page.goto('http://127.0.0.1:4173');
  await expect(page.locator('#creation')).toBeVisible();
  await page.getByPlaceholder('冒險者').fill('結算員');
  await page.getByRole('button',{name:'建立角色'}).click();
  await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
}
async function seedFinished(page:Page,tag:string,outcome:'clear'|'exit',withDrops:boolean){
  await page.evaluate(({tag,outcome,withDrops,ach})=>{
    const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
    const runId='e2e-settle-'+tag;
    const item=(id:string,name:string,slot:string,quality:string,tier:number,seq:number)=>({id,slot,quality,affixes:{},upgrade:0,refine:0,enchant:{},asset:'equipment/'+slot+'/legendary',seq,legacyData:{name,tier,affixes:[{key:'power',val:3*(tier+1)}]}});
    v.profile={...v.profile,gold:100,achievements:ach,lastSeen:Date.now(),
      inventory:{items:withDrops?[item('old-drop-1','舊局長劍','weapon','fine',1,0),item(runId+'-drop-50','翠木長劍','weapon','rare',2,1),item(runId+'-elf-reward','林語兜帽','helmet','rare',2,2)]:[item('old-drop-1','舊局長劍','weapon','fine',1,0)],equipped:{},materials:0,nextSeq:3},
      run:{id:runId,phase:'finished',outcome,progress:{level:14,xp:0},gold:75,hp:61,maxHp:105,skillXp:12,characterXp:40,dungeon:'forest',difficulty:'normal',affix:null,chosen:0,carryMaterials:withDrops?{'翠凝膠':5,'星界印記':3}:{},carryGold:0}};
    v.battle={player:{x:400,y:300},enemies:[],drops:[],chests:[],time:104,spawn:10,attack:0,kills:99,region:0,difficulty:'normal',affix:null,report:{player:1536,pet:584,status:20},healing:0,received:0,loot:{opened:1,offers:[],banished:[],rerolls:2,owned:{damage:3,heal:1}}};
    localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
  },{tag,outcome,withDrops,ach:quietAch()});
  await expect(page.locator('.settlement-report')).toBeVisible();
  await expect(page.getByRole('button',{name:'結束回城',exact:true})).toBeVisible();
}
async function checkPanel(page:Page,width:number,height:number){
  const panel=await page.locator('.settlement-report').boundingBox();
  const btn=await page.getByRole('button',{name:'結束回城',exact:true}).boundingBox();
  expect(panel).not.toBeNull();expect(btn).not.toBeNull();
  expect(panel!.x).toBeGreaterThanOrEqual(0);expect(panel!.x+panel!.width).toBeLessThanOrEqual(width+1);
  expect(panel!.y).toBeGreaterThanOrEqual(0);expect(panel!.y+panel!.height).toBeLessThanOrEqual(height+1);
  expect(btn!.height).toBeGreaterThanOrEqual(48);
  expect(btn!.y+btn!.height).toBeLessThanOrEqual(height+1);
  // 按鈕中心點最上層元素必須是按鈕本身（沒被報告／選單擋住）
  const topIsBtn=await page.evaluate(()=>{const b=document.querySelector('.settlement-return')!;const r=b.getBoundingClientRect();const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return top===b;});
  expect(topIsBtn).toBe(true);
}

test('desktop settlement: carry-out drops listed, return button settles once',async({page})=>{
  const errors=errorsOf(page);
  await page.setViewportSize({width:1280,height:800});
  await createCharacter(page);
  await seedFinished(page,'desktop','clear',true);
  const panel=page.locator('.settlement-report');
  await expect(panel).toContainText('帶出到背包');
  await expect(panel).toContainText('翠木長劍');
  await expect(panel).toContainText('林語兜帽');
  await expect(panel).not.toContainText('舊局長劍');
  await expect(panel).toContainText('森王之心');
  await expect(panel).toContainText('通關獎勵，結束回城時發放');
  await expect(panel).toContainText('翠凝膠 ×5');
  await expect(panel).toContainText('永久金幣 +10');
  await expect(panel).toContainText('副本內（不帶出）');
  await expect(panel).toContainText('傷害靈藥 ×3');
  await expect(panel).toContainText('本局無怪物卡片掉落');
  await checkPanel(page,1280,800);
  await page.screenshot({path:SHOTS+'desktop-settlement.png'});
  await page.getByRole('button',{name:'結束回城',exact:true}).click();
  await expect.poll(async()=>{const v=await page.evaluate(snap);return v.profile.run;},{timeout:10000}).toBeNull();
  await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
  const v=await page.evaluate(snap);
  expect(v.profile.gold).toBe(110);
  expect(v.profile.inventory.items.filter((i:{id:string})=>i.id==='e2e-settle-desktop-reward')).toHaveLength(1);
  await page.screenshot({path:SHOTS+'desktop-after-return.png'});
  expect(errors).toEqual([]);
});

test('portrait settlement: button fixed visible, exit with no equipment drops',async({page})=>{
  const errors=errorsOf(page);
  await page.setViewportSize({width:390,height:844});
  await createCharacter(page);
  await seedFinished(page,'portrait','exit',false);
  const panel=page.locator('.settlement-report');
  await expect(panel).toContainText('退出副本');
  await expect(panel).toContainText('本局無裝備掉落');
  await expect(panel).toContainText('本局無素材掉落');
  await expect(panel).not.toContainText('舊局長劍');
  await checkPanel(page,390,844);
  await page.screenshot({path:SHOTS+'portrait-settlement.png'});
  // 內容捲到底後按鈕仍固定可見
  await page.evaluate(()=>{const b=document.querySelector('.settlement-body')!;b.scrollTop=b.scrollHeight;});
  await expect(page.getByRole('button',{name:'結束回城',exact:true})).toBeVisible();
  await page.screenshot({path:SHOTS+'portrait-settlement-scrolled.png'});
  await page.getByRole('button',{name:'結束回城',exact:true}).click();
  await expect.poll(async()=>{const v=await page.evaluate(snap);return v.profile.run;},{timeout:10000}).toBeNull();
  await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
  const v=await page.evaluate(snap);
  expect(v.profile.gold).toBe(100);
  expect(errors).toEqual([]);
});
