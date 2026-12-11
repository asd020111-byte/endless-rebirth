import {test,expect,type Page} from '@playwright/test';
test.setTimeout(180000);
const SHOTS='/home/hatch/workspace/goals/2-5d/hidden_files/r2-battle-movement-2026-12-11/';
const errorsOf=(page:Page)=>{const e:string[]=[];page.on('pageerror',x=>e.push(x.message));page.on('console',m=>{if(m.type()==='error')e.push(m.text());});return e;};
async function create(page:Page,name:string){
 await page.goto('http://127.0.0.1:4173');
 await expect(page.locator('#creation')).toBeVisible();
 await page.getByPlaceholder('冒險者').fill(name);
 await page.getByRole('button',{name:'建立角色'}).click();
 await expect(page.getByRole('button',{name:'副本',exact:true})).toBeVisible();
}
async function dotX(page:Page){
 return page.evaluate(()=>{
  const canvas=document.querySelector('#town-minimap canvas') as HTMLCanvasElement;
  const c=canvas.getContext('2d')!;const d=c.getImageData(0,0,320,220).data;
  const hist=new Array(320).fill(0);
  for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];
   if(Math.abs(r-131)<15&&Math.abs(g-201)<15&&Math.abs(b-237)<15)hist[(i/4)%320]++;}
  let best=-1,bestN=0;
  for(let x=0;x<320;x++){let n=0;for(let k=Math.max(0,x-10);k<=Math.min(319,x+10);k++)n+=hist[k];if(n>bestN){bestN=n;best=x;}}
  return bestN>20?best:-1;
 });
}
async function seedBattle(page:Page){
 await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  v.profile={...v.profile,lastSeen:Date.now(),run:{id:'e2e-r2',phase:'active',progress:{level:6,xp:12},gold:40,hp:90,maxHp:105,skillXp:0,characterXp:0,dungeon:'forest',difficulty:'normal',affix:null,chosen:5,skills:{strike:2,power:2,burst:1}}};
  v.battle={player:{x:400,y:300},enemies:[
   {x:460,y:300,hp:20,maxHp:20,type:0,cd:0},{x:340,y:260,hp:20,maxHp:20,type:1,cd:0},
   {x:480,y:360,hp:20,maxHp:20,type:2,cd:0},{x:320,y:350,hp:24,maxHp:24,type:4,cd:0},
   {x:520,y:250,hp:20,maxHp:20,type:0,elite:true,cd:0}],
   drops:[{x:400,y:-100,xp:5,gold:3},{x:430,y:330,xp:5,gold:2}],
   chests:[{x:400,y:0},{x:560,y:420}],time:65,spawn:10,attack:0,kills:42,region:0,dungeonId:'forest',difficulty:'normal',affix:null,
   miniBosses:0,elf:{planned:false,spawnAt:9999,state:'waiting',countdown:30},
   report:{player:1200,pet:300},loot:{opened:0,offers:[],banished:[],rerolls:2,owned:{damage:1}}};
  localStorage.setItem('endless-rebirth-v1',JSON.stringify(v));location.reload();
 });
 await expect(page.locator('.battle-timer')).toBeVisible();
}

test('R2 town: joystick, hold and click movement',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:1280,height:800});
 await create(page,'移動員');
 await expect(page.locator('#virtual-joystick')).toBeVisible();
 await expect.poll(async()=>dotX(page),{timeout:30000}).toBeGreaterThan(140);
 await page.waitForTimeout(6000);
 const before=await dotX(page);
 // 虛擬搖桿向右推
 const joy=await page.locator('#virtual-joystick').boundingBox();
 await page.mouse.move(joy!.x+joy!.width/2,joy!.y+joy!.height/2);
 await page.mouse.down();
 await page.mouse.move(joy!.x+joy!.width/2+40,joy!.y+joy!.height/2,{steps:5});
 await expect.poll(async()=>dotX(page),{timeout:10000}).toBeGreaterThan(before+8);
 await page.mouse.up();
 await page.screenshot({path:SHOTS+'desktop-town-joystick.png'});
 // 按住移動向西
 const mid=await dotX(page);
 await page.mouse.move(300,400);await page.mouse.down();
 await page.waitForTimeout(1800);
 await expect.poll(async()=>dotX(page),{timeout:10000}).toBeLessThan(mid-5);
 await page.mouse.up();
 // 點擊地面向東
 const west=await dotX(page);
 await page.mouse.click(950,400);
 await expect.poll(async()=>dotX(page),{timeout:10000}).toBeGreaterThan(west+8);
 expect(errors).toEqual([]);
});

test('R2 portrait battle: ground, HUD, skill bar, joystick, boundary drops',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:390,height:844});
 await create(page,'戰鬥員');
 await seedBattle(page);
 await expect(page.locator('.battle-timer')).toContainText('1:');
 await expect(page.locator('.skill-chip')).toHaveCount(3);
 await expect(page.locator('.dps-toggle')).toContainText('DPS');
 await expect(page.locator('#virtual-joystick')).toBeVisible();
 await page.locator('.dps-toggle').click();
 await expect(page.locator('.dps-detail')).toBeVisible();
 await page.waitForTimeout(7000); // 手繪地面 lazy load
 await page.screenshot({path:SHOTS+'portrait-battle.png'});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
 expect(overflow).toBeLessThanOrEqual(1);
 // 邊界外掉落/寶箱被夾回並可拾取：等磁吸與開箱，副本金幣應增加或寶箱減少
 await expect.poll(async()=>page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('endless-rebirth-v1')!);
  return (v.profile.run?.gold??0)+((2-(v.battle.chests?.length??2))*100);
 }),{timeout:15000}).toBeGreaterThan(40);
 expect(errors).toEqual([]);
});

test('R2 landscape battle screenshot',async({page})=>{
 const errors=errorsOf(page);
 await page.setViewportSize({width:844,height:390});
 await create(page,'橫向員');
 await seedBattle(page);
 await expect(page.locator('.skill-chip')).toHaveCount(3);
 await page.waitForTimeout(7000);
 await page.screenshot({path:SHOTS+'landscape-battle.png'});
 expect(errors).toEqual([]);
});
