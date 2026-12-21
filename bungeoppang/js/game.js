(function(global){
'use strict';
const STORAGE_KEY = 'seogwang_bungeoppang_v1';
const audio=global.BungeoAudio;
const $=id=>document.getElementById(id);
// Artwork shared by the title and responsive backdrop.
const artwork=file=>'assets/'+file;
const stage=document.querySelector('main');
const sign=document.querySelector('.hero');
if(stage?.dataset?.portrait && sign?.dataset?.art){
  sign.src=artwork(sign.dataset.art);
  stage.style.setProperty('--portrait','url('+artwork(stage.dataset.portrait)+')');
}
const dom={toastLayer:$('toastLayer')};
const money=n=>Number(n).toLocaleString('ko-KR')+'원';
const names=['반죽','팥','슈크림','고구마','피자'];
const icons=['assets/tool-batter.png','assets/ing-redbean.png','assets/ing-custard.png','assets/ing-sweetpotato.png','assets/ing-pizza.png'];
const flavorKeys=['','redbean','custard','sweetpotato','pizza'];
const prices=[0,500,500,700,800];
const goods=[
 ['틀 확장 3×2',[8000]],['고구마',[6000]],['피자',[10000]],
 ['화력 강화',[4000,7500,12000]],['트레이 +2',[3500,7000]]
];
function getDayGoal(day) { return 6000 + (day - 1) * 2500; }
function daySeconds(day) { return Math.min(90, 60 + (day - 1) * 3); }
function defaultStore(){
  return { records: { tenDay: [], endless: [] }, winter:{cash:0,levels:[0,0,0,0,0],visits:[0,0,0,0,0],run:null,music:true,sound:true} };
}
function migratedWinter(old){
  const w={...defaultStore().winter};
  if(old&&old.settings){w.sound=old.settings.sfx!==false;w.music=old.settings.bgm!==false}
  const sv=old&&old.savedTenDay;
  if(sv&&sv.day>=1&&sv.day<=10){
    const u=sv.upgrades||{};
    w.cash=Number(sv.wallet)||0;
    w.levels=[u.mold>0?1:0,u.sweetpotato>0?1:0,u.pizza>0?1:0,Math.min(3,u.heat||0),Math.min(2,u.tray||0)];
    w.run={mode:'tenDay',day:sv.day,total:Number(sv.totalSales)||0,goal:getDayGoal(sv.day),sales:0,time:daySeconds(sv.day),hearts:3,combo:0,best:Number(sv.runMaxCombo)||0,fever:0,served:Number(sv.totalServed)||0,missed:0,perfect:0,tool:1,customers:[],tray:[],molds:Array.from({length:w.levels[0]?6:4},()=>({state:'empty',progress:0,flavor:0})),first:false,next:0.6};
  }
  return w;
}
let store=defaultStore(), writable=true, previous;
try{
  previous=localStorage.getItem(STORAGE_KEY);
  if(previous!==null){
    const old=JSON.parse(previous);
    if(!Array.isArray(old.records.tenDay)||!Array.isArray(old.records.endless))throw Error();
    const hasWinter=old.winter&&typeof old.winter==='object'&&Array.isArray(old.winter.levels);
    store={...store,...old,winter:hasWinter?{...store.winter,...old.winter}:migratedWinter(old)};
  }
}catch{writable=false}
const data=store.winter, levels=data.levels;
let run=data.run,screen='title',back='title',serial=0,elapsed=0;
function toast(message){
  while (dom.toastLayer.children.length >= 3) { dom.toastLayer.removeChild(dom.toastLayer.firstChild); }
  const el=document.createElement('div');
  if(message.startsWith('+'))el.className='reward';
  if(/완벽!|황금빛!/.test(message))el.className='spark';
  el.textContent=message;dom.toastLayer.append(el);
  setTimeout(()=>el.remove(),1700);
}
function save(){
  if(!writable)return;
  try{
    if(localStorage.getItem(STORAGE_KEY)!==previous)throw Error();
    if(previous && !localStorage.getItem(STORAGE_KEY+'.backup'))localStorage.setItem(STORAGE_KEY+'.backup',previous);
    const json=JSON.stringify(store);
    localStorage.setItem(STORAGE_KEY,json);previous=json;
  }catch{writable=false;toast('저장 중단 · 기존 데이터는 유지됩니다')}
}
const empty=()=>({state:'empty',progress:0,flavor:0});
const capacity=()=>8+levels[4]*2;
const unlocked=i=>i<3||levels[i-2]>0;
function spawn(){
  const person=Math.floor(Math.random()*5);
  const flavors=[1,2,3,4].filter(unlocked);
  const flavor=run.first?1:flavors[Math.floor(Math.random()*flavors.length)];
  const count=run.first?1:1+Math.floor(Math.random()*(run.day>4?3:2));
  const patience=Math.max(6.5,10.5-run.day*.35)+count*1.8;
  run.customers.push({id:++serial,person,flavor,count,regular:data.visits[person]>=2,patience,max:patience});
  run.first=false;
}
function start(mode,day=1,total=0){
  run={mode,day,total,goal:getDayGoal(day),sales:0,time:mode==='endless'?90:daySeconds(day),hearts:3,combo:0,best:0,fever:0,
    served:0,missed:0,perfect:0,tool:1,customers:[],tray:[],molds:Array.from({length:levels[0]?6:4},empty),first:day===1,next:3};
  if(mode==='tenDay')data.run=run;
  spawn();openScreen('play');save();
  toast('서울관광고 후문 앞 · 영업 시작!');
  toast('빈 틀 → 속 넣기 → 뒤집기 → 꺼내기');
}
function tapMold(i){
  if(screen!=='play')return;
  const m=run.molds[i];
  if(!m)return;
  switch(m.state){
    case 'empty':m.state='batter';audio.pour();break;
    case 'batter':
      if(!run.tool)return toast('속재료를 선택하세요');
      m.flavor=run.tool;m.state='filling';audio.fill();break;
    case 'filling':
      if(m.progress<40)return toast('40%부터 뒤집어요');
      m.state='flipped';audio.flip();break;
    case 'flipped':{
      if(m.progress<70)return toast('70%부터 꺼내요');
      if(run.tray.length>=capacity())return toast('트레이가 가득 찼어요');
      const perfect=m.progress>=82&&m.progress<=88;
      const golden=m.progress<=90;
      if(perfect)run.perfect++;
      run.tray.push({flavor:m.flavor,quality:1});
      toast(names[m.flavor]+' · '+(perfect?'완벽!':golden?'황금빛!':'완성'));
      run.molds[i]=empty();if(perfect)audio.perfect();else audio.collect();break;
    }
    case 'burnt':run.molds[i]=empty();audio.trash();break;
  }
  render();save();
}
function serveCustomer(id){
  if(screen!=='play')return;
  const c=run.customers.find(x=>x.id===Number(id));
  if(!c)return;
  const items=run.tray.filter(x=>x.flavor===c.flavor).slice(0,c.count);
  if(items.length<c.count){
    run.tool=c.flavor;render();return toast(names[c.flavor]+' '+(c.count-items.length)+'개 더 필요해요');
  }
  run.tray=run.tray.filter(x=>!items.includes(x));
  run.customers.splice(run.customers.indexOf(c),1);
  data.visits[c.person]++;run.served++;run.combo++;run.best=Math.max(run.best,run.combo);
  if(run.combo%5===0){run.fever=8;audio.fever()}
  const base=items.reduce((s,x)=>s+prices[x.flavor]*x.quality,0);
  const gain=Math.round(base*(1+Math.min(20,run.combo)*.05)*(run.fever>0?2:1))+(c.regular?300:0);
  run.sales+=gain;data.cash+=gain;
  audio.serve();if(run.combo>1)audio.combo();
  const el=$('guest'+c.id);
  if(el){
    el.classList.add('happy');
    for(const [index,symbol] of ['♥','₩','✦','₩','♥'].entries()){
      const particle=document.createElement('span');
      particle.className='tip';
      particle.setAttribute('aria-hidden','true');
      particle.style.setProperty('--drift',(index-2)*19+'px');
      particle.textContent=symbol;
      el.append(particle);
    }el.disabled=true;
    el.querySelector('strong').textContent='♥ +'+money(gain);
    setTimeout(()=>el.remove(),620);
  }
  toast('+'+money(gain)+' · '+run.combo+'콤보'+(c.regular?' · 팁 +300원 포함':''));
  run.next=Math.min(run.next,1.3);render();save();
}
function finishDayNow(){
  if(screen!=='play')return;
  run.won=run.sales>=run.goal;
  run.total+=run.sales;
  if(run.mode==='endless'||(run.won&&run.day===10)){
    store.records[run.mode].unshift({nickname:store.nickname||'서광사장님',sales:run.total,days:run.day,served:run.served,maxCombo:run.best,date:new Date().toLocaleDateString('ko-KR')});
    store.records[run.mode].sort((a,b)=>((b?.sales??b?.score??b?.total??0)-(a?.sales??a?.score??a?.total??0)));
    if(run.mode==='tenDay')data.run=null;
    openScreen('final');
  }else{run.closed=true;openScreen('summary')}
  if(run.won&&run.mode==='tenDay')audio.win();else audio.lose();
  save();
}
function tick(dt){
  if(screen!=='play'||!Number.isFinite(dt)||dt<=0)return;
  run.time+=run.mode==='endless'?dt:-dt;
  if(run.mode==='endless')run.day=1+Math.floor((run.time-90)/60);
  run.fever=Math.max(0,run.fever-dt);
  for(const m of run.molds){
    if(!['filling','flipped'].includes(m.state))continue;
    const old=m.progress;
    m.progress+=dt*(12+levels[3]*1.5);
    if(m.progress>=112){m.state='burnt';audio.burn()}
    else if(old<70&&m.progress>=70)audio.ready();
  }
  run.customers=run.customers.filter(c=>{
    c.patience-=dt;
    if(c.patience>0)return true;
    run.combo=0;run.missed++;audio.leave();
    if(run.mode==='endless')run.hearts=Math.max(0,run.hearts-1);
    return false;
  });
  if(run.time<=0||!run.hearts)return finishDayNow();
  run.next-=dt;
  if(run.next<=0&&run.customers.length<3){spawn();run.next=Math.max(1.6,5-run.day*.32)}
  render();elapsed+=dt;
  if(elapsed>=2){elapsed=0;save()}
}
function markup(el,html){
  if(el._markup!==html){el.innerHTML=html;el._markup=html}
}
function render(){
  audio.setCooking(run.molds.filter(m=>m.state==='filling'||m.state==='flipped').length,levels[3]);
  const endless=run.mode==='endless';
  $('day').textContent=endless?'♥'.repeat(run.hearts):run.day+'일차';
  $('timer').textContent=(endless?Math.floor(run.time-90):Math.ceil(run.time))+'초';
  $('timer').classList.toggle('urgent',!endless&&run.time<=10);
  $('goal').firstElementChild.textContent=money(run.sales)+(endless?'':' / '+money(run.goal));
  $('goal').lastElementChild.style.width=Math.min(100,100*run.sales/run.goal)+'%';
  $('combo').innerText=run.fever>0?'×2 🔥\n'+Math.ceil(run.fever)+'초':run.combo+'\n콤보';
  $('combo').classList.toggle('hot',run.combo>=5||run.fever>0);
  $('play').classList.toggle('fever',run.fever>0);
  $('play').classList.toggle('dusk',!endless&&run.time<daySeconds(run.day)*.55);
  $('play').classList.toggle('night',!endless&&run.time<daySeconds(run.day)*.25);
  for(const el of [...$('queue').children]){
    if(!el.disabled&&!run.customers.some(c=>'guest'+c.id===el.id))el.remove();
  }
  for(const c of run.customers){
    let el=$('guest'+c.id);
    if(!el){
      el=document.createElement('button');el.id='guest'+c.id;el.dataset.serve=c.id;el.classList.toggle('regular',!!c.regular);
      el.innerHTML=`<strong data-flavor="${flavorKeys[c.flavor]}">${c.regular?'♥ ':''}${names[c.flavor]} ×${c.count}</strong><u class="patience" aria-hidden="true"><i></i></u><img loading="lazy" src="assets/customer-${c.person+1}.png" alt="${['여학생','목도리 여성','남학생','직장인','어르신'][c.person]}">`;
      $('queue').append(el);
    }
    el.children[1].firstChild.style.width=100*c.patience/c.max+'%';
    el.children[1].firstChild.style.background=c.patience<5?'#ff5942':'#3fae4a';
    el.classList.toggle('available',run.tray.filter(x=>x.flavor===c.flavor).length>=c.count);
    el.classList.toggle('urgent',c.patience<5);
  }
  $('tray').className=run.tray.length>=capacity()?'full':'';
  markup($('tray'),`<b>보온 ${run.tray.length}/${capacity()}</b>`+run.tray.map(x=>`<span data-flavor="${flavorKeys[x.flavor]}">${names[x.flavor]}</span>`).join(''));
  const grid=$('molds');
  grid.className='mold-grid--'+(run.molds.length/2)+'x2';
  if(grid.children.length!==run.molds.length)grid.innerHTML=run.molds.map((_,i)=>`<button data-mold="${i}"></button>`).join('');
  run.molds.forEach((m,i)=>{
    const el=grid.children[i],p=m.progress;
    const label={empty:'반죽',batter:'속 넣기',filling:p>=40?'뒤집기':'굽는 중',flipped:p<70?'굽는 중':p>=82&&p<=88?'완벽!':p>90?'빨리 꺼내기':'꺼내기',burnt:'탐 · 버리기'}[m.state];
    const phase=m.state==='flipped'?'golden':m.state;
    el.className=phase+(p>90&&phase!=='burnt'?' danger':p>=70&&phase==='golden'?' ready':'');
    el.classList.toggle('perfect',phase==='golden'&&p>=82&&p<=88);
    el.dataset.flavor=phase==='filling'&&m.flavor?flavorKeys[m.flavor]:'';
    markup(el,`<b>${m.flavor&&phase!=='burnt'?names[m.flavor]+' · ':''}${label}</b><i></i><u></u><s class="zones" aria-hidden="true"><span>황금</span><span>완벽</span><span>탐</span></s><small></small>`);
    el.children[1].style.width=Math.min(100,p)*.84+'%';
    el.lastChild.textContent=p&&phase!=='burnt'?Math.floor(p)+'%':'';
  });
  markup($('tools'),names.map((name,i)=>`<button data-tool="${i}" style="background-image:url(${icons[i]})" aria-pressed="${run.tool===i}" ${unlocked(i)?'':'disabled'}>${unlocked(i)?'':'🔒'}${name}</button>`).join(''));
}
const btn=(action,label)=>`<button data-action="${action}">${label}</button>`;
function openScreen(name){
  if(name==='play'&&!run)return;
  screen=name;
  $('title').hidden=name!=='title';
  $('play').hidden=name!=='play';
  if(name!=='title'&&name!=='play')$('toastLayer').textContent='';
  $('panel').hidden=['title','play'].includes(name);
  $('continue').disabled=!data.run;
  $('finalLink').hidden=name!=='final';
  $('recordLink').hidden=name!=='records';
  if(name==='play'){audio.start();render();return}
  audio.stop();
  if(name==='title')return;
  let heading='',html='';
  const home=btn('title','타이틀로');
  switch(name){
    case 'confirm':heading='새로 시작할까요?';html='<p>현재 10일 도전 진행을 교체합니다.</p>'+btn('new','새 도전')+home;break;
    case 'pause':case 'settings':
      heading=name==='pause'?'잠시 쉬는 중':'설정';
      html=btn('sound','효과음 '+(data.sound?'켜짐':'꺼짐'))+btn('music','배경음 '+(data.music?'켜짐':'꺼짐'))+
        '<p>40%부터 뒤집고 70~90%에 꺼내세요. 82~88%는 완벽! 주문이 준비되면 손님을 눌러요.</p>'+
        (name==='pause'?btn('play','계속하기'):'')+(name==='pause'&&run.mode==='endless'?btn('end','무한 도전 종료'):home);break;
    case 'shop':
      heading='상점 · '+money(data.cash);
      const products=['assets/mold-empty.png',icons[3],icons[4],icons[0],'assets/tray-warmer.png'];
      html=goods.map(([label,costs],i)=>{
        const cost=costs[levels[i]];
        return `<button data-buy="${i}" ${!cost||cost>data.cash?'disabled':''}><img alt="" src="${products[i]}"><span>${label} ${costs.length>1?levels[i]+'/'+costs.length:''}</span><b>${cost?money(cost):'보유'}</b></button>`;
      }).join('')+btn(back,'돌아가기');break;
    case 'records':
      heading='내 기록';
      for(const key of ['tenDay','endless']){
        html+='<h3>'+(key==='tenDay'?'10일 도전':'무한 도전')+'</h3>';
        html+=[...store.records[key]].sort((a,b)=>((b?.sales??b?.score??b?.total??0)-(a?.sales??a?.score??a?.total??0))).slice(0,10).map((r,i)=>{
          const val=r?.sales??r?.score??r?.total??r;
          const sub=[r?.nickname,r?.days?r.days+'일차':null,r?.date].filter(Boolean).join(' · ');
          return `<p class="rank"><b>${i+1}</b> ${money(val)}${sub?'<br><small>'+sub+'</small>':''}</p>`;
        }).join('')||'<p>첫 기록을 기다려요</p>';
      }
      html+=home;break;
    case 'summary':case 'final':
      heading=run.mode==='endless'?'무한 도전 종료':run.day+'일차 '+(run.won?'성공!':'마감');
      html=`<p>하루 매출 ${money(run.sales)}<br>누적 매출 ${money(run.total)}<br>서빙 ${run.served}명 · 놓친 손님 ${run.missed}명<br>완벽 ${run.perfect}개 · 최고 ${run.best}콤보</p>`+
        (name==='summary'?btn('next',run.won?'다음 날':'같은 날 재도전')+btn('shop','상점'):btn('records','기록'))+home;break;
  }
  $('panel').querySelector('h2').textContent=heading;
  $('content').innerHTML=html;
  $('panel').dataset.screen=name;
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  audio.unlock();
  const {action,mold,tool,serve,buy}=button.dataset;
  if(mold!=null)return tapMold(+mold);
  if(serve!=null)return serveCustomer(serve);
  audio.click();
  if(tool!=null){run.tool=+tool;render();return}
  if(buy!=null){
    const cost=goods[buy][1][levels[buy]];
    if(!cost||cost>data.cash)return;
    data.cash-=cost;levels[buy]++;audio.buy();
    if(+buy===0&&data.run)data.run.molds.push(empty(),empty());
    save();openScreen('shop');return;
  }
  switch(action){
    case 'start':if(data.run)return openScreen('confirm');
    case 'new':return start('tenDay');
    case 'endless':return start('endless');
    case 'continue':
      run=data.run;serial=Math.max(serial,...run.customers.map(c=>c.id));
      return openScreen(run.closed?'summary':'play');
    case 'next':return start('tenDay',run.day+Number(run.won),run.total-(run.won?0:run.sales));
    case 'end':screen='play';return finishDayNow();
    case 'trash':if(run.tray.length){run.tray.shift();audio.trash();render();save()}return;
    case 'sound':case 'music':data[action]=!data[action];audio.configure(data);save();return openScreen(screen);
    case 'shop':if(screen!=='shop')back=screen;break;
    case 'title':case 'pause':save();break;
  }
  openScreen(action);
});
function pause(){
  if(screen==='play'){openScreen('pause');save()}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
global.addEventListener('pagehide',pause);
global.BUNGEO_APP = {
  getState:()=>JSON.parse(JSON.stringify({...run,screen,run,store})),
  tick,tapMold,serveCustomer,finishDayNow,openScreen
};
audio.configure(data);openScreen('title');
if(!writable)toast('기존 저장 보호 중 · 이번 플레이는 임시입니다');
let last=performance.now();
function frame(now){
  if(now-last>=32){tick(Math.min(.25,(now-last)/1000));last=now}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})(window);
