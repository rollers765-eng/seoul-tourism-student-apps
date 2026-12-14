"use strict";
const albumFlow=(()=>{
  const cards=document.getElementById("cards"),tracks=document.getElementById("tracks");
  const portrait=matchMedia("(orientation:portrait)"),reduce=matchMedia("(prefers-reduced-motion:reduce)");
  const urls={bell:"02","this-is-the-way":"04"};
  let position=0,target=0,chosen=0,frame=0,drag=null,skip=false;
  function cover(s){
    const id=s.baseId || (s === pedalSong?"this-is-the-way":s.id);
    return s.releaseAudio?s.cover:urls[id]?"covers/"+urls[id]+".webp":s.cover||stageArt[id]||"growing.svg";
  }
  function make(track,i){
    const b=document.createElement("button"),img=new Image();
    b.type="button";img.alt="";img.draggable=false;img.src=cover(track);
    b.setAttribute("aria-label",(i+1)+"번 "+track.title+(track.pending?" · 미출시 트랙":""));
    b.append(img);
    if(track.pending){const badge=document.createElement("span");badge.className="beat-unreleased";badge.textContent="미출시 트랙";b.append(badge);}
    b.onclick=()=>pickTrack(i);
    return b;
  }
  function draw(){
    const flat=portrait.matches,n=cards.children.length;
    for(let i=0;i<n;i++){
      const b=cards.children[i],a=(i-position)*2*Math.PI/n;
      const x=Math.sin(a),z=(Math.cos(a)+1)/2;
      const scale=flat?.58+.42*z:.43+.57*z;
      const y=flat?43+10*z:17+54*z;
      b.style.left=(50+32*x)+"%";
      b.style.top=y+"%";
      b.style.transform="translate(-50%,-50%) perspective(750px) rotateY("+(-x*(flat?23:31))+"deg) scale("+scale+")";
      b.style.zIndex=String(2+Math.round(100*z));
      b.style.opacity=flat?Math.min(1,z*3):.56+.44*z;
      b.style.pointerEvents=flat&&z<.22?"none":"auto";
    }
    cards.style.setProperty("--spin",position*360/Math.max(1,n)+"deg");
  }
  function animate(){
    cancelAnimationFrame(frame);
    const from=position,to=target,start=performance.now();
    if(reduce.matches||from===to){position=to;draw();return}
    function tick(now){
      const t=Math.min(1,Math.max(0,(now-start)/300));
      position=from+(to-from)*(1-(1-t)**3);draw();
      if(t<1)frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  function select(pos){
    const n=cards.children.length;
    let delta=pos-chosen;
    if(!n)return;
    if(Math.abs(delta)>n/2)delta-=Math.sign(delta)*n;
    chosen=pos;target+=delta;
    animate();
  }
  function reset(){
    if(drag){drag=null;animate()}
  }
  cards.addEventListener("pointerdown",e=>{
    if(!e.isPrimary||e.button!==0)return;
    skip=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,base:target,index:chosen,step:0,width:Math.max(66,cards.clientWidth*.24)};
  });
  function move(e){
    const d=drag;
    if(!d||e.pointerId!==d.id)return;
    const dx=d.x-e.clientX;
    if(!skip){
      if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(d.y-e.clientY))return;
      skip=true;cards.setPointerCapture(d.id);
    }
    const offset=dx/d.width,step=Math.round(offset);
    if(step!==d.step){
      d.step=step;
      pickTrack(d.index+step%songs.length);
      target=d.base+step;
    }
    cancelAnimationFrame(frame);
    position=reduce.matches?target:d.base+offset;draw();
  }
  cards.addEventListener("pointermove",move);
  cards.addEventListener("pointerup",e=>{
    if(e.pointerId===drag?.id){move(e);reset()}
  });
  for(const name of ["lostpointercapture","pointercancel"])cards.addEventListener(name,e=>{
    if(e.pointerId===drag?.id&&(name==="pointercancel"||e.target===cards))reset();
  });
  cards.addEventListener("click",e=>{
    if(skip&&e.detail){e.preventDefault();e.stopImmediatePropagation();skip=false}
  },true);
  let last=-Infinity,total=0,locked=false;
  cards.addEventListener("wheel",e=>{
    if(e.ctrlKey||e.metaKey||drag)return;
    const v=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    if(!v)return;
    e.preventDefault();
    if(e.timeStamp-last>145||total*v<0){total=0;locked=false}
    last=e.timeStamp;
    total+=v*(e.deltaMode===1?32:e.deltaMode===2?100:1);
    if(!locked&&Math.abs(total)>=36){
      locked=true;pickTrack(chosen+Math.sign(total));
    }
  },{passive:false});
  portrait.addEventListener("change",()=>{reset();draw()});
  reduce.addEventListener("change",animate);
  return {make,select,reset,cover};
})();
