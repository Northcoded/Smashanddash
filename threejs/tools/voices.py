"""Records everybody on the street. Makes threejs/block/assets/voices/*.ogg and index.json.

Real speech comes from Kokoro (Apache 2.0, offline), then gets acted: pitch pushed up into a shout, vowels held for as long
as somebody is in the air, or slowed right down for the big crash. Needs: pip install sherpa-onnx pyworld soundfile numpy scipy, ffmpeg,
and the kokoro-multi-lang-v1_0 folder from the sherpa-onnx releases page.   python3 voices.py MODEL_FOLDER [voice ...]
The crew have names and lines of their own, in crew.py: python3 voices.py MODEL_FOLDER silas vern rafe perry
"""
import sys, json, os, subprocess, zlib
import numpy as np, pyworld as pw, soundfile as sf, sherpa_onnx
from scipy.ndimage import gaussian_filter1d
import crew

M = sys.argv[1].rstrip('/') + '/' if len(sys.argv) > 1 else ''
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'block', 'assets', 'voices'); FS = 24000; HOP = 5.0
# name: [speaker number, high voice?]
WHO = {'adam': [11, 0], 'fenrir': [14, 0], 'michael': [16, 0], 'puck': [18, 0], 'george': [26, 0], 'bella': [2, 1], 'jessica': [4, 1], 'sarah': [9, 1], 'emma': [21, 1]}
# The crew: speaker, how much they raise their voice, how fast they shout and how fast they talk
ACT = {'silas': [16, .22, .96, .90], 'vern': [11, .75, 1.08, 1.0], 'rafe': [26, .55, 1.0, .93], 'perry': [14, .9, 1.1, 1.05]}

# Held ones: [heading, how to say it, start, stretch, end, how to say it, seconds held, whereabouts in the word the vowel is]
FLY = [['AH', 'Ah,', 'SH', 'I', 'T', 'shit!', 1.15], ['OH', 'Oh,', 'D', 'A', 'MN', 'damn!', 1.1], ['', '', 'FFF', 'U', 'CK', 'fuck!', 1.35], ['', '', 'FFFF', 'A', 'CK', 'fack!', 1.4], ['OH', 'Oh,', 'F', 'U', 'CK', 'fuck!', 1.2], ['HOLY', 'Holy', 'SH', 'I', 'T', 'shit!', 1.2],
       ['WHAT THE', 'What the', 'F', 'U', 'CK', 'fuck!', 1.15], ['SON OF A', 'Son of a', 'B', 'I', 'TCH', 'bitch!', 1.1], ['OH', 'Oh,', 'BOLL', 'O', 'CKS', 'bollocks!', .9, .72], ['BLOODY', 'Bloody', 'H', 'E', 'LL', 'hell!', 1.15], ['NOT THE', 'Not the', 'F', 'A', 'CE', 'face!', 1.1], ['', '', 'N', 'O', '', 'no!', 1.4]]
DIVE = ['Shit!', 'Oh shit!', 'Oh, damn!', 'What the fuck!', 'Shit, shit, shit, shit!', 'Jesus!', 'Nope!']
RANT = ['You drive like a bloody potato!', 'My spine! My beautiful spine!', 'Learn to drive, you massive arse!', 'That was my good hip!', 'I felt that in my teeth, you bastard!', 'What the fuck was that!', 'Glabba wobbo shit, doofa bollocks!', 'Shabba dinko fuck! Squanko! Arse!', 'These were new trousers, you shit!', "I'm calling my mum!", 'Flubber damn gazoogle! Bloofer! Shit!', 'Who taught you to drive, a goat?']
SHOW = {'tada': [['TA', 'Tah', 'D', 'A', '', 'dah!', .8], ["I'M", "I'm", 'F', 'I', 'NE', 'fine!', .7, .35], 'Nailed it!'], 'cool': ['Meant to do that.', 'Nobody saw that.', ['', '', 'SM', 'OO', 'TH', 'smooth.', .7]],
        'bow': ['Thank you! Thank you!', 'Same time tomorrow?'], 'jelly': [['', '', 'W', 'OA', 'H', 'whoa!', 1.0], 'Where are my legs?', ["I'M", "I'm", 'OK', 'A', 'Y', 'okay!', .7, .75]], 'faint': ['Nope.', 'Oh, bugger.', 'Ah, shit.']}
# Quick ones, for when somebody else has the floor
YELP = [('AH!', 'ah!', .22), ('FUCK!', 'fuck!', .14), ('SHIT!', 'shit!', .12), ('WHOA!', 'whoa!', .18), ('NO!', 'no!', .16), ('FUCK!', 'fack!', .2)]; YELPCLEAN = [('AH!', 'ah!', .25), ('WHOA!', 'whoa!', .2), ('NO!', 'no!', .2)]
OOF = ['Oof!', 'Ugh!', 'Ow!', 'Argh!']
CLEAN = {'fly': [['OH', 'Oh,', 'CR', 'U', 'MBS', 'crumbs!', 1.0], ['HOLY', 'Holy', 'M', 'O', 'LY', 'moly!', 1.0, .3], ['AH', 'Ah,', 'SH', 'U', 'GAR', 'sugar!', .8, .25], ['', '', 'N', 'O', '', 'no!', 1.4], ['NOT THE', 'Not the', 'F', 'A', 'CE', 'face!', 1.1]], 'dive': ['Crikey!', 'Oh, crumbs!', 'Nope!', 'Yikes!'],
         'rant': ['You drive like a potato!', 'My spine! My beautiful spine!', 'That was my good hip!', "I'm calling my mum!", 'Flubber wobbo gazoogle pants!', 'Who taught you to drive, a goat?'], 'faint': ['Nope.', 'Oh, crumbs.']}
# The slow-motion one: [start, stretch, end, how to say it, seconds held]. The last word comes back up to speed
MEGA = [[['A', 'A', 'H', 'ah!', .55], ['F', 'U', 'CK', 'fuck!', .85], ['SH', 'I', 'T', 'shit!', .75], ['F', 'U', 'CK', 'fuck!', 0]], [['N', 'O', '', 'no!', .6], ['SH', 'I', 'T', 'shit!', .9], ['F', 'U', 'CK', 'fuck!', .8], ['SH', 'I', 'T', 'shit!', 0]]]
MEGACLEAN = [[['N', 'O', '', 'no!', .7], ['CR', 'U', 'MBS', 'crumbs!', .8], ['A', 'A', 'H', 'ah!', .7], ['CR', 'I', 'KEY', 'crikey!', 0]]]

# How to say things no dictionary has
ODD = {"dale's": 'd ˈ A l z', 'explains': 'ɪ k s p l ˈ A n z', 'lived': 'l ˈ ɪ v d', 'wanted': 'w ˈ ɑ n t ɪ d', "acquisitions": 'ˌ æ k w ə z ˈ ɪ ʃ ᵊ n z', "culdesac": 'k ˈ ʌ l d ə s ˌ æ k', "everything's": 'ˈ ɛ v ɹ i θ ˌ ɪ ŋ z', "kid's": 'k ˈ ɪ d z', "peasants": 'p ˈ ɛ z ᵊ n t s', "pete's": 'p ˈ i t s', "questions": 'k w ˈ ɛ s ʧ ᵊ n z', "rafe": 'ɹ ˈ A f', "roadkill": 'ɹ ˈ O d k ˌ ɪ l', "sandwiches": 's ˈ æ n d w ɪ ʧ ɪ z', "silas": 's ˈ I l ə s', "slideshow": 's l ˈ I d ʃ ˌ O', "somebody's": 's ˈ ʌ m b ə d i z', "that's": 'ð æ t s', "triathlons": 't ɹ I ˈ æ θ l ˌ ɑ n z', "validated": 'v ˈ æ l ə d ˌ A ɾ ə d', "walt": 'w ˈ ɔ l t', "wants": 'w ˈ ɑ n t s', "what's": 'w ˌ ʌ t s', "why's": 'w ˈ I z', 'jeez': 'ʤ ˈ i z', 'fella': 'f ˈ ɛ l ə', "should've": 'ʃ ˈ ʊ d ə v', "could've": 'k ˈ ʊ d ə v', "how'd": 'h ˈ W d', "that'd": 'ð ˈ æ ɾ ə d', "nobody'd": 'n ˈ O b ˌ ɑ d i d', "what'll": 'w ˈ ʌ ɾ ᵊ l', "fuck's": 'f ˈ ʌ k s', 'listens': 'l ˈ ɪ s ᵊ n z', 'argh': 'ˈ ɑ ɹ ɡ', 'tah': 't ˈ ɑ', 'dah': 'd ˈ ɑ', 'fack': 'f ˈ æ k', 'flubber': 'f l ˈ ʌ b ə ɹ', 'gazoogle': 'ɡ ə z ˈ u ɡ ᵊ l', 'wobbo': 'w ˈ ɑ b O', 'glabba': 'ɡ l ˈ æ b ə', 'doofa': 'd ˈ u f ə', 'shabba': 'ʃ ˈ æ b ə', 'dinko': 'd ˈ ɪ ŋ k O', 'blibber': 'b l ˈ ɪ b ə ɹ', 'squanko': 's k w ˈ æ ŋ k O', 'bloofer': 'b l ˈ u f ə ɹ'}
_t = None
def tts():
    global _t
    if _t is None:
        with open('/tmp/odd-words.txt', 'w') as f: f.write(''.join(f'{w} {p}\n' for w, p in ODD.items()))
        k = sherpa_onnx.OfflineTtsKokoroModelConfig(model=M + 'model.onnx', voices=M + 'voices.bin', tokens=M + 'tokens.txt', data_dir=M + 'espeak-ng-data', dict_dir=M + 'dict', lexicon='/tmp/odd-words.txt,' + M + 'lexicon-us-en.txt,' + M + 'lexicon-zh.txt')
        _t = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=k, num_threads=2)))
    return _t
def raw(text, sid, speed=1.0):
    text = text.replace('cul-de-sac', 'culdesac').replace('ride-on', 'ride on')
    x = np.array(tts().generate(text, sid=sid, speed=speed).samples, dtype=np.float64)
    if len(x) < 500: raise SystemExit(f'nothing came out for {text!r}')
    e = gaussian_filter1d(np.abs(x), 120); on = np.where(e > .012 * max(e.max() / .15, .3))[0]
    return x[max(0, on[0] - 1300): on[-1] + 900] if len(on) else x
def parts(x):
    f0, t = pw.harvest(x, FS, f0_floor=60, f0_ceil=600, frame_period=HOP); f0 = pw.stonemask(x, f0, t, FS); return f0, pw.cheaptrick(x, f0, t, FS), pw.d4c(x, f0, t, FS)
def shift(sp, k):   # moves the resonances: a smaller or bigger mouth
    n = sp.shape[1]; at = np.clip(np.arange(n) / k, 0, n - 1); i = at.astype(int); j = np.minimum(i + 1, n - 1); f = at - i; return np.exp(np.log(sp[:, i]) * (1 - f) + np.log(sp[:, j]) * f)
def strain(sp, ap, much):   # shouting is brighter, and rougher at the top
    hz = np.linspace(0, FS / 2, sp.shape[1]); lift = 10 ** (much * np.interp(hz, [0, 300, 900, 3200, 5500, 12000], [-5, -3, 2, 9, 6, 2]) / 10); return sp * lift, np.clip(ap + much * np.interp(hz, [0, 1500, 4000, 12000], [0, .02, .14, .22]), 0, 1)
def wander(n, rng, slow, size): return gaussian_filter1d(rng.standard_normal(n + 80), slow)[40:40 + n] * size * np.sqrt(slow) * 1.9
def make(f0, sp, ap): return pw.synthesize(f0.astype(np.float64), sp.astype(np.float64).copy(order='C'), ap.astype(np.float64).copy(order='C'), FS, HOP)
def grit(x, much): return np.tanh(x / (np.abs(x).max() + 1e-9) * (1 + 2.2 * much)) if much else x
def level(x, to=.20):
    e = np.sqrt(np.mean(x[np.abs(x) > .02 * np.abs(x).max()] ** 2)) + 1e-9; x = x * to / e; m = np.abs(x).max(); return np.tanh(x * 1.0) if m > .95 else x

# Said, but by somebody who means it
def shout(text, sid, rng, much=.7, speed=1.12):
    f0, sp, ap = parts(raw(text, sid, speed)); v = f0 > 0; mid = np.exp(np.mean(np.log(f0[v]))) if v.any() else 150; g = f0.copy()
    g[v] = mid * (1 + .34 * much) * (f0[v] / mid) ** (1 + .7 * much) * (1 + wander(len(f0), rng, 3, .010)[v]); sp, ap = strain(shift(sp, 1 + .05 * much), ap, .75 * much)
    return level(grit(make(np.clip(g, 0, 620), sp, ap), .3 * much))
# One word with its vowel held. how: 'scream' or 'slow'. Returns the sound, when the vowel starts and when it ends
def held(text, sid, secs, rng, high, how='scream', where=None):
    x = raw(text, sid, 1.0); f0, sp, ap = parts(x); v = np.where(f0 > 0)[0]; runs = np.split(v, np.where(np.diff(v) > 3)[0] + 1); run = max(runs, key=len) if len(v) else np.arange(len(f0) // 3, len(f0) // 2)
    c = run[0] + int((where if where is not None else .45) * len(run)); r = max(3, int(len(run) * .11)); a, b = max(run[0], c - r), min(run[-1], c + r); slow = how == 'slow'; rate = .62 if slow else 1
    # Wander to and fro inside the vowel, never at quite the same speed, so it doesn't freeze into a buzz
    n = int(secs * 1000 / HOP); go = np.cumsum(.55 + .3 * wander(n, rng, 12, 1.0)); L = max(1, b - a); fold = np.abs(((go + L) % (2 * L)) - L) if n else np.zeros(0)
    lead = np.arange(0, a, rate); tail = np.arange(b, len(f0) - 1, rate); at = np.concatenate([lead, a + (L - fold if n else fold), tail]) if n else np.arange(0, len(f0) - 1, .9)
    i = at.astype(int); j = np.minimum(i + 1, len(f0) - 1); w = (at - i)[:, None]; S = np.exp(np.log(sp[i]) * (1 - w) + np.log(sp[j]) * w); A = ap[i] * (1 - w) + ap[j] * w; voiced = f0[i] > 0; mid = np.exp(np.mean(np.log(f0[v]))) if len(v) else 150
    s0, s1 = (len(lead), len(lead) + n) if n else (a, b)
    if n:   # one mouth shape, barely moving: otherwise a held 'face' comes out as fa-fa-fa
        mid_ = np.median(np.log(S[s0:s1]), axis=0); ease = np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / 12, 0, 1)[:, None] * .82; S[s0:s1] = np.exp(np.log(S[s0:s1]) * (1 - ease) + mid_ * ease); A[s0:s1] = A[s0:s1] * (1 - ease) + np.median(A[s0:s1], axis=0) * ease; voiced[s0:s1] = True
    T = np.arange(len(at)) * HOP / 1000; u = np.clip((T - s0 * HOP / 1000) / max(.12, secs), -.3, 1.3)
    if slow: curve = np.interp(u, [-.3, 0, .12, 1, 1.3], [1.1, .92, .62, .50, .47]); wob = .030 * np.sin(2 * np.pi * 3.3 * T); S = shift(S, .84); S, A = strain(S, A, .45)
    else:
        top = (1.75 if high else 2.15) * (.93 + .14 * rng.random()); curve = np.interp(u, [-.3, 0, .16, .45, .8, 1, 1.3], [1.15, 1.35, top, top * .96, top * .78, top * .62, top * .55]); wob = .026 * np.sin(2 * np.pi * (5.6 + .8 * rng.random()) * T + 1) * np.clip(u * 3, 0, 1)
        # A crack in the voice partway up
        k = .25 + .3 * rng.random(); curve = curve * (1 + .22 * np.exp(-((u - k) / .022) ** 2)); S = shift(S, 1.10); S, A = strain(S, A, 1.0)
    f = np.where(voiced, mid * curve * (1 + wob + wander(len(at), rng, 2, .009) + wander(len(at), rng, 14, .014)), 0); y = make(np.clip(f, 0, 760), S, A)
    # Getting louder as the lungs empty, then running out
    env = np.interp(np.arange(len(y)) / FS, T, np.interp(u, [-.3, 0, .2, .75, 1.05, 1.3], [.75, .9, 1.15, 1.05, .75, .7])); y = y * env * (1 + .10 * wander(len(y) // 240 + 2, rng, 1.2, 1.0).repeat(240)[:len(y)])
    return level(grit(y, .25 if slow else .75), .22), s0 * HOP / 1000, s1 * HOP / 1000
def gap(s): return np.zeros(int(s * FS))

# Just talking, to each other
def chatter(text, sid, speed): x = raw(text, sid, speed); return level(x, .17)
def star(name):
    sid, much, quick, pace = ACT[name]; rng = np.random.default_rng(zlib.crc32(name.encode())); track, clips, pos, had = [gap(.1)], [], .1, {}
    def keep(kind, text, x, **more):
        nonlocal pos; x = x.copy(); n = min(120, len(x) // 4); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n); clips.append({'k': kind, 't': text, 'a': round(pos, 3), 'd': round(len(x) / FS, 3), **more}); track.extend([x, gap(.08)]); pos += len(x) / FS + .08
    def line(kind, q):
        if q in had: clips.append({**had[q], 'k': kind}); return
        if isinstance(q, str): keep(kind, q.upper(), shout(q, sid, rng, 1.0 if kind.startswith('go-') and much > .5 else much, quick * (1.1 if kind.startswith('go-') else 1)))
        else:
            head, a, b, c, word, secs, where = q; y, s0, s1 = held(word, sid, secs * (.9 + .25 * rng.random()), rng, 0, where=where); h = np.concatenate([shout(head.capitalize() + ',', sid, rng, much, 1.1), gap(.015)]) if head else gap(0); o = len(h) / FS
            keep(kind, None, np.concatenate([h, y]), g=[head, a, b, c], s=[round(o + s0, 3), round(o + s1, 3)], h=round(o, 3))
        had[q] = clips[-1]
    for kind, l in crew.LINES[name].items():
        for q in l:
            if kind == 'anyway': keep(kind, q, chatter(q, sid, pace))
            else: line(kind, q)
    for q in OOF[:3]: keep('oof', 'OOF!', shout(q, sid, rng, .6, 1.25))
    for kind, l in (('mega', MEGA), ('clean-mega', MEGACLEAN)):
        for m in l: slowly(kind, m, sid, rng, 0, keep)
    for kind, l in (('yelp', YELP), ('clean-yelp', YELPCLEAN)):
        for t, word, secs in l: keep(kind, t, held(word, sid, secs, rng, 0)[0])
    for kind, q in crew.talk(name): keep(kind, q, chatter(q, sid, pace))
    return finish(name, track, crew.politely(clips), pos, high=0, shy=1)
def slowly(kind, m, sid, rng, high, keep):
    y, o, marks = [], 0, []
    for a, b, c, word, secs in m:
        if secs: x, s0, s1 = held(word, sid, secs, rng, high, 'slow'); x = np.concatenate([x, gap(.03)])
        else: x, s0, s1 = held(word, sid, .22, rng, high); x = np.concatenate([gap(.05), x])
        marks.append([a, b, c, round(o, 3), round(o + s0, 3), round(o + s1, 3)]); y.append(x); o += len(x) / FS
    keep(kind, None, np.concatenate(y), m=marks)
def finish(name, track, clips, pos, **more):
    x = np.concatenate(track); os.makedirs(OUT, exist_ok=True); wav = f'/tmp/{name}.wav'; sf.write(wav, np.clip(x, -1, 1), FS)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libopus', '-b:a', '40k', '-ac', '1', os.path.join(OUT, name + '.ogg')], check=True); print(name, len(clips), 'clips', round(pos, 1), 's'); return {**more, 'clips': clips}

def record(name):
    sid, high = WHO[name]; rng = np.random.default_rng(zlib.crc32(name.encode())); track, clips, pos = [gap(.1)], [], .1
    def keep(kind, text, x, **more):
        nonlocal pos; x = x.copy(); n = min(120, len(x) // 4); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n); clips.append({'k': kind, 't': text, 'a': round(pos, 3), 'd': round(len(x) / FS, 3), **more}); track.extend([x, gap(.08)]); pos += len(x) / FS + .08
    def line(kind, q, much=.8):
        if isinstance(q, str): keep(kind, q.upper(), shout(q, sid, rng, much)); return
        head, say, a, b, c, word, secs, *where = q; y, s0, s1 = held(word, sid, secs * (.9 + .25 * rng.random()), rng, high, where=where[0] if where else None); h = np.concatenate([shout(say, sid, rng, 1.0, 1.15), gap(.015)]) if say else gap(0); o = len(h) / FS
        keep(kind, None, np.concatenate([h, y]), g=[head, a, b, c], s=[round(o + s0, 3), round(o + s1, 3)], h=round(o, 3))
    some = lambda l, n: [l[i] for i in sorted(rng.permutation(len(l))[:n])]
    for q in some(FLY, 8): line('fly', q)
    for q in some(DIVE, 5): line('dive', q, 1.0)
    for q in some(RANT, 6): line('rant', q, .85)
    for k, l in SHOW.items():
        for q in some(l, 2): line(k, q, .5)
    for q in some(OOF, 3): keep('oof', 'OOF!', shout(q, sid, rng, .6, 1.25))
    for k, l in CLEAN.items():
        for q in some(l, 3 if k != 'faint' else 1): line('clean-' + k, q)
    for kind, l in (('mega', MEGA), ('clean-mega', MEGACLEAN)):
        for m in l: slowly(kind, m, sid, rng, high, keep)
    for kind, l in (('yelp', YELP), ('clean-yelp', YELPCLEAN)):
        for t, word, secs in l: keep(kind, t, held(word, sid, secs, rng, high)[0])
    return finish(name, track, clips, pos, high=high)
if __name__ == '__main__':
    p = os.path.join(OUT, 'index.json'); all_ = json.load(open(p)) if os.path.exists(p) else {}
    for n in sys.argv[2:] or [*WHO, *ACT]: all_[n] = star(n) if n in ACT else record(n)
    # The crew's own voices, once they've all been recorded
    if all(n in all_ for n in crew.CREW): all_['cast'] = {'crew': crew.CREW, 'law': ['michael', 'george', 'puck', 'michael'], 'dog': 'puck', **{k: v for k, v in all_.get('cast', {}).items() if k != 'crew'}}; all_['chats'] = crew.chats(); all_['answers'] = crew.answers()
    json.dump(all_, open(p, 'w'), separators=(',', ':'))
