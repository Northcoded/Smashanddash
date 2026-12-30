#!/usr/bin/env python3
"""Records the game's sound effects with ElevenLabs. Needs only Python and ffmpeg.

    python3 threejs/tools/sounds.py                 the list, and roughly what it would cost. Spends nothing
    python3 threejs/tools/sounds.py --try           a few of them, in one file to listen to
    python3 threejs/tools/sounds.py --everything    all of them, into threejs/block/assets/sounds
    python3 threejs/tools/sounds.py --again shelf   forgets one and records it again
    python3 threejs/tools/sounds.py --take FOLDER   uses files made elsewhere, named like crash-1.mp3. Replaces those sounds, keeps the rest

Or have GitHub do it: Actions, Sound effects, Run workflow. The key is read from ELEVENLABS_API_KEY and never saved.
Finished recordings are kept in SOUNDS_KEEP (~/.cache/smashanddash-sounds), so stopping half way or running again costs nothing twice.
The prompts in eleven.py are reused where they exist. A sound that's missing falls back to the built-in one in drive-sound.js.
"""
import array, datetime, hashlib, json, math, os, shutil, subprocess, sys, time
from urllib.error import HTTPError, URLError
from urllib.request import Request, build_opener
from eleven import FX, NoRedirect

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'block', 'assets', 'sounds')
KEEP = os.environ.get('SOUNDS_KEEP') or os.path.expanduser('~/.cache/smashanddash-sounds'); BASE = os.environ.get('ELEVENLABS_BASE', 'https://api.elevenlabs.io')
MODEL = 'eleven_text_to_sound_v2'; FS = 44100; JOIN = .25

# name: [seconds, does it loop, one prompt for each version]. Names are the ones drive-sound.js asks for
old = lambda k: FX[k][1]
SOUNDS = {
    'engine': [5, 1, [old('engine')]], 'load': [5, 1, [old('load')]], 'road': [4, 1, [old('road')]], 'city': [7, 1, [old('city')]], 'siren': [4, 1, [old('siren')]], 'tyres': [4, 1, [old('tyres')]],
    'pass': [4, 1, ['One old sedan driving past at steady speed heard from the kerb, tyre hiss on wet asphalt and low engine hum, constant level, no approach or fade.']],
    'rain': [8, 1, ['Steady heavy city rain on asphalt, with drops pattering on a car roof and bonnet, even and continuous, no thunder.']],
    'alarm': [4, 1, ['Old mechanical shop burglar alarm bell mounted on a brick wall, hammering fast and continuously, harsh metallic ring, steady level.']],
    'crash': [1.5, 0, ['1980s car slams into a brick wall, huge crunch of buckling steel, deep thud, bits dropping off.', 'Two heavy cars collide side on, violent metal crumple and a deep suspension thump, short scrape.', 'Big old sedan hits a concrete barrier head on, sharp bang, folding bonnet, trim rattling to a stop.']],
    'metal': [1.2, 0, [old('metal'), 'Steel lamp post struck hard by a car, deep ringing clang with a wobbling hum.']],
    'wood': [1, 0, [old('wood'), 'Wooden packing crate bursts apart, dry crack, planks clattering on concrete.']],
    'plastic': [1, 0, ['Plastic traffic cone and crate knocked flying, hollow bonk and skitter across asphalt.', 'Big plastic bin punted by a car, hollow boom, lid flapping, rubbish spilling.']],
    'brick': [2, 0, ['Car bursts through a brick wall, heavy masonry crack, bricks tumbling and dust settling.', 'Section of brick wall gives way, low crumbling rumble, loose bricks landing one after another.']],
    'water': [1.5, 0, ['Fire hydrant sheared off by a car, metal snap then a burst of high pressure water.']],
    'fruit': [1.2, 0, ['Market fruit stall hit by a car, dozens of apples and melons thudding, squashing and rolling.']],
    'shutter': [1.5, 0, ['Rolling steel shop shutter smashed through, loud corrugated metal crash and rattling slats.']],
    'window': [1.5, 0, [old('window'), 'Large plate glass window bursts all at once, bright crash, heavy pieces falling and tinkling.']],
    'glass': [1, 0, ['Car side window pops into small cubes, short crunchy burst.', 'Car windscreen cracks and shatters, dull crunch then scattered bits.']],
    'shelf': [2, 0, [old('shelf'), 'Supermarket shelf knocked over, cans, jars and boxes spill everywhere, one can rolls away.', 'Row of metal shop shelving crashes down like dominoes, tins bouncing.']],
    'bumper': [1.5, 0, [old('bumper'), 'Chrome car bumper torn off, metal snap, then clanging and skidding along the road.']],
    'door': [1.5, 0, ['Car door ripped off its hinges, wrenching metal tear, then it slaps down flat on asphalt.', 'Car door torn away, sharp metal crack, then it spins and scrapes to a stop.']],
    'horn': [1, 0, ['Angry double honk from an old American sedan horn, two tones.', 'One long annoyed car horn blast from an old taxi.']],
    'blast': [3, 0, ['Petrol pump explodes in a city street, huge deep boom, whoosh of fire, metal debris raining down.', 'Massive fuel explosion, chest shaking low boom, rolling echo between buildings, fragments clattering.']],
    'cash': [.7, 0, ['Thick bundle of banknotes grabbed and stuffed into a canvas bag, quick papery rustle.', 'Handful of cash and coins shoved into a bag, short crisp rustle and jingle.']],
    'cardoor': [.8, 0, ['Heavy 1980s car door slams shut, solid clunk.', 'Old car door yanked open then banged shut in a hurry.']],
}
# How loud each should come out, matched to the built-in sounds the mix was balanced with. The rest: loops .17, hits .34
LEVEL = {'road': .17, 'city': .13, 'siren': .29, 'pass': .24, 'tyres': .30, 'engine': .44, 'load': .45, 'crash': .60, 'blast': .62, 'brick': .50}
TASTE = ['tyres', 'crash', 'shelf', 'bumper', 'alarm', 'cash', 'blast']   # one of each for --try
ENDING = ' Dry, close, isolated sound effect. No music, no voices.'

def body(cue, n):
    secs, loop, prompts = SOUNDS[cue]; return dict(text=prompts[n] + ENDING, duration_seconds=secs, loop=bool(loop), prompt_influence=.45, model_id=MODEL)
def kept(cue, n): return os.path.join(KEEP, f'{cue}-{n}-{hashlib.sha256(json.dumps(body(cue, n), sort_keys=True).encode()).hexdigest()[:14]}.mp3')
def fetch(cue, n, key):
    p = kept(cue, n)
    if os.path.exists(p): return p
    for k in range(5):
        try:
            r = Request(BASE + '/v1/sound-generation?output_format=mp3_44100_128', json.dumps(body(cue, n)).encode(), {'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
            with build_opener(NoRedirect).open(r, timeout=120) as f: data = f.read()
            if len(data) < 500: raise SystemExit(f'ElevenLabs sent nothing for {cue}.')
            with open(p + '.part', 'wb') as f: f.write(data)
            os.replace(p + '.part', p); return p
        except HTTPError as e:
            if e.code == 429 or e.code >= 500: time.sleep(2 ** k * 2); continue
            why = {401: 'The key was refused, or it is not allowed to make sound effects. Check its permissions.', 402: 'Out of credits, or the plan does not cover this.', 403: 'The key is not allowed to make sound effects.'}.get(e.code, e.read().decode('utf8', 'replace')[:300])
            raise SystemExit(f'\nElevenLabs said no ({e.code}) to {cue}. {why}\nWhat was already recorded is kept.') from None
        except (URLError, TimeoutError): time.sleep(2 ** k)
    raise SystemExit("\nElevenLabs isn't answering. What was already recorded is kept: try again in a bit.")

def polish(cue, path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-ar', str(FS), '-ac', '1', 'pipe:1'], stdout=subprocess.PIPE, check=True).stdout; x = array.array('h', raw)
    top = max(map(abs, x), default=0)
    if top < 200: raise SystemExit(f'{cue} came out silent. Try --again {cue}.')
    if SOUNDS[cue][1]:
        # An mp3 has a sliver of silence at each end. Cut it off, then fold the tail into the start so the join can't be heard
        a, b = int(.06 * FS), len(x) - int(.06 * FS); x = x[a:b]; n = int(JOIN * FS); body_, tail = x[:-n], x[-n:]
        for i in range(n): w = i / n; body_[i] = max(-32767, min(32767, int(body_[i] * math.sqrt(w) + tail[i] * math.sqrt(1 - w))))
        x = body_
    else:
        # Straight in on the hit
        a = next(i for i, v in enumerate(x) if abs(v) > top * .05); x = x[max(0, a - int(.004 * FS)):]; b = len(x) - next(i for i, v in enumerate(reversed(x)) if abs(v) > top * .006); x = x[:b + 400]
        n = min(len(x) // 3, int(.03 * FS))
        for i in range(n): x[-1 - i] = x[-1 - i] * i // n
    # Same loudness for every version. Loops by their average, hits by their loudest twentieth of a second
    step = FS // 20; blocks = [math.sqrt(sum(v * v for v in x[i:i + step]) / step) for i in range(0, max(1, len(x) - step), step)]; now = (sum(blocks) / len(blocks) if SOUNDS[cue][1] else max(blocks)) or 1
    g = min(LEVEL.get(cue, .17 if SOUNDS[cue][1] else .34) * 32767 / now, 30); return array.array('h', (int(32000 * math.tanh(v * g / 32000)) for v in x))
def ogg(x, path): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(FS), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libvorbis', '-q:a', '4', path], input=x.tobytes(), check=True)

# Files from anywhere: crash-1.mp3, crash-2.wav... An optional credits.json there says where each came from
def bring(folder):
    index = json.load(open(os.path.join(OUT, 'index.json'))) if os.path.exists(os.path.join(OUT, 'index.json')) else {}; notes = json.load(open(os.path.join(OUT, 'credits.json'))) if os.path.exists(os.path.join(OUT, 'credits.json')) else []
    told = json.load(open(os.path.join(folder, 'credits.json'))) if os.path.exists(os.path.join(folder, 'credits.json')) else {}; got = {}
    for f in sorted(os.listdir(folder)):
        stem, ext = os.path.splitext(f); cue = stem.rsplit('-', 1)[0]
        if ext.lower() in ('.mp3', '.wav', '.ogg', '.flac', '.m4a') and cue in SOUNDS: got.setdefault(cue, []).append(f)
    if not got: raise SystemExit(f'Nothing in {folder} is named after a sound. They should look like crash-1.mp3. Names: ' + ', '.join(SOUNDS))
    # Every file has to be good before anything in the game changes
    ready = {cue: [polish(cue, os.path.join(folder, f)) for f in files] for cue, files in got.items()}; os.makedirs(OUT, exist_ok=True)
    for cue, files in got.items():
        fresh = ready[cue]
        for old_ in index.get(cue, []): os.remove(os.path.join(OUT, old_))
        notes = [n for n in notes if n['file'] not in index.get(cue, [])]; index[cue] = []
        for n, (f, x) in enumerate(zip(files, fresh)): name = f'{cue}-{n + 1}.ogg'; ogg(x, os.path.join(OUT, name)); index[cue].append(name); notes.append({'file': name, 'source': 'unknown', 'licence': 'unknown', 'approved': False, **told.get(f, {})})
        print(f'{cue}: {len(files)}')
    json.dump(dict(sorted(index.items())), open(os.path.join(OUT, 'index.json'), 'w'), indent=1); json.dump(sorted(notes, key=lambda n: n['file']), open(os.path.join(OUT, 'credits.json'), 'w'), indent=1)
    print('Still using the built-in version, or silent: ' + (', '.join(c for c in SOUNDS if c not in index) or 'none'))

def main():
    arg = sys.argv[1:]; os.makedirs(KEEP, exist_ok=True)
    if '--take' in arg:
        if not arg[arg.index('--take') + 1:]: raise SystemExit('Take from which folder?')
        return bring(arg[arg.index('--take') + 1])
    if '--again' in arg:
        who = arg[arg.index('--again') + 1:][:1]
        if not who or who[0] not in SOUNDS: raise SystemExit('Which one? ' + ', '.join(SOUNDS))
        for f in os.listdir(KEEP):
            if f.startswith(who[0] + '-'): os.remove(os.path.join(KEEP, f))
        arg.append('--everything')
    trial = '--try' in arg; jobs = [(c, 0) for c in TASTE] if trial else [(c, n) for c in SOUNDS for n in range(len(SOUNDS[c][2]))]
    todo = [j for j in jobs if not os.path.exists(kept(*j))]; secs = sum(SOUNDS[c][0] for c, _ in todo)
    print(f'{len(jobs)} recordings of {len({c for c, _ in jobs})} sounds. Still to make: {len(todo)}, {secs:g} seconds, roughly {secs * 40:,.0f} ElevenLabs credits at 40 a second. Check that against your plan.')
    if not trial and '--everything' not in arg:
        for c, (s, loop, p) in SOUNDS.items(): print(f'  {c:9}{s:>4} s {"loop" if loop else "    "}  x{len(p)}')
        return
    if not shutil.which('ffmpeg'): raise SystemExit('This needs ffmpeg.')
    key = os.getenv('ELEVENLABS_API_KEY')
    if todo and not key: raise SystemExit('Set ELEVENLABS_API_KEY first.')
    ready = {}
    for i, (c, n) in enumerate(jobs): print(f'{i + 1} of {len(jobs)}: {c} {n + 1}', flush=True); ready[c, n] = polish(c, fetch(c, n, key))
    if trial:
        x = array.array('h')
        for c, n in jobs: x += ready[c, n] + array.array('h', bytes(int(FS * .8) * 2))
        ogg(x, 'sound-effects-try.ogg'); print('Listen to sound-effects-try.ogg. In order: ' + ', '.join(c for c, _ in jobs)); return
    # Only touch the game once every last one is in
    new = OUT + '.new'; shutil.rmtree(new, ignore_errors=True); os.makedirs(new); index, notes = {}, []
    for (c, n), x in ready.items():
        name = f'{c}-{n + 1}.ogg'; ogg(x, os.path.join(new, name)); index.setdefault(c, []).append(name)
        notes.append({'file': name, 'source': 'ElevenLabs sound effects', 'model': MODEL, 'prompt': body(c, n)['text'], 'made': datetime.date.fromtimestamp(os.path.getmtime(kept(c, n))).isoformat(), 'licence': 'check the ElevenLabs plan before release', 'approved': False})
    json.dump(index, open(os.path.join(new, 'index.json'), 'w'), indent=1); json.dump(notes, open(os.path.join(new, 'credits.json'), 'w'), indent=1)
    shutil.rmtree(OUT, ignore_errors=True); os.replace(new, OUT); print('Done. Refresh the game.')
if __name__ == '__main__': main()
