/* 코스 고르기: 주요 장면 사진과 지도가 있는 카드를 좌우로 밀어 고른다 */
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
const V='?v=1',src=(id,i)=>`shots/${id}-${i+1}.webp${V}`,put=(to,tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;to.append(e);return e;};
function make({now,draw,best,fmt,calm,click,choose}){
 const box=$('pick'),rail=$('rail'),cards=[...rail.children],num=c=>+c.dataset.course,ways=[],seen=cards.map(()=>0);let at=0,wait=0,opening=false;
 const paint=i=>{const c=cards[i],n=num(c),id=C.DEFS[n].id;ways[i]=ways[i]||C.makeCourse(n);const m=$('mapArt'+n);m.getContext('2d').clearRect(0,0,m.width,m.height);draw(m,true,ways[i],SPOTS[id].map((s,k)=>[s[1],k===seen[i]]));};
 const look=(i,k)=>{const c=cards[i],id=C.DEFS[num(c)].id,s=SPOTS[id][k],b=c.querySelector('.big img');seen[i]=k;b.src=src(id,k);b.alt=`${C.DEFS[num(c)].name} ${s[0]}`;c.querySelector('.big figcaption').textContent=`${k+1}. ${s[0]} · ${s[2]}`;[...c.querySelectorAll('.spots button')].forEach((e,j)=>e.setAttribute('aria-pressed',String(j===k)));paint(i);};
 // 카드 속 사진 칸을 만든다. 사진은 카드가 가까이 올 때 받는다
 cards.forEach((c,i)=>{const id=C.DEFS[num(c)].id,f=document.createElement('figure');f.className='big';const im=put(f,'img');im.draggable=false;im.width=800;im.height=450;put(f,'figcaption');c.prepend(f);const l=document.createElement('div');l.className='spots';f.after(l);
  SPOTS[id].forEach((s,k)=>{const b=put(l,'button');b.type='button';b.setAttribute('aria-label',`${k+1}번 장면 ${s[0]}`);const t=put(b,'img');t.alt='';t.draggable=false;t.loading='lazy';t.dataset.src=src(id,k);put(b,'span','',s[0]);b.onclick=()=>{if(moved)return;if(i!==at)return go(i);click();look(i,k);};});
  f.onclick=()=>{if(moved)return;if(i!==at)go(i);else{click();look(i,(seen[i]+1)%4);}};});
 const near=i=>{for(const k of [i-1,i,i+1]){const c=cards[k];if(!c||c.dataset.on)continue;c.dataset.on=1;for(const t of c.querySelectorAll('.spots img'))t.src=t.dataset.src;look(k,0);}};
 const x=i=>cards[i].offsetLeft-(rail.clientWidth-cards[i].offsetWidth)/2,go=(i,quick)=>{i=Math.max(0,Math.min(cards.length-1,i));rail.scrollTo({left:x(i),behavior:quick||calm()?'instant':'smooth'});if(quick)mark(i,true);};
 function mark(i,quiet){near(i);at=i;const n=num(cards[i]),l=best(n);cards.forEach((c,k)=>{c.classList.toggle('on',k===i);if(k===i)c.setAttribute('aria-current','true');else c.removeAttribute('aria-current');});[...$('dots').children].forEach((d,k)=>d.setAttribute('aria-current',String(k===i)));$('pickPrev').disabled=!i;$('pickNext').disabled=i===cards.length-1;$('pickBest').textContent=l?`내 베스트랩 ${fmt(l)}`:'아직 기록이 없어요. 첫 완주에 도전!';if(n!==now()){choose(n);if(!quiet)click();}front();}
 // 가운데에 온 카드가 고른 코스가 된다
 const settle=()=>{if(!box.open||opening||drag)return;const mid=rail.scrollLeft;let b=0;cards.forEach((_,i)=>{if(Math.abs(x(i)-mid)<Math.abs(x(b)-mid))b=i;});if(b!==at)mark(b);};
 rail.addEventListener('scroll',()=>{clearTimeout(wait);wait=setTimeout(settle,90);},{passive:true});
 // 마우스로 끌기. 손가락은 브라우저가 알아서 밀어 준다
 let drag=null,moved=false;rail.addEventListener('pointerdown',e=>{moved=false;if(e.pointerType==='mouse'&&!e.button)drag={x:e.clientX,left:rail.scrollLeft,at};});
 addEventListener('pointermove',e=>{if(!drag)return;const d=e.clientX-drag.x;if(Math.abs(d)>6&&!moved){moved=true;rail.classList.add('drag');}if(moved)rail.scrollLeft=drag.left-d;});
 for(const n of ['pointerup','pointercancel'])addEventListener(n,e=>{if(!drag)return;const d=e.clientX-drag.x,from=drag.at,wide=cards[0].offsetWidth;drag=null;if(!moved)return;const step=Math.abs(d)<wide*.12?0:-Math.sign(d)*Math.max(1,Math.round(Math.abs(d)/wide));go(from+step);setTimeout(()=>rail.classList.remove('drag'),calm()?0:420);setTimeout(()=>{moved=false;},0);});
 // 메인 화면의 코스 단추
 function front(){const n=now(),d=C.DEFS[n],c=cards.find(k=>num(k)===n);$('nowArt').src=src(d.id,0);$('nowNo').textContent=c.querySelector('small').textContent;$('nowName').textContent=c.querySelector('b').textContent;$('nowWay').textContent=c.querySelector('em').textContent;}
 cards.forEach((c,i)=>{const b=put($('dots'),'button');b.type='button';b.setAttribute('aria-label',c.querySelector('b').textContent);b.onclick=()=>{click();go(i);};});
 $('pickPrev').onclick=()=>{click();go(at-1);};$('pickNext').onclick=()=>{click();go(at+1);};$('pickOk').onclick=$('pickBack').onclick=()=>{settle();click();box.close();};
 box.addEventListener('cancel',settle);box.addEventListener('keydown',e=>{if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();go(at+(e.code==='ArrowLeft'?-1:1));}});addEventListener('resize',()=>{if(box.open)go(at,true);});
 front();return {open(){click();opening=true;box.showModal();go(cards.findIndex(c=>num(c)===now()),true);$('pickOk').focus({preventScroll:true});requestAnimationFrame(()=>{opening=false;});}};
}
root.RallyPicker={make,SPOTS};
})(globalThis);
