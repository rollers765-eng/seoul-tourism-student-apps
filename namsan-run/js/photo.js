/* 실제 사진 재질. Poly Haven의 CC0 사진을 서라벌 GP에서 받아 휴대폰에 맞게 줄였다. 못 받으면 코드로 그린 그림만 쓴다 */
(function(root){
'use strict';
const NAMES=['asphalt','pave','brick','plaster','grass','forest','rock','sky_day','sky_sunset'],IMG={};let job=null;
const pic=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u);return createImageBitmap(await r.blob());};
const load=()=>job||(job=Promise.allSettled(NAMES.map(async n=>{IMG[n]=await pic('photo/'+n+'.webp');})).then(()=>IMG));
/* 사진을 n번 되풀이해 깐다. mode: 겹치는 방식 */
function tile(g,name,w,h,n,{mode='source-over',alpha=1,ox=0,oy=0}={}){const im=IMG[name];if(!im)return false;const s=w/n;g.save();g.globalCompositeOperation=mode;g.globalAlpha=alpha;for(let y=-oy*s;y<h;y+=s)for(let x=-ox*s;x<w;x+=s)g.drawImage(im,x,y,s+.5,s+.5);g.restore();return true;}
root.NamsanPhoto={load,tile,IMG,has:n=>!!IMG[n]};
})(globalThis);
