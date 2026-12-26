"use strict";
// Physical input budget: one finger for the wheel phrase; 85 ms per tap.
const G12MobileChart = (() => {
  const TAP=.085, TAIL=.02, EPS=1e-7;
  const anchors={"growing-idol":51,"this-is-the-way":51,"growing-band":49};
  const colors=["#ffd2de","#ffe2a8","#c9f2dd","#c4dcff","#e1d0ff"];
  // This Is The Way: only move unauthored Hard/Expert midpoint fills.
  // Targets are transients measured in the published B recording (in seconds).
  // Keep the ranked charts and source chart keys untouched.
  const wayFillOnsets = new Map([
    [12.9136,13.04],[22.6123,22.465],[48.068,48.23],[74.7365,74.875],
    [77.1608,77.315],[82.0094,82.165],[86.8579,86.72],[91.706,91.865],
    [98.9813,99.045],[103.8364,103.69]
  ]);
  function zone(song){
    const id=song.baseId||song.id, grid=song.beatMarkers||[];
    const anchor=Number.isFinite(song.wheelAt)?song.wheelAt:anchors[id];
    if(!song.sunoVocal||!Number.isFinite(anchor))return null;
    const i=grid.findIndex(([t,b],j)=>t>=anchor&&b===1&&grid[j+8]?.[1]===1);
    if(i<0)return null;
    const start=grid[i][0];
    let reserveLast=i+8;
    const oldCap=song.releaseAudio?2:3;
    while (reserveLast>i&&grid[reserveLast][0]-start>oldCap)reserveLast--;
    let last=reserveLast;
    while (last>i&&grid[last][0]-start>2)last--;
    if(last===i)return null;
    const end=grid[last][0],reserveEnd=grid[reserveLast][0];
    // Keep four scoring checkpoints distributed over the shorter beat span.
    const beats=[0,1,2,3,4].map(q=>{
      const step=q*(last-i)/4,j=Math.floor(step),f=step-j;
      return f?grid[i+j][0]+f*(grid[i+j+1][0]-grid[i+j][0]):grid[i+j][0];
    });
    return {start,end,beats,count:0,mask:0,reserveEnd};
  }
  const endOf=n=>n.time+(n.duration?n.duration+TAIL:TAP);
  const intersects=(s,e,a,b)=>s<b-EPS&&a<e-EPS;
  function arrangeBase(song,raw,spin,diff="normal",layered=true){
    // Older shared-rank charts reserve the historical interval, even when the
    // actual playable wheel now ends within two seconds. Never change note counts.
    if(spin && Number.isFinite(spin.reserveEnd))spin={...spin,end:spin.reserveEnd};
    // These authored charts already reserve two-touch intervals in every layer.
    if(song.mobileMaster)return raw;
    const id=song.baseId||song.id;
    const isHard=diff==="hard"||diff==="expert";
    const maxContacts=isHard?2:1;
    const spinPad=isHard?.140:.220;
    // The title track builds on the playable layer below, including its holds,
    // pedal accents and chorus fingering. Reserve those contacts before extras.
    const parent=layered&&id==="growing-idol"?(diff==="normal"?"easy":diff==="hard"?"normal":null):null;
    const accepted=parent&&song.charts?.[parent]?arrangeBase(song,song.charts[parent],spin,parent):[];
    // Keep the old playable note count so ranked Normal scores stay comparable.
    const limit=parent?arrangeBase(song,raw,spin,diff,false).length:Infinity;
    const occupied=spin?[{lane:0,time:spin.start-spinPad,until:spin.end+spinPad}]:[];
    for(const n of accepted)occupied.push({lane:n.lane,time:n.time,until:endOf(n)});
    const weight=n=>n.duration?3:n.lane===6?2:1;
    const selected=[...raw].sort((a,b)=>weight(b)-weight(a)||a.time-b.time||a.lane-b.lane);
    function room(time,until,lane){
      const events=[];
      for(const p of occupied){
        if(!intersects(time,until,p.time,p.until))continue;
        if(p.lane===lane)return false;
        events.push([Math.max(time,p.time),1],[Math.min(until,p.until),-1]);
      }
      let simultaneous=0;
      for(const [,delta] of events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
        simultaneous+=delta;if(simultaneous>=maxContacts)return false;
      }
      return true;
    }
    const grid=song.beatMarkers||[], sections=(song.lyrics||[]).filter(l=>l.section);
    let gi=0, si=-1;
    for(const n of selected){
      if(accepted.length>=limit)break;
      const until=endOf(n),t=n.time;
      if(spin&&(!isHard||n.lane===0)&&intersects(t,until,spin.start-spinPad,spin.end+spinPad))continue;
      let lane=n.lane;
      // Use the idol chart as phrasing inspiration, not as a new beat grid.
      if(id!=="growing-idol"&&n.type==="tap"&&lane>=1&&lane<=5&&grid.length){
        while(gi+1<grid.length&&grid[gi+1][0]<=t+.060)gi++;
        while(si+1<sections.length&&sections[si+1].t<=t)si++;
        const beat=grid[gi];
        if(sections[si]?.section==="Chorus"&&Math.abs(beat[0]-t)<=.06&&!raw.some(m=>m!==n&&Math.abs(m.time-t)<TAP)){
          const options=beat[1]%2?[2,1]:[4,5];
          if(!options.includes(lane)){
            const next=options.find(k=>room(t,until,k)&&!raw.some(m=>m!==n&&m.lane===k&&intersects(t-.055,until+.055,m.time,endOf(m))));
            if(next!=null)lane=next;
          }
        }
      }
      if(!room(t,until,lane))continue;
      occupied.push({lane,time:t,until});
      accepted.push(lane===n.lane?n:{...n,lane});
    }
    if(id==="this-is-the-way"&&isHard){
      for(let i=0;i<accepted.length;i++){
        const n=accepted[i];
        if(n.type!=="tap"||n.lane<1||n.lane>5)continue;
        const time=wayFillOnsets.get(n.time);
        if(time!==undefined)accepted[i]={...n,time};
      }
    }
    return accepted.sort((a,b)=>a.time-b.time||a.lane-b.lane);
  }
  function arrange(song,raw,spin,diff="normal",layered=true){
    const notes=arrangeBase(song,raw,spin,diff,layered);
    return typeof G12ChartPolish==="undefined" ? notes : G12ChartPolish.apply(song,diff,notes);
  }
  function award(spin,t,onAward){
    if(!spin||t<spin.start||t>=spin.end)return false;
    let i=0;while(i<3&&t>=spin.beats[i+1])i++;
    if(!(spin.mask&(1<<i))){spin.mask|=1<<i;spin.count++;onAward(t);}
    return true;
  }
  function draw(g,spin,t,travel,edge,px,row,reduced){
    if(!spin||t<spin.start-travel||t>=spin.end)return;
    const z0=Math.max(0,(spin.start-t)/travel),z1=Math.min(1,(spin.end-t)/travel);
    const l=edge(0)+2,r=edge(1)-2;
    const x0=px(l,z0),x1=px(r,z0),x2=px(l,z1),x3=px(r,z1),y0=row(z0),y1=row(z1);
    g.save();g.beginPath();g.moveTo(x0,y0);g.lineTo(x2,y1);g.lineTo(x3,y1);g.lineTo(x1,y0);g.closePath();
    g.fillStyle="#503b63";g.fill();g.strokeStyle="#fff3ce";g.lineWidth=2;g.stroke();g.clip();
    const phase=reduced?0:((t-spin.start)/(spin.end-spin.start)*Math.PI*4);
    const steps=Math.max(2,Math.min(14,Math.ceil((y0-y1)/10)));
    for(let k=0;k<5;k++){
      g.beginPath();g.strokeStyle=colors[k];g.lineWidth=Math.max(2,(x1-x0)*.105);g.globalAlpha=.9;
      for(let j=0;j<=steps;j++){
        const ratio=j/steps,y=y1+(y0-y1)*ratio;
        const xL=x2+(x0-x2)*ratio,xR=x3+(x1-x3)*ratio;
        const x=(xL+xR)*.5+(xR-xL)*.31*Math.sin(phase+k*Math.PI*2/5+(y-y0)*.046);
        if(!j)g.moveTo(x,y);else g.lineTo(x,y);
      }
      g.stroke();
    }
    g.globalAlpha=1;
    const cap=(xL,xR,y,label,below)=>{
      const w=xR-xL,h=Math.min(16,Math.max(10,w*.33));
      if(w<12)return;
      g.fillStyle=label==="시작"?"#ffe1b5":"#d5e7ff";g.fillRect(xL,y+(below?0:-h),w,h);
      g.fillStyle="#251732";g.font="900 "+Math.min(12,Math.max(8,w*.27))+"px system-ui";
      g.textAlign="center";g.textBaseline="middle";g.fillText(label,(xL+xR)/2,y+(below?h/2:-h/2),w-2);
    };
    if(y0-y1>22){
      if(t<spin.start)cap(x0,x1,y0,"시작",false);
      if(spin.end-t<=travel)cap(x2,x3,y1,"끝",true);
    }
    if(y0-y1>46){
      const x=(x0+x1+x2+x3)/4,y=(y0+y1)/2,w=Math.min(x1-x0,x3-x2);
      g.fillStyle="#2e2143";g.fillRect(x-w/2,y-7,w,14);
      g.fillStyle="#fff6d8";g.font="900 "+Math.min(13,Math.max(8,w*.26))+"px system-ui";
      g.textAlign="center";g.textBaseline="middle";g.fillText("스핀~~~",x,y,w-2);
    }
    g.restore();
  }
  return {zone,arrange,award,draw};
})();
