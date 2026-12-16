// Original four-bar score and procedural tire noise. The mix uses the same
// user-activated context as the engine; the scheduler owns no game timing.
const PitAudio={
 mode:'off',beat:0,duckUntil:0,active:new Set(),lastSlip:-1,sliding:false,
 bus(a){if(!this.master){this.master=a.createGain();const limiter=a.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=4;limiter.ratio.value=12;this.master.connect(limiter).connect(a.destination);this.limiter=limiter;}return this.master;},
 duck(seconds){this.duckUntil=Math.max(this.duckUntil,performance.now()+seconds*1000);},speechActive(){return performance.now()<(this.speechUntil||0);},speech(seconds){this.speechUntil=performance.now()+seconds*1000;this.duck(seconds);},clearSpeech(){this.speechUntil=0;},
 stop(){clearInterval(this.timer);this.timer=null;this.mode='off';for(const node of this.active){try{node.stop();}catch{}}this.active.clear();this.sliding=false;this.slipSince=0;if(this.squealGain){this.squealGain.gain.cancelScheduledValues(0);this.squealGain.gain.value=0;}if(this.surfaceGain)this.surfaceGain.gain.setTargetAtTime(0,AudioFX.ctx?.currentTime||0,.05);},
 // RaceBgm owns race music; this sequencer stays on garage and countdown cues.
 play(mode,track){this.stop();if(mode==='race'||AudioFX.muted||document.hidden||!AudioFX.ctx)return;this.mode=mode;this.beat=0;const race=mode==='race';
  const mixTheme=!race?'pit':track?.weather==='눈'||track?.night||track?.id==='pass'?'carol':track?.id==='hill'?'hill':'yard';
  const step=30000/({pit:76,yard:112,hill:124,carol:118}[mixTheme]);
  // Four original electric-piano voicings. A bar has eight eighth notes.
  const chords=({pit:[[53,57,60,64],[50,53,57,60],[46,53,57,62],[48,55,58,62]],yard:[[55,59,62,66],[52,55,59,62],[48,52,55,59],[50,54,57,60]],hill:[[45,52,57,60],[48,55,60,64],[43,50,55,59],[53,60,65,69]],carol:[[60,64,67,72],[60,64,67,72],[65,69,72,77],[55,59,62,67]]})[mixTheme];
  const leads={yard:[74,0,71,0,69,71,67,0,71,0,67,64,0,67,69,0,67,0,64,0,62,64,67,0,69,0,72,0,74,72,69,0],hill:[69,0,69,72,0,76,74,72,67,72,0,76,79,0,76,72,67,0,71,74,0,79,74,71,69,0,72,77,0,76,72,67],carol:[76,0,76,0,76,0,0,0,76,0,76,0,76,0,0,0,76,0,79,0,72,0,74,0,76,0,0,0,0,0,0,0,77,0,77,0,77,0,77,0,77,0,76,0,76,76,76,0,76,0,74,0,74,0,76,0,74,0,0,0,79,0,0,0]};
  const carolRoots=[60,60,60,60,65,60,55,55];
  const pulse=()=>{
   if(document.hidden||AudioFX.muted){this.stop();return;}
   const a=AudioFX.ctx,i=this.beat++,slot=i%8,bar=Math.floor(i/8),chord=mixTheme==='carol'?chords[({60:0,65:2,55:3})[carolRoots[bar%8]]]:chords[bar%4];
   const t=a.currentTime+(slot%2?.029:0),duck=this.speechActive()?.28:performance.now()<this.duckUntil?.68:1,mix=mode==='race'?2.4:mode==='pit'?3.5:2.4;
   const hz=m=>440*2**((m-69)/12);
   const voice=(osc,gain,duration,attack=.014)=>{
    const env=a.createGain();env.gain.setValueAtTime(.00001,t);env.gain.exponentialRampToValueAtTime(gain*duck*mix,t+attack);env.gain.exponentialRampToValueAtTime(.00001,t+duration);
    osc.connect(env).connect(this.bus(a));this.active.add(osc);osc.start(t);osc.stop(t+duration+.01);
    osc.onended=()=>{this.active.delete(osc);osc.disconnect();env.disconnect();};
   };
   const tone=(freq,gain,length,type='sine')=>{const o=a.createOscillator();o.type=type;o.frequency.value=freq;voice(o,gain,length);};
   if(mode==='count'){
    if(i===0||i===4)tone(hz(53),.006,.64);
    if(i>=5){const pickup=a.createOscillator();pickup.frequency.setValueAtTime(100+4*i,t);pickup.frequency.exponentialRampToValueAtTime(58,t+.07);voice(pickup,.006+Math.min(i-5,3)*.0015,.12,.006);}
    return;
   }
   if(slot===0||slot===5){for(const midi of chord){tone(hz(midi),.0038,slot===0?1.34:.72);tone(hz(midi)*2.004,.0016,.24,'triangle');}}
   if(!race&&(slot===2||slot===6))tone(hz(chord[slot===2?2:3]+12),.0035,.36,'triangle');
   if(race){
    const line=leads[mixTheme],note=line[i%line.length];if(note){
     tone(hz(note),.010,mixTheme==='carol'?.41:.25,mixTheme==='hill'?'triangle':'sine');
     if(mixTheme==='carol')tone(hz(note)*2.01,.0037,.17,'triangle');
     if(mixTheme==='yard')tone(hz(note)*1.5,.0015,.18,'triangle');
    }
   }
   if(slot===0||(race&&(slot===4||slot===7)))tone(hz(chord[0]-12+(slot===7?7:0)),.012,.49);
   if(slot===0||(race&&(mixTheme==='hill'?slot%2===0:slot===5))){const kick=a.createOscillator();kick.frequency.setValueAtTime(98,t);kick.frequency.exponentialRampToValueAtTime(44,t+.13);voice(kick,.013,.19,.005);}
   if(slot===4||(race&&(slot===2||(mixTheme==='hill'&&slot===6)))){
    if(!this.brush){const buf=a.createBuffer(1,Math.ceil(a.sampleRate*.16),a.sampleRate),data=buf.getChannelData(0);let smooth=0;for(let j=0;j<data.length;j++){smooth=.84*smooth+.16*(Math.random()*2-1);data[j]=smooth;}this.brush=buf;}
    const brush=a.createBufferSource();brush.buffer=this.brush;voice(brush,.012,.14,.007);
   }
  };
  pulse();this.timer=setInterval(pulse,step);
 },
 slip(car,track,on){const a=AudioFX.ctx;if(!a)return;const sideways=Math.abs(car.vx*Math.cos(car.yaw)-car.vz*Math.sin(car.yaw));
  const yes=on&&!AudioFX.muted&&car.speed>3&&Math.abs(car.steer)>.16&&sideways>(this.sliding?.80:1.45);
  if(!this.squeal){const b=a.createBuffer(1,a.sampleRate,a.sampleRate),v=b.getChannelData(0);for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1;const src=a.createBufferSource(),filter=a.createBiquadFilter();src.buffer=b;src.loop=true;filter.type='bandpass';filter.Q.value=7;this.filter=filter;this.squealGain=a.createGain();this.squealGain.gain.value=0;src.connect(filter).connect(this.squealGain).connect(this.bus(a));src.start();this.squeal=src;}
  if(yes&&!this.sliding&&a.currentTime-this.lastSlip>.20){this.sliding=true;this.lastSlip=a.currentTime;this.slipSince=a.currentTime;}
  if(!yes){this.sliding=false;this.slipSince=0;}
  const held=this.sliding?a.currentTime-(this.slipSince||a.currentTime):0; // 드리프트 유지 시간만큼 스퀼 램프
  this.filter.frequency.setTargetAtTime((track.weather==='눈'?1130:track.weather==='비'?1560:2200)+Math.min(700,sideways*70+held*160),a.currentTime,.06);
  this.squealGain.gain.setTargetAtTime(this.sliding?Math.min(.042,.014+sideways*.004+held*.011):0,a.currentTime,.07);
 },
 // 눈/비 노면 소음 레이어 — 속도 비례, 비는 밝게·눈은 먹먹하게
 surface(car,track,on){const a=AudioFX.ctx;if(!a)return;
  if(!this.surfaceSrc){const b=a.createBuffer(1,a.sampleRate,a.sampleRate),v=b.getChannelData(0);let sm=0;for(let i=0;i<v.length;i++){sm=.82*sm+.18*(Math.random()*2-1);v[i]=sm;}
   const src=a.createBufferSource(),f=a.createBiquadFilter();src.buffer=b;src.loop=true;f.type='lowpass';this.surfaceFilter=f;this.surfaceGain=a.createGain();this.surfaceGain.gain.value=0;
   src.connect(f).connect(this.surfaceGain).connect(this.bus(a));src.start();this.surfaceSrc=src;}
  const wet=track?.weather==='비',snow=track?.weather==='눈';
  this.surfaceFilter.frequency.setTargetAtTime(wet?2400:snow?620:1100,a.currentTime,.2);
  this.surfaceGain.gain.setTargetAtTime(on&&!AudioFX.muted&&(wet||snow)?Math.min(.03,Math.abs(car.speed)*.0011)*(wet?1:.7):0,a.currentTime,.15);
 }
};
const medalTargets=[[18,20,24],[23,25,29],[25,28,32]];
function lapDelta(lap,best){return best?(lap<best?'−':'+')+Math.abs(lap-best).toFixed(2)+'초':'첫 기록';}
const PitShop={
 open(ui){
  this.index=Math.max(0,garageOrder.indexOf(ui.car));this.ui=ui;const rail=$('pitCarRail');
  if(!this.bound){
   this.bound=true;
   const move=step=>this.select(clamp(this.index+step,0,garageOrder.length-1));
   $('pitPrev').onclick=()=>move(-1);$('pitNext').onclick=()=>move(1);
   rail.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowRight'?1:-1);rail.children[this.index]?.focus({preventScroll:true});}});
   let drag=null;
   rail.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:rail.scrollLeft};});
   rail.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.active&&Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){drag=null;return;}
    if(!drag.active&&Math.abs(dx)>12){drag.active=true;rail.setPointerCapture?.(e.pointerId);rail.classList.add('is-dragging');}
    if(drag.active){e.preventDefault();rail.scrollLeft=drag.left-dx;}
   });
   const finish=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,active=drag.active;drag=null;rail.classList.remove('is-dragging');
    if(active){this.preventClick=performance.now()+250;if(e.type==='pointerup'&&Math.abs(dx)>28)move(dx<0?1:-1);else this.center('instant');}
   };
   rail.addEventListener('pointerup',finish);rail.addEventListener('pointercancel',finish);
   rail.addEventListener('click',e=>{if(performance.now()<(this.preventClick||0)){e.preventDefault();e.stopImmediatePropagation();}},true);
  }
  this.sync(ui);this.center('instant');
 },
 center(behavior='smooth'){
  const rail=$('pitCarRail'),card=rail.children[this.index];if(!card)return;
  const a=rail.getBoundingClientRect(),b=card.getBoundingClientRect();
  rail.scrollTo({left:rail.scrollLeft+b.left-a.left-(a.width-b.width)/2,behavior});
 },
 select(i){
  const ui=this.ui,idx=garageOrder[i],model=cars[idx];if(!model)return;
  this.index=i;
  if(ui.save.owned.includes(model.id)&&!(ui.mode==='커리어'&&CareerCup.setup(ui.save))&&ui.car!==idx){ui.car=idx;ui.refresh();}
  else this.sync(ui);
  this.center(matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth');
 },
 sync(ui){
  const save=ui.save,rail=$('pitCarRail'),node=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  if(!rail.children.length){
   garageOrder.forEach((idx,i)=>{
    const m=cars[idx],card=node('button',null,'pitCar'),badge=node('i'),img=node('img');
    card.type='button';img.alt='';img.loading='lazy';img.draggable=false;img.src='cars/'+idx+'-0.png?v=clear26';img.onerror=()=>{img.hidden=true;};
    card.append(badge,img,node('strong',m.name),node('span',m.trait));card.onclick=()=>this.select(i);rail.append(card);
   });
  }
  garageOrder.forEach((idx,i)=>{
   const m=cars[idx],owned=save.owned.includes(m.id),card=rail.children[i];
   card.setAttribute('aria-pressed',String(i===this.index));
   card.firstElementChild.textContent=owned?(ui.car===idx?'출전 차량':'보유'):(m.cost+' 캐시');
   card.lastElementChild.textContent=Math.round(topSpeed(m,carUp(save,m.id))*3.6)+' km/h · 니트로 '+Math.round(boostTopSpeed(m,carUp(save,m.id))*3.6)+' km/h · '+m.trait;
  });
  const idx=garageOrder[this.index],m=cars[idx],owned=save.owned.includes(m.id),up=carUp(save,m.id);
  const fixed=ui.mode==='커리어'&&CareerCup.setup(save);
  $('pitUpCar').textContent=m.name+(owned?' · 최고 '+Math.round(topSpeed(m,up)*3.6)+' km/h · 니트로 '+Math.round(boostTopSpeed(m,up)*3.6)+' km/h':' · 구입 후 업그레이드 가능')+(fixed&&owned?' · 이번 커리어의 차량·성능은 시즌 시작 설정 유지':'');
  $('pitPrev').disabled=this.index===0;$('pitNext').disabled=this.index===garageOrder.length-1;
  $('pitShopCash').textContent='보유 '+save.cash.toLocaleString()+' 캐시';
  const purchase=$('pitBuy');purchase.disabled=owned||save.cash<m.cost;
  purchase.textContent=owned?'보유 중':save.cash<m.cost?'캐시 부족 · '+m.cost:m.cost+' 캐시로 구매';
  purchase.onclick=()=>ui.change(v=>{
   if(v.owned.includes(m.id)||v.cash<m.cost)return;
   v.cash-=m.cost;v.owned.push(m.id);v.carUpgrades[m.id]=[0,0,0];
   if(!(ui.mode==='커리어'&&CareerCup.setup(v)))ui.car=idx;
  });
  const stock=$('stock');stock.replaceChildren(...upgradeSpec.map((part,index)=>{
   const current=up[index],price=70+current*45,row=node('article',null,'pitPart');
   const b=node('button',!owned?'잠김':current===3?'완료':save.cash<price?'캐시 부족 · '+price:'+1 · '+price+' 캐시');b.type='button';b.disabled=!owned||current===3||save.cash<price;
   b.setAttribute('aria-label',part.name+' '+b.textContent);
   b.onclick=()=>ui.change(v=>{
    if(!v.owned.includes(m.id)||v.cash<price||current>=3||carUp(v,m.id)[index]!==current)return;
    v.cash-=price;v.carUpgrades[m.id][index]++;
   });
   row.append(node('strong',part.name),node('span','Lv. '+current+' / 3','pitLevel'),node('span',part.effect),b);
   return row;
  }));
 }
};

const PitMenu={
 key:'',boardSeq:0,
 refresh(ui){
  const course=ui.course;
  const host=document.getElementById('trackCards');if(!host.children.length){routes.forEach((r,i)=>{const b=document.createElement('button'),cv=document.createElement('canvas'),label=document.createElement('strong');cv.width=120;cv.height=44;const g=cv.getContext('2d'),t=new Track(r);g.strokeStyle=['#78e0bc','#ffcb85','#b6b8ff'][i];g.lineWidth=3;g.beginPath();for(const [n,p] of t.path.entries()){const x=60+(p.x-t.mapCenter[0])*t.mapScale*.52,y=22+(p.z-t.mapCenter[1])*t.mapScale*.52;n?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();label.textContent=r.level+' · '+r.name;b.append(cv,label);b.onclick=()=>{if(ui.mode==='커리어')return;ui.course=i;ui.refresh();};host.append(b);});}
  Array.from(host.children).forEach((b,i)=>{b.setAttribute('aria-pressed',i===course);b.disabled=ui.mode==='커리어'&&i!==course;});
  document.getElementById('medals').textContent=['골드','실버','브론즈'].map((m,i)=>m+' '+medalTargets[course][i]+'초').join('  ·  ');
  document.getElementById('legacy').textContent='이전 버전 최고 기록 · '+[7,6].map(v=>'v'+v+' '+(ui.save.bests[routes[course].id+'-campus'+v]?.toFixed(2)||'—')).join(' · ');
  document.getElementById('cameraMode').value=cameraMode;
  if(this.key!==routes[course].id){this.key=routes[course].id;this.board(ui);}
 },
 async board(ui,page=1){
  const seq=++this.boardSeq,course=routes[ui.course],suffix=$('oldBoard').value,host=$('pitRanks'),status=$('pitRankStatus'),pages=$('pitRankPages'),podium=$('pitPodium'),more=$('pitMore');
  host.replaceChildren();if(page===1){podium.replaceChildren();}more.hidden=true;status.textContent=course.name+' · 조회 중…';pages.hidden=true;
  const key=course.id+suffix;
  if(this.rankKey!==key){this.rankKey=key;this.rankSeen=new Set();this.rankPages=new Map();this.rankLast=0;}
  const render=(entries,hasMore,listStart)=>{
   const row=(e,prefix='')=>{const li=document.createElement('li');if(e)PublicRace.rankText(li,prefix,e,' · '+e.weather);else li.textContent=prefix+'아직 기록 없음';return li;};
   status.textContent=course.name+' · '+(entries.length||page>1?'공개 최고 랩타임 · 같은 별명은 최고 기록만 표시해요':'아직 공개 기록이 없어요.');
   if(page===1){podium.replaceChildren(...['🥇 ','🥈 ','🥉 '].map((label,i)=>row(entries[i],label)));}
   host.start=listStart;
   host.replaceChildren(...(page===1?entries.slice(3):entries).map(e=>row(e)));
   more.hidden=!host.children.length;pages.hidden=page===1&&!hasMore&&!this.rankPages.has(2);
   $('pitRankPrev').disabled=page===1;$('pitRankNext').disabled=!hasMore&&!this.rankPages.has(page+1);
   $('pitRankPage').textContent=page+'쪽';
   $('pitRankPrev').onclick=()=>this.board(ui,page-1);$('pitRankNext').onclick=()=>this.board(ui,page+1);
  };
  if(this.rankPages.has(page)&&(page!==1||this.rankLast>1)){
   const cached=this.rankPages.get(page);this.rankLast=page;render(cached.entries,cached.hasMore,cached.listStart);return;
  }
  try{
   const data=await PublicRace.request('board?view=all&page='+page+'&course='+course.id+suffix);
   if(seq!==this.boardSeq)return;
   if(page===1){this.rankSeen=new Set();this.rankPages=new Map();}
   const entries=data.entries.filter(e=>{const n=e?.nickname;if(!n||this.rankSeen.has(n))return false;this.rankSeen.add(n);return true;});
   let listStart=4;if(page>1){listStart=1;for(const [p,c] of this.rankPages)if(p<page)listStart+=c.entries.length;}
   this.rankPages.set(page,{entries,hasMore:!!data.hasMore,listStart});this.rankLast=page;
   render(entries,!!data.hasMore,listStart);
  }catch{if(seq===this.boardSeq)status.textContent='공개 순위를 불러오지 못했어요. 다시 불러오기 버튼을 눌러 주세요.';}
 }
};

class PitStudio {
 constructor(){const T=THREE;this.renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});try{this.renderer.setSize(480,284);this.renderer.setClearColor(0,0);
  const w=this.world=Object.create(QuarterWorld.prototype);Object.assign(w,{scene:new T.Scene(),cache:new Map(),textures:[],track:{night:false}});w.makeShapes();this.models=new Map();this.angle=0;
  w.scene.add(new T.HemisphereLight(0xfff9e4,0x697d90,1.50));const key=new T.DirectionalLight(0xffe8bd,2.25),rim=new T.DirectionalLight(0xaee9ff,1.35);key.position.set(-4,8,5);rim.position.set(3,4,-3);w.scene.add(key,rim);
  this.camera=new T.PerspectiveCamera(28,480/284,.1,30);this.camera.position.set(-3.6,2.65,4.65);this.camera.lookAt(0,.66,0);
  }catch(error){if(this.world)try{this.dispose();}catch{}else{this.renderer.dispose();this.renderer.forceContextLoss?.();}throw error;}
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  const geometry=new Set(),materials=new Set(),textures=new Set(this.world.textures);
  this.world.scene.traverse(obj=>{if(obj.geometry)geometry.add(obj.geometry);for(const m of (Array.isArray(obj.material)?obj.material:[obj.material]))if(m)materials.add(m);});
  for(const x of ['boxGeo','plain','ball','cone','gable'])if(this.world[x]?.isBufferGeometry)geometry.add(this.world[x]);
  for(const m of this.world.cache.values())if(m?.isMaterial)materials.add(m);
  geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
  this.models.clear();this.world.scene.clear();this.renderer.dispose();this.renderer.forceContextLoss?.();this.renderer.domElement.remove();
 }
 draw(ctx,car,team){const key=car.id+team[0];if(this.current)this.current.visible=false;
  if(!this.models.has(key))this.models.set(key,this.world.car({model:car,team,visualShape:car.shape},1).root);
  this.current=this.models.get(key);this.current.visible=true;this.current.rotation.y=this.angle;if(this.renderer.getContext().isContextLost())throw Error('Preview WebGL lost');this.renderer.render(this.world.scene,this.camera);ctx.clearRect(0,0,800,520);ctx.drawImage(this.renderer.domElement,180,155,440,300);
 }
}
