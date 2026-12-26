# 16번 서광 블록 삼총사 목소리 파일 만들기
# Supertonic 3(Supertone, 모델 라이선스 OpenRAIL-M)의 기본 목소리 F1만 사용한다. 실제 인물 목소리를 흉내 내지 않는다(목소리 복제 없음).
# 쓰는 법: python3 make_voices.py <출력 폴더>   (supertonic, numpy, soundfile, ffmpeg 필요)
import numpy as np, soundfile as sf, subprocess, sys, os
from supertonic import TTS

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
tts = TTS(model='supertonic-3', auto_download=True)
SR = tts.sample_rate
style = tts.get_voice_style(voice_name='F1')

# (파일 이름, 문장, 말 빠르기) — 짧은 감탄은 조금 빠르게, 긴 문장은 또박또박
LINES = [
    ('start', '시작!', 1.06),
    ('nice', '좋아!', 1.08),
    ('combo', '콤보!', 1.08),
    ('great', '대단해!', 1.10),
    ('two', '두 줄!', 1.06),
    ('three', '세 줄!', 1.10),
    ('chain', '연쇄!', 1.08),
    ('lucky', '행운이야!', 1.06),
    ('level', '레벨 업!', 1.04),
    ('gold', '황금 조각!', 1.06),
    ('big', '멜론 완성!', 0.85),
    ('melon', '수박 완성!', 1.05),
    ('careful', '조심해!', 1.04),
    ('clear', '클리어!', 1.06),
    ('record', '신기록!', 1.08),
    ('over', '아쉽다!', 1.00),
    ('over2', '다음엔 더 잘할 수 있어!', 1.02),
]

lines = []
for name, text, speed in LINES:
    w, _ = tts.synthesize(text, voice_style=style, lang='ko', speed=speed, total_steps=8)
    w = np.squeeze(w).astype('float32')
    a = np.abs(w)
    idx = np.where(a > 0.01 * a.max())[0]
    w = w[max(0, idx[0] - int(.03 * SR)): idx[-1] + int(.12 * SR)]
    w = w / (np.abs(w).max() + 1e-9) * 0.78
    fade = int(.008 * SR)
    w[:fade] *= np.linspace(0, 1, fade)
    w[-fade:] *= np.linspace(1, 0, fade)
    tmp = f'/tmp/block-trio-voice-{name}.wav'
    sf.write(tmp, w, SR)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-ac', '1', '-ar', '24000', '-b:a', '40k', f'{OUT}/{name}.mp3'], check=True)
    os.remove(tmp)
    lines.append(f'{name}.mp3\t{text}')

open(f'{OUT}/lines.tsv', 'w').write('\n'.join(lines) + '\n')
print(len(lines), 'lines')
