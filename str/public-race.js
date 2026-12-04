const PublicRace=(()=>{
 const api='https://seogwang-arcade-preview.rollers765.chatgpt.site/api/str6/';
 let race=null,voice=null,party=null;
 async function request(path,data){
  const res=await fetch(api+path,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined,credentials:'omit',signal:AbortSignal.timeout(7000)});
  if(!res.ok)throw new Error(String(res.status));return res.json();
 }
 function silence(){if(voice){voice.pause();voice=null;}if(party){cancelAnimationFrame(party.frame);party.canvas.remove();party=null;}}
 async function board(s){
  const list=document.getElementById('entries');list.replaceChildren();try{
   const {entries}=await request('board?course='+s.course);if(race!==s)return;
   list.replaceChildren(...Array.from({length:3},(_,i)=>{const node=document.createElement('li'),r=entries[i];node.textContent=r?r.nickname+' '+(r.ms/1000).toFixed(2)+'초 '+r.weather:'—';return node;}));
  }catch{if(race===s)list.textContent='순위 연결 대기';}
 }
 function speak(s,file){
  if(AudioFX.muted||s.time<s.nextVoice)return;
  if(voice)voice.pause();PitAudio.duck(1.8);voice=new Audio('sound/'+file+'.mp3');voice.volume=.32*volume;voice.play().catch(()=>{});s.nextVoice=s.time+5;
 }
 function celebrate(){
  if(!AudioFX.muted&&AudioFX.ctx){const a=AudioFX.ctx,t=a.currentTime;
   [523,659,784,1047].forEach((n,i)=>{const osc=a.createOscillator(),g=a.createGain();osc.frequency.value=n;g.gain.setValueAtTime(0,t);g.gain.setValueAtTime(.033,t+i*.11);g.gain.exponentialRampToValueAtTime(.001,t+i*.11+.23);osc.connect(g).connect(PitAudio.bus(a));osc.start(t+i*.11);osc.stop(t+i*.11+.24);});
   const buf=a.createBuffer(1,Math.floor(a.sampleRate*.80),a.sampleRate),samples=buf.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*.05*Math.exp(-((i/a.sampleRate)% .094)*72)*(1-i/samples.length);
   const src=a.createBufferSource();src.buffer=buf;src.connect(PitAudio.bus(a));src.start(t+.22);
  }
  if(ui.save.gentle||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const c=document.createElement('canvas');c.id='celebrate';c.width=innerWidth;c.height=innerHeight;document.body.append(c);const g=c.getContext('2d'),begin=performance.now();party={canvas:c,frame:0};
  function draw(time){if(!party)return;const u=(time-begin)/1000;g.clearRect(0,0,c.width,c.height);for(let i=0;i<90;i++){g.fillStyle=['#ffd66e','#ff897c','#9de1c7','#b6baff'][i%4];if(i<54)g.fillRect((i*97+Math.sin(u+i)*12)%c.width,(i*31+u*(75+i))%(c.height+90)-50,5,3);else{const k=i%12,burst=((u+i%3*.4)%1.4),angle=k*Math.PI/6;g.fillRect(c.width*(.16+(i%3)*.33)+Math.cos(angle)*burst*43,c.height*.25+Math.sin(angle)*burst*43+burst*burst*10,3,3);}}if(u<2.3)party.frame=requestAnimationFrame(draw);else{c.remove();party=null;}}
  party.frame=requestAnimationFrame(draw);
 }
 function start(g){
  silence();const form=document.getElementById('claim');form.hidden=true;form.reset();form.querySelector('[role=status]').textContent='';
  const s=race={course:g.track.id+"-v7",gid:g.id,step:0,time:0,nextVoice:4,stable:4,seenRank:4,since:0,lap:0,phrases:new Set(),done:false};board(s);
  let player;try{player=localStorage.getItem('str6-participant')||crypto.randomUUID();localStorage.setItem('str6-participant',player);}catch{player=crypto.randomUUID();}
  s.chain=request('start',{course:s.course,weather:g.track.weather,player}).then(r=>{s.token=r.token;}).catch(()=>{s.offline=true;});
 }
 function tick(g){const s=race;if(!s||s.done)return;const p=g.player;s.time=g.elapsed;
  const step=Math.min(12,Math.floor(p.d/g.track.length*4));
  while(s.step<step){const n=++s.step,ms=Math.round(p.clock*1000);s.chain=s.chain.then(async()=>{if(s.offline)return;
   const answer=await request('gate',{token:s.token,step:n,ms});if(answer.eligible)s.proof=answer.proof;
  }).catch(()=>{s.offline=true;});}
  const rank=g.rank();if(rank!==s.seenRank){s.seenRank=rank;s.since=g.elapsed;}
  if(g.elapsed-s.since>.9&&rank!==s.stable){if(rank<s.stable&&g.elapsed>5)speak(s,'pass-'+['a','b','c'][p.model.shape%3]);s.stable=rank;}
  if(p.laps.length>s.lap){s.lap=p.laps.length;const improved=s.lap===2&&p.laps[1]-p.laps[0]<p.laps[0],key=improved?'perfect':rank<=2?'good':'keep';if(s.lap<3&&!s.phrases.has(key)){speak(s,key);s.phrases.add(key);}}
 }
 async function finish(g,place){const s=race;if(!s||s.done)return;s.done=true;if(place===1)celebrate();
  await s.chain;if(race!==s||g.phase!=='done')return;const form=document.getElementById('claim');
  if(s.offline){document.getElementById('detail').append(' · 순위 연결 실패');return;}if(!s.proof)return;form.hidden=false;
  form.onsubmit=async e=>{e.preventDefault();const btn=form.querySelector('button');btn.disabled=true;try{const r=await request('submit',{token:s.token,proof:s.proof,nickname:form.querySelector('input').value});if(r.saved&&race===s){form.hidden=true;await board(s);}}catch{form.querySelector('[role=status]').textContent='별명 또는 현재 순위를 확인해 주세요.';}finally{btn.disabled=false;}};
 }
 return {start,tick,finish,silence};
})();
