(function (root) {
  'use strict';
  function rawTime(time, song, offset) {
    return time + ((Number(song.offsetMs) || 0) + (Number(offset) || 0)) / 1000;
  }
  function lyricAt(scene, time) {
    if (!scene || scene.lyricsVerified !== true || !Array.isArray(scene.lyrics)) return '';
    const line = scene.lyrics.find(l => l && l.start <= time && time < l.end);
    return line && typeof line.text === 'string' ? line.text : '';
  }

  function cutAt(scene, time) {
    return scene && scene.cuts.find(c => time >= c.start && time < c.end);
  }
  const tau = Math.PI * 2;
  const clamp = x => Math.max(0,Math.min(1,x));
  const smooth = x => clamp(x)**2*(3-2*clamp(x));
  const fract = x => x-Math.floor(x);
  const noise = i => fract(Math.sin(i*71.73+2)*43758.54);

  // 절대 시각에서 계산한다. 프레임 누락과 일시정지로 위상이 밀리지 않는다.
  function motion(scene,cut,time,still) {
    const t = still ? cut.start+1.5 : time;
    const beat = t*scene.bpm/60;
    const cycle = beat/(scene.theme==='train' ? scene.beatsPerBar : 1);
    const phase = tau*cycle;
    const pulse = .5+.5*Math.cos(phase);
    const elapsed = Math.max(0,t-cut.start);
    const fast = cut.id==='C' || cut.id==='D';
    const bridge = scene.bridge && t>=scene.bridge[0] && t<scene.bridge[1]
      ? smooth((scene.bridge[1]-t)/1.6) : 0;
    return {t,beat,phase,pulse,bridge,fast,
      travel:elapsed*(fast ? 1.8+.023*elapsed : .82)+.064*Math.sin(phase),
      sway:Math.sin(phase)*.009, step:Math.sin(beat*Math.PI)};
  }
  function transition(cut,t,still) {
    return still || cut.start===0 ? 1 : smooth((t-cut.start)/1.15);
  }
  function shouldDraw(dirty,previous,cut,reduced,delta,interval) {
    if(dirty || !previous) return true;
    if(reduced) return cut!==previous;
    return Math.abs(delta)>=(interval || 1/30);
  }
  /* 저사양 자동 완화: 오디오 시계 기준으로 프레임 간격이 계속 넓으면(≈20fps 미만) 갱신 상한을
   * 30fps에서 14fps로 낮춘다. 새 판을 시작할 때마다 다시 측정한다. */
  const NORMAL_INTERVAL = 1/30 - .004, LOW_INTERVAL = 1/14, SLOW_GAP = .045, SLOW_STRIKES = 20;
  // 세로는 두 인물을 한 화면에, 가로는 기존 좌우 구도를 중앙까지 확장한다.
  function layout(width,height,viewport,single,right) {
    const panels = !single && viewport>=900 && height>=1040*width/viewport;
    const room = panels ? Math.max(width*.32,width*(1-860/viewport)) : width;
    return {x:right ? width-room*.48 : room*.48, room, unit:Math.min(height,width)};
  }

  // 반복되는 벡터 윤곽은 한 번만 파싱한다.
  const shapes = new Map();
  function paint(c,w,h,scene,cut,time,still,right,single) {
    const {t,phase,pulse,bridge,travel,sway,step,fast} = motion(scene,cut,time,still);
    const {unit:u,x:anchor,room} = layout(w,h,window.innerWidth,single,right);
    const id = cut.id, train = scene.theme==='train', climax = id==='D';
    const seed = right ? 97 : 2;
    const navy='#192043', cream='#fff5d5', pink='#ff6e89';
    const rect=(x,y,a,b,f)=>{c.fillStyle=f;c.fillRect(x,y,a,b);};
    function oval(x,y,a,b,f,r=0) {
      c.beginPath(); c.ellipse(x,y,a,b,r,0,tau); c.fillStyle=f; c.fill();
    }
    function line(x,y,a,b,n,f) {
      c.beginPath(); c.moveTo(x,y); c.lineTo(a,b);
      c.strokeStyle=f; c.lineWidth=n; c.stroke();
    }
    function poly(f,...pts) {
      c.beginPath();
      for(let i=0;i<pts.length;i+=2) c.lineTo(pts[i],pts[i+1]);
      c.closePath(); c.fillStyle=f; c.fill();
    }
    function path(f,d) {
      if(typeof Path2D==='undefined') return;
      if(!shapes.has(d)) shapes.set(d,new Path2D(d));
      c.fillStyle=f; c.fill(shapes.get(d));
    }
    function gradient(y,b,...colors) {
      const g=c.createLinearGradient(0,y,0,b);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      return g;
    }
    function star(x,y,r,f) {
      poly(f,x,y-r,x+r*.19,y-r*.18,x+r*.72,y,x+r*.16,y+r*.18,
        x,y+r,x-r*.16,y+r*.18,x-r*.72,y,x-r*.19,y-r*.18);
    }
    function glow(x,y,r,color) {
      if(typeof c.createRadialGradient!=='function') return;
      const g=c.createRadialGradient(x,y,0,x,y,r);
      if(!g) return;
      g.addColorStop(0,color+'aa'); g.addColorStop(1,color+'00');
      rect(x-r,y-r,r*2,r*2,g);
    }
    // 신규 테마는 짧은 변을 100으로 맞추고, 가로 오른쪽 패널은 외곽에서 안쪽으로 그린다.
    function landscape() {
      const W=100*w/u, H=100*h/u, edge=single?16:Math.min(30,W*.23);
      const far=single?W-edge:W*.53;
      const age=t-cut.start, progress=clamp(age/(cut.end-cut.start));
      const gold='#ffcc78', mint='#56f5d1', ink='#171734', a=scene.hue, b=scene.hue2;
      const {sin,cos}=Math;
      c.save();
      if(right) c.translate(w,0);
      c.scale((right?-1:1)*u/100,u/100);
      c.lineCap='round';
      rect(0,0,W,H,gradient(0,H,cut.sky[0],cut.middle,cut.sky[1]));
      function place(x,y,s,angle,draw) {
        c.save(); c.translate(x,y); c.rotate(angle); c.scale(s,s); draw(); c.restore();
      }
      function ring(x,y,r,f,n=.42,ratio=1) {
        c.beginPath(); c.ellipse(x,y,r,r*ratio,0,0,tau);
        c.strokeStyle=f; c.lineWidth=n; c.stroke();
      }
      function dust(count,color,speed) {
        for(let i=0;i<count;i++) {
          const x=noise(i+seed)*W,y=H*fract(noise(i+32)-t*speed);
          star(x,y,(.28+noise(i)*.8)*(.88+.12*pulse),color);
        }
      }
      function skyline(y,color,light) {
        for(let i=0;i<13;i++) {
          const x=i*W/13, top=y-H*(.05+.19*noise(i+seed));
          rect(x,top,W/13+.1,y-top,color);
          rect(x+1,top+1,3,.45,light);
          if(i%3===0) line(x+2,top,x+2,top-4,.4,color);
          for(let j=0;j<3;j++) rect(x+1+j*1.6,top+3,.7,1,light);
        }
      }
      function person(x,y,s,stride,run,welcome,accent) {
        place(x,y-Math.abs(stride)*(run?1.7:.55)*s,s,0,()=>{
          const lean=run?3:0;
          for(const side of [-1,1]) {
            const k=side*stride*(run?7:4), knee=k*.62+1.1;
            const foot=-(run?4:1)*Math.max(0,-side*stride);
            const f=side<0?'#423659':ink;
            line(0,-14,knee,-7+foot*.35,2.9,f);
            line(knee,-7+foot*.35,k,foot-1,2.2,f);
            line(k-.4,foot-1,k+2,foot-.7,1.5,f);
            const elbow=welcome?side*6:lean-k*.78;
            line(lean,-23,elbow,welcome?-25:-18,2.6,f);
            line(elbow,welcome?-25:-18,welcome?side*11:elbow+(run?4:1),welcome?-30:run?-21:-13,1.8,f);
          }
          poly(ink,-4,-12,lean-2.8,-24,lean+2.5,-24,4,-12);
          oval(lean,-25,1.65,2,ink);
          oval(lean,-28,3.25,3.7,ink);
          oval(lean-1,-29,3.3,2.6,ink);
          line(lean-2,-24,lean+2,-23,1,accent);
          if(!welcome) poly(accent,lean-1,-24,lean-9,-23+stride,lean-5,-22,lean,-23);
        });
      }
      function hand(x,y,s,f) {
        poly(f,0,y+2*s,x-8*s,y+s,x-8*s,y+5*s,0,y+14*s);
        place(x,y,s,0,()=>path(f,'M-32 1 L-9 0 Q-6 -3 -1 -4 Q1 -4 0 -2 L-3 0 L8 -2 Q11 -2 9 0 L2 4 Q-2 6 -9 5 L-32 10Z'));
      }
      function bubble(x,y,s,f) {
        place(x,y,s,0,()=>path(f,'M-6 0 C-6 -6 6 -6 6 0 Q6 4 0 4 L-4 6 L-3 3 Q-6 2 -6 0Z'));
      }
      function lantern(x,y,r) {
        glow(x,y,13*r,gold);
        ring(x,y-3*r,1.6*r,navy);
        oval(x,y,3*r,3.7*r,gold);
        oval(x,y,1.6*r,3.6*r,cream);
        for(const k of [-1,1]) rect(x-2*r,y+3.1*r*k,4*r,.8*r,navy);
      }
      function paintKindword() {
        const y=H*.76;
        if(id==='A'||id==='B') {
          dust(22,'#ffeebb99',.006);
          rect(0,0,5,H,ink);
          rect(0,H*.54,W,2,navy);
          rect(edge+10,0,1.6,H*.54,navy);
          rect(0,H*.54,W,H*.46,gradient(H*.54,H,'#443964',ink));
          rect(0,y-11,24,2,ink);
          rect(20,y-10,2,12,ink);
          rect(25,y-15,2,17,ink);
          rect(18,y-6,8,1,ink);
          lantern(9,y-15,.86);
          if(id==='A') return;
          person(edge+3,y+5,1.16,0,false,false,pink);
          c.save(); c.translate(W,H*.59); c.scale(-1,1);
          hand(27+3*sin(t),0,1.2,'#edb2a4'); c.restore();
          for(let i=0;i<7;i++) {
            const p=fract(i/7+age*.1), x=edge+6+55*p,y=H*(.51-.37*p)+3*sin(i);
            bubble(x,y,1-p,'#d8ddffad');
            star(x,y,p*1.6,cream);
          }
          return;
        }
        if(id==='C') {
          for(let i=0;i<4;i++) {
            const p=fract(t*.046+i/4),x=i%2?far:edge,y=H*(.91-.8*p);
            glow(x,y,14,gold);
            bubble(x,y,1.25-p*.65,'#ffe0a3');
            for(let j=0;j<5;j++) oval(x+10*p*cos(j*2.4),y+10*p*sin(j*2.4),1.6,.65,pink,j+t);
          }
        }
        if(id==='D'||id==='G') {
          lantern(edge,H*.48,id==='D'?.7+.65*smooth(progress):1-.57*progress);
          return;
        }
        glow(far,H*.32,32,gold);
        oval(far,H*.32,8,8,'#ffe69c');
        if(id!=='C') {
          rect(0,y-7,W,H,gradient(y-7,H,'#b96462','#462849'));
          for(let i=0;i<5;i++) {
            const p=fract(i/5+t*.029);
            const x=34-38*p,base=y-7+12*p;
            rect(x,base-53,1+p*3,54,'#593049');
            for(let j=0;j<5;j++) oval(x+9*sin(j*4),base-49+6*cos(j*4),8+p*7,10+p*5,j%2?'#9f4557':'#d45849');
          }
          const count=id==='F'?4:2;
          for(let i=0;i<count;i++) {
            const x=single&&i>=2?W-edge-11*(i-2):edge+i*11;
            person(x,y+3*(i%2),.95+.12*sin(i+seed),i%2?step:-step,false,false,i%2?gold:pink);
          }
        }
        for(let i=0;i<(id==='F'?28:16);i++) {
          const p=fract(noise(i)-t*.062),x=noise(i+seed)*W+sin(t+i)*3,y=H*p;
          if(i%5===0) bubble(x,y,.4+p*.56,'#ffdf93b3');
          else if(i%3) oval(x,y,1.42,.6,i%2?gold:'#ffac9c',i+t);
          else star(x,y,1+pulse*.35,cream);
        }
      }
      function paintSmokefree() {
        const y=H*.72;
        if(id==='D') { glow(edge,H*.47,6,mint); star(edge,H*.47,1,mint); return; }
        skyline(y,'#20213e',id==='A'?'#8d8da4':mint);
        rect(0,y,W,H-y,gradient(y,H,'#235267','#11152f'));
        if(id==='A'||id==='B') {
          const fog=id==='A'?1:1-smooth(progress*1.5);
          c.save(); c.globalAlpha=fog;
          for(let i=0;i<6;i++) oval(W*(noise(i)+1-fog),H*(.38+i*.06),W*.86,H*.12,'#bdafce44',.08*sin(i+t*.3));
          c.restore();
          if(id==='A') {
            rect(edge-7,y-H*.25,14,5,'#9684b377');
            line(edge-5,y-H*.25+2,edge+4,y-H*.25+2,1,'#82e2d99a');
            return;
          }
        }
        if('CEF'.includes(id)) glow(edge,y-19,24,'#31a49f');
        for(let i=0;i<9;i++) {
          const x=noise(i+seed)*W;
          poly('#48ffd430',x,y,x+2,y,x+sin(i)*7,y+noise(i+2)*26);
        }
        if(id==='G') return;
        if(id==='F') {
          glow(edge,y-22,36+5*pulse,mint);
          for(let i=0;i<16;i++) {
            const r=16+fract(t*.48+noise(i))*46;
            line(edge+r*cos(i),y-22+r*sin(i),edge+r*1.4*cos(i),y-22+r*1.4*sin(i),.8,'#7affca66');
          }
        }
        for(let i=0;i<12;i++) {
          const x=fract(noise(i)+t*.36)*W,y=H*(.27+.58*noise(i+seed));
          if(id==='E') ring(noise(i)*W,H*fract(i/12-t*.15),2+pulse,mint);
          else line(x,y,x-14,y+1,.55,i%2?'#96ff795c':'#51e8ff77');
        }
        if(id==='B') return;
        const x=edge+3*sin(t*.9), walk=id==='E';
        if(!walk) {
          c.save(); c.globalAlpha=.23;
          person(x-6,y+7,1.28,sin(phase*.5-.55),true,false,mint); c.restore();
        }
        person(x,y+7,1.28,step,!walk,false,mint);
      }
      function heart(x,y,s,f) {
        place(x,y,s,0,()=>path(f,'M0 4 C-9 -2 -3 -6 0 -2 C3 -6 9 -2 0 4'));
      }
      function paintCoffee() {
        const x=edge+2,y=H*.58, wood='#572f31',latte='#ffdfa8';
        const close=id==='C'||id==='D';
        if('AEF'.includes(id)) {
          glow(far,H*.28,38,latte);
          rect(W-28,0,1.5,H*.68,wood);
          rect(0,H*.38,W,1,wood);
          poly('#ffedb433',W-24,0,W,0,40,H,0,H);
        }
        rect(0,H*.66,W,H*.34,gradient(H*.66,H,'#ab6142',wood));
        for(let i=0;i<5;i++) line(0,H*(.67+i*.06),W,H*(.67+i*.06),.45,'#461f3044');
        if(id==='A') place(far,y,1,0,()=>{
          ring(9,0,6,wood,2);
          path(wood,'M-7 -9 H7 L11 11 H-11 L-9 1 L-18 -10 L-14 -10 L-7 -4Z M-8 -10 Q0 -17 8 -10Z');
          oval(0,-14,2,2,wood);
        });
        if(id==='F'&&(single||right)) {
          place(single?far:edge+6,H*.43,1.3,0,()=>{
            path('#22545a','M-17 26 Q-16 12 -3 10 L3 10 Q16 12 17 26Z');
            path(latte,'M-7 11 L0 18 L7 11Z');
            oval(0,-2,13,16,wood);
            oval(0,0,10,12,'#ecaa81');
            path(wood,'M-11 2 Q-5 -1 -3 -8 Q2 -2 11 -2 Q8 -16 -3 -13 Q-12 -12 -11 2');
            for(const k of [-4,4]) {
              oval(k,0,1,.85,wood); oval(k*1.5,3,1.8,1,pink);
            }
            path(wood,'M-4 4 Q0 7 4 4 Q0 11 -4 4');
          });
          for(let i=0;i<8;i++) heart(noise(i)*W,H*fract(i/8-t*.055),.45+.06*pulse,pink);
        }
        const cy=id==='D'?H*.5:y;
        if(id==='F'&&!single && right) return;
        place(id==='D'?Math.max(24,x):x,cy,close?1.43:1,0,()=>{
          oval(0,11,15,3,'#41213266');
          oval(0,10,15,2.6,latte);
          ring(10,3,4,cream,2);
          path(cream,'M-11 -3 Q-11 11 0 11 Q11 11 11 -3Z');
          path('#319586','M-10 2 Q0 6 10 2 L9 5 Q0 9 -9 5Z');
          oval(0,-3,11,4,cream);
          oval(0,-3,10,3.3,'#8f472a');
          if(id==='D') place(0,-3,1.46,.43*sin(t*.36),()=>{
            ring(0,0,10,cream,2);
            oval(0,0,9,9,'#b76c39');
            for(let i=0;i<4;i++) heart(0,2-i*1.5,(1.6-i*.32)*smooth(progress*4-i*.5),i%2?'#cf864a':cream);
          });
          if(id==='B') {
            c.beginPath(); c.moveTo(-1,-3); c.bezierCurveTo(5,-13,1+2*sin(t),-17,8,-26);
            c.strokeStyle=cream; c.lineWidth=1.6+.25*pulse; c.stroke();
            poly(mint,7,-26,13,-40,24,-33,17,-22);
            for(let i=0;i<10;i++) {
              const p=fract(i/10+t*.43),bx=-6+sin(i+p*4)*2,by=-38+32*p;
              oval(bx,by,1.1,1.7,wood,p*5); oval(bx,by,.16,1.2,'#c1875b',p*5);
            }
          } else if(id!=='D') {
            for(let i=0;i<3;i++) {
              const p=fract(t*.24+i/3),sx=i*5-5;
              c.beginPath(); c.moveTo(sx,-8-p*6);
              c.bezierCurveTo(sx-7,-14-p*7,sx+8,-19-p*8,sx+sin(t+i)*3,-24-p*10);
              c.strokeStyle='rgba(255,241,203,'+sin(p*Math.PI)*(id==='G'?.45*(1-progress):.57)+')';
              c.lineWidth=.9; c.stroke();
            }
          }
        });
        if(id==='E') {
          hand(x-3,y+10,1,'#ca785a');
          c.save(); c.translate(W,0); c.scale(-1,1);
          hand(W-x-8-19*(1-smooth(progress*2)),y+10,1,'#f4b38b'); c.restore();
        }
        if(close||id==='F') dust(18,'#ffedb7',.034);
      }
      function plane(x,y,s) {
        place(x,y,s,-.19,()=>path(navy,'M-15 -6 L-12 -6 L-7 -1 L-2 -1 L-8 -10 L-5 -10 L5 -1 Q15 -2 16 1 Q14 3 4 3 L-6 9 L-9 9 L-3 3 L-13 2Z'));
      }
      function paintTravel() {
        const y=H*.69;
        glow(far,H*.36,34,gold);
        oval(far,H*.36,7,7,'#ffdc95');
        if(id==='F') {
          star(edge+progress*24,H*.26,1+pulse*.23,cream); return;
        }
        for(let i=0;i<8;i++) {
          const r=i%2?9:16;
          const x=fract(noise(i+seed)-t*r*.002)*(W+60)-30;
          place(x,H*(.15+.47*noise(i+5)),r,0,()=>path('#fffae35c','M-2 0 Q-1.6 -.5 -1 -.32 Q-.55 -1.48 .36 -.48 Q1 -.61 1.7 0Z'));
        }
        if(id==='C') {
          plane(edge+8+6*sin(t*.21),H*(.52-.25*progress)+2*sin(t),1.1);
          return;
        }
        if(id==='D'||id==='E') {
          poly('#6a4772',0,y,0,y-33,W*.36,y-8,W*.83,y-31,W,y-26,W,y);
          skyline(y,'#392d55',gold);
          rect(0,y,W,H-y,gradient(y,H,'#aa6767','#342850'));
          for(let i=0;i<16;i++) {
            const x=noise(i)*W;
            rect(x,y+noise(i+5)*12,2+sin(t+i),.56,'#ffd981aa');
          }
          if(id==='E') {
            rect(0,y+10,W,H,navy);
            person(edge,y+12,1.33+.018*pulse,0,false,true,gold);
            dust(19,'#ffdf9c',.029);
          }
          return;
        }
        rect(0,y-5,W,H,gradient(y,H,'#414571','#151833'));
        if(id==='B') {
          for(let i=0;i<14;i++) star(i*W/14,y-3,.7+.3*sin(i+phase),gold);
          plane(edge+10+12*progress,y-14,1.8);
        }
        for(let i=0;i<4;i++) rect(i*W/3.4,0,1.7,y,navy);
        rect(0,y,W,2,ink);
        if(id==='A') {
          rect(3,H*.14,29,16,ink);
          for(let i=0;i<3;i++) {
            rect(12,H*.17+i*4,12-i*2,.8,gold);
            plane(8,H*.17+i*4,.14);
            rect(6,H*.17+i*4,3,1,mint);
          }
          place(edge,y+6,1,0,()=>{
            ring(0,-20,5,ink,1.6,2);
            rect(-8,-18,16,18,ink);
            for(const k of [-5,5]) {
              oval(k,1,1.5,1.5,ink); rect(k,-16,.6,14,'#42507a');
            }
            rect(0,-16,4,6,gold);
          });
        }
      }
      function gem(x,y,r,angle,f,g) {
        place(x,y,r,angle,()=>{
          poly(f,0,-1,.74,0,0,1,-.74,0);
          poly(g,0,-1,.74,0,0,.25);
          poly('#ffffff62',0,-1,0,.25,-.74,0);
          poly('#110e4566',0,1,0,.25,.74,0);
        });
      }
      function paintSignal() {
        const x=edge+3,y=.41*H, end=id==='E', converge=end?smooth(progress*1.5):0;
        dust(22,'#9fbeffab',.018);
        if(end) c.globalAlpha=1-.84*smooth(progress*3-2);
        if(id==='B'||end) {
          let px=x,py=y;
          for(let i=0;i<18;i++) {
            const nx=x+(noise(i+seed)*W-x)*(1-converge);
            const ny=y+(noise(i+4)*H-y)*(1-converge);
            line(px,py,nx,ny,.35,'#8baeff66');
            gem(nx,ny,1.3+.25*sin(i+t),0,a,b);
            px=nx; py=ny;
          }
          if(!end) {
            for(let i=0;i<5;i++) for(const k of [-1,1])
              line(0,i*16,32,i*16+k*32,.4,'#b681ff66');
            return;
          }
        }
        if(id==='D') for(let i=0;i<16;i++) {
          const x=W*noise(i+seed),y=H*fract(noise(i+3)-t*.19);
          rect(x,y,1.2,36,i%2?'#43ebff52':'#c178ff52');
          gem(x,y,1.7+noise(i)*3,t+i,b,a);
        }
        if(id==='A') c.globalAlpha=.22+.78*smooth(age/4);
        for(let i=0;i<3;i++) {
          const p=fract(i/3+phase/tau/6);
          ring(x,y,8+36*p,'rgba(93,226,255,'+(.54*sin(Math.PI*p))+')',.65);
        }
        if(id==='C') for(let i=0;i<6;i++) {
          const angle=i*tau/6+t*.83;
          gem(x+19*cos(angle),y+24*sin(angle),3,angle,b,a);
        }
        glow(x,y,21+pulse*2,a);
        gem(x,y,10+pulse+6*converge,t*.22,a,b);
      }
      function paintPrism() {
        const x=single?W/2:W*.926,y=H*.41, end=id==='F';
        const speed=id==='A'?.22:id==='B'?.54:id==='D'?.65+progress*.32:1;
        const scale=end?1-smooth(progress*1.45):1;
        if(id==='A') dust(22,'#9feaffad',.035);
        if(id==='C') {
          for(let i=0;i<3;i++) {
            const sides=i===1?3:6, r=16-i*2;
            place(edge,H*(.25+.25*i),r,t*(i%2?-.5:.38),()=>{
              for(let j=0;j<sides;j++) {
                const k=j*tau/sides,l=k+tau/sides;
                poly(j%2?'#28dbff80':'#ff45cb88',0,0,cos(k),sin(k),cos(l),sin(l));
                line(cos(k),sin(k),cos(l),sin(l),.05,j%2?a:b);
              }
            });
          }
          return;
        }
        if(end) c.globalAlpha=scale;
        for(let i=0;i<7;i++) {
          const p=fract(i/7-age*speed*.38),r=(.06+p*p)*scale;
          const dx=x*r*1.45,dy=H*r*.69;
          c.strokeStyle=i%2?'#ff51ce70':'#44ccff80';
          c.lineWidth=.14+r*1.15;
          c.strokeRect(x-dx,y-dy,2*dx,2*dy);
        }
        if(id==='D') for(const sign of [-1,1]) {
          line(x,y,x+sign*W*.56,H,1,a);
          for(let i=0;i<10;i++) {
            const p=fract(i/10+age*speed*.37)**2;
            rect(x+sign*W*.56*p,y+(H-y)*p,sign*p*7,p*4,i%2?a:b);
          }
        }
        if(id!=='A') for(let i=0;i<30;i++) {
          const k=tau*noise(i+seed),d=fract(noise(i)-age*speed*.43)**2*scale;
          const dx=cos(k)*d*W,dy=sin(k)*d*H;
          line(x+dx,y+dy,x+dx*1.55,y+dy*1.55,.16+d*1.6,i%2?'#ff4fd889':'#47c7ff99');
          if(id==='E'&&i%3===0) gem(x+dx,y+dy,d*6,t+i,a,b);
        }
        if(end) {
          c.globalAlpha=1-smooth(progress*3-2);
          glow(x,y,12,'#b0cbff'); star(x,y,2,cream);
        }
      }
      function paintCathedral() {
        const x=single?W/2:W*.926,y=H*.8;
        dust(18,'#ffd59199',.023);
        if(id==='C') {
          place(edge,H*.32,13,t*.04,()=>{
            for(let i=0;i<12;i++) {
              const k=i*tau/12;
              oval(.54*cos(k),.54*sin(k),.44,.116,i%3?a:b,k);
            }
            ring(0,0,1.06,b,.05); ring(0,0,.27,b,.05);
          });
        }
        if(id==='E'||id==='F') for(let i=0;i<20;i++) {
          const x=W*noise(i+seed),y=H*fract(noise(i)+(id==='E'?-.23:.32)*t);
          rect(x,y,.45+noise(i)*2,32,i%2?'#ffda7452':'#ff558966');
          star(x,y,1.2,i%2?a:b);
        }
        if(id==='G') c.globalAlpha=1-.8*smooth(progress*3-2);
        for(let i=0;i<5;i++) {
          const p=id==='G'?smooth(progress*1.45):0;
          const r=.99-(1-p)*i*.14;
          const top=y-H*r*(.74+(id==='E'?progress*.36:0));
          const dx=x*r,base=y+(r-.7)*H*.46;
          c.beginPath(); c.moveTo(x-dx,base); c.lineTo(x-dx,top+H*r*.36);
          c.quadraticCurveTo(x-dx,top+H*r*.13,x,top);
          c.quadraticCurveTo(x+dx,top+H*r*.13,x+dx,top+H*r*.36);
          c.lineTo(x+dx,base);
          c.strokeStyle=i%2?b:a;
          c.lineWidth=r*(id==='D'||id==='F'?1.4+.84*sin(i*1.5-phase*.25):.8);
          c.stroke();
          for(const sign of [-1,1]) {
            const xx=x+sign*dx,cap=top+H*r*.36;
            if(id==='B'||id==='C') {
              rect(xx-2,cap,4,base-cap,ink);
              rect(xx-1,cap,.6,base-cap,b);
              gem(xx,cap,4.5,0,b,a);
              poly('#ffaf733b',xx-2,base,xx+2,base,xx+6,H,xx-6,H);
            }
            if(id==='D') lantern(xx,base-5,.62+.05*sin(t+i));
          }
        }
      }
      switch(scene.theme) {
        case 'kindword': paintKindword(); break;
        case 'smokefree': paintSmokefree(); break;
        case 'coffee': paintCoffee(); break;
        case 'travel': paintTravel(); break;
        case 'signal': paintSignal(); break;
        case 'prism': paintPrism(); break;
        case 'cathedral': paintCathedral(); break;
      }
      // 노트가 지나는 중앙은 세부 대비를 줄이고 양쪽 패널의 접합부를 어둡게 한다.
      c.globalAlpha=1;
      const shade=c.createLinearGradient(0,0,W,0);
      shade.addColorStop(0,'#100f2922');
      shade.addColorStop(single?.16:.35,'#100f2930');
      shade.addColorStop(single?.37:.76,'#100f29bc');
      shade.addColorStop(single?.63:1,'#100f29bc');
      if(single) shade.addColorStop(.84,'#100f2930');
      if(single) shade.addColorStop(1,'#100f2922');
      rect(0,0,W,H,shade);
      c.restore();
    }
    if(!train && scene.theme!=='school') return landscape();
    const horizon=h*.55;
    rect(0,0,w,h,gradient(0,horizon,cut.sky[0],cut.middle,cut.sky[1]));
    const sx=w*(single?(train?.8:climax?.32:.16):right?.73:climax?.42:.29)+u*.022*Math.sin(t*.11);
    const sy=h*(climax?.255:.295);
    if((!train && (!right || climax)) || (train && fast && (right || single || climax))) {
      const r=u*(climax?.19:.114);
      glow(sx,sy,r*3.6,'#ffdf8b');
      if(!train) for(let i=0;i<15;i++) {
        const a=t*.027+i*tau/15, b=a+.045+noise(i)*.17, l=h+w;
        poly(climax?'#fff7c437':'#fffcee25',sx,sy,sx+l*Math.cos(a),sy+l*Math.sin(a),sx+l*Math.cos(b),sy+l*Math.sin(b));
      }
      oval(sx,sy,r,r,gradient(sy-r,sy+r,'#ffffed',train?'#ffc457':'#fff1ac'));
    }
    if(!train) {
      for(let i=0;i<(single?7:4);i++) {
        const size=u*(.065+.09*noise(seed+i));
        c.save();
        c.translate(fract(noise(i+seed+7)+t*.014)*(w+size*4)-size*2,h*(.14+noise(i+seed)*.2));
        c.scale(size,size*.68);
        path('#ffffffad','M-2 0 Q-1.9 -.37 -1.3 -.23 Q-1.09 -1 -.43 -.65 Q.1 -1.66 .85 -.49 Q1.47 -.68 1.62 -.17 L2.2 0Z');
        path('#fffef8a6','M-1.5 .1 L1.79 .07 Q.53 .24 -1.5 .1');
        c.restore();
      }
    }

    function tree(x,y,s,blossom) {
      c.save(); c.translate(x,y); c.scale(s,s);
      path('#594251','M-9 30 L-4 -42 L-42 -84 L-6 -56 L2 -121 L7 -69 L39 -103 L6 -52 L11 30Z');
      const colors=blossom?['#ad5578','#ed8198','#ffb6bd','#ffe1cd']:['#175b69','#288777','#7dcb80','#ccea92'];
      for(let i=0;i<32;i++) {
        const a=i*2.4, d=55*Math.sqrt(noise(i+seed));
        const dx=d*Math.cos(a), dy=d*.68*Math.sin(a);
        oval(dx,-104+dy,24,22,colors[i<12?0:dy>5?1:2]);
        oval(dx-5,-120+dy,11,7,colors[i<12?1:3],-.46);
      }
      c.restore();
    }
    function campus() {
      const y=h*(id==='A'?.34:id==='B'?.48:.41);
      const block=u*.23;
      const drift=u*.033*Math.sin(t*.35+seed);
      const base=h*.63;
      if(!right && !(single && id==='C')) {
        rect(0,y,w,base-y,'#ffc593');
        const rows=3;
        const dh=(base-y)/rows;
        for(let j=0;j<rows;j++) {
          const top=y+dh*j;
          rect(0,top,w,dh*.12,'#fff0cb');
          rect(0,top+dh*.12,w,dh*.07,'#ba7674');
          for(let i=-2;i<w/block+2;i++) {
            const x=i*block+drift;
            rect(x,top+dh*.24,block*.8,dh*.6,gradient(top,top+dh,'#246189','#addcde'));
            poly('#ffffff4d',x,top+dh*.84,x+block*.32,top+dh*.24,x+block*.5,top+dh*.24,x+block*.19,top+dh*.84);
            rect(x+block*.39,top+dh*.24,block*.035,dh*.6,cream);
            rect(x-block*.03,top+dh*.84,block*.86,dh*.06,cream);
          }
        }
        const tower=(single?.26:right?.16:.68)*w+drift, r=block*.39;
        rect(tower-r,y-r*1.35,r*2,base-y+r*1.35,'#fa945f');
        poly('#314961',tower-r*1.35,y-r*1.26,tower,y-r*2.1,tower+r*1.35,y-r*1.26);
        oval(tower,y-r*.55,r*.59,r*.59,navy);
        oval(tower,y-r*.55,r*.51,r*.51,cream);
        line(tower,y-r*.55,tower+r*.27,y-r*.42,r*.068,navy);
        line(tower,y-r*.55,tower,y-r*.94,r*.068,navy);
      } else {
        // 반대편은 교사 대신 언덕과 가로수 사이로 굽는 산책로.
        for(let i=0;i<9;i++) {
          oval(i*w/7,base,w*.23,u*(.27+noise(i)*.25),i%2?'#60bba4':'#368c85');
        }
        for(let i=0;i<14;i++) {
          const x=w*fract(i/14+t*.017);
          rect(x,base-u*.17,u*.025,u*.18,cream);
        }
        rect(0,base-u*.14,w,u*.025,cream);
        rect(0,base-u*.07,w,u*.018,cream);
        tree(w*.13,base-u*.04,u*.0026,false);
      }
      rect(0,base,w,h,gradient(base,h,'#ffedbe','#d49489'));
      const van=w*(right?.22:.67);
      for(let i=-4;i<=4;i++) line(van+i*w*.08,base,van+i*w*.52,h,u*.005,'#ba827766');
      for(let i=0;i<8;i++) {
        const d=fract((i+(id==='C'?t*1.5:0))/8)**2;
        rect(0,base+d*(h-base),w,u*.006,'#fff3c8aa');
      }
      if(right || id==='C') {
        poly('#64ba84',0,base,van-w*.055,base,0,h);
        poly('#389e78',w,base,van+w*.055,base,w,h);
        for(let i=0;i<12;i++) {
          const a=fract(i/12+t*.09);
          oval(w*(1-a*.18),base+(h-base)*a,u*.032,u*.013,'#aee481',-.5);
        }
      }
      tree(right?w*.82:w*.06,base-u*.08,u*(right?.0026:.0018),climax||right);
      if(single || right) tree(w*.965,base-u*.05,u*.0032,id==='B');
      if(!right && !(single && id==='C')) {
        const bw=u*(single?.108:.129);
        const gx=single?w*.34:w*.09;
        const gy=base-u*.39;
        for(const x of [gx,single?w*.68:w*.92]) {
          rect(x-bw*.5,gy,bw,u*.46,'#a95650');
          for(let i=0;i<9;i++) {
            rect(x-bw*.5,gy+i*u*.05,bw,u*.006,'#ffc297');
            rect(x+(i%2?.1:-.24)*bw,gy+i*u*.05,u*.006,u*.05,'#ffc297');
          }
          rect(x-bw*.72,gy-u*.022,bw*1.44,u*.04,cream);
          rect(x-bw*.46,gy+u*.07,bw*.91,u*.125,'#24405c');
          star(x,gy+u*.13,bw*.37,'#ffde81');
        }
      }
    }

    // 발을 기준으로 회전하는 팔다리, 재킷과 가방, 머리카락, 얼굴을 따로 그린다.
    function student(x,floor,s,friend) {
      c.save(); c.translate(x,floor); c.scale(friend?-s:s,s);
      const hair=friend?'#492e50':'#192044', dark=friend?'#321f42':'#151736';
      const jacket=friend?'#334a76':'#29305b', skin='#ffcca6';
      const wave=id==='B'||climax||(single && id==='A' && !friend);
      const walk=id==='C'||(friend&&id==='A');
      const stride=walk?step*(friend?-21:21):3;
      const bob=(walk?5:2)*pulse;
      oval(0,0,43,6,'#71364955');
      c.lineCap='round';
      for(const sign of [-1,1]) {
        const foot=sign*(11+stride), lift=walk?Math.max(0,-sign*Math.cos(phase*.5))*8:0;
        line(sign*10,-62-bob,foot,-10-lift,14,dark);
        line(foot,-21-lift,foot,-11-lift,10,cream);
        line(foot,-6-lift,foot+10,-6-lift,12,navy);
        line(foot-4,-1-lift,foot+14,-1-lift,2,'#ebb57f');
      }
      c.translate(0,-127-bob);
      path('#884559','M-22 6 Q-46 3 -44 30 L-41 60 Q-30 67 -16 58 L-11 16Z');
      path('#ef875b','M-39 14 Q-36 8 -26 10 L-24 39 L-40 36Z');
      rect(-41,40,16,13,'#ffba74'); rect(-38,43,11,2,cream);
      if(friend) {
        c.save();c.translate(-25,-20);c.rotate(.09*Math.sin(phase));
        path(hair,'M6 5 Q-26 -26 -27 12 Q-23 46 -45 49 Q-13 56 -9 29 L-12 42 Q3 32 6 5');
        oval(-3,4,6,8,pink);c.restore();
      }
      path(jacket,'M-25 15 Q-3 4 22 16 L29 68 L-30 68Z');
      path('#171d40','M-20 27 L-14 55 L24 56 L28 68 L-29 68Z');
      path(cream,'M-16 16 L15 14 L1 43Z');
      path('#6980af','M-21 16 L-14 32 L-9 30 L0 48 L-13 14Z M19 16 L14 31 L9 29 L1 48 L12 14Z');
      path(pink,'M-7 21 L6 21 L4 28 L8 39 L1 46 L-5 39 L-2 28Z');
      if(friend) path('#e45877','M0 26 L-12 20 L-10 34 L0 28 L11 33 L13 21Z');
      for(let i=0;i<2;i++) oval(1,51+i*8,1.7,1.7,'#ffd276');
      line(-21,20,-14,48,6,'#bd7359');line(-22,22,-16,45,2,'#ffc57c');
      line(-24,25,-19,49,12,jacket); oval(-17,45,6,7,skin);
      const elbow=wave?37:30;
      line(17,24,elbow,37,14,jacket);
      c.save(); c.translate(elbow,37);
      c.rotate(wave?.33+(climax?.42:.27)*Math.sin(phase+Number(friend)) : Math.PI-stride*.023);
      line(0,0,0,-27,13,jacket);line(0,-26,0,-30,12,cream);
      oval(0,-37,7,9,skin);
      for(let i=-2;i<2;i++) line(i*3,-40,i*4,-49+Math.abs(i)*2,3.3,skin);
      line(-4,-36,-10,-41,4,skin);
      c.restore();
      c.save(); c.rotate((friend?-.08:.04)+.024*Math.sin(phase));
      oval(0,-9,34,33,dark);
      oval(-26,-1,7,8,skin);
      path(skin,'M-27 -18 Q-31 13 -11 19 Q10 27 25 12 Q33 3 27 -22Z');
      path(hair,'M-30 4 Q-45 -11 -30 -30 L-38 -28 Q-25 -46 -8 -40 Q-1 -49 6 -42 Q38 -42 35 -7 L31 5 L22 -17 L21 -10 L9 -21 Q6 -11 -9 -7 L-5 -16 Q-19 -5 -23 -7 L-25 8Z');
      path(friend?'#a85a6d':'#425181','M-29 -22 Q-18 -41 8 -34 L2 -30 L14 -32 Q-1 -29 -13 -23 L-10 -29Z');
      if(friend) {line(-26,-18,-17,-11,3,'#ffba64');line(-28,-13,-21,-7,2,pink);}
      for(const a of [-10,15]) {
        oval(a,8,6,2.7,'#ff9587');
        if(friend || climax) {
          c.strokeStyle=dark;c.lineWidth=2.6;c.beginPath();c.arc(a,3,4,Math.PI,tau);c.stroke();
        } else {
          oval(a,0,4,6,dark);oval(a+1,-2,1.6,1.7,'white');
        }
      }
      path('#913956','M-3 8 Q2 10 9 8 Q4 20 -3 8');
      oval(3,12,3,1.2,pink);
      c.restore(); c.restore();
    }
    function city() {
      for(let j=0;j<2;j++) {
        const n=13, pitch=w/n;
        const offset=(t*(id==='A'?.002:.018)+travel*.014)*(1+j*1.7);
        for(let i=0;i<=n;i++) {
          const x=fract(i/(n+1)+offset)*(w+pitch)-pitch;
          const y=horizon-h*(.035+noise(i+seed+j*29)*.18-j*.084);
          const shade=j?(climax?'#492951':'#1d2048'):(fast?'#b9555f':'#453663');
          rect(x,y,pitch+1,h-y,shade);
          if(i%3===0) {
            rect(x+pitch*.15,y-pitch*.3,pitch*.55,pitch*.31,shade);
            line(x+.4*pitch,y,x+.4*pitch,y-pitch,1.5,shade);
            oval(x+.4*pitch,y-pitch,1.4,1.4,'#ff926b');
          }
          for(let row=0;row<5;row++) for(let k=0;k<3;k++) {
            if(noise(53*i+row*3+k+seed)>.52)
              rect(x+pitch*(.11+k*.28),y+pitch*(.21+row*.33),pitch*.14,pitch*.14,j?'#ffbd75':'#f49b8e');
          }
        }
      }
    }
    function roomView() {
      for(let i=0;i<26;i++) star(w*noise(i+seed),h*.37*noise(i+33),u*.009,'#fff3c999');
      if(!right) {
        oval(w*.28,h*.23,u*.064,u*.064,'#ffdfb1');
        oval(w*.303,h*.21,u*.058,u*.058,'#303769');
      }
      const x=w*(right?.26:.63);
      rect(x,0,u*.03,h,navy); rect(0,h*.32,w,u*.016,navy);
      rect(0,h*.68,w,h,'#111531');rect(0,h*.68,w,u*.019,'#a16881');
      c.save(); if(right) {c.translate(w,0);c.scale(-1,1);}
      c.scale(w/400,h/800);
      c.translate(4*Math.sin(t*1.5),0);
      path('#16132e','M-8 0 H160 Q133 264 48 402 L100 713 L-8 730Z');
      path('#382652','M30 0 H106 Q92 229 34 387 Q62 173 30 0 M40 414 L78 675 L42 681Z');
      rect(0,396,56,12,'#c58067'); c.restore();
      if(right||single) {
        const x=w*.72,y=h*.68;
        rect(x-u*.059,y-u*.11,u*.12,u*.11,'#100f24');
        for(let i=-2;i<=2;i++) oval(x+i*u*.019,y-u*.146,u*.024,u*.088,'#10152c',i*.52);
      } else {
        oval(w*.36,h*.68-u*.068,u*.075,u*.075,'#a34d60');
        oval(w*.36,h*.68-u*.068,u*.06,u*.06,'#ffce99');
        line(w*.36,h*.68-u*.068,w*.36,h*.68-u*.11,3,navy);
        line(w*.36,h*.68-u*.068,w*.39,h*.68-u*.05,3,navy);
      }
      if(single) {
        rect(w*.82,0,w*.18,h,'#17162e');
        oval(w*.22,h*.61,u*.092,u*.092,'#e18084');
        oval(w*.22,h*.61,u*.069,u*.069,'#ffdfaa');
        line(w*.22,h*.61,w*.22,h*.56,1.5,navy);
        line(w*.22,h*.61,w*.23,h*.61,1.5,navy);
      }
      const lid=still?0:.42*h*(1-smooth(t/3.6));
      rect(0,0,w,lid,'#10122c');rect(0,h-lid,w,lid,'#10122c');
    }
    function railway() {
      const vx=w*(single?(fast?.52:.71):right?.29:.79)+sway*u;
      const vy=h*(right?.46:.52)+u*.007*Math.cos(phase);

      rect(0,vy,w,h-vy,gradient(vy,h,'#48294e','#0e1028'));
      if(id==='C' && !right) {
        const tunnelSize=single?h*1.28:Math.max(w,h)*.94;
        for(let i=0;i<7;i++) {
          const d=fract((i+travel*.55)/7)**1.6;
          const radius=d*tunnelSize;
          c.beginPath();c.arc(vx,vy,radius,Math.PI,tau);
          c.lineWidth=radius*.17+.5;c.strokeStyle='#211935';c.stroke();
          for(const sign of [-1,1]) {
            line(vx+sign*radius*.59,vy-radius*.72,vx+sign*radius*.79,vy-radius*.49,
              1+radius*.032,'#ffcf86');
          }
        }
      }
      for(let i=0;i<22;i++) {
        const d=fract((i+travel*1.65)/22)**2.05;
        rect(vx-d*w*.73,vy+(h-vy)*d,w*d*1.46,d*u*.033,'#99605b');
      }
      for(const s of [-1,1]) {
        for(const k of [.41,.8]) {
          const x=vx+s*w*k;
          line(vx,vy,x,h,u*.023,'#201833');
          poly('#ffd09c',vx,vy,x-u*.008,h,x+u*.008,h);
        }
        line(vx,vy,w*(s<0?0:1),h*.12,1.5,'#4b2c47');
      }
      if(!right && !fast) {
        const left=single?w*.02:0;
        poly('#84718a',left,vy,vx,vy,left,h*1.22);
        poly('#ffcb67',vx,vy,left,h*1.12,left,h*1.2);
        if(id==='B') {
          poly('#171933',0,0,w*.56,0,vx,vy*.67,0,vy*.29);
          for(let i=0;i<6;i++) {
            const d=fract((i+travel*.19)/6)**1.38;
            const x=vx*(1-d);
            line(x,vy*(.62-.48*d),x,vy+h*.43*d,u*(.007+.045*d),navy);
            line(x,vy*(.62-.48*d),x-u*.14*d,vy*(.56-.48*d),u*.019,cream);
          }
          const x=w*.12, y=h*.23;
          rect(x,y,u*.35,u*.137,navy);rect(x,y,u*.35,u*.016,'#66d9dc');
          line(x+u*.048,y+u*.076,x+u*.29,y+u*.076,u*.011,cream);
          poly(cream,x+u*.31,y+u*.076,x+u*.25,y+u*.043,x+u*.25,y+u*.11);
          for(let i=0;i<3;i++) oval(x+u*(.065+i*.065),y+u*.076,u*.018,u*.018,i===1?pink:cream);
        }
      }
      // 전동차 외벽과 창틀은 선로와 같은 소실점을 쓴다.
      const edge=single?(fast?w:0):right?w:0;
      const roof=vy-h*(right?.32:.24);
      const bottom=vy+h*(right?.22:.16);

      const X=d=>vx+(edge-vx)*d, Y=(d,y)=>vy+(y-vy)*d;
      if(right || climax || single || id==='B') {
        const max=right?1:single?(fast?1:.48):.58;
        poly(climax?'#201a3d':'#e6bdaf',vx,vy,X(max),Y(max,roof),X(max),Y(max,bottom));
        for(let i=0;i<13;i++) {
          const d=fract((i+travel*.68)/13);
          const a=max*d*d, b=max*Math.min(1,d+.057)**2;
          const top=roof+h*.055, low=vy+h*.026;
          poly(climax?'#ffb756':'#27294d',X(a),Y(a,top),X(b),Y(b,top),X(b),Y(b,low),X(a),Y(a,low));
          line(X(b),Y(b,top),X(b),Y(b,low),u*.009*b+.3,'#fff1cd');
          line(X(a),Y(a,low),X(b),Y(b,top),u*.019*a+.2,'#fff1df48');
        }
        line(vx,vy,X(max),Y(max,bottom-h*.05),u*.013,'#ff634f');
        line(vx,vy,X(max),Y(max,roof),u*.008,navy);
      }
      if(fast) for(let i=0;i<28;i++) {
        const a=noise(i+seed)*tau;
        const d=fract(noise(i)+travel*.15);
        const len=d*(1.13+pulse*.045);
        line(vx+Math.cos(a)*d*w,vy+Math.sin(a)*d*h,vx+Math.cos(a)*len*w,vy+Math.sin(a)*len*h,
          u*.005*d+.2,i%3?'#ffcd8959':'#ffe5c3ad');
      }
      glow(vx,vy,u*(.22+pulse*.036),climax?'#ffcb77':'#ff9057');
      if(bridge) rect(0,0,w,h,'rgba(255,221,206,'+.3*bridge+')');
    }
    if(train) {
      city();
      if(id==='A') roomView(); else railway();
    } else {
      campus();
      const size=Math.min(room/(id==='B'?112:id==='A'?201:144),h/(climax?305:360));
      const ground=h*(id==='B'?.76:.71);
      if(single) {
        const positions={
          A:[.32,.69,.86,.71], B:[.25,.75,1,.79],
          C:[.30,.68,.94,.72], D:[.26,.74,1.08,.76]
        }[id];
        const [leftX,rightX,scale,base]=positions;
        student(w*leftX,h*base,size*scale,false);
        student(w*rightX,h*base,size*scale*.98,true);
      } else {
        student(anchor,ground,size,right);
        if(right && id==='C' && room>u*.85) student(w*.18,h*.652,size*.62,false);
      }
      for(let i=0;i<50;i++) {
        const x=noise(i+seed)*w;
        const y=h*(.68+.18*noise(i+9));
        if(x>w*.16&&x<w*.84) continue;
        const r=u*(.009+.019*noise(i+4));
        line(x,y,x+r,y+r*3,2,'#317c69');
        for(let k=0;k<5;k++) oval(x+r*.62*Math.cos(k*tau/5),y+r*.62*Math.sin(k*tau/5),r*.54,r*.54,i%2?'#ff91ae':'#fff6e0');
        oval(x,y,r*.38,r*.38,'#ffc14c');
      }
      for(let i=0;i<(climax?36:24);i++) {
        const x=w*fract(noise(i+seed)+t*.043+.012*Math.sin(phase+i));
        const y=h*fract(noise(i+17)+t*.095-.012*pulse);
        const r=u*(.009+.014*noise(i+31));
        if(i%4===0) star(x,y,r*(1+pulse),'#fffbe8');
        else oval(x,y,r,r*.48,i%2?'#ff9ab9de':'#fff5e8de',t*2+i);
      }
      if(climax) rect(0,0,w,h,'rgba(255,232,152,'+(.045+.045*pulse)+')');
    }
  }
  function create(canvas, caption, scenes) {
    const ctx = canvas.getContext('2d');
    const buffer = document.createElement('canvas');
    const layer = buffer.getContext('2d');
    let scene, clock, options, frozen, last, current, dirty;
    let slowStrikes = 0, lowPower = false, startedAt = null;
    function stop() {
      canvas.hidden = caption.hidden = true;
      caption.textContent = '';
      scene = clock = current = null;
      frozen = false;
      last = 0;
      slowStrikes = 0;
      lowPower = false;
      startedAt = null;
    }
    function configure(settings, reduced) {
      options = {on:settings.bgaOn, lyrics:settings.lyricsOn, reduced};
      canvas.style.opacity = String(clamp(settings.bgBrightness));
      dirty = true;
      if (!options.on) canvas.hidden = true;
      if (!options.lyrics) caption.hidden = true;
      if (scene) safeTick();
    }
    function start(song, getTime) {
      stop();
      if (!Object.prototype.hasOwnProperty.call(scenes,song.id)) return;
      scene = scenes[song.id];
      clock = getTime;
      dirty = true;
      safeTick();
    }
    function draw(cut, t, alpha) {
      const w = canvas.width, h = canvas.height;
      const single = w <= h;
      const overlap = single ? 0 : Math.round(w*.04);
      const panel = single ? w : Math.ceil(w/2) + overlap;
      if (panel <= 0) return;
      for (let side=0;side<(single ? 1 : 2);side++) {
        if (buffer.width !== panel || buffer.height !== h) {
          buffer.width = panel;
          buffer.height = h;
        }
        paint(layer,panel,h,scene,cut,t,options.reduced,side===1,single);
        // 양쪽 원화의 경계가 기어 중앙에서 잘리지 않게 겹치는 부분만 합성한다.
        if (side && overlap) {
          const fade = layer.createLinearGradient(0,0,2*panel-w,0);
          fade.addColorStop(0,'#000');
          fade.addColorStop(1,'transparent');
          layer.save();
          layer.globalCompositeOperation = 'destination-out';
          layer.fillStyle = fade;
          layer.fillRect(0,0,2*panel-w,h);
          layer.restore();
        }
        ctx.globalAlpha = alpha;
        ctx.drawImage(buffer,side ? w-panel : 0,0);
      }
      ctx.globalAlpha = 1;
    }
    function tick() {
      if (!scene) return false;
      if (frozen && !dirty) return !canvas.hidden;
      const t = frozen ? last : Math.max(0, clock());
      const cut = cutAt(scene,Math.min(t,scene.durationSec - .0001));
      const text = options.lyrics ? lyricAt(scene,t) : '';
      if (caption.textContent !== text) caption.textContent = text;
      if (caption.hidden !== !text) caption.hidden = !text;
      if (!options.on || !ctx || !layer || !cut) {
        if (!canvas.hidden) canvas.hidden = true;
        current = cut;
        last = t;
        return false;
      }
      if (startedAt === null) startedAt = t;
      const delta = t - last;
      if (!shouldDraw(dirty,current,cut,options.reduced,delta,lowPower ? LOW_INTERVAL : NORMAL_INTERVAL)) return true;
      if (dirty || canvas.hidden) {
        canvas.hidden = false;
        const box = canvas.getBoundingClientRect();
        const ratio = Math.min(1.5,window.devicePixelRatio||1,1600/Math.max(box.width,box.height));
        canvas.width = Math.round(box.width*ratio);
        canvas.height = Math.round(box.height*ratio);
      }
      const previous = scene.cuts[scene.cuts.indexOf(cut)-1];
      const blend = transition(cut,t,options.reduced);
      if (blend < 1) draw(previous,t,1);
      draw(cut,t,blend);
      if (!dirty && !options.reduced) {
        if (t - startedAt > 1.5 && delta > SLOW_GAP && delta < .5) {
          slowStrikes++;
          if (slowStrikes >= SLOW_STRIKES) lowPower = true;
        } else if (delta <= SLOW_GAP) {
          slowStrikes = 0;
        }
      }
      current = cut;
      dirty = false;
      last = t;
      return true;
    }
    function safeTick() {
      try { return tick(); }
      catch (error) { stop(); console.warn('BGA 표시 중단',error); return false; }
    }
    stop();
    return {start,stop,configure,tick:safeTick,
      pause() { if (clock) last = clock(); frozen = true; },
      resume() { frozen = false; dirty = true; },
      resize() { dirty = true; },
      state() {
        return {active:!!scene && !canvas.hidden, paused:!!scene && frozen,
          cut:current ? current.id : null, time:scene && !frozen ? clock() : last,
          lyricsVisible:!caption.hidden, timeline:scene && scene.timeline,
          lowPower, fpsCap:lowPower ? 14 : 30};
      }
    };
  }
  root.GEM_BGA = {rawTime, lyricAt, cutAt, motion, layout, transition, shouldDraw, create};
  if (typeof module !== 'undefined') module.exports = root.GEM_BGA;
})(typeof window === 'undefined' ? globalThis : window);
