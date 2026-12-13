// 副本物件單一來源（2026-12-12 掉落/怪物浮空修復）：
// 2D 備援、3D 場景、戰鬥碰撞共用同一份清單，避免視覺佔地與碰撞不一致、
// 怪物站上石柱/樹冠、角色穿模。高物件退到起始區邊緣，中央戰鬥區只留低物件。
export interface DungeonProp { name: string; x: number; y: number; h: number; r: number }
export const DUNGEON_PROPS: DungeonProp[] = [
  {name:'tree',x:92,y:196,h:168,r:11},{name:'pine',x:716,y:188,h:158,r:11},
  {name:'tree',x:128,y:486,h:176,r:11},{name:'pine',x:692,y:472,h:164,r:11},
  {name:'tree',x:262,y:150,h:128,r:10},{name:'tree',x:548,y:500,h:138,r:10},
  {name:'pillar',x:168,y:300,h:142,r:10},{name:'pillar',x:640,y:308,h:142,r:10},
  {name:'rock',x:330,y:470,h:64,r:14},{name:'stump',x:492,y:168,h:52,r:10},
  {name:'bush',x:180,y:392,h:56,r:0},{name:'bush',x:640,y:404,h:56,r:0},
  {name:'fence',x:404,y:150,h:48,r:0},{name:'rock',x:96,y:330,h:54,r:11},
  {name:'lamp',x:724,y:344,h:104,r:8},{name:'stump',x:560,y:210,h:46,r:10},
];
// 大地圖分佈：起始區外確定性散佈物件（避開中央戰鬥區），五副本一致、密度不擠。
{
  let seed=20261212;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  const names:[string,number,number][]=[['tree',168,11],['pine',158,11],['pillar',142,10],['rock',64,14],['bush',56,0],['stump',52,10],['lamp',104,8]];
  for(let i=0;i<64;i++){
    const x=-2100+rnd()*5000,y=-1550+rnd()*3700;
    if(Math.abs(x-400)<560&&Math.abs(y-300)<430)continue; // 中央起始區用手工清單
    const [name,h,r]=names[i%names.length];
    DUNGEON_PROPS.push({name,x:Math.round(x),y:Math.round(y),h,r});
  }
}
/** 將點推離物件佔地（腳底圓形碰撞）；回傳是否推擠。生成/移動共用，不卡死：沿徑向推出。 */
// 物件空間格（2026-12-13 卡死根治）：80 個物件 × 250 隻怪 × X3 每幀
// 全掃描是邏輯熱點；靜態物件建格（128px），只查 3×3 鄰格。
const PROP_GRID=new Map<number,DungeonProp[]>();
for(const p of DUNGEON_PROPS){if(!p.r)continue;const k=(Math.floor(p.x/128)+64)*256+(Math.floor(p.y/128)+64);const a=PROP_GRID.get(k);if(a)a.push(p);else PROP_GRID.set(k,[p]);}
export function pushOutOfProps(pt:{x:number;y:number},bodyR=10):boolean{
  let moved=false;
  // 多輪推擠：重疊物件推離其一可能落入另一佔地，迭代至穩定（座標一致性測試保證）。
  for(let pass=0;pass<4;pass++){let any=false;
  const cx=Math.floor(pt.x/128),cy=Math.floor(pt.y/128);
  const fx=pt.x-cx*128,fy=pt.y-cy*128; // 碰撞半徑<32，只在近格邊時查鄰格
  const xs=fx<32?[cx-1,cx]:fx>96?[cx,cx+1]:[cx],ys=fy<32?[cy-1,cy]:fy>96?[cy,cy+1]:[cy];
  for(const gx of xs)for(const gy of ys)
  for(const p of PROP_GRID.get((gx+64)*256+(gy+64))??[]){
    if(!p.r)continue;
    const dx=pt.x-p.x,dy=pt.y-p.y,min=p.r+bodyR,d2=dx*dx+dy*dy;
    if(d2>=min*min)continue;
    const d=Math.sqrt(d2);
    if(d<0.01){pt.y=p.y+min;}
    else{pt.x=p.x+dx/d*min;pt.y=p.y+dy/d*min;}
    moved=true;any=true;
  }
  if(!any)break;}
  return moved;
}
