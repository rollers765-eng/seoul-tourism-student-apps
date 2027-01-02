from hangang_lay import *
from PIL import Image,ImageDraw
R=math.radians
# 조각: ('r',이름,실제 시작m,끝m,배율) 또는 ('t',이름,[(길이,돌기°)...]) ; 앞 조각과의 이음 반지름
P_=[('r','학교',172,470,1,0,0),('r','상도',2650,3880,1,0,160),('r','올림',7000,16200,.34,0,95),('r','영동',17950,19700,.55,0,80),
('t','지하',[(40,0),(170,88),(250,8),(300,-178),(330,-6),(60,0)],70),
('r','올림픽로',20180,23050,.40,0,80),('r','호수',23050,24720,.76,0,0),('t','송파대로',[(250,0)],70,-19),('r','잠실대교',26320,28120,.95,12,70),('r','뚝섬',29250,30600,.70,0,110),('t','굴',[(300,0)],110,8),('r','동대문',37900,39500,.75,0,60),('r','종로',39500,41560,.36,0,0),
('t','광화문',[(70,0),(40,90),(400,0),(112,-180),(400,0)],0),('r','남산',46250,48150,1,25,90),('r','강변1',54600,57000,.46,0,120),('r','강변2',62000,63800,.45,0,0),('r','월드컵',64700,65420,1,-20,90),('r','하늘',68000,68820,1,-25,80),('t','정상',[(60,0),(90,50),(110,0)],60)]
def hd(v): return math.atan2(v[0],-v[1])
def build():
    pts=[];own=[];rs=[];org=[];p=np.array([0.,0.]);h=None
    for k,c in enumerate(P_):
        r=c[-1]
        if c[0]=='r':
            _,n,a,b,s,rot,_r=c; S=np.arange(a,b,2/s); q=at(S[0])[None]*0+np.stack([at(x) for x in S]); m=max(2,int(20/2)); h1=hd(q[m]-q[0]); h2=hd(q[-1]-q[-1-m]); cr,sr=math.cos(R(rot)),math.sin(R(rot)); h1+=R(rot);h2+=R(rot); loc=(q-q[0])*s@np.array([[cr,sr],[-sr,cr]]); og=(q[0],s,rot)
        else:
            n,L,_r=c[1:4]; r=_r; h1=R(c[4]) if len(c)>4 else h; x=np.zeros(2);hh=h1;loc=[x.copy()]
            for l,t in L:
                N=max(1,int(l/2))
                for i in range(N): hh+=R(t)/N; x=x+np.array([math.sin(hh),-math.cos(hh)])*l/N; loc.append(x.copy())
            loc=np.array(loc);h2=hh;og=None
        if h is not None:
            da=(h1-h+math.pi)%(2*math.pi)-math.pi
            if abs(da)>R(9) and r:
                N=max(2,int(r*abs(da)/2)); A=[]
                for i in range(N): x=h+da*(i+.5)/N; p=p+np.array([math.sin(x),-math.cos(x)])*(r*abs(da)/N); A.append(p)
                pts.append(np.array(A)); own+=[k-1]*(N//2)+[k]*(N-N//2); rs+=[-1]*N
            elif abs(da)>R(9): print('꺾임',n,round(math.degrees(da)))
        org.append((p.copy(),og)); pts.append(p+loc); own+=[k]*len(loc); rs+=list(S) if c[0]=='r' else [-1]*len(loc); p=pts[-1][-1]; h=h2
        __name__=="__main__" and print(c[1],'길이',round(float(np.hypot(*np.diff(loc,axis=0).T).sum())),'끝',p.round(),round(math.degrees(h)))
    return np.concatenate(pts),np.array(own),np.array(rs),org
if __name__=='__main__':
    Q,own,rs,org=build(); L=np.hypot(*np.diff(Q,axis=0).T).sum(); print(L,Q.min(0),Q.max(0))
    q=Q[::10];n=len(q)
    d=np.hypot(q[:,None,0]-q[None,:,0],q[:,None,1]-q[None,:,1]); i,j=np.triu_indices(n,12); m=d[i,j]<220; import collections; c={}
    for a,b in zip(i[m],j[m]):
        k=(P_[own[a*10]][1],P_[own[b*10]][1]); c[k]=min(c.get(k,(1e9,)),(round(float(d[a,b])),int(a*20),int(b*20)))
    print(c)
    o=Q.min(0)-100;s=1500/max(Q.max(0)-Q.min(0)+200);im=Image.new('RGB',tuple(((Q.max(0)-Q.min(0)+200)*s).astype(int)),'#fff');g=ImageDraw.Draw(im);C=['#d1495b','#e0762f','#2b78c5','#4f9d45','#a0479f','#b58a10']
    for a,b,k in zip(Q,Q[1:],own): g.line([tuple((a-o)*s),tuple((b-o)*s)],fill=C[k%6],width=5)
    for i in range(0,len(Q),500): g.text(tuple((Q[i]-o)*s+6),str(i*2),fill='#000')
    im.save('/home/user/out/hanlay.png')
