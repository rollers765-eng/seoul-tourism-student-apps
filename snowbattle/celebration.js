(function (global) {
  'use strict';

  const PHOTO_SECONDS = 5;
  const TOTAL_SECONDS = 10.6;
  const SHOTS = Object.freeze([0.70, 2.35, 4.10]);
  const BURSTS = [[5.1,.19,.32],[5.65,.82,.27],[6.45,.65,.17],[7.25,.28,.23],[8.25,.87,.42],[9.2,.49,.19]];
  const COLORS = ['#f9c454','#ff6287','#70e4f0','#ffefb6','#86ecc2','#edabff'];
  const phaseAt = t => t < PHOTO_SECONDS ? 'photo' : t < TOTAL_SECONDS ? 'cheer' : 'done';
  function jumpHeight(t,i,reduced=false) {
    if (reduced || phaseAt(t) !== 'cheer') return 0;
    const f=(t-PHOTO_SECONDS-i*.07)/(.55+(i%3)*.064);
    return f<0 ? 0 : Math.sin((f%1)*Math.PI) * (.59+(i%3)*.10) * Math.min(1,(TOTAL_SECONDS-t)*2.5);
  }

  function fanfare(audio) {
    if(audio.muted) return;
    const ctx=audio.unlock?.();
    if (!ctx) return;
    if (!audio._playChord) { audio.playVictoryFanfare?.(); return; }
    const t=ctx.currentTime;
    const chords=[
      [0,[196,392,523,659,784],.16,.36],
      [.18,[196,392,523,659,784],.15,.40],
      [.38,[220,440,587,698,880],.22,.42],
      [.67,[233,466,587,784,932],.24,.44],
      [1,[262,523,659,784,1047],.64,.48],
      [1.48,[196,392,523,659,1047],.67,.36]
    ];
    for (const [when,notes,len,amp] of chords) audio._playChord(notes,t+when,len,amp);
  }

  function pop(audio,shot) {
    const ctx=audio.ctx;
    if (!ctx || !audio.sfxBus || audio.muted || ctx.state!=='running') return;
    const length=shot?.065:.22;
    try {
      const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*length),ctx.sampleRate);
      const data=buffer.getChannelData(0);
      let low=0;
      for(let i=0;i<data.length;i++) {
        const noise=Math.random()*2-1; low+=.15*(noise-low);
        data[i]=(shot ? noise-low : low)*Math.exp(-5*i/data.length)*(shot ? .13 : .24);
      }
      const source=ctx.createBufferSource();source.buffer=buffer;source.connect(audio.sfxBus);
      source.onended=()=>source.disconnect();source.start();
    } catch (_) { /* Audio is optional; the ceremony continues. */ }
  }

  function create({audio={}, reduced=false, onDone=()=>{}}={}) {
    const node=(tag,styles,parent)=>{
      const el=document.createElement(tag);Object.assign(el.style,styles);parent.appendChild(el);return el;
    };
    const root=node('div',{position:'fixed',inset:'0',zIndex:'24',pointerEvents:'none'},document.body);
    root.id='championship-celebration';root.dataset.phase='photo';
    const canvas=node('canvas',{position:'absolute',inset:'0',width:'100%',height:'100%'},root);
    canvas.setAttribute('aria-hidden','true');
    const frame=node('div',{position:'absolute',inset:'max(14px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-right)) max(62px, calc(env(safe-area-inset-bottom) + 62px)) max(18px, env(safe-area-inset-left))',border:'2px solid #ecf7ff9c',borderRadius:'20px',boxShadow:'0 0 0 1px #244f6b66 inset',opacity:'.8'},root);
    frame.setAttribute('aria-hidden','true');
    const bar=node('div',{position:'absolute',left:'50%',bottom:'max(14px, calc(env(safe-area-inset-bottom) + 9px))',transform:'translateX(-50%)',display:'flex',gap:'8px',alignItems:'center',whiteSpace:'nowrap',maxWidth:'94vw',padding:'6px 7px 6px 12px',borderRadius:'18px',border:'1px solid #f9dc91',background:'#17324ef5',color:'#fff5d4',fontWeight:'800',fontSize:'clamp(12px, 3.6vw, 17px)'},root);
    const cue=node('span',{},bar);
    cue.textContent='📷 우승팀 기념사진';
    cue.setAttribute('aria-live','polite');
    const skip=node('button',{pointerEvents:'auto',font:'inherit',border:'none',minHeight:'44px',borderRadius:'12px',background:'#e8f2fa',color:'#17324e',padding:'4px 10px',cursor:'pointer'},bar);
    skip.type='button';skip.textContent='결과 보기';
    const cx=canvas.getContext('2d');
    const particles=[];
    let time=0,w=0,h=0,pixelRatio=1,shotIndex=0,burstIndex=0,flashedAt=-10,generation=0,stopped=false;
    const stop=(notify=false)=>{
      if(stopped) return;
      stopped=true; particles.length=0;root.remove();
      if(notify) onDone();
    };
    skip.addEventListener('click',()=>stop(true));
    skip.focus({preventScroll:true});
    const resize=()=>{
      const width=root.clientWidth,height=root.clientHeight;
      if(!width||!height||(w===width&&h===height))return;
      w=width;h=height;pixelRatio=Math.min(1.25,global.devicePixelRatio||1);
      canvas.width=Math.ceil(w*pixelRatio);canvas.height=Math.ceil(h*pixelRatio);
      cx?.setTransform(pixelRatio,0,0,pixelRatio,0,0);
    };
    function confetti(count,wide) {
      for(let i=0;i<count && particles.length<230;i++){
        const left=i%2===0;
        const x=wide ? Math.random()*w : w*(left ? Math.random()*.24 : .76+Math.random()*.24);
        particles.push({x,y:-6-Math.random()*h*.17,vx:(Math.random()-.5)*55,vy:35+Math.random()*36,g:40,r:4+Math.random()*5,spin:(Math.random()-.5)*11,angle:Math.random()*6,age:0,life:3.3+Math.random()*1.3,color:COLORS[i%COLORS.length]});
      }
    }
    function firework(x,y,n) {
      for(let i=0;i<29 && particles.length<230;i++){
        const a=i*2*Math.PI/29, v=(.57+Math.random()*.62)*Math.min(w,h)*.2;
        particles.push({spark:true,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,g:37,r:2+Math.random(),age:0,life:.64+Math.random()*.65,color:COLORS[(n+i%2)%COLORS.length]});
      }
    }
    resize();
    fanfare(audio);
    if(!reduced) confetti(34,false);
    return {
      get time(){return time;},
      update(dt) {
        if(stopped)return;
        const before=time;
        time+=Math.max(0,dt);
        const particleDt=Math.min(.05,dt);
        if(phaseAt(time)==='done'){stop(true);return;}
        resize();
        if(before<PHOTO_SECONDS && time>=PHOTO_SECONDS) {
          cue.textContent='🏆 우승 축하합니다!';
          frame.hidden=true;root.dataset.phase='celebrate';
          if(!reduced) confetti(52,true);
        }
        if(shotIndex<SHOTS.length && time>=SHOTS[shotIndex]){
          flashedAt=time;
          if(!reduced) confetti(11,false);
          pop(audio,true);shotIndex++;
        }
        while(burstIndex<BURSTS.length && time>=BURSTS[burstIndex][0]){
          const [,x,y]=BURSTS[burstIndex];
          if(!reduced){firework(x*w,y*h,burstIndex);if(generation++%2===0) confetti(19,true);}
          pop(audio,false);burstIndex++;
        }
        if(!reduced && time<PHOTO_SECONDS){
          // Flash the camera frame, not the whole screen.
          const p=Math.max(0,1-(time-flashedAt)/.25);
          frame.style.opacity=String(.52+p*.44);
          frame.style.boxShadow=p>0?'0 0 16px 2px #fff6, 0 0 8px #fff8 inset':'0 0 0 1px #244f6b66 inset';
        }
        if(!cx || reduced)return;
        cx.clearRect(0,0,w,h);
        for(let i=particles.length-1;i>=0;i--){
          const p=particles[i];p.age+=particleDt;
          if(p.age>=p.life || p.y>h+24){particles.splice(i,1);continue;}
          p.x+=p.vx*particleDt;p.y+=p.vy*particleDt;p.vy+=p.g*particleDt;
          cx.globalAlpha=Math.min(1,(p.life-p.age)*2.5);
          if(p.spark){
            cx.strokeStyle=p.color;cx.lineWidth=p.r;cx.lineCap='round';cx.beginPath();
            cx.moveTo(p.x-p.vx*.07,p.y-p.vy*.07);cx.lineTo(p.x,p.y);cx.stroke();
          } else {
            p.angle+=p.spin*particleDt;cx.save();cx.translate(p.x,p.y);cx.rotate(p.angle);cx.fillStyle=p.color;
            cx.fillRect(-p.r*.5,-p.r*.25,p.r,p.r*.48);cx.restore();
          }
        }
        cx.globalAlpha=1;
      },
      stop
    };
  }

  global.SnowbattleCelebration=Object.freeze({create, phaseAt, jumpHeight, PHOTO_SECONDS, TOTAL_SECONDS, SHOTS});
})(window);
