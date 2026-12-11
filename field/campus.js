const FieldCampus=(()=>{
 'use strict';
 const spectators=[
  [100,45,'school',1],[213,44,'gym',1],[738,44,'school',1],[819,45,'gym',1],
  [950,137,'gym',-1],[964,379,'school',-1],[957,493,'gym',-1],[957,594,'school',-1],
  [296,665,'gym',1],[385,668,'school',1],[607,667,'gym',-1],[691,665,'school',-1]
 ];
 function layout(width,height){
  return {width:width+96,height:height+100,play:{x:16,y:54,width,height},
   spectators:spectators.map(([x,y,uniform,face],id)=>({x,y,uniform,face,id}))};
 }
 function paint(c,s){
  const {width:w,height:h,play:p}=s, right=p.x+p.width, bottom=p.y+p.height;
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const polygon=(color,...xy)=>{c.beginPath();xy.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();};
  const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
  const line=(x,y,u,v,color,weight=1)=>{c.strokeStyle=color;c.lineWidth=weight;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();};
  const sign=(name,x,y,color)=>{
   c.font='bold 12px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
   const width=c.measureText(name).width+14;rect(x-width/2,y-8,width,16,'#303735');c.fillStyle=color;c.fillText(name,x,y+1);
  };
  rect(0,0,w,h,'#938377');
  for(let x=0;x<w;x+=26){
   line(x,29,x,54,'#786d65');if(x+14<w)rect(x+14,38,8,12,'#a79586');
  }
  rect(p.x-4,p.y-4,p.width+8,p.height+8,'#e5cb9f');

  // The upper facade is cropped by the stage edge; the planter stays outside play.
  polygon('#58413b',[221,4],[737,4],[752,25],[224,37],[205,24]);
  rect(208,0,530,28,'#954e40');rect(208,0,530,5,'#d09e86');rect(208,25,530,4,'#70413a');
  for(let y=7;y<26;y+=5){
   line(208,y,738,y,'#bc7866',.6);
   for(let x=211+(y%2)*5;x<738;x+=14)line(x,y,x,y+5,'#744137',.8);
  }
  for(let x=226;x<717;x+=40){
   rect(x,8,26,13,'#e3c0a1');rect(x+2,9,22,10,'#3b5459');rect(x+11,9,2,10,'#b7d0cd');
   line(x+3,10,x+21,10,'#799a9d');
  }
  sign('믿음관',472,15,'#fff3d9');
  rect(270,36,408,15,'#725e48');rect(269,34,408,13,'#c2a47f');rect(273,36,400,9,'#645039');
  for(let i=0;i<43;i++){
   const x=277+i*9.1,y=42+Math.sin(i*1.91)*2;
   circle(x,y,4.7,['#4b683c','#697d46','#829455'][i%3]);
   if(i%3!==1)circle(x+1,y-1,1.5,['#f5d46c','#f6a4a0','#f2ddd0'][i%3]);
  }

  // Side view of the gym: continuous glass band upstairs, actual openings between piloti below.
  rect(right+6,57,w-right-6,319,'#686f65');
  for(let y=63;y<374;y+=28)line(right+7,y,w,y,'#a7ada0');
  const px=right+19;
  for(let y=75;y<=332;y+=51){
   polygon('#4a544b',[px,y],[w,y],[w,y+19],[px,y+8]);
   rect(px,y,10,15,'#d9cbb9');rect(px+8,y,3,15,'#958b78');
  }
  polygon('#35525c',[right+31,63],[w,45],[w,348],[right+32,363]);
  polygon('#a6c4cb',[right+32,58],[w,38],[w,71],[right+32,88]);
  rect(right+32,86,w-right-32,223,'#718c94');
  for(let y=90;y<310;y+=32){
   rect(right+38,y,74,16,'#3e5969');line(right+37,y+1,w,y+1,'#b7d4d9');
   line(right+49,y+2,right+49,y+16,'#91afb5',1.5);
  }
  rect(right+31,310,w-right-31,28,'#a6bec2');
  sign('이루어짐',right+53,323,'#e7f7ff');

  // Paved footpath against the red brick retaining wall.
  rect(right+5,374,43,bottom-374,'#a69480');
  for(let y=381;y<bottom;y+=18)line(right+5,y,right+48,y,'#796d60');
  rect(right+48,365,w-right-48,bottom-351,'#654139');
  rect(right+52,368,w-right-52,bottom-351,'#995044');
  for(let y=373;y<bottom+13;y+=8){
   line(right+51,y,w,y,'#d2a084',.8);
   for(let x=right+53+(Math.round(y/8)%2)*7;x<w;x+=15)line(x,y,x,y+8,'#cb937e',.7);
  }
  rect(right+50,365,w-right-50,5,'#cb977f');
  line(right+52,365,right+52,bottom+13,'#d1a193',2);

  // Turf continues past the bottom crop; stripe and sideline read differently than the dirt.
  const grass=c.createLinearGradient(0,bottom,0,h);grass.addColorStop(0,'#4b723b');grass.addColorStop(1,'#648747');
  rect(0,bottom+4,w,h-bottom-4,grass);
  for(let x=13;x<w;x+=104)rect(x,bottom+5,52,h-bottom-5,'#aac77822');
  rect(0,bottom+4,w,4,'#e0c59e');line(18,bottom+19,w-14,bottom+19,'#dbead0a0',1.7);
  line(w/2,bottom+19,w/2,h,'#dbead096',1.6);
  let seed=719;
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<1100;i++){
   const x=rng()*w,y=bottom+9+rng()*(h-bottom-9);
   rect(x,y,1+rng()*1.6,1,i%2?'#2d53294a':'#c8d89436');
  }
 }
 return {layout,paint};
})();
