/* 실제 사진 재질. Poly Haven과 ambientCG의 CC0 사진을 서라벌 GP에서 받아 휴대폰에 맞게 줄였다. 못 받으면 코드로 그린 그림만 쓴다 */
(function(root){
'use strict';
const NAMES=['asphalt','pave','brick','plaster','grass','forest','rock','facades','sky_day','sky_sunset'],IMG={};let job=null;
const pic=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u);return createImageBitmap(await r.blob());};
const load=()=>job||(job=Promise.allSettled(NAMES.map(async n=>{IMG[n]=await pic('photo/'+n+'.webp');})).then(()=>IMG));
/* 사진을 n번 되풀이해 깐다. mode: 겹치는 방식 */
function tile(g,name,w,h,n,{mode='source-over',alpha=1,ox=0,oy=0}={}){const im=IMG[name];if(!im)return false;const s=w/n;g.save();g.globalCompositeOperation=mode;g.globalAlpha=alpha;for(let y=-oy*s;y<h;y+=s)for(let x=-ox*s;x<w;x+=s)g.drawImage(im,x,y,s+.5,s+.5);g.restore();return true;}
/* 외벽 사진 네 장. 한 장을 칸(창 하나)으로 잘라 우리 벽 그림의 칸에 맞춰 다시 늘어놓는다. 반환: [사진 왼쪽 위, 칸 수, 칸의 시작] */
const WALLS=[{x:0,y:0,n:6,m:6,u:.5,v:.42},{x:.5,y:0,n:6,m:6,u:.5,v:.42},{x:0,y:.5,n:6,m:6,u:.5,v:.42},{x:.5,y:.5,n:8,m:12,u:.53,v:.0}];
function wall(k,i,j){const w=WALLS[k],im=IMG.facades;if(!im)return null;const S=im.width/2,cw=S/w.n,ch=S/w.m,a=((i%(w.n-1))+w.u)*cw,b=((j%(w.m-1))+w.v)*ch;return [im,w.x*im.width+a,w.y*im.height+b,cw,ch];}
root.NamsanPhoto={load,tile,wall,IMG,has:n=>!!IMG[n]};
})(globalThis);
