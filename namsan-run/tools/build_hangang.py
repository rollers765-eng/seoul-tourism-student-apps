# 「한강을 달려」 지도 만들기. 길·건물·땅: Overture Maps(© OpenStreetMap contributors, ODbL), 땅 높이: Terrain Tiles
# 실제 길 69km에서 이름난 조각을 골라 줄이고, 조각마다 배율과 방향(rot)을 조금씩 달리해 이어 붙인다. 코엑스 지하와 광화문 앞 되돌기는 새로 그린 길이다
import sys,os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),'/home/user/w/py']; os.chdir('/home/user/han')  # 내려받은 길·건물 조각이 있는 곳
import json,math,urllib.request,collections,gzip,numpy as np,pyarrow.parquet as pq,shapely
from shapely import STRtree
from PIL import Image
K=111320; KX=K*math.cos(math.radians(37.53)); STEP=4
PR=lambda lo,la:((lo-126.97)*KX,(37.53-la)*K); INV=lambda x,z:(x/KX+126.97,37.53-z/K)
OUT=sys.argv[1] if len(sys.argv)>1 else '/home/claude/seoul-tourism-student-apps/namsan-run/js/hanmap.js'
from hangang_join import build,P_
from hangang_lay import at as REAL
NM=[c[1] for c in P_]; KI={n:i for i,n in enumerate(NM)}
P0,own,rs,org=build(); own=np.array(own); rs=np.array(rs,float)
# 새로 그린 길의 둘레는 가까운 실제 땅을 이어 쓴다: (게임 자리, 실제 자리, 배율, 방향)
MAP=[None if c[0]=='t' else (o[0],o[1][0],o[1][1],o[1][2]) for c,o in zip(P_,org)]
MAP[KI['지하']]=MAP[KI['영동']]; MAP[KI['굴']]=MAP[KI['뚝섬']]; MAP[KI['정상']]=MAP[KI['하늘']]; MAP[KI['송파대로']]=MAP[KI['잠실대교']]; MAP[KI['광화문']]=(org[KI['광화문']][0]-np.array([35.,0.]),REAL(41740),.66,0)
def rot(v,a): c,s_=math.cos(math.radians(a)),math.sin(math.radians(a)); v=np.asarray(v,float); return v@np.array([[c,s_],[-s_,c]])
TOG=lambda k,q:MAP[k][0]+rot(np.asarray(q,float)-MAP[k][1],MAP[k][3])*MAP[k][2]
TOR=lambda k,p:MAP[k][1]+rot(np.asarray(p,float)-MAP[k][0],-MAP[k][3])/MAP[k][2]
# 땅 높이: (빼는 값, 배율, 더하는 값)
HT={n:(0,.6,0) for n in NM}; HT['남산']=(105,.40,30); HT['하늘']=(12,.72,10); HT['정상']=HT['하늘']; HT['올림']=(6,.4,8); HT['강변1']=(6,.4,8); HT['강변2']=(6,.4,8); HT['뚝섬']=(6,.4,8); HT['올림픽로']=(6,.5,7); HT['호수']=(6,.5,7); HT['지하']=(0,.5,8); HT['영동']=(0,.5,5)
# ---- 구간: 조각, 그 조각이 시작되고 몇 m 뒤, 이름, 반폭, 모습
ZN=[('학교',0,'은천로',7.5,'town'),('상도',-60,'양녕로',9,'town'),('올림',-70,'올림픽대로',12,'express'),('영동',-70,'영동대로',13,'boulevard'),('지하',0,'삼성동 지하 광장',9,'under'),('올림픽로',-40,'올림픽로',12,'boulevard'),('호수',60,'석촌호수로',8.5,'garden'),('송파대로',0,'송파대로',10.5,'boulevard'),('잠실대교',60,'잠실대교',11,'bridge'),('뚝섬',-60,'강변북로',11,'express'),('굴',20,'중랑천 지하차도',10,'express'),('동대문',-30,'장충단로',9.5,'town'),('종로',0,'종로',10.5,'town'),('광화문',60,'세종대로',9.5,'plaza'),('남산',-60,'남산 둘레길',6.2,'hill'),('강변1',-60,'강변북로',11,'express'),('월드컵',-70,'월드컵로',9.5,'park'),('하늘',-60,'하늘공원길',6.2,'mount')]
def smooth(A,k):
    A=A.copy()
    for _ in range(k): C=A.copy(); C[1:-1]=(A[:-2]+2*A[1:-1]+A[2:])/4; A=C
    return A
# 이은 자리가 꺾이지 않게 다듬고 4m로 다시 나눈다
def even(Q,step): 
    l=shapely.LineString(Q); return np.array([l.interpolate(i*step).coords[0] for i in range(int(l.length//step)+1)])
Q=even(P0[::2],STEP); Q=smooth(Q,26); Q=even(np.array(shapely.LineString(Q).simplify(.5).coords),STEP); Q=smooth(Q,26); Q=even(Q,STEP); N=len(Q)
T0=STRtree([shapely.Point(a) for a in P0]); ix=[]
last=0
for q in Q: # 길을 따라 앞으로만 나아가며 짝을 찾는다
    j0=max(0,last-10); w=P0[j0:last+60]; j=j0+int(((w-q)**2).sum(1).argmin()); last=max(last,j); ix.append(j)
ix=np.array(ix); ow=own[ix]; rl=rs[ix]
d_of=lambda k,s:int(np.abs(np.where((ow==k)&(rl>0),rl,1e9)-s).argmin())*STEP
first=lambda n:int(np.where(ow==KI[n])[0][0])*STEP
last_=lambda n:int(np.where(ow==KI[n])[0][-1])*STEP
inv=lambda x,z,k:INV(*TOR(k,(x,z)))
HA=np.array([HT[NM[k]] for k in ow],float); HA=smooth(HA,160)
TILE={};Z=14
def el(lo,la):
    M=2**Z; fx=(lo+180)/360*M; fy=(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*M; t=(int(fx),int(fy))
    if t not in TILE:
        f=f'/tmp/tt_{t[0]}_{t[1]}.png'
        if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{t[0]}/{t[1]}.png',timeout=20).read())
        TILE[t]=np.array(Image.open(f).convert('RGB'),float)
    p=TILE[t][int(fy%1*256),int(fx%1*256)]; return p[0]*256+p[1]+p[2]/256-32768
geo=shapely.from_wkb
def proj(q): return shapely.transform(q,lambda a:np.stack([(a[:,0]-126.97)*KX,(37.53-a[:,1])*K],1))
def load(f,ok): 
    o=[]
    for t in pq.read_table(f).to_pylist():
        if not ok(t): continue
        g=geo(t['geometry'])
        if 'Polygon' in g.geom_type: o.append(shapely.make_valid(proj(g)))
    return o
water=load('water.parquet',lambda t:t['class'] in('river','ocean','strait','water','lake','reservoir','canal','tidal_channel','basin'))
water=[w for w in water if w.area>2500]; land=load('land.parquet',lambda t:t['class'] in('island','islet','land'))
wood=load('land.parquet',lambda t:t['subtype']=='forest'); LU=pq.read_table('lu.parquet').to_pylist()
park=[shapely.make_valid(proj(geo(t['geometry']))) for t in LU if (t['subtype'] in('park','recreation','pedestrian','golf') or t['class'] in('park','garden','grass','cemetery')) and 'Polygon' in geo(t['geometry']).geom_type]
farm=[shapely.make_valid(proj(geo(t['geometry']))) for t in LU if t['subtype']=='agriculture' and 'Polygon' in geo(t['geometry']).geom_type]
aero=[shapely.make_valid(proj(geo(t['geometry']))) for t in LU if (t['subtype']=='transportation' or t['class'] in('aerodrome','runway','apron')) and 'Polygon' in geo(t['geometry']).geom_type]
TR={k:(STRtree(v),v) for k,v in dict(water=water,wood=wood,park=park,farm=farm,aero=aero,land=land).items()}
def hit(k,x,z):
    t,v=TR[k]; p=shapely.Point(x,z); return any(v[i].contains(p) for i in t.query(p))
def kind_real(x,z):
    if hit('water',x,z): return 2
    return 1 if hit('wood',x,z) else 3 if hit('park',x,z) else 5 if hit('aero',x,z) else 4 if hit('farm',x,z) else 0
# ---- 땅: 40m 격자, 길에서 950m 안만
CELL=40; x0=math.floor((Q[:,0].min()-1000)/CELL)*CELL; x1=Q[:,0].max()+1000; z0=math.floor((Q[:,1].min()-1000)/CELL)*CELL; z1=Q[:,1].max()+1000
W=int((x1-x0)//CELL)+1; H=int((z1-z0)//CELL)+1; g=np.zeros((H,W)); kind=np.full((H,W),9,int); near=np.zeros((H,W),int)
QT=STRtree([shapely.Point(a) for a in Q[::3]])
for j in range(H):
    for i in range(W):
        x,z=x0+i*CELL,z0+j*CELL; n=int(QT.nearest(shapely.Point(x,z)))*3; n=min(n,N-1)
        if math.dist(Q[n],(x,z))>950: near[j,i]=-1; continue
        k=ow[n]; near[j,i]=k; lo,la=inv(x,z,k); a_=HA[n]; g[j,i]=max(0,(el(lo,la)-a_[0])*a_[1]+a_[2]); kind[j,i]=kind_real(*PR(lo,la))
ok=near>=0
# 강변을 달리는 길의 왼쪽: 달리면서 강이 보이도록 물가를 길 가까이로 당긴다
_tx=np.gradient(Q[:,0]); _tz=np.gradient(Q[:,1]); _m=np.hypot(_tx,_tz); _tx/=_m; _tz/=_m; RV={KI[n] for n in('올림','뚝섬','강변1','강변2')}; cnt=0
for j in range(H):
    for i in range(W):
        if near[j,i] not in RV: continue
        x,z=x0+i*CELL,z0+j*CELL; n=min(N-1,int(QT.nearest(shapely.Point(x,z)))*3); o=-(x-Q[n,0])*_tz[n]+(z-Q[n,1])*_tx[n]
        if -340<o<-46 and kind[j,i]!=2: kind[j,i]=2; g[j,i]=0; cnt+=1
print('물로 바꾼 칸',cnt)
def blur(a,k):
    for _ in range(k): b=np.pad(a,1,mode='edge'); a=(b[:-2,1:-1]+b[2:,1:-1]+b[1:-1,:-2]+b[1:-1,2:]+4*a)/8
    return a
g=blur(g,3)
# ---- 길 높이: 땅을 따라가되 아주 완만하게, 다리와 굴은 따로
h=np.array([el(*inv(q[0],q[1],ow[i])) for i,q in enumerate(Q)]); h=(h-HA[:,0])*HA[:,1]+HA[:,2]; h=np.maximum(h,3.2); h=smooth(h,500)
TN=lambda n,a,b,name:(first(n)+a,first(n)+b,name)
S0=d_of(KI['상도'],2960); S1=d_of(KI['상도'],3470); U0=first('지하')+60; U1=last_('지하')-10
# 호수를 돌아 나와 올림픽로 밑을 지나는 자리
jx=first('올림픽로'); A_=Q[jx//STEP:last_('올림픽로')//STEP]; B0=first('송파대로')//STEP-30; D_=np.hypot(A_[:,None,0]-Q[None,B0:B0+150,0],A_[:,None,1]-Q[None,B0:B0+150,1]); i_,j_=np.unravel_index(D_.argmin(),D_.shape); XU=jx+int(i_)*STEP; XL=(B0+int(j_))*STEP; print('겹쳐 지나는 자리',XU,XL,D_.min())
tun=[(S0,S1,'상도터널'),(U0,U1,'삼성동 지하 광장'),(XL-42,XL+42,'잠실 지하차도'),(first('굴')+40,last_('굴')-10,'중랑천 지하차도')]
BD=d_of(KI['잠실대교'],26560); brg=[(BD,d_of(KI['잠실대교'],27900))]
ease=lambda t:t*t*(3-2*t)
def press(a,b,f,ramp): # a~b를 f로 누르고 양쪽 ramp(m)에 걸쳐 잇는다
    for i in range(N):
        d=i*STEP; t=1 if a<=d<=b else max(0,1-(a-d)/ramp) if d<a else max(0,1-(d-b)/ramp); h[i]=h[i]*(1-ease(t))+f*ease(t)
DEEP=12.5
for a,b,n in tun:
    base=h[a//STEP:b//STEP+1].mean(); press(a+6,b-6,base-6.4,110) if n in('중랑천 지하차도',) else press(a-10,b+10,h[XU//STEP]-7.2,96) if n=='잠실 지하차도' else press(a+70,b-70,base-DEEP,150) if n=='삼성동 지하 광장' else None
for a,b in brg: press(a,b,max(12,h[a//STEP],h[b//STEP]),110)
_t=first('정상')//STEP; h[_t:]=max(h[_t-4],66); h=smooth(h,40)
m_=.095*STEP
for _ in range(40):
    up=h.copy(); dn=h.copy()
    for i in range(1,N): up[i]=min(up[i],up[i-1]+m_); dn[i]=max(dn[i],dn[i-1]-m_)
    for i in range(N-2,-1,-1): up[i]=min(up[i],up[i+1]+m_); dn[i]=max(dn[i],dn[i+1]-m_)
    h=smooth((up+dn)/2,4)
zn=sorted((max(0,first(n)+o),nm_,w,t) for n,o,nm_,w,t in ZN)
zone=lambda d:[q for q in zn if q[0]<=d][-1]
half=smooth(np.array([zone(i*STEP)[2] for i in range(N)],float),80)
TX=np.gradient(Q[:,0]); TZ=np.gradient(Q[:,1]); m=np.hypot(TX,TZ); TX/=m; TZ/=m; ql=shapely.LineString(Q)
QF=STRtree([shapely.Point(a) for a in Q])
def loc(x,z): i=int(QF.nearest(shapely.Point(x,z))); return i,-(x-Q[i,0])*TZ[i]+(z-Q[i,1])*TX[i],math.dist(Q[i],(x,z))
an=np.unwrap(np.arctan2(TX,TZ)); R_=STEP*6/np.maximum(1e-6,np.abs(an[6:]-an[:-6]))
# ---- 만나는 길
WID={'trunk':9,'primary':9,'secondary':7.5,'tertiary':6,'residential':3.6,'unclassified':3.6}; TOWN={'town','park','boulevard','garden','plaza'}
rd=[t for t in pq.read_table('roads.parquet').to_pylist() if t['subtype']=='road' and t['class'] in WID and t['subclass']!='link' and 'LineString'==geo(t['geometry']).geom_type and not any(v in('is_tunnel','is_bridge','is_link') for x in(t['road_flags'] or []) for v in x['values'])]
rg=[proj(geo(t['geometry'])) for t in rd]; RTREE=STRtree(rg); cross=[]
for k,c_ in enumerate(P_):
    if c_[0]!='r' : continue
    a,b,s=c_[2:5]; rline=shapely.LineString(np.array([REAL(x) for x in np.arange(a,b,8)]))
    for i in RTREE.query(rline.buffer(40)):
        c=np.array(rg[i].coords); wd=WID[rd[i]['class']]
        for e in (0,-1):
            if rline.distance(shapely.Point(c[e]))>14: continue
            f=rg[i].interpolate(min(70,rg[i].length) if e==0 else max(0,rg[i].length-70)).coords[0]
            if rline.distance(shapely.Point(f))<36: continue
            P1=TOG(k,c[e]); n,_,_=loc(*P1)
            if ow[n]!=k or zone(n*STEP)[3] not in TOWN: continue
            v=TOG(k,f)-P1; sd=1 if -v[0]*TZ[n]+v[1]*TX[n]>0 else -1; cross.append((n*STEP,sd,math.atan2(v[0],v[1]),wd))
cross.sort(); keep=[]
L=(N-1)*STEP
for c in cross:
    if c[0]<60 or c[0]>L-80 or any(a-40<c[0]<b+40 for a,b,_ in tun) or any(a-20<c[0]<b+20 for a,b in brg): continue
    # 길과 너무 나란하면 뺀다
    i=c[0]//STEP; al=abs(math.sin(c[2])*TX[i]+math.cos(c[2])*TZ[i])
    if al>.8: continue
    nr=[k for k in keep if k[1]==c[1] and abs(k[0]-c[0])<30]
    if nr:
        if c[3]>nr[-1][3]: keep.remove(nr[-1]); keep.append(c)
        continue
    keep.append(c)
cross=sorted(keep)
stub=shapely.union_all([shapely.LineString([Q[c[0]//STEP],(Q[c[0]//STEP][0]+math.sin(c[2])*95,Q[c[0]//STEP][1]+math.cos(c[2])*95)]).buffer(c[3]+1.6,cap_style='flat') for c in cross])
WK={'town':5,'park':5,'boulevard':7,'garden':5,'plaza':6,'bridge':3,'hill':2,'mount':2,'under':1}
cor=shapely.union_all([shapely.LineString(Q[max(0,i-1):i+13]).buffer(float(half[i:i+12].max())+(WK.get(zone(i*STEP)[3],0) or 9)+0) for i in range(0,N-1,12)])
APART={'river','express','ramp','highway','sea','terminal'}
cor=shapely.union_all([cor]+[shapely.LineString(np.stack([Q[i:i+13,0]+TZ[i:i+13]*(2*half[i]+4),Q[i:i+13,1]-TX[i:i+13]*(2*half[i]+4)],1)).buffer(float(half[i])+4) for i in range(0,N-13,12) if zone(i*STEP)[3] in APART])
# ---- 길 위를 가로지르는 이름난 다리
OV=[('동작대교','올림',9000,11),('반포대교','올림',10880,155),('한남대교','올림',12960,144),('동호대교','올림',14115,150),('성수대교','올림',15130,8),('청담대교','뚝섬',29560,20),('동작대교 북단','강변1',54640,4),('한강대교 북단','강변1',56640,26),('양화대교 북단','강변2',62740,50)]
over=[]
for n_,n0,s_,a_ in OV:
    k=KI[n0]; i,_,dd=loc(*TOG(k,REAL(s_))); over.append((i*STEP,n_,math.radians(180-(a_+MAP[k][3]))%math.pi))
over=sorted({n:o for o in sorted(over) for n in [o[1]]}.values())
# ---- 명소: 실제 자리(경도, 위도), 반지름. 길에 걸리면 같은 쪽으로 비켜 세운다
LAND=[('전시장','영동',(127.05880,37.51180),62),('무역탑','영동',(127.06080,37.51000),30),('야구장','올림픽로',(127.07190,37.51220),58),('큰경기장','올림픽로',(127.07300,37.51580),86),('높은탑','호수',(127.10250,37.51260),40),('호수성','호수',(127.09840,37.50880),40),('은빛집','동대문',(127.00950,37.56680),60),('동쪽성문','동대문',(127.00960,37.57110),22),('축구장','월드컵',(126.89730,37.56830),80)]
lm=[]
for nme,n0,c,r in LAND:
    k=KI[n0]; p=TOG(k,PR(*c)); i,off,dd=loc(*p); need=half[i]+9+r*.72; sg=1 if off>0 else -1
    if dd<need: p=np.array([p[0]-TZ[i]*sg*(need-dd),p[1]+TX[i]*sg*(need-dd)]); i,off,dd=loc(*p)
    lm.append((nme,float(p[0]),float(p[1]),r,i*STEP,off))
GU=first('광화문')+70+63+400+50
clear=shapely.union_all([shapely.Point(x,z).buffer(r) for _,x,z,r,_,_ in lm])
# ---- 건물
rnd=np.random.default_rng(7); rows=[]; known=[]; seen=set()
GW=[w for w in water]
T_=pq.read_table('b.parquet').to_pylist(); G_=shapely.from_wkb([t['geometry'] for t in T_]); CE=shapely.centroid(G_); CX=(shapely.get_x(CE)-126.97)*KX; CY=(37.53-shapely.get_y(CE))*K; C0=np.stack([CX,CY],1); print('건물 자료',len(T_))
for n in range(len(T_)):
    t=T_[n]; fl=t['num_floors'] or (t['height'] and round(t['height']/3.4))
    if fl: known.append((CX[n],CY[n],fl,max(20,float(shapely.area(G_[n]))*K*KX)))
for k,c_ in enumerate(P_):
    if c_[0]!='r' and c_[1]=='굴': continue
    PG=TOG(k,C0); me=np.where(ow==k)[0]; bx=Q[me]; ok_=(PG[:,0]>bx[:,0].min()-340)&(PG[:,0]<bx[:,0].max()+340)&(PG[:,1]>bx[:,1].min()-340)&(PG[:,1]<bx[:,1].max()+340); ids=np.where(ok_)[0]; s=MAP[k][2]; B_=.5+.45*s; ra=math.radians(-MAP[k][3])
    for n in ids:
        p=PG[n]; i,off,dd=loc(*p)
        if ow[i]!=k or dd>330: continue
        v=p-Q[i]
        if abs(v[0]*TX[i]+v[1]*TZ[i])>30: continue
        q=G_[n]; q=max(q.geoms,key=lambda e:e.area) if q.geom_type=='MultiPolygon' else q
        if q.geom_type!='Polygon': continue
        t=T_[n]; q=proj(q); r=q.minimum_rotated_rectangle
        if r.geom_type!='Polygon': continue
        A=q.area; kk=math.sqrt(max(.35,A/r.area)); e=np.array(r.exterior.coords)[:4]; u=e[1]-e[0]; w=e[2]-e[1]; f_=B_*kk; n_=(t['names'] or {}).get('primary') or ''; fl=t['num_floors'] or (t['height'] and round(t['height']/3.4)); ap=t['class']=='apartments' or any(a in n_ for a in('아파트','자이','푸르지오','래미안','힐스테이트'))
        rows.append([p[0],p[1],np.hypot(*u)*f_,np.hypot(*w)*f_,math.atan2(u[0],u[1])+ra,fl,A,ap,max(0,dd-math.sqrt(A)*.38),i,off,k,CX[n],CY[n]])
kn=np.array(known,float); KT=STRtree([shapely.Point(a[0],a[1]) for a in known])
def guess(x,z,A):
    bs=2 if A<90 else 3 if A<180 else 4 if A<350 else 5 if A<800 else 7 if A<1800 else 9
    c=KT.query(shapely.Point(x,z).buffer(420))
    if not len(c): return max(1,round(bs+rnd.integers(-1,2)*.6))
    n=kn[c]; w=np.exp(-((n[:,0]-x)**2+(n[:,1]-z)**2)/200**2)*np.exp(-np.abs(np.log(n[:,3]/A))*1.9); s_=w.sum(); g_=(w*n[:,2]).sum()/max(s_,1e-6); t_=min(.5,s_*.4); return max(1,round(bs*(1-t_)+g_*t_+rnd.integers(-1,2)*.6))
out=[]
for r in rows:
    x,z,w,d,a_,fl,A,ap,dist,i,off,k,rx,rz=r
    if fl is None: fl=14+int(rnd.integers(-2,4)) if ap and A>250 else guess(rx,rz,A)
    out.append(((fl>=8)*40+(r[5] is not None)*20-dist*.5+min(30,A/60),x,z,w,d,a_,int(min(fl,64)),A,ap,dist,i,off))
out.sort(key=lambda q:-q[0]); cell=collections.defaultdict(list); res=[]
def rect(x,z,w_,d_,an): 
    s_,c_=math.sin(an),math.cos(an); u=np.array([s_,c_])*w_/2; v=np.array([c_,-s_])*d_/2; o=np.array([x,z]); return shapely.Polygon([o+u+v,o+u-v,o-u-v,o-u+v])
wetg=lambda x,z:kind[min(H-1,max(0,round((z-z0)/CELL))),min(W-1,max(0,round((x-x0)/CELL)))]==2
for _,x,z,w,d,a_,fl,A,ap,dist,i,off in out:
    if w<4 or d<4 or w*d>9000: continue
    zt=zone(i*STEP)[3]
    if fl<=4 and dist>120 and zt in TOWN: continue
    R=rect(x,z,w,d,a_)
    if dist<16:
        for _k in range(16):
            if not cor.intersects(R): break
            sg=1 if off>0 else -1; x-=TZ[i]*sg*1.5; z+=TX[i]*sg*1.5; R=rect(x,z,w,d,a_)
    if cor.intersects(R) or stub.intersects(R) or clear.intersects(R) or wetg(x,z): continue
    ks={(int(px//60),int(pz//60)) for px in(R.bounds[0],(R.bounds[0]+R.bounds[2])/2,R.bounds[2]) for pz in(R.bounds[1],(R.bounds[1]+R.bounds[3])/2,R.bounds[3])}
    if any(q.intersects(R) and q.intersection(R).area>.06*min(q.area,R.area) for c in ks for q in cell[c]): continue
    for c in ks: cell[c].append(R)
    st=4 if ap and fl>=6 else 3 if fl>=(13 if zt in('boulevard','plaza') else 16) and rnd.random()<(.75 if zt in('boulevard','plaza') else .6) else 2 if fl>=8 else(1 if rnd.random()<.62 else 5) if dist<22 or fl>=5 else 0 if rnd.random()<.72 else 5
    res.append([round(x-x0),round(z-z0),round(w),round(d),round(math.degrees(a_))%180,fl,st,1 if dist<30 and zt in TOWN else 0,i*STEP])
res.sort(key=lambda r:r[8])
AB=''.join(chr(c) for c in range(35,127) if chr(c)!='\\'); enc=lambda a:''.join(AB[int(min(len(AB)-1,max(0,round(float(v)))))] for v in a.ravel())
def rle(s):
    o='';i=0
    while i<len(s):
        j=i
        while j<len(s) and s[j]==s[i]: j+=1
        
        n=j-i
        while n>0: m=min(n,8000); o+=s[i]+(chr(0x3131+m-1) if m>2 else s[i]*(m-1)); n-=m
        i=j
    return o
if __name__=='__main__':
    print('길이',L,'가장 좁은 굽이',round(float(R_.min())),'자리',int(R_.argmin())*STEP); print('구간',[(q[0],q[1],q[3]) for q in zn]); print('위로 지나는 다리',over); print('굴',tun,'다리',brg,'명소',[(q[0],q[4],round(q[5])) for q in lm]); print('건물',len(rows),len(res),'갈래',collections.Counter(r[6] for r in res),'옆길',len(cross),'격자',W,H,int(ok.sum()))
    print('오르막',round(float(np.abs(np.diff(h)).max()/STEP),3),'높이',[round(float(v)) for v in h[::100]])
    print('건물 많은 곳',sorted(collections.Counter(r[8]//500*500 for r in res).items()))
    rt=[[round(float(Q[i,0]),1),round(float(Q[i,1]),1),round(float(half[i]),2),round(float(h[i]),2)] for i in range(0,N,2)]
    D={'cell':CELL,'x0':x0,'z0':z0,'w':W,'h':H,'ground':rle(enc(g)),'kind':rle(''.join(str(k) for k in kind.ravel())),'route':rt,'zones':[[q[0],q[1],q[3]] for q in zn],'bridges':[list(q) for q in brg],'tunnels':[list(q) for q in tun],'cross':[[c[0],c[1],round(c[2],2),c[3]] for c in cross],'bld':res,'gate':GU,'cross2':[XU,XL],'over':[[o[0],o[1],round(o[2],2)] for o in over],'lm':[[q[0],round(q[1],1),round(q[2],1),q[4],round(q[5],1)] for q in lm]}
    js='/* 한강을 달려 지도 자료. 길·건물·땅: © OpenStreetMap contributors, Overture Maps Foundation (ODbL). 땅 높이: Terrain Tiles (Mapzen, USGS SRTM). tools/build_hangang.py가 만든다 */\n(function(r){r.NamsanHanMap='+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';if(typeof module==="object")module.exports=r.NamsanHanMap;})(globalThis);\n'
    open(OUT,'w').write(js); print('bytes',len(js),'gz',len(gzip.compress(js.encode())))
    # 확인 그림
    from PIL import ImageDraw
    sc=.22; im=Image.new('RGB',(int((x1-x0)*sc),int((z1-z0)*sc)),'#fff'); dr=ImageDraw.Draw(im); CO={0:'#e6e0d4',1:'#a9c48f',2:'#a7cde4',3:'#c9deb0',4:'#e4e3b4',5:'#c9c9cf',9:'#ffffff'}
    for j in range(H):
        for i in range(W): dr.rectangle([i*CELL*sc-3,j*CELL*sc-3,i*CELL*sc+3,j*CELL*sc+3],fill=CO[int(kind[j,i])])
    for r in res: dr.rectangle([r[0]*sc-1.5,r[1]*sc-1.5,r[0]*sc+1.5,r[1]*sc+1.5],fill='#8a6f5c' if r[5]<12 else '#3c5f8f')
    q=(Q-[x0,z0])*sc; dr.line([tuple(a) for a in q],fill='#d22',width=4)
    for a in zn: dr.text(tuple(q[a[0]//STEP]+8),str(a[0]),fill='#000')
    im.save('/home/user/out/hanmap.png'); print(im.size)
