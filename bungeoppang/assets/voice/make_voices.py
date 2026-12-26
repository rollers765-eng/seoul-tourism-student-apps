# 14번 손님 목소리 파일 만들기 — Supertonic 3(Supertone, 모델 OpenRAIL-M) 기본 목소리 10종만 사용(목소리 복제 없음)
import numpy as np, soundfile as sf, subprocess, sys, os
from supertonic import TTS
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
tts = TTS(model='supertonic-3', model_dir='/home/claude/dl/st3model', auto_download=False)
SR = tts.sample_rate
CAST = [('F1',1.05,1.0),('F2',1.0,1.0),('M1',1.08,1.0),('M2',1.04,1.0),('F5',0.9,1.0),('M4',1.06,1.0),('F1',0.95,1.12),
        ('F3',0.98,1.0),('M4',1.0,1.0),('M1',1.0,1.0),('M5',0.86,1.0),('F4',0.88,1.0),('M2',0.96,1.0)]
VIPV = [('F2',1.0),('M5',0.98),('M2',0.95),('M4',0.97),('M1',1.0)]  # 일반 기본 목소리(실제 인물 목소리를 흉내 내지 않음)
OWNER = ('F3', 0.98)
NAMES = ['', '팥', '슈크림', '고구마', '피자']
COUNT = ['', '한 개', '두 개', '세 개', '네 개', '다섯 개']
TPL = [lambda f,n: f'{f} 붕어빵 {n} 주세요.', lambda f,n: f'{f} {n} 주세요.', lambda f,n: f'{f} 붕어빵 {n}요!']
styles = {}
def say(text, voice, speed, up=1.0):
    st = styles.setdefault(voice, tts.get_voice_style(voice_name=voice))
    w, _ = tts.synthesize(text, voice_style=st, lang='ko', speed=speed, total_steps=8)
    w = np.squeeze(w).astype('float32')
    if up != 1.0:
        n = int(len(w) / up); w = np.interp(np.linspace(0, len(w) - 1, n), np.arange(len(w)), w).astype('float32')
    a = np.abs(w); idx = np.where(a > 0.008 * a.max())[0]
    w = w[max(0, idx[0] - int(.04 * SR)): idx[-1] + int(.2 * SR)]
    return w / (np.abs(w).max() + 1e-9) * 0.75
def save(name, w, text, lst):
    tmp = f'/tmp/{name}.wav'; sf.write(tmp, w, SR)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',tmp,'-ac','1','-ar','24000','-b:a','32k',f'{OUT}/{name}.mp3'], check=True)
    os.remove(tmp); lst.append(f'{name}.mp3\t{text}')
ONLY = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
lst = []
_save = save
def save(name, w, text, lst):
    if ONLY is None or name in ONLY: _save(name, w, text, lst)
    else: lst.append(f'{name}.mp3\t{text}')
save('greet', say('사랑합니다. 무엇을 드릴까요?', *OWNER), '사랑합니다. 무엇을 드릴까요?', lst)
for p, (v, sp, up) in enumerate(CAST):
    for f in range(1, 5):
        for n in range(1, 5):
            t = TPL[p % 3](NAMES[f], COUNT[n]); nm = f'v{p}-{f}-{n}'
            if ONLY is not None and nm not in ONLY: lst.append(f'{nm}.mp3\t{t}'); continue
            save(nm, say(t, v, sp, up), t, lst)
for k, (v, sp) in enumerate(VIPV):
    for f in range(1, 5):
        t = f'{NAMES[f]} 붕어빵 다섯 개 부탁드려요.'; nm = f'vip{k}-{f}'
        if ONLY is not None and nm not in ONLY: lst.append(f'{nm}.mp3\t{t}'); continue
        save(nm, say(t, v, sp), t, lst)
open(f'{OUT}/lines.tsv', 'w').write('\n'.join(lst) + '\n')
print(len(lst))
