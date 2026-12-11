(function (global) {
 'use strict';
 const AWARD_MS=3900,TOTAL_MS=11700;
 const colors=['#ffd068','#ff8f96','#a1ffce','#93dfff','#faffd4','#dcc3ff'];
 const cues=[[4350,.16,.31],[5010,.82,.31],[5840,.75,.15],[6790,.26,.24],[7850,.87,.40],[8860,.11,.31],[9780,.64,.19]];
 const course=[
  {bass:47,fif:54,chord:[59,62,66],lead:[[0,66,.32],[.48,74,.31],[1,73,.85],[2.1,69,.5]]},
  {bass:43,fif:50,chord:[55,59,62],lead:[[0,67,.72],[.92,71,.55],[1.65,74,1.0]]},
  {bass:38,fif:45,chord:[54,57,62],lead:[[0,78,.61],[.75,76,.31],[1.25,69,.51],[2.1,74,.58]]},
  {bass:45,fif:52,chord:[57,61,64],lead:[[0,76,.3],[.48,73,.44],[1.18,69,.41],[1.85,76,.83]]},
  {bass:40,fif:47,chord:[55,59,64],lead:[[0,79,.55],[.75,78,.31],[1.25,74,.61],[2.04,71,.77]]},
  {bass:43,fif:50,chord:[55,59,67],lead:[[0,79,.38],[.49,83,.52],[1.22,81,.39],[1.84,79,.91]]},
  {bass:45,fif:52,chord:[57,61,67],lead:[[0,76,.41],[.52,78,.43],[1.08,81,1.69]]},
  {bass:38,fif:45,chord:[54,62,69],lead:[[0,86,2.95],[.36,81,1.77],[1.27,78,1.4]]}
 ];
 const hz=n=>440*2**((n-69)/12),phaseAt=t=>t<AWARD_MS?'award':t<TOTAL_MS?'cheer':'done';
 function lift(t,id,reduced) {
  if(reduced||phaseAt(t)!=='cheer')return 0;
  const loop=(t-AWARD_MS-id*97)/(600+id*42);
  return loop<0?0:Math.sin((loop%1)*Math.PI)*(16+id*3)*Math.min(1,(TOTAL_MS-t)/370);
 }
 function score(shared,enabled) {
  let ctx=shared,own=false,bus=null,live=true,current=null,notes=[];
  try{
   const Audio=global.AudioContext||global.webkitAudioContext;
   if(!enabled()||(!ctx&&!Audio))return {update(){},stop(){}};
   if(!ctx){ctx=new Audio();own=true;}
   if(ctx.state==='closed')return {update(){},stop(){}};
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   bus=ctx.createGain();bus.gain.value=.52;bus.connect(ctx.destination);
   const beat=.454,start=ctx.currentTime+.045;
   function note(n,at,beats,type,volume){
    const o=ctx.createOscillator(),g=ctx.createGain(),end=at+beats*beat;
    o.type=type;o.frequency.setValueAtTime(hz(n),at);
    g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(volume,Math.min(end-.012,at+.045));
    g.gain.exponentialRampToValueAtTime(.0001,end);
    o.connect(g);g.connect(bus);o.onended=()=>{o.disconnect();g.disconnect();};
    o.start(at);o.stop(end+.012);notes.push(o);
   }
   course.forEach(({bass,fif,chord,lead},bar)=>{
    const now=start+bar*3*beat;
    note(bass,now,2.92,'sine',.13);note(bass+12,now,.85,'triangle',.052);note(fif,now+1.5*beat,1.34,'sine',.075);
    chord.forEach((n,i)=>{note(n,now+i*.045,2.67,'triangle',.036);note(n+12,now+(1+i*.39)*beat,.55,'sine',.036);});
    lead.forEach(([when,pitch,hold])=>{
     const t=now+when*beat;note(pitch,t,hold,'triangle',.105);
     note(pitch-12,t,hold*.86,'triangle',.034);
    });
   });
  }catch(_){}
  return {
   update(){if(!bus||!live)return;const level=Number(enabled()&&!global.document.hidden);if(current!==level){current=level;try{bus.gain.setTargetAtTime(level*.52,ctx.currentTime,.055);}catch(_){}}},
   stop(){if(!live)return;live=false;for(const n of notes){try{n.stop();}catch(_){}}
    if(bus){try{bus.disconnect();}catch(_){}bus=null;}
    if(own){try{ctx.close().catch(()=>{});}catch(_){}}
    notes=[];
   }
  };
 }
 const gold='<g stroke="#936325" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M-9 -16h18v4C9-6 5-2 0-2s-9-4-9-10z" fill="#ffda77"/><path d="M-9-13H-14q0 8 7 8M9-13h5q0 8-7 8M0-2v7m-7 0h14" fill="none"/><path d="M-8 5H8l3 5h-22z" fill="#fff1b2"/><path d="M0-12l1.1 2.6 2.9.2-2.3 1.9.7 2.7L0-6.3l-2.4 1.7.7-2.7L-4-9.2l2.9-.2z" fill="#fffbcb" stroke="none"/></g>';
 function pupil(id) {
  const girl=id===1,x=id===0?100:244,suit=girl?'#293d62':'#805337',trim=girl?'#d5e4ff':'#ffe1a7';
  return '<g class="fc-student" transform="translate(0 0)"><g transform="translate('+x+' 116)">'+
   '<path class="fc-rest-arms" d="M-13-31l-9 9m35-9 9 9" stroke="'+suit+'" stroke-width="10" stroke-linecap="round"/>'+
   '<path class="fc-cheer-arms" d="M-12-30l-12-19m36 19 12-19" stroke="'+suit+'" stroke-width="10" stroke-linecap="round"/>'+
   '<path class="fc-cheer-arms" d="M-24-49h.01m48 0h.01" stroke="#f7c69b" stroke-width="10" stroke-linecap="round"/>'+
   '<path d="M-9-20v14m18-14v14" stroke="#1c2630" stroke-width="11" stroke-linecap="round"/>'+
   '<path d="M-16-3h9m14 0h9" stroke="#fcf3d6" stroke-width="7" stroke-linecap="round"/>'+
   '<rect x="-16" y="-38" width="32" height="23" rx="8" fill="'+suit+'" stroke="#161c27" stroke-width="2"/>'+
   '<path d="M0-36v16m-8-15 8 6 8-6" fill="none" stroke="'+trim+'" stroke-width="2.4" stroke-linecap="round"/>'+
   (girl?'<circle cx="-20" cy="-48" r="9" fill="#2e2540"/>':'')+
   '<rect x="-19" y="-67" width="38" height="34" rx="15" fill="#312638" stroke="#161c27" stroke-width="2"/>'+
   '<rect x="-16" y="-60" width="32" height="24" rx="10" fill="#f3bf95"/>'+
   '<path d="M-17-57c1-9 7-13 17-13s17 5 18 13q-10 1-19-5-8 7-17 5Z" fill="#312638"/>'+
   '<circle cx="-7" cy="-51" r="2.1" fill="#292033"/><circle cx="7" cy="-51" r="2.1" fill="#292033"/>'+
   '<path d="M-4-44q4 5 8 0" fill="none" stroke="#963e45" stroke-width="2" stroke-linecap="round"/>'+
   '</g></g>';
 }
 const principal='<g transform="translate(172 110)" aria-hidden="true"><path d="M-7-21v15m14-15v15" stroke="#212a3b" stroke-width="10" stroke-linecap="round"/>'+
  '<path d="M-14-5h9m10 0h9" stroke="#151722" stroke-width="7" stroke-linecap="round"/>'+
  '<path d="M-11-34q-14 8-16 21m38-21q14 8 16 21" stroke="#394454" stroke-width="9" stroke-linecap="round"/>'+
  '<rect x="-14" y="-38" width="28" height="24" rx="7" fill="#394454" stroke="#212933" stroke-width="2"/><path d="m-8-35 8 14 8-14" fill="#fff3dc"/><path d="m0-33 3 8-3 4-3-4Z" fill="#bf6a5c"/>'+
  '<rect x="-16" y="-65" width="32" height="30" rx="12" fill="#655964"/><rect x="-14" y="-59" width="28" height="22" rx="9" fill="#efbd94"/>'+
  '<path d="M-14-56q-1-9 12-10 10 0 17 7l-4 4q-8-4-15-4-5 5-10 3Z" fill="#655964"/>'+
  '<path d="M-12-51h9v4h-9zm15 0h9v4H3zm-6 1h6" fill="none" stroke="#393847" stroke-width="1.5" stroke-linejoin="round"/>'+
  '<path d="M-4-42q4 4 8 0" fill="none" stroke="#8e4f47" stroke-width="1.6"/></g>';
 function start({arena,teamLabel,sound=true,audioContext,onDone=()=>{}}={}) {
  if(!arena)throw new TypeError('FieldCeremony needs an arena');
  const doc=arena.ownerDocument, reduced=global.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
  const label=String(teamLabel||'서광고 대표팀').trim().slice(0,48)||'서광고 대표팀';
  const enabled=typeof sound==='function'?sound:()=>Boolean(sound);
  const root=doc.createElement('section');
  root.className='field-ceremony';root.dataset.phase='award';root.dataset.reduced=String(reduced);
  root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','운동장 점령전 우승 시상식');
  root.innerHTML='<canvas class="fc-effects" aria-hidden="true"></canvas><div class="fc-presentation">'+
   '<header class="fc-banner"><span class="fc-event">서광고 운동장 점령전</span><strong class="fc-winner"></strong><small>CHAMPIONS</small></header>'+
   '<svg class="fc-podium" viewBox="0 0 344 135" role="img" aria-label="운동장 중앙에서 트로피를 수여하는 교장선생님과 우승팀 학생 두 명">'+
   '<path d="M57 118q115-19 230 0l-7 6q-108 22-216 0Z" fill="#1f513d" stroke="#96c783" stroke-width="2"/>'+
   '<path d="M79 118q93-14 186 0" fill="none" stroke="#cde1a7" stroke-opacity=".65" stroke-dasharray="3 7"/>'+
   '<ellipse cx="100" cy="117" rx="17" ry="5" fill="#182c28" opacity=".7"/><ellipse cx="244" cy="117" rx="17" ry="5" fill="#182c28" opacity=".7"/>'+
   principal+pupil(0)+pupil(1)+'<g class="fc-trophy" transform="translate(141 82)">'+gold+'</g></svg>'+
   '<p class="fc-stage" aria-live="polite">교장선생님이 우승 트로피를 수여합니다.</p></div>'+
   '<button class="fc-exit" type="button">결과 보기</button>';
  root.querySelector('.fc-winner').textContent=label+' 우승';
  const skip=root.querySelector('.fc-exit'),subtitle=root.querySelector('.fc-stage'),canvas=root.querySelector('.fc-effects'),students=Array.from(root.querySelectorAll('.fc-student')),trophy=root.querySelector('.fc-trophy');
  const draw=canvas.getContext('2d'),music=score(audioContext,enabled);
  const particles=[];
  let token,born,previous,w=0,h=0,nextBurst=0,stopped=false,visible=true,currentPhase='award';
  arena.appendChild(root);skip.focus({preventScroll:true});
  function resize(){
   const x=root.clientWidth,y=root.clientHeight;
   if(!draw||!x||!y||(x===w&&y===h))return;
   w=x;h=y;const ratio=Math.min(1.3,global.devicePixelRatio||1);
   canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio);draw.setTransform(ratio,0,0,ratio,0,0);
  }
  function confetti(count){
   for(let i=0;i<count&&particles.length<148;i++)particles.push({
    x:w*(.08+Math.random()*.84),y:-5-Math.random()*h*.31,vx:(Math.random()-.5)*72,vy:20+Math.random()*41,
    grow:56,r:3.4+Math.random()*4,spin:(Math.random()-.5)*11,angle:i*.29,age:0,life:2.8+Math.random()*2,color:colors[i%colors.length]
   });
  }
  function fireworks(x,y,n){
   for(let i=0;i<24&&particles.length<148;i++){
    const a=i*2*Math.PI/24,v=Math.min(w,h)*(.13+Math.random()*.37);
    particles.push({spark:true,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,grow:56,r:1.1+Math.random(),age:0,life:.65+Math.random()*.55,color:colors[(n+i%2)%colors.length]});
   }
  }
  function stop(notify=false,reason='stop'){
   if(stopped)return;
   stopped=true;global.cancelAnimationFrame(token);doc.removeEventListener('visibilitychange',visibility);
   root.removeEventListener('keydown',keys);music.stop();particles.length=0;root.remove();
   if(notify)onDone(reason);
  }
  function keys(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();stop(true,'skip');}else if(e.key==='Tab'){e.preventDefault();skip.focus({preventScroll:true});}}
  function visibility(){visible=!doc.hidden;music.update();}
  skip.addEventListener('click',()=>stop(true,'skip'));
  root.addEventListener('keydown',keys);
  doc.addEventListener('visibilitychange',visibility);
  resize();
  if(!reduced)confetti(28);
  function render(time){
   if(stopped)return;
   born??=time;const t=time-born,dt=Math.min(.05,Math.max(0,(time-(previous??time))/1000));previous=time;
   const phase=phaseAt(t);
   if(phase==='done'){stop(true,'finished');return;}
   if(phase!==currentPhase){
    currentPhase=phase;root.dataset.phase=phase;subtitle.textContent='우승을 축하합니다!';
    if(!reduced)confetti(54);
   }
   music.update();
   if(visible){
    students.forEach((el,i)=>el.setAttribute('transform','translate(0 '+(-lift(t,i,reduced)).toFixed(2).replace(/^(-?)0\.00$/,'0')+')'));
    const pass=reduced?+(phase==='cheer'):Math.max(0,Math.min(1,(t-1870)/670));
    const ty=-(lift(t,0,reduced))*.85;
    trophy.setAttribute('transform','translate('+(141-pass*41).toFixed(2)+' '+(82-13*pass+ty).toFixed(2)+')');
   }
   if(draw&&!reduced&&visible){
    resize();
    while(nextBurst<cues.length&&t>=cues[nextBurst][0]){
     const [,x,y]=cues[nextBurst];if(t-cues[nextBurst][0]<430){fireworks(w*x,h*y,nextBurst);if(nextBurst%2===0)confetti(16);}nextBurst++;
    }
    draw.clearRect(0,0,w,h);
    for(let i=particles.length-1;i>=0;i--){
     const p=particles[i];p.age+=dt;if(p.age>=p.life||p.y>h+16){particles.splice(i,1);continue;}
     p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.grow*dt;
     draw.globalAlpha=Math.min(.88,(p.life-p.age)*2.4);
     if(p.spark){draw.strokeStyle=p.color;draw.lineWidth=p.r;draw.lineCap='round';draw.beginPath();draw.moveTo(p.x-p.vx*.065,p.y-p.vy*.065);draw.lineTo(p.x,p.y);draw.stroke();}
     else {p.angle+=p.spin*dt;draw.save();draw.translate(p.x,p.y);draw.rotate(p.angle);draw.fillStyle=p.color;draw.fillRect(-p.r/2,-1,p.r,p.r*.54);draw.restore();}
    }
    draw.globalAlpha=1;
   }
   token=global.requestAnimationFrame(render);
  }
  token=global.requestAnimationFrame(render);
  return {stop:()=>stop(false)};
 }
 global.FieldCeremony=Object.freeze({start});
})(window);
