'use strict';
const stageArt = {
  gate:"scenes/classroom.svg",
  bell:"scenes/hallway.svg",
  "first-smile":"scenes/audition.svg",
  "this-is-the-way":"scenes/openway.svg"
};
// Draw behind the opaque lane. No scene code writes to the note clock or chart.
function sceneryWings(g,w,h,song,t,reduced,scene) {
  const id=song.baseId || (song === pedalSong ? "this-is-the-way" : song.id);
  const image=document.getElementById("sleeve");
  if(!stageArt[id] || !image.complete || !image.naturalWidth) return false;
  const calm=id==="this-is-the-way" && !scene.chorus;
  g.save();
  g.globalAlpha=calm ? .54 : .75;
  g.drawImage(image,0,500,1000,300,0,0,w,h*.76);
  g.globalAlpha=1;
  const fade=g.createLinearGradient(0,0,0,h);
  fade.addColorStop(0,"#0c0e261f");
  fade.addColorStop(.83,"#090c24e8");
  fade.addColorStop(1,"#090b23");
  g.fillStyle=fade;
  g.fillRect(0,0,w,h);
  const elapsed=Math.max(0,t-song.offset);
  const beats=elapsed*song.bpm/60;
  if(id==="gate"){
    // Eraser flecks rise into stars as the chorus opens.
    const count=scene.chorus ? 28 : 14;
    for(let i=0;i<count;i++){
      const x=((i*37)%100)/100;
      const u=(i*.618+(reduced?0:elapsed*.056))%1;
      const r=1.6+(i%4)*.84;
      g.save();
      g.translate(w*(i%2 ? .98-x*.22 : .02+x*.22),h*(.77-u*.76));
      g.rotate(i+(reduced?0:elapsed*.52));
      g.fillStyle=scene.chorus?"#fff3af":"#ffdec7";
      g.globalAlpha=.86*Math.sin(u*Math.PI);
      g.fillRect(-r,-1,r*2,2);
      if(scene.chorus)g.fillRect(-1,-r*1.4,2,r*2.8);
      g.restore();
    }
  } else if(id==="bell" && t>=song.offset && !reduced){
    // First downbeat starts the ripple. Alternate the lit side on each beat.
    const phase=beats%1;
    for(const side of [-1,1]){
      g.save();
      g.translate(side<0?0:w,0);
      g.scale(-side,1);
      g.strokeStyle="#fcffb4";
      g.lineWidth=4;
      g.globalAlpha=(1-phase)*((Math.floor(beats)%2===0)===(side===1) ? .84 : .25);
      for(let i=0;i<3;i++){
        g.beginPath();
        g.arc(.12*w,0,w*(.024+.16*phase+i*.046),0,Math.PI);
        g.stroke();
      }
      g.restore();
    }
  } else if(id==="this-is-the-way" && scene.chorus){
    const open=reduced?1:Math.min(1,scene.sweep*1.65);
    for(const side of [-1,1]){
      const x=w*(.5+side*.44);
      const beam=g.createLinearGradient(0,0,0,h*.58);
      beam.addColorStop(0,"#fff5ab08");
      beam.addColorStop(1,"#fff2adb0");
      g.fillStyle=beam;
      g.beginPath();
      g.moveTo(x,h*.58);
      g.lineTo(x-side*w*.25*open,0);
      g.lineTo(x+side*w*.09*open,0);
      g.fill();
    }
  }
  g.restore();
  return true;
}
