#!/usr/bin/env python3
"""Replaces everybody's voice with a cast of action movie types, acted by ElevenLabs. Needs only Python and ffmpeg.

    python3 movie_voices.py --try     the crew, a few lines each and one conversation, in one file to listen to. Changes nothing in the game
    python3 movie_voices.py --crew    records the four of them and puts them in the game. Everybody else stays as they are
    python3 movie_voices.py --crew --full    every spare version of every line too. Without it, the crew fit in a free account's monthly credits
    python3 movie_voices.py           records everybody
    python3 movie_voices.py --crew --only mega,yelp    records just the goes with these kinds of line in, and puts nothing in the game
    python3 movie_voices.py --crew --have    records nothing. Puts in the game whatever there is so far, and leaves out the rest
    python3 movie_voices.py --redo rafe     forgets one character and makes them up again
    python3 movie_voices.py --price         says how much there is to record, and stops

Or have GitHub do it: Actions, Movie voices, Run workflow. That uses the key already stored there as SMASH.

It asks for your API key, or reads ELEVENLABS_API_KEY. The key is never saved. Finished lines are kept in ~/.cache/smashanddash-voices,
so stopping half way costs nothing: run it again and it carries on. To go back: git checkout -- threejs/block/assets/voices
"""
import array, base64, getpass, hashlib, json, math, os, shutil, subprocess, sys, time, urllib.error, urllib.request
import crew

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'block', 'assets', 'voices')
KEEP = os.environ.get('VOICES_KEEP') or os.path.expanduser('~/.cache/smashanddash-voices'); BASE = os.environ.get('ELEVENLABS_BASE', 'https://api.elevenlabs.io'); FS = 24000

# Everyone is played by one of ElevenLabs' own voices, which come with every plan and don't use up a voice slot.
# To make somebody up instead, take out their voice and say who they are.
# The crew's lines are in crew.py. The officers are the ones in block/CAST.md.
CAST = {
    'silas': dict(voice='N2lVS1w4EtoT3dr4eOWO', how='cold', chat='deadpan'),
    'vern': dict(voice='pqHfZKP75CvOlQylNhV4', how='Minnesota accent', chat='warm Minnesota accent'),
    'rafe': dict(voice='JBFqnCBsd6RMkjVDRZzb', how='smooth Italian accent', chat='smooth Italian accent'),
    'perry': dict(voice='TX3LPaxmHKxFdv7VOQHJ', how='voice cracking', chat='nervous'),
    'dale': dict(voice='pNInz6obpgDQGcFmaJgB', who="A preening rookie action-movie cop who thinks he is the hero. American male, twenties, bright cocky baritone, announces everything like a press conference, collapses into squeaky indignation when it goes wrong.", how='cocky, then outraged',
        fly=[("Officer", 'D', 'OW', 'N')], dive=["Freeze! Don't freeze! Shit!"], rant=["You're under arrest! In a minute!", "That's assault with a deadly hatchback!", "I ironed these trousers!", "Nobody put this in the fucking report!"], show=["Textbook. Absolutely textbook.", "I let them do that."]),
    'kit': dict(voice='IKne3meq5aSn9XLyUdCD', how='smirking, fast', fly=[("Worth", 'I', 'T', '')], dive=["Ten points if you miss me!"], rant=["That's worth fifty points!", "Dale! Tell me you fucking saw that!", "Okay, that one was my fault.", "Do it again, I wasn't recording!"], show=["Nobody tell Ruth.", "I'd give that a seven."]),
    'len': dict(voice='CwhRBWXzGAHq8TQ4Fs17', how='slow, earnest', fly=[("I was told to", 'ST', 'AY', '')], dive=["Is this the obstacle?"], rant=["You are under arrest. If that's convenient.", "Oh, no. Are you hurt? I'm hurt.", "Nobody told me about the car.", "That was fucking impolite!"], show=["I am still holding the door.", "I'll write that down."]),
    'walt': dict(voice='nPczCjzI2devNBz1zQrb', who="A burned-out movie detective two days from retirement. American male, sixties, hoarse gravelly smoker's drawl, weary, sighs a lot, explodes into cracked shouting.", how='weary, then exploding',
        fly=[("Two days from", 'R', 'E', 'TIREMENT')], dive=["Not my doughnut!"], rant=["Two days! Two fucking days!", "I'm getting too old for gravity!", "My wife was right about you!", "I want my pension!"], show=["I've had worse Mondays.", "Tell my boat I love her."]),
    'trailer': dict(voice='SOYHLrjzK2X1ezoPC6cr', shy=1, who="The epic movie trailer announcer. American male, impossibly deep, booming, cinematic bass voice, dramatic pauses, treats absolutely everything as the biggest film of the summer.", how='epic movie trailer narrator',
        fly=[("This summer, one hot dog will", 'F', 'LY', '')], dive=["Coming soon. To a pavement."], rant=["In a world... without mustard.", "One man. One bun. No fucking brakes.", "This time... it's sausage.", "From the people who brought you ouch."], show=["He is... slightly bruised.", "The sequel nobody asked for."]),
    'cabbie': dict(voice='cjVigY5qzO86Huf0OWal', who="A loudmouth big-city taxi driver from a comedy film. American male, forties, nasal, fast, sarcastic, constantly complaining at full volume.", how='yelling, sarcastic',
        fly=[("I'm flying", 'H', 'E', 'RE')], dive=["Hey! Hey! Hey!"], rant=["I was walking here! Past tense!", "Oh, nice! Real nice! Who taught you to drive, a goat?", "You call that a getaway? My grandma gets away faster!", "You drive like a bloody potato!"], show=["Ten out of ten. No notes.", "I've had worse cab rides."]),
    'femme': dict(voice='pFZP5JQG7iQjIQuC4Bku', high=1, who="A femme fatale from a noir film. Female, forties, smoky, sultry, bored and glamorous, drawls every line, then lets out completely unglamorous screams.", how='sultry and bored, then shrieking',
        fly=[("Darling,", 'F', 'U', 'CK')], dive=["Not the hair!"], rant=["These shoes cost more than your car, darling!", "I broke a nail. And a leg.", "You'll be hearing from my husband. All of them.", "Trouble? Honey, I just got hit by it."], show=["I woke up like this.", "How do I look? Don't answer."]),
    'granny': dict(voice='XrExE9yKIg1WjnnlVkGX', high=1, who="A sweet little old lady. Female, eighties, warm wavering kindly voice, the nicest grandmother in the world, who swears like a sailor when provoked.", how='sweet, then furious',
        fly=[("Oh my", 'G', 'O', 'ODNESS')], dive=["Bugger me!"], rant=["You little shit! Come here so I can hit you with my bag!", "I survived the war for this bollocks?", "That was my good hip!", "Would you like a biscuit? Too fucking late!"], show=["Lovely landing, dear.", "I used to do that for fun."]),
}
PARTS = {'crew': ['silas', 'vern', 'rafe', 'perry'], 'law': ['dale', 'kit', 'len', 'walt'], 'dog': 'trailer'}

SWEARS = [('Oh', 'F', 'U', 'CK'), ('', 'SH', 'I', 'T'), ('What the', 'F', 'U', 'CK'), ('Holy', 'SH', 'I', 'T'), ('Oh', 'D', 'A', 'MN'), ('Son of a', 'B', 'I', 'TCH'), ('Not the', 'F', 'A', 'CE')]
MILD = [('Oh', 'CR', 'U', 'MBS'), ('Holy', 'M', 'O', 'LY'), ('', 'N', 'O', '')]
YELPS = ['Aah!', 'Fuck!', 'Waah!', 'Shit!', 'Eek!']; YELPS_CLEAN = ['Aah!', 'Waah!', 'Eek!']

HOW = {'fly': '[screaming]', 'freed': '[relieved]', 'late': '[impatient]', 'tada': '[breathless]', 'cool': '[breathless]', 'alone': '[deadpan]', 'cargo': '[excited]'}
FULL = '--full' in sys.argv; RARE = ('bow', 'jelly', 'faint', 'there-left', 'there-right', 'cool', 'clean-mega')   # nobody misses these
def ours(name, c):
    L = []
    for kind, l in crew.LINES[name].items():
        if not FULL:   # a couple of versions each, and always one that's fit for polite mode
            if kind in RARE: continue
            most = 3 if kind == 'rant' else 1 if kind.startswith(('go-', 'cops-')) or kind in ('hotdog', 'person', 'close', 'nav-fast', 'nav-lost', 'freed', 'late', 'passed', 'dive') else 2; clean = [q for q in l if isinstance(q, str) and not crew.rude(q)]
            l = l[:most] if kind.endswith('fly') or kind.endswith('-again') or any(q in clean for q in l[:most]) else l[:most - 1] + clean[:1]
        k = kind.replace('clean-', '').split('-')[0]; how = f"[{c['chat']}]" if kind == 'anyway' else HOW.get(k, f"[shouting][{c['how']}]")
        for q in l: L.append((kind, q if isinstance(q, str) else (q[0].capitalize(), *q[1:4]), how))
    L += [('oof', t, '[yelping]') for t in ('Oof!', 'Ow!')] + [('yelp', t, '[yelping]') for t in YELPS[:2]] + [('clean-yelp', t, '[yelping]') for t in YELPS_CLEAN[:1]]
    L += [('mega', [('A', 'A', 'H'), ('F', 'U', 'CK'), ('SH', 'I', 'T'), ('F', 'U', 'CK')], '[screaming in terror]'), ('clean-mega', [('N', 'O', ''), ('CR', 'U', 'MBS'), ('N', 'O', '')], '[screaming in terror]')][:2 if FULL else 1]
    return L + [(k, t, f"[{c['chat']}]") for k, t in crew.talk(name)]
# Everything one character says, as (kind, plain text or a held line, direction)
def script(name):
    c = CAST[name]
    if name in crew.CREW: return ours(name, c)
    n = list(CAST).index(name); how = c['how']; some = [SWEARS[(n + i * 2) % len(SWEARS)] for i in range(4)]; L = []
    for q in some + c['fly']: L.append(('fly', q, '[screaming][falling from a height]'))
    for t in ['Oh, shit!'] + c['dive']: L.append(('dive', t, f'[shouting][{how}]'))
    for t in c['rant']: L.append(('rant', t, f'[{how}][angry]'))
    for k, t in zip(('tada', 'cool'), c['show']): L.append((k, t, f'[{how}][out of breath]'))
    L += [('tada', 'Ta-daaa!', '[out of breath][triumphant]'), ('bow', 'Thank you! Thank you!', f'[{how}][dizzy]'), ('jelly', 'Where are my legs?', '[dazed][slurring]'), ('faint', 'Oh, bugger.', '[weakly][collapsing]'), ('clean-faint', 'Nope.', '[weakly][collapsing]')]
    for t in ('Oof!', 'Ow!'): L.append(('oof', t, '[winded][in pain]'))
    for t in YELPS: L.append(('yelp', t, '[short startled scream]'))
    for t in YELPS_CLEAN: L.append(('clean-yelp', t, '[short startled scream]'))
    for i in (0, 1): L.append(('clean-fly', MILD[(n + i) % 3], '[screaming][falling from a height]'))
    L.append(('clean-dive', 'Whoa!', '[shouting]')); 
    return L
word = lambda a, b, z, n=5: a + (b[0] * (n * len(b) - 1) + b[1:] if len(set(b)) > 1 else b * n) + z   # HAAAAIR, not HAIAIAIAIR
def spoken(q):
    if isinstance(q, str): return q
    if isinstance(q, list): return '! '.join(word(*w) for w in q[:-1]) + '! ' + ''.join(q[-1]) + '!'
    return (q[0] + ' ' if q[0] else '') + word(*q[1:]) + '!'

KEY = ''; MODEL = os.environ.get('ELEVENLABS_MODEL', 'eleven_v4'); DESIGN = os.environ.get('ELEVENLABS_DESIGN', 'eleven_ttv_v4')
def ask(path, body, tries=5):
    for n in range(tries):
        r = urllib.request.Request(BASE + path, json.dumps(body).encode(), {'xi-api-key': KEY, 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(r, timeout=120) as f: return json.load(f)
        except urllib.error.HTTPError as e:
            said = e.read().decode('utf8', 'replace')
            if e.code == 429 or e.code >= 500: time.sleep(2 ** n * 2); continue
            try: d = json.loads(said).get('detail'); said = d.get('message', said) if isinstance(d, dict) else str(d)
            except ValueError: pass
            sys.exit(f'\nElevenLabs said no ({e.code}): {said[:400]}\nEverything recorded so far is kept. Fix that and run this again.')
        except (urllib.error.URLError, TimeoutError) as e: err = e; time.sleep(2 ** n)
    sys.exit("\nElevenLabs isn't answering. Everything recorded so far is kept: try again in a bit.")
def kept(name): return os.path.join(KEEP, name)
def saved(name, q, how): return kept(f"{name}-{hashlib.sha1(f'{MODEL} {how} {spoken(q)}'.encode()).hexdigest()[:16]}.json")
def person(name):
    if CAST[name].get('voice'): return CAST[name]['voice']
    p = kept(name + '.voice')
    if os.path.exists(p): return open(p).read().strip()
    c = CAST[name]; sample = ' '.join(c['rant'] + c['show'] + c['dive']); sample = (sample + ' ' + sample)[:400] if len(sample) < 110 else sample[:900]
    d = ask('/v1/text-to-voice/design', {'voice_description': c['who'], 'model_id': DESIGN, 'text': sample})
    v = ask('/v1/text-to-voice', {'voice_name': f'Smash and Dash: {name}', 'voice_description': c['who'], 'generated_voice_id': d['previews'][0]['generated_voice_id']})
    open(p, 'w').write(v['voice_id']); return v['voice_id']
def take(name, q, how):
    text = f'{how} {spoken(q)}'; p = saved(name, q, how)
    if os.path.exists(p): return json.load(open(p)), text
    r = ask(f'/v1/text-to-speech/{person(name)}/with-timestamps?output_format=mp3_44100_128', {'text': text, 'model_id': MODEL, 'voice_settings': {'stability': 0.0}})
    with open(p + '.part', 'w') as f: json.dump(r, f)
    os.replace(p + '.part', p); return r, text
# Lines with the same direction are recorded together, a few at a time: it's better acted that way and costs less. Then they're cut apart
def together(name, lines):
    out, now = [], {}
    for kind, q, how in lines:
        if isinstance(q, list): out.append((how, [q])); continue
        g = now.get(how)
        if g is None or sum(len(spoken(x)) + 1 for x in g) + len(spoken(q)) > 700: g = now[how] = []; out.append((how, g))
        if q not in g: g.append(q)
    return out
def pages(name, lines): return {(how, spoken(q)): (how, '\n'.join(map(spoken, g)), sum(len(spoken(x)) + 1 for x in g[:i])) for how, g in together(name, lines) for i, q in enumerate(g)}
def pcm(mp3, extra=()): return array.array('h', subprocess.run(['ffmpeg', '-v', 'error', '-i', 'pipe:0', *extra, '-f', 's16le', '-ar', str(FS), '-ac', '1', 'pipe:1'], input=mp3, stdout=subprocess.PIPE, check=True).stdout)
# When each letter is said. The directions in brackets may or may not be counted, so find the words themselves
def letters(r, said, length):
    a = r.get('alignment') or r.get('normalized_alignment') or {}
    if '\n' in said and not a: sys.exit('\nElevenLabs sent no timings, so these lines can\'t be cut apart. Nothing in the game has changed.')
    ch = ''.join(c[:1] or ' ' for c in a.get('characters', [])); i = ch.rfind(said)
    if i >= 0: return a['character_start_times_seconds'][i:i + len(said)], a['character_end_times_seconds'][i:i + len(said)]
    n = len(said); return [length * k / n for k in range(n)], [length * (k + 1) / n for k in range(n)]
# The quietest moment between two lines. The timings are only good to about a tenth of a second
def hush(x, end, start):
    a, b = max(0, int((min(end, start) - .09) * FS)), min(len(x), int((max(end, start) + .11) * FS)); w = 360; loud = [(sum(v * v for v in x[i:i + w:3]), i) for i in range(a, max(a + 1, b - w), 90)]; low = min(l for l, _ in loud)
    quiet = [i for l, i in loud if l <= low * 2 + 2000]; return (quiet[len(quiet) // 2] + w // 2) / FS
# Cuts checked by ear, or by speech recognition, where the timings were wrong. Kept with the recordings
def cuts(): return json.load(open(kept('cuts.txt'))) if os.path.exists(kept('cuts.txt')) else {}
def clip(name, kind, q, how, page):
    _, whole, o = page; r, _ = take(name, whole, how); slow = kind.endswith('mega'); x = pcm(base64.b64decode(r['audio_base64'])); said = spoken(q); S, E = letters(r, whole, len(x) / FS)
    if whole != said:   # this line's share of the recording
        n = len(said); a = max(hush(x, E[o - 2], S[o]) if o else 0, S[o] - .15); b = min(hush(x, E[o + n - 1], S[o + n + 1]) if o + n + 1 < len(S) else len(x) / FS, E[o + n - 1] + .45); key = os.path.basename(saved(name, whole, how))[:-5] + ':' + str(o); a, b = cuts().get(key, (a, b)); x = x[int(a * FS):int(b * FS)]; S, E = [t - a for t in S[o:o + n]], [t - a for t in E[o:o + n]]
    # Cut to the noise itself
    top = max(map(abs, x), default=1) or 1; loud = [i for i in range(0, len(x), 60) if abs(x[i]) > top * .035]; a = max(0, (loud[0] if loud else 0) - 480); b = min(len(x), (loud[-1] if loud else len(x)) + 1400); x = x[a:b]; S = [max(0, t - a / FS) for t in S]; E = [max(0, t - a / FS) for t in E]
    if slow:   # like a tape with a thumb on it, until the last word
        k = .60; cut = min(len(x), max(1, int(S[said.rfind(' ') + 1] * FS))); raw = x[:cut].tobytes(); y = array.array('h', subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(FS), '-ac', '1', '-i', 'pipe:0', '-af', f'asetrate={int(FS * k)},aresample={FS}', '-f', 's16le', '-ar', str(FS), '-ac', '1', 'pipe:1'], input=raw, stdout=subprocess.PIPE, check=True).stdout)
        at = lambda t: t / k if t * FS <= cut else len(y) / FS + t - cut / FS; S, E = [at(t) for t in S], [at(t) for t in E]; x = y + x[cut:]
    busy = [v for v in x if abs(v) > 600] or [1]; gain = min(.24 * 32767 / math.sqrt(sum(v * v for v in busy) / len(busy)), 3.5); x = array.array('h', (int(32000 * math.tanh(v * gain / 32000)) for v in x))
    n = min(200, len(x) // 4)
    for i in range(n): x[i] = x[i] * i // n; x[-1 - i] = x[-1 - i] * i // n
    c = {'k': kind}; R = lambda t: round(t, 3)
    if isinstance(q, str): c['t'] = q if kind == 'anyway' or kind.startswith(('chat-', 'answer-')) else q.upper()
    elif isinstance(q, tuple): head, s, v, z = q; o = len(head) + 1 if head else 0; m = o + len(s); c.update(t=None, g=[head.upper(), s, v, z], h=R(S[o]), s=[R(S[m]), R(E[m + 5 * len(v) - 1])])
    else:
        o = 0; M = []
        for i, (s, v, z) in enumerate(q): reps = 1 if i == len(q) - 1 else 5; m = o + len(s); M.append([s, v, z, R(S[o]), R(S[m]), R(E[m + reps * len(v) - 1])]); o = m + reps * len(v) + len(z) + 2
        c.update(t=None, m=M)
    return c, x
def ogg(x, path): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(FS), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libopus', '-b:a', '48k', path], input=x.tobytes(), check=True)

def main():
    global KEY
    if not shutil.which('ffmpeg'): sys.exit('This needs ffmpeg. Install it with your package manager and run this again.')
    arg = sys.argv[1:]; os.makedirs(KEEP, exist_ok=True)
    if '--redo' in arg:
        who = arg[arg.index('--redo') + 1:][:1]
        if not who or who[0] not in CAST: sys.exit('Redo who? ' + ', '.join(CAST))
        for f in os.listdir(KEEP):
            if f.startswith((who[0] + '-', who[0] + '.')): os.remove(kept(f))
    trial = '--try' in arg; four = trial or '--crew' in arg; work = {n: script(n) for n in (crew.CREW if four else CAST)}
    book = {n: pages(n, l) for n, l in work.items()}
    if trial:   # what's recorded here is used again by --crew, so listening first costs nothing extra
        for n, l in work.items(): one = next(book[n][how, spoken(q)][1] for k, q, how in l if k.startswith('chat-')); two = next(book[n][how, spoken(q)][1] for k, q, how in l if k == 'fly'); work[n] = [q for q in l if book[n][q[2], spoken(q[1])][1] in (one, two)]; book[n] = {k: v for k, v in book[n].items() if v[1] in (one, two)}
    todo = {(n, whole, how) for n, l in book.items() for how, whole, _ in l.values() if not os.path.exists(saved(n, whole, how))}
    if '--only' in arg:
        want = arg[arg.index('--only') + 1].split(','); todo = {(n, book[n][how, spoken(q)][1], how) for n, l in work.items() for k, q, how in l if k in want} & todo
    if '--have' in arg:   # nobody answers with a line they haven't got, and no conversation has a hole in it
        todo = set(); work = {n: [q for q in l if os.path.exists(saved(n, book[n][q[2], spoken(q[1])][1], q[2]))] for n, l in work.items()}
    if todo:
        print(f'{sum(map(len, work.values()))} lines to record in {len(todo)} goes, {sum(len(a) + len(b) + 1 for _, a, b in todo):,} characters counting the stage directions. That comes out of your ElevenLabs credits.')
        if '--price' in arg: return
        if '--yes' not in arg and input('Go ahead? [y/N] ').strip().lower() != 'y': sys.exit('Nothing recorded.')
        KEY = os.environ.get('ELEVENLABS_API_KEY') or getpass.getpass('ElevenLabs API key (it stays hidden): ').strip()
        for n, whole, how in sorted(todo, key=lambda q: -len(q[1])): take(n, whole, how)   # the big ones first, in case the credits run out
    if '--only' in arg: print('Recorded. Nothing in the game has changed.'); return
    index = {'cast': PARTS, 'chats': crew.chats(), 'answers': crew.answers()}; everything = array.array('h'); made = {}
    for name, lines in work.items():
        track, clips = array.array('h', bytes(4800)), []
        for i, (kind, q, how) in enumerate(lines):
            print(f'\r{name}: {i + 1} of {len(lines)}   ', end='', flush=True); c, x = clip(name, kind, q, how, book[name][how, spoken(q)]); c.update(a=round(len(track) / FS, 3), d=round(len(x) / FS, 3)); clips.append(c); track += x + array.array('h', bytes(3840))
        print(); index[name] = {'high': CAST[name].get('high', 0), 'shy': 1 if name in crew.CREW else CAST[name].get('shy', 0), 'clips': crew.politely(clips)}; made[name] = track; everything += track + array.array('h', bytes(FS))
    if trial: p = os.path.abspath('movie-voices-try.ogg'); ogg(everything, p); print(f'Have a listen: {p}\nLike them? Run this again without --try.'); return
    got = {c['k'] for n in crew.CREW for c in index[n]['clips']}; index['chats'] = {k: c for k, c in index['chats'].items() if all(f'chat-{k}-{i}' in got for i in range(len(c['who'])))}; index['answers'] = {k: c for k, c in index['answers'].items() if f'answer-{k}' in got}
    # Only touch the game once every last line is in
    new = OUT + '.new'; shutil.rmtree(new, ignore_errors=True)
    if four: shutil.copytree(OUT, new); old = json.load(open(os.path.join(OUT, 'index.json'))); index = {**old, **index, 'cast': {**old.get('cast', PARTS), 'crew': PARTS['crew']}}
    else: os.makedirs(new)
    for name, track in made.items(): ogg(track, os.path.join(new, name + '.ogg'))
    with open(os.path.join(new, 'index.json'), 'w') as f: json.dump(index, f, separators=(',', ':'))
    shutil.rmtree(OUT, ignore_errors=True); os.replace(new, OUT); print('Done. Refresh the game.')
if __name__ == '__main__':
    try: main()
    except KeyboardInterrupt: sys.exit('\nStopped. What was recorded is kept: run it again to carry on.')
