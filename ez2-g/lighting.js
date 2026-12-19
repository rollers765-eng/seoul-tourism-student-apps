"use strict";
// Only audio seconds advance the show. Nothing here schedules gameplay or awards points.
function stageBrilliance(chorus,heat,power,reduced){
  return reduced?0:(chorus?.46:0)+heat*(.18+.11*power)+(chorus?.16*heat:0);
}
const lighting = (() => {
  const sky = document.getElementById("rig");
  const top = sky.getContext("2d");
  const badge = document.getElementById("fever");
  let previousRun, previousLevel=0, fadeAt=-1, fadingLevel=0;
  let skyHeight=0, mirrorStart, burstState={};
  let skyTime=-Infinity, skyHighlight, skyBall;
  let lastFrame=null, slow=0, light=false;
  const shaftCaches=new WeakMap();
  function resetBudget() {
    lastFrame=null;slow=0;light=false;skyTime=-Infinity;
  }
  // Change only cosmetic work, never note/input/audio clocks. Ignore tab/sleep gaps.
  function observeFrame(timestamp) {
    if(!Number.isFinite(timestamp)){lastFrame=null;return light;}
    const elapsed=lastFrame===null?0:timestamp-lastFrame;
    lastFrame=timestamp;
    if(!light && elapsed>0 && elapsed<125){
      slow=Math.max(0,slow+(elapsed>23?1:-.25));
      if(slow>=8)light=true;
    }
    return light;
  }
  function resize() {
    skyHeight=sky.clientHeight;
    const ratio=Math.min(devicePixelRatio,sky.clientWidth<550 ? 1 : 1.25);
    const width=Math.ceil(sky.clientWidth*ratio), height=Math.ceil(skyHeight*ratio);
    if(sky.width!==width){sky.width=width;skyTime=-Infinity;}
    if(sky.height!==height){sky.height=height;skyTime=-Infinity;}
  }
  function cone(c,x,y,tx,ty,r,color,alpha) {
    const fill=c.createLinearGradient(x,y,tx,ty);
    fill.addColorStop(0,color);
    fill.addColorStop(1,color+"44");
    c.globalAlpha=alpha;
    c.fillStyle=fill;
    c.beginPath();
    c.moveTo(x-2,y);
    c.lineTo(tx-r,ty);
    c.lineTo(tx+r,ty);
    c.lineTo(x+2,y);
    c.fill();
  }
  function draw(g,w,h,run,time,beat,scene,reduced,song,kick) {
    const combo=run.stats().combo;
    const level=combo>=100?3:combo>=50?2:combo>=25?1:0;
    if(previousRun!==run){
      previousRun=run;
      previousLevel=fadingLevel=0;
      fadeAt=-1;
      mirrorStart=undefined;
      burstState={};
    }
    if(previousLevel && !level){
      fadeAt=time;
      fadingLevel=previousLevel;
    }
    previousLevel=level;
    const heat=level ? 1 : (reduced || !fadingLevel) ? 0 : Math.max(0,1-(time-fadeAt)/.55);
    const power=level||fadingLevel;
    const gold=power===3?"#ffdf67":power===2?"#ffad43":"#ff795b";
    if (badge.hidden!==!heat) badge.hidden=!heat;
    const opacity=String(heat);
    if(badge.style.opacity!==opacity)badge.style.opacity=opacity;
    if (badge.dataset.level!==String(level)) badge.dataset.level=level;
    const W=sky.width,H=sky.height;
    g.save();
    const speed=scene.chorus?Math.PI/2:Math.PI/4;
    const swing=reduced?0:Math.sin(beat*speed);
    const count=w<550?10:16;
    if(!skyHeight)skyHeight=H||1;
    const brilliance=stageBrilliance(scene.chorus,heat,power,reduced);
    const highlight=time>=0&&scene.chorus;
    const mirrorStrength=highlight?1:(time>=0?heat:0);
    if(!mirrorStrength)mirrorStart=undefined;
    else mirrorStart??=beat;
    const ball=mirrorStrength?G12Festival.mirror(w,h,skyHeight,beat-mirrorStart,reduced):null;
    const climax=G12Festival.climax(song);
    const flame=G12Festival.burst(burstState,time,climax,reduced);
    const show={heat,gold,power,scene,reduced,swing,skyHeight,time,beat,brilliance,highlight,ball,mirrorStrength,kick,climax,flame,light};
    // A slow device can refresh the separate decorative sky at 30 Hz.
    // Chart and contact effects still paint on every available frame.
    if(!light||time<skyTime||time-skyTime>=.032||highlight!==skyHighlight||!!ball!==skyBall){
      skyTime=time;skyHighlight=highlight;skyBall=!!ball;
      top.clearRect(0,0,W,H);
      top.save();top.scale(W/w,H/skyHeight);top.translate(0,skyHeight);
      shafts(top,w,h,show,true);
      top.restore();
      if(!highlight)for(const sign of [-1,1]){
        const ink=sign<0?scene.left:scene.right;
        const x=W*(.5+sign*.425);
        top.save();
        top.translate(0,H*1.22);
        top.scale(1,-1);
        // A recessed pivot, three optical lenses and a beat-swept laser.
        const face=top.createLinearGradient(0,H*.82,0,H);
        face.addColorStop(0,"#acbcd8");face.addColorStop(.24,"#334664");
        face.addColorStop(.75,"#0b0d21");face.addColorStop(1,"#7688ab");
        top.globalAlpha=1;
        top.fillStyle=face;
        top.beginPath();
        top.moveTo(x-W*.057,H);top.lineTo(x-W*.047,H*.84);
        top.lineTo(x+W*.047,H*.84);top.lineTo(x+W*.057,H);top.fill();
        const beatGlow=reduced ? .3 : .5+.5*Math.cos(beat*2*Math.PI);
        for(let j=-1;j<=1;j++){
          const cx=x+W*j*.032,cy=H*.918,r=Math.min(W*.014,H*.057);
          const lens=top.createRadialGradient(cx,cy,0,cx,cy,r);
          lens.addColorStop(0,"#ffffff");lens.addColorStop(.45,heat&&j===0?gold:ink);
          lens.addColorStop(.8,"#152640");lens.addColorStop(1,"#a4b2cf");
          top.globalAlpha=.86+.14*beatGlow;
          top.fillStyle=lens;
          top.beginPath();top.arc(cx,cy,r,0,Math.PI*2);top.fill();
        }
        top.restore();
      }
      top.save();
      top.scale(W/w,H/skyHeight);
      if(highlight)G12Festival.banks(top,w,h,skyHeight,beat,reduced,true);
      if(ball){
        G12Festival.reflect(top,ball,w,h,skyHeight,beat,kick,mirrorStrength,reduced,true);
        G12Festival.sphere(top,ball,beat,mirrorStrength,reduced);
      }
      top.restore();
    }
    for(const sign of [-1,1]){
      const ink=sign<0?scene.left:scene.right;
      const strength=reduced?.18:.48+scene.level*.23+sign*swing*.1;
      const wing=sign<0?0:w;
      cone(g,wing-sign*w*.075,0,wing-sign*w*(.09+.1*swing*sign),h*.59,w*.066,ink,strength*.67);
      if(!heat)continue;
      const wash=g.createLinearGradient(0,0,0,h*.88);
      wash.addColorStop(0,gold+"ae");wash.addColorStop(1,gold+"00");
      g.globalAlpha=heat*(reduced ? .22 : .42+power*.08);
      g.fillStyle=wash;
      g.fillRect(sign<0?0:w*.5,0,w*.5,h*.88);
      if(reduced||light)continue;
      const colors=[gold,ink,"#fff297","#ff94cd","#fff"];
      for(let j=0;j<count/2;j++){
        const age=(Math.max(0,time)*(.26+.034*(j%5))+j*.618+sign*.11+1)%1;
        const dx=(.026+.126*(j%7)/7+.022*Math.sin(time*2.1+j))*(1-age*.85);
        g.save();
        g.translate(wing-sign*dx*w,age*h*.82);
        g.rotate(time*(2+j%4)+j*3);
        g.globalAlpha=heat*(1-age**4)*.94;
        g.fillStyle=colors[j%5];
        g.fillRect(-2,-3,2.5+Math.sin(j+time*5),4+power);
        g.restore();
      }
    }
    g.restore();
    return show;
  }

  function shafts(c,w,h,{heat,gold,power,scene,reduced,swing,skyHeight,beat,brilliance,light},full=false){
    const y=-.698*skyHeight;
    const pulse=reduced?0:.5+.5*Math.cos(beat*Math.PI*2);
    // One gradient per colour/depth per board size, reused across frames.
    const key=w+"|"+h+"|"+skyHeight;
    const RAMP_CACHE_MAX = 200;
    let box=shaftCaches.get(c);
    if(!box||box.key!==key){box={key,map:new Map()};shaftCaches.set(c,box);}
    const ramps=box.map;
    function shade(color,depth){
      const qDepth=Math.round(depth*50)/50; // 0.02 단위 반올림
      const k=color+"|"+qDepth.toFixed(2);
      let grad=ramps.get(k);
      if(!grad){
        if(ramps.size>=RAMP_CACHE_MAX)ramps.delete(ramps.keys().next().value);
        const bottom=h*qDepth;
        grad=c.createLinearGradient(0,y,0,bottom);
        grad.addColorStop(0,color);
        grad.addColorStop(.34,color+"bc");
        grad.addColorStop(1,color+"00");
        ramps.set(k,grad);
      }
      return grad;
    }
    c.save();
    c.globalCompositeOperation="lighter";
    for(const side of [-1,1]){
      const x=w*(.5+side*.425), ink=side<0?scene.left:scene.right;
      const reach=.76+side*swing*.15;
      // Rays sharing a gradient and alpha are drawn as one batched path.
      function rays(list,depth,width,color,alpha){
        const bottom=h*depth;
        c.globalAlpha=alpha*(reduced?.34:1);
        c.fillStyle=shade(color,depth);
        c.beginPath();
        for(const dx of list){
          const end=x-side*w*dx;
          c.moveTo(x-1,y);c.lineTo(x+1,y);
          c.lineTo(end+width,bottom);c.lineTo(end-width,bottom);c.closePath();
        }
        c.fill();
      }
      const intensity=.35+.15*scene.level+.06*pulse+.14*brilliance;
      const near=[reach,reach*.47];
      if(!light||full)rays(near,.48,w*.116,ink,intensity*.45);
      rays(near,.48,w*.062,ink,intensity*.46);
      rays(near,.48,w*.022,"#eefaff",intensity*.38);
      if(reduced||(light&&!full))continue;
      const depth=.62+brilliance*.1;
      const far=[1.08-side*swing*.14,.58+side*swing*.21];
      rays(far,depth,w*(.010+.009*brilliance),ink,.32+.21*brilliance);
      rays(far,depth,1.35,ink,.96);
      rays(far,depth,.58,"#ffffff",.74);
      if((!light||full)&&brilliance>.35)
        rays(far.map(dx=>dx+.027),depth-.034,.72,side<0?"#ffd78f":"#a5f6ff",.67);
      if(heat){
        rays([reach*.8],.53,w*.09,gold,heat*(.14+.06*power));
        rays([.92+side*swing*.22],.48,1.35,gold,.84*heat);
      }
    }
    c.restore();
  }

  function track(g,w,h,show){
    shafts(g,w,h,show);
    const {heat,power,gold,time,scene,reduced,brilliance,beat,skyHeight,highlight,ball,mirrorStrength,kick,climax,flame,light}=show;
    // On a slow device keep the beams but drop the extra stage-wide layers.
    if(!light){
      if(highlight)G12Festival.banks(g,w,h,skyHeight,beat,reduced,false);
      if(ball)G12Festival.reflect(g,ball,w,h,skyHeight,beat,kick,mirrorStrength,reduced,false);
    }
    G12Festival.flame(g,w,h,time,climax,flame);
    if(!brilliance||reduced)return;
    const compact=w<550||navigator.maxTouchPoints>0;
    const count=(heat>0?(compact?[0,32,44,54]:[0,44,60,72])[power]:0)+(highlight?(compact?12:16):0);
    const palette=[gold,scene.left,"#fff7aa","#ff7bc6",scene.right,"#99ffea","#ff795c","#ffffff"];
    const flash=Math.exp(-4*(beat-Math.floor(beat)));
    g.save();
    for(let j=0;j<count;j+=light?2:1){
      const u=(time*(.31+.023*(j%7))+j*.618034+1)%1;
      const drift=Math.sin(j*3.81+time*2.4);
      const x=.5+((j*.41421)%1-.5)*(.53+.39*u)+.055*drift;
      const spin=j+time*(2+j%4);
      g.save();
      g.translate(w*x,h*.86*u);
      g.rotate(spin);
      g.globalAlpha=(j<(highlight?(compact?12:16):0)?1:heat)*Math.min(.98,.49+.47*brilliance+.14*flash)*Math.min(1,u*14,(1-u)*3.4);
      g.fillStyle=palette[j%palette.length];
      if(scene.chorus&&j%5===0){
        g.fillRect(-.65,-4,1.3,8);
        g.fillRect(-2.8,-.65,5.6,1.3);
      }else g.fillRect(-1,-3,1.4+2.5*Math.abs(Math.cos(spin)),compact?6:8);
      g.restore();
    }
    g.restore();
  }
  return {resize,draw,track,resetBudget,observeFrame,isLight:()=>light};
})();
