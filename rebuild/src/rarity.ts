// 稀有度統一配色：地上掉落/背包/結算共用（normal/fine/rare/epic/legendary）。
export const RARITY:Record<string,{name:string;color:string;hex:number;tier:number}> ={
 normal:{name:'一般',color:'#d8d5c9',hex:0xd8d5c9,tier:0},
 fine:{name:'優良',color:'#7fd08a',hex:0x7fd08a,tier:1},
 rare:{name:'稀有',color:'#5aa9e6',hex:0x5aa9e6,tier:2},
 epic:{name:'史詩',color:'#b07fe8',hex:0xb07fe8,tier:3},
 legendary:{name:'傳說',color:'#f0b84a',hex:0xf0b84a,tier:4},
};
export const rarityOf=(q:string)=>RARITY[q]??RARITY.normal;
export const SLOT_ICONS:Record<string,string>={weapon:'⚔',offhand:'🛡',helmet:'⛑',armor:'🥋',gloves:'🧤',boots:'🥾',cape:'🧣',belt:'〰',necklace:'📿',ring:'💍',ring1:'💍',ring2:'💍'};
export const SLOT_NAMES:Record<string,string>={weapon:'武器',offhand:'副手',helmet:'頭盔',armor:'盔甲',gloves:'手套',boots:'鞋子',cape:'披風',belt:'腰帶',necklace:'項鍊',ring:'戒指',ring1:'戒指1',ring2:'戒指2'};
