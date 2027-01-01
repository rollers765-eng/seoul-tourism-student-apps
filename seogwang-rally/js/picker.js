/* 차고 화면의 코스 칸: 장면 사진, 지도, 베스트랩 5가 있는 카드를 좌우로 밀어 고른다 */
(function(root){
'use strict';
const C=root.RallyCourse,$=id=>document.getElementById(id);
// 코스마다 네 장면: [이름, 지도에 찍을 거리, 한마디]. 사진은 shots/코스-번호.webp
const SPOTS={
 school:[['정문',122,'벚꽃길을 지나 정문으로'],['운동장',960,'흙먼지 날리는 만국기 아래'],['체육관',1300,'체육관을 끼고 도는 코너'],['급식실',2010,'결승선은 급식실 앞']],
 alley:[['시장 골목',400,'좁은 시장 사이로'],['빌라 골목',590,'담장 옆을 스치듯'],['고갯길',780,'노을을 보며 오르막'],['내리막 골목',1120,'속도가 붙는 내리막']],
 grand:[['한강공원',300,'강바람 맞으며 출발'],['서광대교',740,'한강을 건너는 다리'],['도심',1500,'불 켜진 빌딩 숲'],['급식실',5400,'마지막은 다시 학교로']],
 skyport:[['활주로',160,'비행기 옆에서 출발'],['계류장',760,'커다란 날개 아래로'],['출발층',1400,'공항 건물 앞을 쌩쌩'],['하늘 대교',2100,'구름 위를 건너는 다리']],
 store:[['과자 진열대',400,'과자 봉지가 산처럼'],['젤리 고개',930,'말랑한 젤리 언덕'],['빨대 다리',1230,'음료수 위 빨대 다리'],['컵라면 온천',1430,'김이 모락모락']],
 jeju:[['모래 해변길',450,'에메랄드빛 바다 옆'],['귤나무밭 길',1380,'돌담과 귤밭 사이'],['한라산 눈길',3100,'구불구불 눈 덮인 산길'],['일출봉 앞길',6300,'일출봉을 보며 결승선']],
 meadow:[['꽃바다',180,'끝없이 펼쳐진 꽃밭'],['풍차 언덕',520,'풍차가 도는 언덕'],['버섯 숲',880,'커다란 버섯 사이로'],['무지개 다리',1240,'하늘을 가르는 무지개']]};
const V='?v=2',src=(id,i)=>`shots/${id}-${i+1}.webp${V}`,put=(to,tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;to.append(e);return e;};
// 코스 모양과 지금 보이는 장면의 자리
function map(cv,way,id,k){const g=cv.getContext('2d'),W=cv.width,p=way.track,xs=p.map(a=>a.x),zs=p.map(a=>a.z),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),s=W*.76/Math.max(x1-x0,z1-z0),ox=(W-(x1-x0)*s)/2,oz=(W-(z1-z0)*s)/2;
 g.clearRect(0,0,W,W);g.strokeStyle='#14284b';g.lineWidth=W*.06;g.lineJoin=g.lineCap='round';g.beginPath();p.forEach((a,i)=>i%4||g.lineTo(ox+(a.x-x0)*s,oz+(a.z-z0)*s));g.stroke();
 const a=way.at(SPOTS[id][k][1]);g.fillStyle='#e2432f';g.strokeStyle='#fffaf0';g.lineWidth=W*.035;g.beginPath();g.arc(ox+(a.x-x0)*s,oz+(a.z-z0)*s,W*.1,0,7);g.fill();g.stroke();}
// 차고의 코스 칸. 좌우로 밀거나 화살표를 누르면 코스가 바뀌고, 고른 코스의 장면 사진이 차례로 바뀐다
// 화면 움직임을 줄인 기기에서도 사진은 바뀐다. 겹쳐 넘기는 효과만 뺀다
const BEAT=1200;
function make({now,tops,me,fmt,calm,on,click,choose}){
 const box=$('courses'),rail=$('rail'),cards=[...rail.children],N=cards.length,num=c=>+c.dataset.course,idOf=c=>C.DEFS[num(c)].id,name=i=>cards[(i+N)%N].querySelector('b').textContent,ways=[];let at=0,seen=0,timer=0,drag=null,moved=false;
 const kit=cards.map((c,i)=>{const f=document.createElement('figure');f.className='big';c.prepend(f);const pics=SPOTS[idOf(c)].map(()=>{const e=put(f,'img');e.alt='';e.draggable=false;return e;}),art=put(f,'canvas');art.width=art.height=160;const say=put(f,'figcaption'),five=put(c,'div','five');put(five,'small','','베스트랩 5');const list=put(five,'ol'),note=put(five,'p');f.onclick=()=>{if(!moved&&i===at){show(seen+1,true);beat();}};put($('dots'),'i');return {pics,art,say,list,note};});
 const load=(i,all)=>{const c=cards[(i+N)%N];kit[(i+N)%N].pics.forEach((e,k)=>{if((all||!k)&&!e.src)e.src=src(idOf(c),k);});};
 const draw=(i,k)=>{const n=num(cards[i]),t=kit[i],s=SPOTS[idOf(cards[i])][k];ways[n]=ways[n]||C.makeCourse(n);t.pics.forEach((e,j)=>e.classList.toggle('on',j===k));t.say.textContent=`${k+1}. ${s[0]}`;map(t.art,ways[n],idOf(cards[i]),k);};
 // 아직 받지 못한 사진은 건너뛴다
 function show(k){for(let j=0;j<4;j++){const m=(k+j)%4;if(kit[at].pics[m].naturalWidth){seen=m;draw(at,m);return;}}}
 const beat=()=>{clearInterval(timer);timer=setInterval(()=>{if(on()&&!document.hidden&&!drag)show(seen+1);},BEAT);};
 // 이웃한 카드만 보이게 두어 끝에서 처음으로도 이어진다
 const lay=(dx=0)=>cards.forEach((c,i)=>{const o=((i-at+3)%N+N)%N-3;c.style.transform=`translateX(calc(${o*103}% + ${dx}px))`;c.style.visibility=Math.abs(o)<2?'visible':'hidden';c.setAttribute('aria-hidden',String(!!o));});
 function mark(i){at=(i+N)%N;seen=0;rail.classList.toggle('calm',calm());load(at,true);load(at-1);load(at+1);for(const k of [at-1,at,at+1])draw((k+N)%N,0);[...$('dots').children].forEach((d,k)=>d.classList.toggle('on',k===at));$('pickPrev').setAttribute('aria-label','이전 코스 '+name(at-1));$('pickNext').setAttribute('aria-label','다음 코스 '+name(at+1));lay();beat();}
 const go=step=>{mark(at+step);click();$('nowSay').textContent=name(at);choose(num(cards[at]));};
 rail.addEventListener('pointerdown',e=>{if(e.button||!e.isPrimary)return;moved=false;drag={id:e.pointerId,x:e.clientX,t:e.timeStamp};});
 rail.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const d=e.clientX-drag.x,w=rail.clientWidth;if(!moved&&Math.abs(d)>7){moved=true;rail.setPointerCapture(e.pointerId);rail.classList.add('drag');}if(moved)lay(Math.max(-w,Math.min(w,d)));});
 // 조금만 밀어도, 짧게 튕겨도 넘어간다
 for(const n of ['pointerup','pointercancel'])rail.addEventListener(n,e=>{if(!drag||e.pointerId!==drag.id)return;const d=e.clientX-drag.x,quick=e.timeStamp-drag.t<350&&Math.abs(d)>20;drag=null;rail.classList.remove('drag');if(!moved)return;if(n==='pointerup'&&(quick||Math.abs(d)>rail.clientWidth*.16))go(d<0?1:-1);else lay();});
 $('pickPrev').onclick=()=>go(-1);$('pickNext').onclick=()=>go(1);
 box.addEventListener('keydown',e=>{if(e.code!=='ArrowLeft'&&e.code!=='ArrowRight')return;e.preventDefault();e.stopPropagation();go(e.code==='ArrowLeft'?-1:1);});
 // 역대 베스트랩 1~5위. 빈 자리는 줄로 남긴다
 const rows=()=>cards.forEach((c,i)=>{const {list,note}=kit[i],r=tops(num(c)),ok=Array.isArray(r);list.textContent='';note.textContent=ok?'':r;if(ok)for(let k=0;k<5;k++){const x=r[k],li=put(list,'li',x&&x.nickname===me()?'me':'');put(li,'span','',k+1);put(li,'span','',x?x.nickname:'–');put(li,'span','',x?fmt(x.ms):'');}});
 const sync=()=>{const i=cards.findIndex(c=>num(c)===now());if(i!==at||!timer)mark(i);rows();};
 sync();return {sync,rows};
}
root.RallyPicker={make,SPOTS};
})(globalThis);
