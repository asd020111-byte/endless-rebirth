// 免費音效：WebAudio 程序合成，無外部素材、無授權問題。
export type SfxName='swing'|'hit'|'crit'|'die'|'chest'|'levelup'|'choose'|'click'|'return'|'hurt'|'elf'|'boss'|'cast'|'arrow'|'magic'|'bite'|'leap'|'charge';
export const TOWN_MELODY=[523.25,587.33,659.25,783.99,659.25,587.33,523.25,440,523.25,587.33,659.25,587.33,523.25,0,440,0];
export const BATTLE_MELODY=[440,440,523.25,440,659.25,587.33,523.25,440,392,392,493.88,392,587.33,523.25,493.88,440];
// 成熟音效參數（2026-12-12 使用者回饋偏幼稚）：全低頻域、低通、噪聲包絡，無高頻玩具音。
export const SFX_PROFILE={maxToneFreq:990,lowpass:1500,swingBand:[950,280],hitThud:[115,52],critThud:[92,38],dieGroan:[175,48]} as const;

// 五副本主題 BGM（2026-12-12）：調式/音色/節奏/環境音各異，程序合成、低頻不幼稚。
export interface BgmProfile{chords:number[][];melody:number[];stepMs:number;padVol:number;pluckVol:number;filter:number;ambient:'birds'|'drip'|'bell'|'drum'|'drone'|'none';bassEvery:number}
export const BGM_PROFILES:Record<string,BgmProfile>={
 town:{chords:[[261.63,329.63,392],[246.94,293.66,392],[220,261.63,329.63],[174.61,220,261.63]],melody:TOWN_MELODY,stepMs:600,padVol:.07,pluckVol:.2,filter:720,ambient:'none',bassEvery:0},
 forest:{chords:[[261.63,329.63,392],[293.66,369.99,440],[220,261.63,329.63],[246.94,293.66,392]],melody:[523.25,659.25,587.33,783.99,659.25,587.33,523.25,440,493.88,587.33,659.25,587.33,523.25,0,440,0],stepMs:520,padVol:.06,pluckVol:.17,filter:900,ambient:'birds',bassEvery:2},
 mist:{chords:[[220,261.63,311.13],[207.65,246.94,311.13],[196,233.08,293.66],[174.61,220,261.63]],melody:[440,0,415.3,0,392,0,349.23,0,440,0,466.16,0,415.3,0,0,0],stepMs:720,padVol:.09,pluckVol:.13,filter:520,ambient:'drip',bassEvery:4},
 ruins:{chords:[[293.66,349.23,440],[261.63,329.63,392],[246.94,293.66,369.99],[220,261.63,329.63]],melody:[587.33,0,0,523.25,0,0,493.88,0,587.33,0,0,659.25,0,0,0,0],stepMs:680,padVol:.07,pluckVol:.15,filter:800,ambient:'bell',bassEvery:4},
 ember:{chords:[[196,246.94,293.66],[185,233.08,277.18],[174.61,220,261.63],[164.81,196,246.94]],melody:[392,392,0,466.16,392,0,349.23,392,311.13,311.13,0,392,349.23,0,0,0],stepMs:440,padVol:.08,pluckVol:.15,filter:600,ambient:'drum',bassEvery:1},
 abyss:{chords:[[164.81,196,233.08],[155.56,185,220],[146.83,174.61,220],[138.59,164.81,207.65]],melody:[329.63,0,311.13,0,0,349.23,0,0,329.63,0,0,277.18,0,0,0,0],stepMs:780,padVol:.1,pluckVol:.12,filter:420,ambient:'drone',bassEvery:4},
};
// 王戰 BGM（2026-12-12 使用者要求）：王出現音樂變快緊湊。
// 0=關卡主題、1=小王（節奏加快、鼓點加密）、2=大王（更緊湊高壓：低鼓心跳＋弦樂急促）。
// 各關主題音色（chords/melody/ambient）保留，只變速度與鼓點/伴奏密度。
export type BossIntensity=0|1|2;
export const BOSS_BGM:Record<BossIntensity,{stepScale:number;drumEvery:number;ostinato:boolean}> ={
 0:{stepScale:1,drumEvery:0,ostinato:false},
 1:{stepScale:.72,drumEvery:2,ostinato:false},
 2:{stepScale:.55,drumEvery:1,ostinato:true},
};
export function bossStepMs(prof:BgmProfile,intensity:BossIntensity){return Math.round(prof.stepMs*BOSS_BGM[intensity].stepScale);}
export function clampVolume(v:number){return Math.max(0,Math.min(1,Number.isFinite(v)?v:0));}
interface AudioSettings{sfx:number;music:number;muted:boolean;master:number;ambient:number;ui:number;bgMute:boolean}
function loadSettings():AudioSettings{try{const v=JSON.parse(localStorage.getItem('er-audio')??'null');if(v)return{sfx:clampVolume(v.sfx??.55),music:clampVolume(v.music??.22),muted:!!v.muted,master:clampVolume(v.master??1),ambient:clampVolume(v.ambient??.7),ui:clampVolume(v.ui??.6),bgMute:!!v.bgMute};}catch{}return{sfx:.55,music:.22,muted:false,master:1,ambient:.7,ui:.6,bgMute:false};}
export class AudioEngine{
 settings=loadSettings();
 private ctx?:AudioContext;private sfxGain?:GainNode;private musicGain?:GainNode;private masterGain?:GainNode;private ambientGain?:GainNode;private uiGain?:GainNode;
 private musicTimer?:ReturnType<typeof setInterval>;private step=0;private mode:string|null=null;private bossIntensity:BossIntensity=0;
 private lastPlay=new Map<string,number>();private delaySend?:GainNode;private nextNoteTime=0;private unlocked=false;
 unlock(){ // 手機自動播放限制：第一次使用者互動後才建立/恢復 AudioContext
  try{
   this.ctx??=new AudioContext();
   if(!this.masterGain){this.masterGain=this.ctx.createGain();
     // 限幅器：合成音疊加不爆音，手機喇叭不破音
     const comp=this.ctx.createDynamicsCompressor();
     comp.threshold.value=-14;comp.knee.value=18;comp.ratio.value=20;
     comp.attack.value=.003;comp.release.value=.25;
     this.masterGain.connect(comp);comp.connect(this.ctx.destination);}
   if(!this.sfxGain){this.sfxGain=this.ctx.createGain();this.sfxGain.connect(this.masterGain);}
   if(!this.musicGain){this.musicGain=this.ctx.createGain();this.musicGain.connect(this.masterGain);}
   if(!this.ambientGain){this.ambientGain=this.ctx.createGain();this.ambientGain.connect(this.masterGain);}
   if(!this.uiGain){this.uiGain=this.ctx.createGain();this.uiGain.connect(this.masterGain);}
   if(!this.unlocked){this.unlocked=true; // 只註冊一次：舊版每次 pointerdown 都加 listener，長時間累積造成卡頓破音
    document.addEventListener('visibilitychange',()=>{
     if(!this.ctx)return;
     if(document.hidden&&this.settings.bgMute)void this.ctx.suspend();
     else if(!document.hidden&&this.ctx.state==='suspended')void this.ctx.resume();
    });
    // 共用回授延遲 send（只建一組）：舊版每組和弦新建 feedback loop 且不釋放，
    // 節點無限累積 → 長時間播放 CPU 飆升、破音。
    const delay=this.ctx.createDelay(1);delay.delayTime.value=.34;
    const fb=this.ctx.createGain();fb.gain.value=.1;
    const wet=this.ctx.createGain();wet.gain.value=.1;
    this.delaySend=this.ctx.createGain();this.delaySend.gain.value=1;
    this.delaySend.connect(delay);delay.connect(fb);fb.connect(delay);
    delay.connect(wet);wet.connect(this.musicGain??this.masterGain);
   }
   this.applyVolumes();
   if(this.ctx.state==='suspended')void this.ctx.resume();
  }catch{}
 }
 private applyVolumes(){const m=this.settings.muted?0:this.settings.master;
  const set=(g:GainNode|undefined,v:number)=>{if(!g||!this.ctx)return;
   g.gain.cancelScheduledValues(this.ctx.currentTime);
   g.gain.setTargetAtTime(v,this.ctx.currentTime,.03);}; // 平滑趨近，避免直接改值 zipper 破音
  set(this.masterGain,m*.5);
  set(this.sfxGain,this.settings.sfx*.26);
  set(this.musicGain,this.settings.music*.24);
  set(this.ambientGain,this.settings.ambient*.26);
  set(this.uiGain,this.settings.ui*.3);}
 save(){try{localStorage.setItem('er-audio',JSON.stringify(this.settings));}catch{}this.applyVolumes();}
 setMuted(m:boolean){this.settings.muted=m;this.save();}
 private tone(freq:number,dur:number,type:OscillatorType,vol:number,when=0,slideTo?:number,bus?:GainNode){
  if(!this.ctx||!this.sfxGain||this.settings.muted)return;
  const t=this.ctx.currentTime+when;const o=this.ctx.createOscillator();const g=this.ctx.createGain();
  o.type=type==='square'||type==='sawtooth'?'triangle':type;o.frequency.setValueAtTime(freq,t);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(30,slideTo),t+dur);
  const f=this.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=SFX_PROFILE.lowpass;f.Q.value=.4;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol*.7,t+.012);
  g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(f);f.connect(g);g.connect(bus??this.sfxGain);o.onended=()=>{o.disconnect();f.disconnect();g.disconnect();};o.start(t);o.stop(t+dur+.02);
 }
 private noise(dur:number,vol:number,filterFreq:number,when=0,sweepTo?:number){
  if(!this.ctx||!this.sfxGain||this.settings.muted)return;
  const t=this.ctx.currentTime+when;const len=Math.max(1,this.ctx.sampleRate*dur);
  const buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate);const d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const src=this.ctx.createBufferSource();src.buffer=buf;
  const f=this.ctx.createBiquadFilter();
  if(sweepTo){ // 揮砍風聲：帶通掃頻由高而低
   f.type='bandpass';f.Q.value=1.1;
   f.frequency.setValueAtTime(filterFreq,t);
   f.frequency.exponentialRampToValueAtTime(Math.max(60,sweepTo),t+dur);
  }else{f.type='lowpass';f.frequency.value=Math.min(filterFreq,1200);f.Q.value=.5;}
  const g=this.ctx.createGain();
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(.03,dur*.3));
  g.gain.exponentialRampToValueAtTime(.001,t+dur);
  src.connect(f);f.connect(g);g.connect(this.sfxGain);src.onended=()=>{src.disconnect();f.disconnect();g.disconnect();};src.start(t);
 }
 play(name:SfxName){
  if(!this.ctx||this.settings.muted)return;
  const now=performance.now();if(now-(this.lastPlay.get(name)??0)<70)return;this.lastPlay.set(name,now);
  switch(name){
   case 'swing':this.noise(.18,.34,1800,0,320);this.tone(1568,.09,'triangle',.06,0,1046);break; // 金屬斬擊風聲+刃鳴
   case 'hit':this.noise(.07,.5,900);this.noise(.16,.34,260);this.tone(96,.2,'sine',.72,0,40);this.tone(1244,.07,'triangle',.1,0,830);break; // 低頻重擊+金屬撞擊瞬態
   case 'crit':this.noise(.1,.62,1100);this.noise(.26,.44,220);this.tone(84,.34,'sine',.85,0,34);this.tone(1866,.12,'triangle',.14,0,1244);this.tone(233,.2,'triangle',.24,0,98);break;
   case 'die':this.tone(SFX_PROFILE.dieGroan[0],.42,'triangle',.34,0,SFX_PROFILE.dieGroan[1]);this.noise(.3,.16,320);break;
   case 'chest':this.noise(.35,.18,420);[262,330,392].forEach((f,i)=>this.tone(f,.5,'triangle',.2,i*.07));break;
   case 'levelup':[262,330,392,523].forEach((f,i)=>this.tone(f,.55,'triangle',.24,i*.09));this.tone(131,.7,'sine',.3);break;
   case 'choose':this.tone(523,.18,'sine',.22);this.tone(659,.28,'sine',.2,.09);break;
   case 'click':this.tone(440,.07,'sine',.14,0,undefined,this.uiGain);break;
   case 'return':[392,330,262,330,392].forEach((f,i)=>this.tone(f,.45,'triangle',.22,i*.15));break;
   case 'hurt':this.noise(.14,.3,480);this.tone(147,.22,'sine',.4,0,73);break;
   case 'elf':[784,988,784].forEach((f,i)=>this.tone(f,.3,'sine',.14,i*.13));break;
   case 'boss':this.tone(55,.9,'sine',.6);this.tone(58,.9,'triangle',.4,.12);this.noise(.8,.22,180,.05);break;
   case 'cast':this.noise(.3,.16,900,0,340);this.tone(220,.32,'sine',.18,0,330);break;
   case 'arrow':this.noise(.14,.22,1400,0,500);break;
   case 'magic':this.tone(196,.4,'sine',.2,0,392);this.noise(.35,.1,700,0,240);break;
   case 'bite':this.noise(.09,.4,600);this.tone(98,.12,'sine',.45,0,55);break;
   case 'leap':this.noise(.2,.2,500,0,180);this.tone(82,.18,'sine',.35,0,49);break;
   case 'charge':this.noise(.4,.28,300,0,120);this.tone(65,.4,'triangle',.4,0,44);break;
  }
 }
 // 王戰強度切換：平滑 crossfade（音樂增益短暫壓低再回復）不爆音，節奏即時變快/回復。
 setBossIntensity(n:BossIntensity){
  if(this.bossIntensity===n)return;this.bossIntensity=n;
  if(!this.mode||this.mode==='town'||!this.musicTimer)return;
  if(this.ctx&&this.musicGain&&!this.settings.muted){
   const g=this.musicGain.gain,t=this.ctx.currentTime,target=this.settings.music*.3;
   g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);
   g.linearRampToValueAtTime(target*.35,t+.22);
   g.linearRampToValueAtTime(target,t+.75);
  }
  this.runMusic(false);
 }
 startMusic(mode:string){
  const key=BGM_PROFILES[mode]?mode:'forest';
  if(this.mode===key&&this.musicTimer)return;
  if(key==='town')this.bossIntensity=0;
  this.mode=key;this.step=0;
  this.runMusic();
 }
 private runMusic(immediate=true){
  const prof=BGM_PROFILES[this.mode??'forest']??BGM_PROFILES.forest;
  if(this.musicTimer)clearInterval(this.musicTimer);
  const chords=prof.chords;const melody=prof.melody;
  const pad=(freq:number,t:number,dur:number,vol:number)=>{
   if(!this.ctx||!this.musicGain)return;
   const f=this.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=prof.filter;f.Q.value=.3;
   const g=this.ctx.createGain();
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.35);
   g.gain.setValueAtTime(vol,t+dur*.7);g.gain.linearRampToValueAtTime(0,t+dur);
   f.connect(g);g.connect(this.ambientGain??this.musicGain);
   if(this.delaySend)g.connect(this.delaySend); // 共用延遲 send，不新建 feedback loop
   for(const det of[-4,4]){const o=this.ctx.createOscillator();o.type='triangle';
    o.frequency.value=freq;o.detune.value=det;o.connect(f);o.onended=()=>{o.disconnect();};o.start(t);o.stop(t+dur+.05);}
  };
  const pluck=(freq:number,t:number,vol:number)=>{
   if(!this.ctx||!this.musicGain)return;
   const o=this.ctx.createOscillator();o.type='sine';o.frequency.value=freq;
   const o2=this.ctx.createOscillator();o2.type='triangle';o2.frequency.value=freq*2;
   const f=this.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=1250;
   const g=this.ctx.createGain();const g2=this.ctx.createGain();g2.gain.value=.18;
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.02);
   g.gain.exponentialRampToValueAtTime(.001,t+1.1);
   o.connect(f);o2.connect(g2);g2.connect(f);f.connect(g);g.connect(this.musicGain);
   o.onended=()=>{o.disconnect();o2.disconnect();f.disconnect();g.disconnect();g2.disconnect();};o.start(t);o.stop(t+1.15);o2.start(t);o2.stop(t+1.15);
  };
  const tick=()=>{
   if(!this.ctx||!this.musicGain||this.settings.muted)return;
   // 前瞻排程：音符排在固定時間軸上，setInterval 抖動不造成間隔忽長忽短/破音；
   // 落後太多（分頁切換）直接跳到現在，不補播一串重疊音。
   const stepMs=bossStepMs(prof,this.bossIntensity);
   if(this.nextNoteTime<this.ctx.currentTime+.03)this.nextNoteTime=this.ctx.currentTime+.12;
   const t=this.nextNoteTime;this.nextNoteTime+=stepMs/1000;
   const intensity=this.bossIntensity;
   if(this.step%8===0){const chord=chords[(this.step/8)%chords.length];
    for(const f of chord)pad(f,t,stepMs*8/1000+.6,prof.padVol);
    pad(chord[0]/2,t,stepMs*8/1000+.6,prof.padVol+.01);}
   const freq=melody[this.step%melody.length];
   if(freq&&(intensity>0||this.step%2===0))pluck(freq/2,t,prof.pluckVol); // 王戰旋律密度加倍
   if(prof.bassEvery&&this.step%prof.bassEvery===1)pluck(chords[(this.step>>3)%chords.length][0]/2,t,.14);
   // 環境音：森林鳥鳴/沼澤水滴/遺跡鐘聲/火山低鼓/深淵 drone，低音量氛圍不搶戲。
   const amb=(f:number,dur:number,vol:number,slide?:number)=>{if(!this.ctx||!this.ambientGain)return;const o=this.ctx.createOscillator();o.type='sine';o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+dur);const g=this.ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(this.ambientGain);o.onended=()=>{o.disconnect();g.disconnect();};o.start(t);o.stop(t+dur+.05);};
   if(prof.ambient==='birds'&&this.step%16===6){amb(880,.18,.035,660);amb(990,.14,.025,740);}
   if(prof.ambient==='drip'&&this.step%8===4)amb(520,.22,.05,180);
   if(prof.ambient==='bell'&&this.step%16===0){amb(392,1.6,.06);amb(587,1.2,.03);}
   if(prof.ambient==='drum'&&this.step%2===0)amb(58,.28,.16,40);
   if(prof.ambient==='drone'&&this.step%16===0){amb(55,3.2,.09);amb(58.27,3.2,.06);}
   // 王戰鼓點：小王每 2 步低鼓、大王每步心跳低鼓（強弱交替）＋弦樂急促 ostinato。
   const boss=BOSS_BGM[intensity];
   if(boss.drumEvery&&this.step%boss.drumEvery===0)amb(intensity===2&&this.step%2?49:58,.3,intensity===2?.22:.16,36);
   if(boss.ostinato){const chord=chords[(this.step>>3)%chords.length];pluck(chord[this.step%chord.length],t,.07);}
   this.step++;
  };
  this.nextNoteTime=0;this.musicTimer=setInterval(tick,bossStepMs(prof,this.bossIntensity));if(immediate)tick();
 }
}
export const audio=new AudioEngine();
// 可見音量控制：右側 🔊 按鈕開面板（音效/音樂分開、靜音開關）。
export function mountAudioControls(){
 if(document.getElementById('audio-toggle'))return;
 const btn=document.createElement('button');btn.id='audio-toggle';btn.type='button';
 btn.textContent=audio.settings.muted?'🔇':'🔊';btn.setAttribute('aria-label','音量設定');
 btn.style.cssText='position:fixed;right:10px;bottom:228px;z-index:9;width:44px;height:44px;border-radius:50%;background:#16211cd9;border:1px solid #4a5f52;font-size:19px';
 const panel=document.createElement('div');panel.id='audio-panel';panel.hidden=true;
 panel.style.cssText='position:fixed;right:10px;bottom:280px;z-index:9;background:#182721f5;border:1px solid #c9a24a;border-radius:12px;padding:12px 14px;color:#fff;font-size:14px;display:grid;gap:8px';
 panel.style.display='none';panel.innerHTML='<label>音效 <input id="audio-sfx" type="range" min="0" max="100"></label><label>音樂 <input id="audio-music" type="range" min="0" max="100"></label><label><input id="audio-muted" type="checkbox"> 靜音</label>';
 document.body.append(btn,panel);
 const sfx=panel.querySelector<HTMLInputElement>('#audio-sfx')!;
 const music=panel.querySelector<HTMLInputElement>('#audio-music')!;
 const muted=panel.querySelector<HTMLInputElement>('#audio-muted')!;
 const sync=()=>{sfx.value=String(Math.round(audio.settings.sfx*100));music.value=String(Math.round(audio.settings.music*100));muted.checked=audio.settings.muted;btn.textContent=audio.settings.muted?'🔇':'🔊';};
 sync();
 btn.onclick=()=>{audio.unlock();panel.hidden=!panel.hidden;panel.style.display=panel.hidden?'none':'grid';audio.play('click');};
 sfx.oninput=()=>{audio.settings.sfx=clampVolume(Number(sfx.value)/100);audio.save();};
 music.oninput=()=>{audio.settings.music=clampVolume(Number(music.value)/100);audio.save();};
 muted.onchange=()=>{audio.setMuted(muted.checked);sync();};
 // 第一次點擊/按鍵啟動音訊（自動播放限制）
 const unlock=()=>audio.unlock();
 window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',unlock);
 document.addEventListener('click',e=>{if((e.target as HTMLElement).closest('button'))audio.play('click');});
}
