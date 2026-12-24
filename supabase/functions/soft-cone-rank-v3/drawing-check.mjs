// 순위에 올릴 그림인지 살핀다. 점수 계산(monthly-rules.mjs)과 판정은 그대로다.
const TAU=Math.PI*2,WINDOW=12;

// 같은 점이 이어지면 하나로 합쳐, 나누어 적기만 다른 같은 그림도 같은 지문이 되게 한다.
export async function fingerprint(proof){
 const merged=[];
 for(const [x,y,count] of proof.frames){
  const last=merged.at(-1);
  if(last&&last[0]===x&&last[1]===y)last[2]+=count;else merged.push([x,y,count]);
 }
 const bytes=new TextEncoder().encode(merged.map(f=>f.join(',')).join(';'));
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
}

const median=list=>[...list].sort((a,b)=>a-b)[list.length>>1];
// 시간에 따라 고르게 커지거나 작아지는 것까지 허용한 곧은 선에서 벗어난 비율(가운데값 기준)
function offTrend(values){
 const n=values.length,mid=(n-1)/2,avg=values.reduce((a,b)=>a+b,0)/n;
 let up=0,down=0;
 values.forEach((v,i)=>{up+=(i-mid)*(v-avg);down+=(i-mid)**2;});
 const slope=down?up/down:0,scale=Math.abs(median(values))||1;
 return values.map((v,i)=>Math.abs(v-avg-slope*(i-mid))/scale);
}
const share=(list,limit)=>list.filter(v=>v<=limit).length/list.length;

// 방향키를 누르고만 있으면 반지름과 빠르기가 처음부터 끝까지 똑같은 원이 된다.
// 손이나 마우스로는 20초 동안 그렇게 그릴 수 없으므로 그런 그림만 가려낸다.
export function isAutomatic(proof){
 const points=[];
 for(const [x,y,count] of proof.frames)for(let i=0;i<count;i++)points.push([x,y]);
 const moving=points.filter(([x,y])=>Math.hypot(x,y)>=16);
 if(moving.length<180)return false;
 const radius=offTrend(moving.map(([x,y])=>Math.hypot(x,y)));
 const turns=[];
 for(let i=WINDOW;i<moving.length;i+=WINDOW){
  const a=Math.atan2(moving[i][1],moving[i][0])-Math.atan2(moving[i-WINDOW][1],moving[i-WINDOW][0]);
  turns.push(Math.abs(a-TAU*Math.round(a/TAU)));
 }
 const usual=median(turns),active=turns.filter(t=>t>usual*.2);
 if(!(usual>.1)||active.length<12)return false;
 // 반지름이 화면 눈금 오차만큼도 흔들리지 않으면 빠르기를 바꿨어도 자동이다.
 return share(radius,.018)>=.99||share(radius,.03)>=.95&&share(offTrend(active),.05)>=.9;
}
