// Original four-bar score and procedural tire noise. The mix uses the same
// user-activated context as the engine; the scheduler owns no game timing.
const PitAudio={
 mode:'off',beat:0,duckUntil:0,active:new Set(),lastSlip:-1,sliding:false,
 bus(a){if(!this.master){this.master=a.createGain();const limiter=a.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=4;limiter.ratio.value=12;this.master.connect(limiter).connect(a.destination);this.limiter=limiter;}return this.master;},
 duck(seconds){this.duckUntil=performance.now()+seconds*1000;},
 stop(){clearInterval(this.timer);this.timer=null;this.mode='off';for(const node of this.active){try{node.stop();}catch{}}this.active.clear();this.sliding=false;if(this.squealGain){this.squealGain.gain.cancelScheduledValues(0);this.squealGain.gain.value=0;}},
 play(mode){this.stop();if(AudioFX.muted||document.hidden||!AudioFX.ctx)return;this.mode=mode;this.beat=0;const step=mode==='pit'?235:163;
  const pulse=()=>{if(document.hidden||AudioFX.muted){this.stop();return;}const a=AudioFX.ctx,t=a.currentTime,i=this.beat++,ch=[0,5,3,7][(i>>3)%4],notes=[0,7,12,10,7,3,5,7],duck=performance.now()<this.duckUntil?.30:1;
   const note=(hz,gain,length,type)=>{const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain*duck,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+length);o.connect(g).connect(this.bus(a));this.active.add(o);o.start();o.stop(t+length+.01);o.onended=()=>{this.active.delete(o);o.disconnect();g.disconnect();};};
   if(i%2===0||mode==='race')note(174.61*2**((ch+notes[i%8])/12),mode==='pit'?.013:.019,.16,'triangle');if(i%4===0)note(87.31*2**(ch/12),.024,.22,'sine');};
  pulse();this.timer=setInterval(pulse,step);
 },
 slip(car,track,on){const a=AudioFX.ctx;if(!a)return;const sideways=Math.abs(car.vx*Math.cos(car.yaw)-car.vz*Math.sin(car.yaw));
  const yes=on&&!AudioFX.muted&&car.speed>3&&Math.abs(car.steer)>.16&&sideways>(this.sliding?.80:1.45);
  if(!this.squeal){const b=a.createBuffer(1,a.sampleRate,a.sampleRate),v=b.getChannelData(0);for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1;const src=a.createBufferSource(),filter=a.createBiquadFilter();src.buffer=b;src.loop=true;filter.type='bandpass';filter.Q.value=7;this.filter=filter;this.squealGain=a.createGain();this.squealGain.gain.value=0;src.connect(filter).connect(this.squealGain).connect(this.bus(a));src.start();this.squeal=src;}
  if(yes&&!this.sliding&&a.currentTime-this.lastSlip>.20){this.sliding=true;this.lastSlip=a.currentTime;}
  if(!yes)this.sliding=false;
  this.filter.frequency.value=(track.weather==='눈'?1130:track.weather==='비'?1560:2200)+Math.min(500,sideways*70);
  this.squealGain.gain.setTargetAtTime(this.sliding?.075:0,a.currentTime,.035);
 }
};
const medalTargets=[[18,20,24],[23,25,29],[25,28,32]];
function lapDelta(lap,best){return best?(lap<best?'−':'+')+Math.abs(lap-best).toFixed(2)+'초':'첫 기록';}
const PitMenu={
 key:'',boardSeq:0,
 refresh(ui){
  const course=ui.course,personal=ui.save.bests[routes[course].recordKey];
  const host=document.getElementById('trackCards');if(!host.children.length){routes.forEach((r,i)=>{const b=document.createElement('button'),cv=document.createElement('canvas'),label=document.createElement('strong');cv.width=120;cv.height=44;const g=cv.getContext('2d'),t=new Track(r);g.strokeStyle=['#78e0bc','#ffcb85','#b6b8ff'][i];g.lineWidth=3;g.beginPath();for(const [n,p] of t.path.entries()){const x=60+(p.x-t.mapCenter[0])*t.mapScale*.52,y=22+(p.z-t.mapCenter[1])*t.mapScale*.52;n?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();label.textContent=r.level+' · '+r.name;b.append(cv,label);b.onclick=()=>{if(ui.mode==='커리어')return;ui.course=i;ui.refresh();};host.append(b);});}
  Array.from(host.children).forEach((b,i)=>{b.setAttribute('aria-pressed',i===course);b.disabled=ui.mode==='커리어'&&i!==course;});
  document.getElementById('careerInfo').textContent='완료 코스 '+Math.min(3,ui.save.career)+' / 3';
  document.getElementById('medals').textContent=['골드','실버','브론즈'].map((m,i)=>m+' '+medalTargets[course][i]+'초').join('  ·  ');
  document.getElementById('record').textContent='개인 최고 랩  '+(personal?personal.toFixed(2)+'초':'첫 랩에 도전하세요');
  document.getElementById('legacy').textContent='v6 개인 기록  '+(ui.save.bests[routes[course].id+'-campus6']?.toFixed(2)+'초').replace('undefined초','—');
  document.getElementById('cameraMode').value=cameraMode;
  if(this.key!==routes[course].id){this.key=routes[course].id;this.board(ui);}
 },
 async board(ui){const seq=++this.boardSeq,course=routes[ui.course].id,legacy=document.getElementById('oldBoard').checked,host=document.getElementById('pitRanks');host.textContent='조회 중…';
  try{const r=await fetch('https://seogwang-arcade-preview.rollers765.chatgpt.site/api/str6/board?course='+course+(legacy?'':'-v7'),{signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error();const data=await r.json();if(seq!==this.boardSeq)return;host.textContent=data.entries.map((e,i)=>(i+1)+'. '+e.nickname+' '+(e.ms/1000).toFixed(2)+'초').join('　')||'등록된 기록이 없습니다.';}catch{if(seq===this.boardSeq)host.textContent='순위 연결 대기';}
 }
};

class PitStudio {
 constructor(){const T=THREE;this.renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});this.renderer.setSize(480,284);this.renderer.setClearColor(0,0);
  const w=this.world=Object.create(QuarterWorld.prototype);Object.assign(w,{scene:new T.Scene(),cache:new Map(),textures:[],track:{night:false}});w.makeShapes();this.models=new Map();this.angle=0;
  w.scene.add(new T.HemisphereLight(0xfff9e4,0x697d90,1.50));const key=new T.DirectionalLight(0xffe8bd,2.25),rim=new T.DirectionalLight(0xaee9ff,1.35);key.position.set(-4,8,5);rim.position.set(3,4,-3);w.scene.add(key,rim);
  this.camera=new T.PerspectiveCamera(28,480/284,.1,30);this.camera.position.set(-3.6,2.65,4.65);this.camera.lookAt(0,.66,0);
 }
 draw(ctx,car,team){const key=car.id+team[0];if(this.current)this.current.visible=false;
  if(!this.models.has(key))this.models.set(key,this.world.car({model:car,team,visualShape:car.shape},1).root);
  this.current=this.models.get(key);this.current.visible=true;this.current.rotation.y=this.angle;this.renderer.render(this.world.scene,this.camera);ctx.drawImage(this.renderer.domElement,0,18,800,475);
 }
}
