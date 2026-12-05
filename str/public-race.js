const PublicRace=(()=>{
 const api='https://seogwang-arcade-preview.rollers765.chatgpt.site/api/str6/';
 let race=null,voice=null,party=null,voiceGeneration=0;
 const urls={greeting:'../asset-moa-village-2/greeting-eleven-v1.mp3',lead1:'sound/teacher-lead1.mp3',lead2:'sound/teacher-lead2.mp3',chase1:'sound/teacher-chase1.mp3',chase2:'sound/teacher-chase2.mp3',record:'sound/teacher-record.mp3'};
 const bank=new Map();
 function loadClip(key){
  const ctx=AudioFX.ctx;if(!ctx||!urls[key])return Promise.resolve(null);
  if(!bank.has(key))bank.set(key,fetch(urls[key]).then(res=>{if(!res.ok)throw Error(String(res.status));return res.arrayBuffer();}).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>{bank.delete(key);return null;}));
  return bank.get(key);
 }
 function preload(){Object.keys(urls).forEach(loadClip);}
 function stopVoice(){voiceGeneration++;PitAudio.clearSpeech();if(voice){try{voice.stop();}catch{}voice=null;}}
 async function request(path,data){
  const res=await fetch(api+path,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined,credentials:'omit',signal:AbortSignal.timeout(7000)});
  if(!res.ok)throw new Error(String(res.status));return res.json();
 }
 function silence(){stopVoice();if(party){cancelAnimationFrame(party.frame);party.canvas.remove();party=null;}}
 async function board(s){
  const list=document.getElementById('entries');list.replaceChildren();try{
   const {entries}=await request('board?course='+s.course);if(race!==s)return;
   list.replaceChildren(...Array.from({length:3},(_,i)=>{const node=document.createElement('li'),r=entries[i];node.textContent=r?r.nickname+' '+(r.ms/1000).toFixed(2)+'초 '+r.weather:'—';return node;}));
  }catch{if(race===s)list.textContent='순위 연결 대기';}
 }
 async function speak(s,file,priority=false){
  if(AudioFX.muted||document.hidden||(!priority&&s.time<s.nextVoice)||!AudioFX.ctx)return;
  s.nextVoice=s.time+5;stopVoice();const ticket=voiceGeneration;
  const buffer=await loadClip(file),ctx=AudioFX.ctx;
  if(!buffer||ticket!==voiceGeneration||race!==s||(!priority&&s.done)||AudioFX.muted||document.hidden)return;
  const node=ctx.createBufferSource(),gain=ctx.createGain();
  node.buffer=buffer;gain.gain.value=file==='record'?.80:file==='greeting'?.61:.64;
  node.connect(gain).connect(PitAudio.bus(ctx));voice=node;
  node.onended=()=>{node.disconnect();gain.disconnect();if(voice===node)voice=null;};
  s.nextVoice=Math.max(s.nextVoice,s.time+buffer.duration+.2);PitAudio.speech(buffer.duration+.12);node.start();
 }
 function celebrate(quiet=false){
  if(!AudioFX.muted&&AudioFX.ctx){const a=AudioFX.ctx,t=a.currentTime;
   [523,659,784,1047].forEach((n,i)=>{const osc=a.createOscillator(),g=a.createGain();osc.frequency.value=n;g.gain.setValueAtTime(0,t);g.gain.setValueAtTime(quiet?.009:.033,t+i*.11);g.gain.exponentialRampToValueAtTime(.001,t+i*.11+.23);osc.connect(g).connect(PitAudio.bus(a));osc.start(t+i*.11);osc.stop(t+i*.11+.24);});
   const buf=a.createBuffer(1,Math.floor(a.sampleRate*.80),a.sampleRate),samples=buf.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(quiet?.009:.05)*Math.exp(-((i/a.sampleRate)% .094)*72)*(1-i/samples.length);
   const src=a.createBufferSource();src.buffer=buf;src.connect(PitAudio.bus(a));src.start(t+.22);
  }
  if(ui.save.gentle||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const c=document.createElement('canvas');c.id='celebrate';c.width=innerWidth;c.height=innerHeight;document.body.append(c);const g=c.getContext('2d'),begin=performance.now();party={canvas:c,frame:0};
  function draw(time){if(!party)return;const u=(time-begin)/1000;g.clearRect(0,0,c.width,c.height);for(let i=0;i<90;i++){g.fillStyle=['#ffd66e','#ff897c','#9de1c7','#b6baff'][i%4];if(i<54)g.fillRect((i*97+Math.sin(u+i)*12)%c.width,(i*31+u*(75+i))%(c.height+90)-50,5,3);else{const k=i%12,burst=((u+i%3*.4)%1.4),angle=k*Math.PI/6;g.fillRect(c.width*(.16+(i%3)*.33)+Math.cos(angle)*burst*43,c.height*.25+Math.sin(angle)*burst*43+burst*burst*10,3,3);}}if(u<2.3)party.frame=requestAnimationFrame(draw);else{c.remove();party=null;}}
  party.frame=requestAnimationFrame(draw);
 }
 function start(g){
  silence();const form=document.getElementById('claim');document.getElementById('claimStatus').hidden=true;form.hidden=true;form.reset();form.querySelector('[role=status]').textContent='';
  const s=race={course:g.track.id+"-v8c",gid:g.id,step:0,time:0,nextVoice:4,stable:g.rank(),seenRank:g.rank(),since:0,leadLine:0,chaseLine:0,nextCheer:9,done:false};board(s);
  let player;try{player=localStorage.getItem('str6-participant')||crypto.randomUUID();localStorage.setItem('str6-participant',player);}catch{player=crypto.randomUUID();}
  s.chain=request('start',{course:s.course,weather:g.track.weather,player}).then(r=>{s.token=r.token;}).catch(()=>{s.offline=true;});
 }
 function tick(g){const s=race;if(!s||s.gid!==g.id||s.done)return;const p=g.player;s.time=g.elapsed;
  const step=Math.min(12,Math.max(p.laps.length*4,Math.floor(p.d/g.track.length*4)));
  while(s.step<step){const n=++s.step,ms=Math.round((n%4===0?(p.laps[n/4-1]??p.clock):p.clock)*1000);s.chain=s.chain.then(async()=>{if(s.offline)return;
   const answer=await request('gate',{token:s.token,step:n,ms});if(answer.eligible)s.proof=answer.proof;
  }).catch(()=>{s.offline=true;});}
  const rank=g.rank();if(rank!==s.seenRank){s.seenRank=rank;s.since=g.elapsed;}
  if(g.elapsed-s.since>.9&&rank!==s.stable){if(rank<s.stable&&g.elapsed>5)speak(s,'greeting');s.stable=rank;}
  if(!AudioFX.muted&&!document.hidden&&g.elapsed>=s.nextCheer&&s.time>=s.nextVoice&&g.elapsed-s.since>.9){
   const line=rank===1?'lead'+(1+s.leadLine++%2):'chase'+(1+s.chaseLine++%2);
   s.nextCheer=g.elapsed+12;speak(s,line);
  }
 }
 async function finish(g,place,improved){
  const s=race;if(!s||s.done)return;s.done=true;stopVoice();
  if(improved)speak(s,'record',true);
  if(place===1)celebrate(Boolean(improved&&!AudioFX.muted));
  const status=document.getElementById('claimStatus');status.hidden=false;status.textContent='이 코스의 공개 기록을 확인하고 있어요…';
  await s.chain;if(race!==s||g.phase!=='done')return;const form=document.getElementById('claim');
  if(s.offline||!s.proof){status.textContent='개인 기록은 남았지만 이번 주행을 공개 순위에 등록하지 못했어요. 연결을 확인하고 다시 도전해 주세요.';return;}
  status.hidden=true;form.hidden=false;form.querySelector('p').textContent=g.track.name+' 기록을 공개 순위에 올리려면 별명을 입력하세요. 실명·학번은 쓰지 마세요.';
  form.onsubmit=async e=>{e.preventDefault();const btn=form.querySelector('button');btn.disabled=true;try{const r=await request('submit',{token:s.token,proof:s.proof,nickname:form.querySelector('input').value});if(race===s&&(r.saved||r.kept)){form.hidden=true;document.getElementById('detail').append(r.saved?' · 공개 순위에 등록했어요':' · 기존 공개 최고기록을 유지했어요');await Promise.all([board(s),PitMenu.board(ui)]);}}catch{form.querySelector('[role=status]').textContent='별명을 확인하거나 잠시 뒤 다시 등록해 주세요.';}finally{btn.disabled=false;}};
 }
 return {start,tick,finish,silence,preload};
})();
