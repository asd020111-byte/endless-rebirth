import type {Profile,TutorialState} from './domain';
import {loadoutOf,jobChangeStatus} from './skills';
import {itemLoadoutOf} from './loot';

// 新手引導（2026-12-12 使用者選擇先做）：創角後逐步提示，可跳過、完成記錄存檔、
// 舊玩家（已有結算/通關/等級>2 且無引導狀態）不重複打擾。
// 步驟可由實際行為自動推進（選滿配置、進副本、三選一、開寶箱、結算、穿裝備），
// 也可手動按「下一步」永不卡關。
export type TutorialCtx={moved?:boolean;chestOpened?:number};
export const TUTORIAL_STEPS=[
 {id:'move',title:'歡迎來到星界營地',text:'按住畫面拖曳（浮動搖桿）或點擊地面移動；電腦可用 WASD。走到建築旁會出現 NPC 互動。'},
 {id:'loadout',title:'配置技能與道具',text:'點下方「角色→職業」選滿 4 個技能（普攻固定不佔格，共 5 個戰鬥技能），再選滿 5 個道具。選滿後副本三選一只會出現已選的。'},
 {id:'enter',title:'進入第一關',text:'點下方「副本」選翠語森林（怪物 Lv.1-10，裝備 T1）。一局 15 分鐘，3/6/9/12 分小王、15 分大王森王。'},
 {id:'choice',title:'升級三選一',text:'擊殺怪物收集經驗寶石，副本等級提升時三選一強化技能（分支+品質）。畫面會暫停，慢慢選。'},
 {id:'chest',title:'寶箱與掉落',text:'怪物會掉寶箱（用副本金幣開啟選道具）、裝備與怪物卡片。地上沒撿的結算會自動回收帶出。'},
 {id:'settle',title:'結算回城',text:'擊殺森王通關或死亡後結算回城。永久經驗依時長：15 分鐘通關 45 點，通關 10 場到 Lv.10。'},
 {id:'equip',title:'裝備與清理背包',text:'回城到「角色→裝備/背包」穿上掉落裝備（品質 一般<優良<稀有<史詩<傳說，詞條數 1-5）；背包滿了可販賣/分解低品質裝備，也可開結算自動販售。'},
 {id:'job',title:'轉職目標',text:'初心者是過渡職業。永久 Lv.10 且擊殺過森王即可轉職六職業之一（劍士/法師/遊俠/守護者/召喚師/暗影者），武器與技能依職業區別。'},
] as const;
export function isVeteran(p:Profile):boolean{
 return p.settled.length>0||Object.values(p.records?.clears??{}).some(n=>n>0)||p.character.level>2;
}
/** 目前引導步驟 index；null = 不顯示（已完成/已跳過/舊玩家）。 */
export function tutorialStep(p:Profile):number|null{
 const t=p.tutorial;
 if(!t)return isVeteran(p)?null:0;
 if(t.done||t.skipped)return null;
 return Math.max(0,Math.min(TUTORIAL_STEPS.length-1,t.step));
}
export function advanceTutorial(p:Profile):Profile{
 const step=tutorialStep(p);if(step===null)return p;
 const next=step+1;
 const tutorial:TutorialState=next>=TUTORIAL_STEPS.length?{step:TUTORIAL_STEPS.length-1,done:true}:{step:next};
 return {...p,tutorial};
}
export function skipTutorial(p:Profile):Profile{
 if(tutorialStep(p)===null)return p;
 return {...p,tutorial:{step:p.tutorial?.step??0,skipped:true}};
}
function stepDone(p:Profile,step:number,ctx:TutorialCtx):boolean{
 switch(TUTORIAL_STEPS[step].id){
  case 'move':return !!ctx.moved;
  case 'loadout':return loadoutOf(p).length>=4&&itemLoadoutOf(p).length>=5;
  case 'enter':return !!p.run;
  case 'choice':return (p.run?.chosen??0)>=1;
  case 'chest':return (ctx.chestOpened??0)>=1;
  case 'settle':return !p.run&&p.settled.length>=1;
  case 'equip':return Object.keys(p.inventory?.equipped??{}).length>=1;
  case 'job':return (p.job??'novice')!=='novice';
 }
}
/** 依實際行為自動推進（可連跳已完成步驟）；無變化回傳原 profile。 */
export function autoAdvanceTutorial(p:Profile,ctx:TutorialCtx={}):Profile{
 let cur=p,guard=0;
 while(guard++<TUTORIAL_STEPS.length){
  const step=tutorialStep(cur);if(step===null||!stepDone(cur,step,ctx))break;
  cur=advanceTutorial(cur);
 }
 return cur;
}
export function tutorialJobText(p:Profile):string{
 const s=jobChangeStatus(p);
 return `轉職進度：永久 Lv.${s.level}/10｜森王擊殺 ${s.forestKingKills>0?'已完成':'未完成'}${s.can?'｜可轉職！到角色→職業選擇':''}`;
}

// DOM 提示卡：置頂置中小卡，只按鈕可點，不擋移動與戰鬥 HUD。
export function mountTutorial(onNext:()=>void,onSkip:()=>void){
 const root=document.createElement('div');root.id='tutorial';root.hidden=true;
 root.style.cssText='position:fixed;top:calc(env(safe-area-inset-top,0px) + 64px);left:50%;transform:translateX(-50%);z-index:15;width:min(94vw,560px);background:rgba(26,36,54,.94);color:#fff;border:1px solid #c9a24a;border-radius:12px;padding:10px 14px;box-sizing:border-box;pointer-events:none;font-size:26px;line-height:1.45';
 const title=document.createElement('div');title.style.cssText='font-weight:700;color:#ffe08a;font-size:30px';
 const text=document.createElement('div');
 const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;justify-content:flex-end;margin-top:8px;pointer-events:auto';
 const skip=document.createElement('button');skip.textContent='跳過引導';skip.id='tutorial-skip';
 const next=document.createElement('button');next.textContent='下一步';next.id='tutorial-next';
 for(const b of [skip,next])b.style.cssText='min-height:64px;padding:10px 22px;border-radius:12px;border:1px solid #c9a24a;background:#24314a;color:#fff;font-size:28px;cursor:pointer';
 next.style.background='#8a6a1f';
 skip.onclick=onSkip;next.onclick=onNext;
 row.append(skip,next);root.append(title,text,row);document.body.append(root);
 let lastKey='';
 return {
  root,
  update(p:Profile,hide=false){
   if(hide){if(!root.hidden)root.hidden=true;return;} // 三選一/寶箱面板開啟時引導讓位，絕不遮擋點擊
   const step=tutorialStep(p);
   if(step===null){if(!root.hidden)root.hidden=true;lastKey='';return;}
   const s=TUTORIAL_STEPS[step];
   const extra=s.id==='job'?'\n'+tutorialJobText(p):s.id==='loadout'?`\n目前技能 ${loadoutOf(p).length}/4、道具 ${itemLoadoutOf(p).length}/5`:'';
   const key=step+extra;
   if(key!==lastKey){lastKey=key;title.textContent=`新手引導 ${step+1}/${TUTORIAL_STEPS.length}｜${s.title}`;text.textContent=s.text+extra;next.textContent=step===TUTORIAL_STEPS.length-1?'完成引導':'下一步';}
   if(root.hidden)root.hidden=false;
  },
 };
}
