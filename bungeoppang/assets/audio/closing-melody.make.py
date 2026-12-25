# 서광 붕어빵 장사 마감 멜로디 — 클로드 듀엣이 새로 지은 곡(2026-12-25). 기존 노래를 본뜨지 않음.
import numpy as np, wave, sys
SR=44100; BPM=76; B=60/BPM
def f(n):  # 'A4' -> Hz
    names={'C':-9,'C#':-8,'Db':-8,'D':-7,'Eb':-6,'E':-5,'F':-4,'F#':-3,'G':-2,'Ab':-1,'A':0,'Bb':1,'B':2}
    k,o=n[:-1],int(n[-1]); return 440*2**((names[k]+12*(o-4))/12)
mel=[('C5',1.5),('A4',.5),('F4',1),  ('A4',1),('C5',1),('D5',1),  ('D5',1.5),('C5',.5),('Bb4',1),  ('A4',1),('G4',2),  ('F4',3)]
chords=[(0,['F3','A3','C4']),(3,['D3','F3','A3','C4']),(6,['Bb2','D3','F3','A3']),(9,['C3','G3','C4','E4']),(12,['F2','C3','F3','A3'])]
total=15*B+2.5; N=int(total*SR); out=np.zeros(N)
def note(t0,dur,freq,amp,kind):
    n=int((dur+1.6)*SR); t=np.arange(n)/SR
    if kind=='keys':   # 부드러운 전자 피아노 느낌
        w=np.sin(2*np.pi*freq*t)+.25*np.sin(2*np.pi*2*freq*t)*np.exp(-t*3)+.08*np.sin(2*np.pi*3*freq*t)*np.exp(-t*5)
        env=np.minimum(1,t/.012)*np.exp(-t*1.6)
        rel=np.clip(1-(t-dur)/0.9,0,1); env*=np.where(t>dur,rel,1)
    elif kind=='bell': # 오르골 반짝임
        w=np.sin(2*np.pi*freq*t)+.3*np.sin(2*np.pi*4.0*freq*t)*np.exp(-t*6)
        env=np.minimum(1,t/.004)*np.exp(-t*3.2)
    else:              # 따뜻한 패드
        w=sum(np.sin(2*np.pi*freq*(1+d)*t) for d in (-.0025,0,.0025))/3
        env=np.minimum(1,t/.45)*np.where(t>dur,np.clip(1-(t-dur)/1.2,0,1),1)
    s=int(t0*SR); seg=(w*env*amp)[:max(0,N-s)]; out[s:s+len(seg)]+=seg
t=0
for n,d in mel:
    note(t,d*B*.95,f(n),.32,'keys'); t+=d*B
for i,(beat,ns) in enumerate(chords):
    dur=(3 if i<4 else 4.5)*B
    for n in ns: note(beat*B,dur,f(n),.07,'pad')
    for j,n in enumerate(ns[1:]):   # 화음을 한 음씩 짚는 반주
        note(beat*B+(j+.5)*B*.8,B*.6,f(n)*2,.05,'keys')
for j,n in enumerate(['A5','C6','F6']): note(12*B+.2+j*.22,.5,f(n),.06,'bell')
# 작은 방 울림
d=int(.11*SR); r=out.copy()
for k,g in ((1,.28),(2,.14),(3,.07)): r[k*d:]+=out[:-k*d]*g
out=r; out*=np.minimum(1,(N-np.arange(N))/(SR*1.2))
out=out/np.abs(out).max()*.55
pcm=(out*32767).astype(np.int16)
with wave.open(sys.argv[1],'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print(round(total,1),'s')
