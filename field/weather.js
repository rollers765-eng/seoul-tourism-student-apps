/* Cosmetic only: clocks, noise and particles never touch Match or its RNG. */
(function(root,factory){const m=factory();if(typeof module==='object')module.exports=m;else root.FieldWeather=m;})(globalThis,function(){
 'use strict';
 const hues={clear:'맑음',rain:'가랑비',snow:'눈'},order=Object.keys(hues),limit=(value,min,max)=>Math.max(min,Math.min(max,value));
 const pick=(kind,selected,practice=false,random=Math.random)=>{
  if(practice||kind==='single')return order.includes(selected)?selected:'clear';
  return order[limit(Math.floor(random()*order.length),0,order.length-1)];
 };
 function create(w,h,reduced=false){
  let seed=119,weather='clear',clock=0,feet=[],marks=[];
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const drops=Array.from({length:57},()=>[rnd()*w,rnd()*h,0.55+rnd()*.95,rnd()]);
  const flakes=Array.from({length:106},()=>[rnd()*w,rnd()*h,.55+rnd()*1.25,rnd()]);
  const patches=Array.from({length:25},()=>[24+rnd()*(w-48),24+rnd()*(h-48),8+rnd()*27,.08+rnd()*.28,rnd()]);
  function reset(v){weather=order.includes(v)?v:'clear';clock=0;feet=[];marks=[];}
  function tick(ms){clock+=limit(ms,0,80);feet=feet.filter(f=>clock<f.end);marks=marks.filter(f=>clock<f.end);}
  function footprint(x,y,dir,chalk,id){
   if(chalk&&weather!=='snow'){
    const vertical=dir===0||dir===2;
    marks.push({x,y,vertical,born:clock,end:clock+(id===0?1350:900)});
    if(marks.length>48)marks.shift();
   }
   if(reduced)return;const vel=[[-2,11],[-11,2],[2,-11],[11,-2],[-8,8],[-8,-8],[8,-8],[8,8]][dir]||[0,0];
   for(let i=0;i<(id===0?4:3);i++){
    const bright=chalk&&i<2,life=bright?(weather==='snow'?525:335):575;
    feet.push({x:x+(rnd()-.5)*5,y:y+3+(rnd()-.5)*4,dx:vel[0]+(rnd()-.5)*16,dy:vel[1]+(rnd()-.5)*12-4,r:3+rnd()*3.4+(bright&&weather==='snow'?2:0),born:clock,end:clock+life,bright});
   }
   if(feet.length>96)feet.splice(0,feet.length-96);
  }
  function ellipse(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);}
  const accumulation=()=>weather==='snow'?.44+.56*limit(clock/57000,0,1):weather==='rain'?limit(clock/57000,0,1):0;
  function ground(c,started){
   if(weather==='clear')return;
   const snow=weather==='snow',growth=started?accumulation():snow?.44:.08;
   c.save();
   c.fillStyle=snow?'#e8f7ff':'#4b6c81';c.globalAlpha=snow?.67+growth*.25:.11*(growth+.25);c.fillRect(0,0,w,h);
   if(snow){
    c.strokeStyle='#f9fcff';c.lineWidth=9;c.globalAlpha=.38+growth*.31;c.strokeRect(0,0,w,h);
   }
   for(const [x,y,s,r,k] of patches){
    const t=limit((growth-r)/.66,0,1);if(t<=0)continue;
    const rx=s*(.23+t*.77),ry=rx*(snow?.49:.33);
    c.globalAlpha=t*(snow?.35:.30);c.fillStyle=snow?'#e7f6ff':'#3d5b6b';ellipse(c,x,y,rx,ry);c.fill();
    c.globalAlpha=t*(snow?.25:.29);c.fillStyle=snow?'#fffdfa':'#aad0e4';ellipse(c,x-1,y-1,rx*.89,ry*.79);c.fill();
    if(!snow&&!reduced){const t2=(clock/1200+k)%1;c.globalAlpha=t*(1-t2)*.35;c.strokeStyle='#d8eeff';c.lineWidth=1;ellipse(c,x+(k-.5)*rx,y,2+t2*rx*.44,1+t2*ry*.45);c.stroke();}
   }
   c.restore();
  }
  function dust(c){
   c.save();
   for(const m of marks){
    const f=(1-(clock-m.born)/(m.end-m.born))*.52;
    c.globalAlpha=f;c.fillStyle='#fff3ce';
    for(let i=0;i<5;i++){
     const offset=(i-2)*2.6,spread=(i%2?-1:1)*(2+i*.44);
     const x=m.x+(m.vertical?spread:offset),y=m.y+(m.vertical?offset:spread);
     c.fillRect(x-1,y-1,1.6+(i%2),1.5);
    }
   }
   for(const o of feet){const t=(clock-o.born)/(o.end-o.born);c.globalAlpha=(1-t)*(o.bright?.95:.58);c.fillStyle=o.bright?(weather==='snow'?'#fff':'#fff6d7'):weather==='snow'?'#f5fbff':weather==='rain'?'#cbeaf5':'#e4bd83';const p=o.r*(o.bright?.55:1+t*.85);ellipse(c,o.x+o.dx*t,o.y+o.dy*t,p,p*.64);c.fill();}
   c.restore();
  }
  function trail(c,points,color){
   if(weather!=='snow'||points.length<2)return false;
   c.save();c.lineCap='round';c.lineJoin='round';c.beginPath();
   points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
   c.strokeStyle='#7b9aab';c.lineWidth=16;c.globalAlpha=.48;c.stroke();
   c.strokeStyle='#fbfdff';c.lineWidth=13;c.globalAlpha=.97;c.stroke();
   c.strokeStyle='#8c7968';c.lineWidth=8;c.stroke();
   c.strokeStyle=color;c.lineWidth=2.2;c.stroke();
   c.restore();return true;
  }
  function sky(c){
   if(weather==='clear'||reduced)return;
   const rain=weather==='rain';c.save();c.lineCap='round';
   if(rain){
    for(const [sx,sy,k,m] of drops){
     const x=(sx+clock*.035*k+Math.sin(clock*.0015+m*8)*9)%w,y=(sy+clock*.147*k)%h;
     c.globalAlpha=.27*(.6+m*.4);c.strokeStyle='#d9f1ff';c.lineWidth=1.05;
     c.beginPath();c.moveTo(x,y);c.lineTo(x-3.4*k,y-8*k);c.stroke();
    }
   }else{
    for(const [sx,sy,k,m] of flakes){
     const x=((sx+clock*(.019+.006*m)*k+Math.sin(clock*.002+m*27)*13)%w+w)%w;
     const y=(sy+clock*(.026+.012*m)*k)%h, radius=(m>.76?2.38:1.36)*k;
     c.globalAlpha=.42+m*.48;c.fillStyle='#5f8baf';ellipse(c,x+.55,y+.6,radius+.5,radius+.38);c.fill();
     c.fillStyle='#fff';ellipse(c,x,y,radius,radius*.93);c.fill();
    }
   }
   c.restore();
  }
  const state=()=>({weather,clock,accumulation:accumulation(),footprints:feet.length,chalkMarks:marks.length});
  return {reset,tick,footprint,ground,dust,sky,trail,state};
 }
 return {create,hues,order,pick};
});
