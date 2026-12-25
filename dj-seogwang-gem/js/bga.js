(function (root) {
  'use strict';
  function rawTime(time, song, offset) {
    return time + ((Number(song.offsetMs) || 0) + (Number(offset) || 0)) / 1000;
  }
  function lyricLine(scene, time) {
    if (!scene || scene.lyricsVerified !== true || !Array.isArray(scene.lyrics)) return null;
    const line = scene.lyrics.find(l => l && l.start <= time && time < l.end);
    return line && typeof line.text === 'string' ? line : null;
  }
  function lyricAt(scene, time) {
    const line = lyricLine(scene, time);
    return line ? line.text : '';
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
  /* 언제 그릴지와 느린 기기에서 몇 단계로 낮출지는 js/pace.js가 정한다. 여기서는 단계에 맞는 선명도만 고른다. */
  const RATIO = [1.3, 1, .8, .7];
  // 세로는 두 인물을 한 화면에, 가로는 기존 좌우 구도를 중앙까지 확장한다.
  function layout(width,height,viewport,single,right) {
    const panels = !single && viewport>=900 && height>=1040*width/viewport;
    const room = panels ? Math.max(width*.32,width*(1-860/viewport)) : width;
    return {x:right ? width-room*.48 : room*.48, room, unit:Math.min(height,width)};
  }

  // 반복되는 벡터 윤곽은 한 번만 파싱한다.
  const shapes = new Map(), stills = new Map();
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
    // 그림 장면(js/bga-art.js)을 못 쓰는 기기에서 보여 줄 하늘 바탕.
    function landscape() {
      const W=100*w/u, H=100*h/u;
      c.save();
      if(right) c.translate(w,0);
      c.scale((right?-1:1)*u/100,u/100);
      c.lineCap='round';
      rect(0,0,W,H,gradient(0,H,cut.sky[0],cut.middle,cut.sky[1]));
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

    // 움직이지 않는 그림을 한 번만 그려 두고 붙인다. (ox,oy)는 그림 안에서 원점의 자리.
    function held(key,bw,bh,ox,oy,x,y,drawIt) {
      const id=w+'x'+h+key; let s=stills.get(id);
      if(!s) {
        s=document.createElement('canvas'); s.width=Math.max(1,Math.ceil(bw)); s.height=Math.max(1,Math.ceil(bh));
        const own=s.getContext('2d'); if(!own) return;
        const back=c; c=own; c.save(); c.translate(ox,oy); drawIt(); c.restore(); c=back;
        if(stills.size>24) stills.clear();
        stills.set(id,s);
      }
      c.drawImage(s,x-ox,y-oy);
    }
    function tree(x,y,s,blossom) {
      // 잎 64장을 매 장면 다시 그리지 않도록 한 그루를 한 번만 그려 둔다.
      held('tree'+seed+blossom+s.toFixed(4),190*s,230*s,95*s,190*s,x,y,()=>{ c.scale(s,s);
      path('#594251','M-9 30 L-4 -42 L-42 -84 L-6 -56 L2 -121 L7 -69 L39 -103 L6 -52 L11 30Z');
      const colors=blossom?['#ad5578','#ed8198','#ffb6bd','#ffe1cd']:['#175b69','#288777','#7dcb80','#ccea92'];
      for(let i=0;i<32;i++) {
        const a=i*2.4, d=55*Math.sqrt(noise(i+seed));
        const dx=d*Math.cos(a), dy=d*.68*Math.sin(a);
        oval(dx,-104+dy,24,22,colors[i<12?0:dy>5?1:2]);
        oval(dx-5,-120+dy,11,7,colors[i<12?1:3],-.46);
      }
      });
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
      held('flowers'+seed,w,h,0,0,0,0,()=>{
      for(let i=0;i<50;i++) {
        const x=noise(i+seed)*w;
        const y=h*(.68+.18*noise(i+9));
        if(x>w*.16&&x<w*.84) continue;
        const r=u*(.009+.019*noise(i+4));
        line(x,y,x+r,y+r*3,2,'#317c69');
        for(let k=0;k<5;k++) oval(x+r*.62*Math.cos(k*tau/5),y+r*.62*Math.sin(k*tau/5),r*.54,r*.54,i%2?'#ff91ae':'#fff6e0');
        oval(x,y,r*.38,r*.38,'#ffc14c');
      }
      });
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
  /* stage(js/lyrics.js)를 주면 가사는 움직이는 큰 글자로, 없으면 전처럼 한 줄 자막으로 보여 준다. */
  function create(canvas, caption, scenes, stage) {
    const ctx = canvas.getContext('2d');
    const buffer = document.createElement('canvas');
    const layer = buffer.getContext('2d');
    const art = root.GEM_BGA_ART ? root.GEM_BGA_ART.create() : null; /* 조각을 붙여 그리는 장면(js/bga-art.js) */
    let warmAt = 0;
    let scene, clock, options, frozen, last, current, dirty;
    let level = 0, forgetSoon = '';
    function stop() {
      canvas.hidden = caption.hidden = true;
      caption.textContent = '';
      if (stage) stage.clear();
      scene = clock = current = null;
      frozen = false;
      last = 0;
      forgetSoon = '';
      if (art) art.clear();
    }
    function configure(settings, reduced) {
      options = {on:settings.bgaOn, lyrics:settings.lyricsOn, reduced};
      canvas.style.opacity = String(clamp(settings.bgBrightness));
      dirty = true;
      if (!options.on) canvas.hidden = true;
      if (!options.lyrics) { caption.hidden = true; if (stage) stage.clear(); }
      if (scene) safeTick();
    }
    function start(song, getTime) {
      stop();
      if (!Object.prototype.hasOwnProperty.call(scenes,song.id)) return;
      scene = scenes[song.id];
      clock = getTime;
      dirty = true;
      if (!scene.id) scene.id = song.id;
      if (stage && stage.prepare && options && options.lyrics) stage.prepare(song.id);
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
    /* 다음 장면의 그림 조각을 한 번에 하나씩 미리 만들어 둔다 */
    function warmNext(cut) {
      const next = scene.cuts[scene.cuts.indexOf(cut) + 1];
      if (!next || warmAt === 1 || options.reduced) return;
      if (art.warm(canvas.width,canvas.height,scene,next,1,level)) warmAt = 1;
    }
    /* turn: 이번 프레임에 그릴 것(js/pace.js). 없으면 둘 다 그린다 */
    function tick(turn) {
      if (!scene) return false;
      if (frozen && !dirty) return !canvas.hidden;
      const t = frozen ? last : Math.max(0, clock());
      const cut = cutAt(scene,Math.min(t,scene.durationSec - .0001));
      if (stage && options.lyrics && (!turn || turn.lyrics)) stage.show(lyricLine(scene,t + .15), t, options.reduced, scene);
      const text = options.lyrics && !stage ? lyricAt(scene,t) : '';
      if (caption.textContent !== text) caption.textContent = text;
      if (caption.hidden !== !text) caption.hidden = !text;
      if (!options.on || !ctx || !layer || !cut) {
        if (!canvas.hidden) canvas.hidden = true;
        current = cut;
        last = t;
        return false;
      }
      const delta = t - last;
      if (turn && !turn.bga && !dirty) return true;
      if (!shouldDraw(dirty,current,cut,options.reduced || level >= 3,delta,turn ? .001 : 1/30 - .004)) return true;
      if (dirty || canvas.hidden) {
        canvas.hidden = false;
        const box = canvas.getBoundingClientRect();
        const ratio = Math.min(RATIO[level],window.devicePixelRatio||1,1600/Math.max(box.width,box.height));
        canvas.width = Math.round(box.width*ratio);
        canvas.height = Math.round(box.height*ratio);
      }
      const previous = scene.cuts[scene.cuts.indexOf(cut)-1];
      if (art && art.has(scene)) {
        if (cut !== current) { warmAt = 0; if (previous) forgetSoon = previous.id; }
        art.frame(ctx,canvas.width,canvas.height,scene,cut,level >= 3 ? null : previous,t,options.reduced || level >= 3,level);
        if (forgetSoon && t - cut.start > 2) { art.forget(forgetSoon); forgetSoon = ''; }
        warmNext(cut);
      } else {
        const blend = transition(cut,t,options.reduced);
        if (blend < 1) draw(previous,t,1);
        draw(cut,t,blend);
        if (art) art.veil(ctx,canvas.width,canvas.height,.24);
      }
      current = cut;
      dirty = false;
      last = t;
      return true;
    }
    function safeTick(turn) {
      try { return tick(turn); }
      catch (error) { stop(); console.warn('BGA 표시 중단',error); return false; }
    }
    stop();
    return {start,stop,configure,tick:safeTick,
      pause() { if (clock) last = clock(); frozen = true; },
      resume() { frozen = false; dirty = true; },
      setLevel(v) { if (v === level) return; level = v; dirty = true; if (stage && stage.setLow) stage.setLow(v > 0); },
      resize() { dirty = true; if (stage && stage.resize) stage.resize(); },
      state() {
        return {active:!!scene && !canvas.hidden, paused:!!scene && frozen,
          cut:current ? current.id : null, time:scene && !frozen ? clock() : last,
          lyricsVisible:stage ? !!stage.state().text : !caption.hidden, lyric:stage ? stage.state() : null, timeline:scene && scene.timeline,
          level};
      }
    };
  }
  root.GEM_BGA = {rawTime, lyricAt, lyricLine, cutAt, motion, layout, transition, shouldDraw, create};
  if (typeof module !== 'undefined') module.exports = root.GEM_BGA;
})(typeof window === 'undefined' ? globalThis : window);
