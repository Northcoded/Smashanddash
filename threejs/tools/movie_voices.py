#!/usr/bin/env python3
"""Replaces everybody's voice with a cast of action movie types, acted by ElevenLabs. Needs only Python and ffmpeg.

    python3 movie_voices.py --try     three characters, four lines each, in one file to listen to. Changes nothing in the game
    python3 movie_voices.py           records everybody and puts them in the game
    python3 movie_voices.py --redo rafe     forgets one character and makes them up again
    python3 movie_voices.py --price         says how much there is to record, and stops

Or have GitHub do it: Actions, Movie voices, Run workflow. That uses the key already stored there as SMASH.

It asks for your API key, or reads ELEVENLABS_API_KEY. The key is never saved. Finished lines are kept in ~/.cache/smashanddash-voices,
so stopping half way costs nothing: run it again and it carries on. To go back: git checkout -- threejs/block/assets/voices
"""
import array, base64, getpass, hashlib, json, math, os, shutil, subprocess, sys, time, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'block', 'assets', 'voices')
KEEP = os.environ.get('VOICES_KEEP') or os.path.expanduser('~/.cache/smashanddash-voices'); BASE = os.environ.get('ELEVENLABS_BASE', 'https://api.elevenlabs.io'); FS = 24000

# Everyone is made up from a description: types you know from the films, not anybody in particular.
# who they are, how they say everything, and what only they would say
# The crew and the officers are the ones in block/CAST.md.
CAST = {
    'silas': dict(who="The quiet professional from a heist movie. American male, forties, low, soft and unnervingly calm, precise consonants, almost no pitch movement, long pauses, menacing politeness. When something finally frightens him his voice shoots up into a tiny undignified shriek.", how='quiet, deadly serious',
        fly=[("This is not on the", 'SCH', 'E', 'DULE')], dive=["That was unnecessary."], rant=["You have made me late.", "That was my good coat. You will pay for the coat.", "I had a plan. The plan did not have you in it.", "I am extremely calm. Ow. Fuck."], show=["I meant to do that.", "We will not speak of this."]),
    'vern': dict(who="A warm, folksy older man from the upper Midwest in a comedy film. American male, sixties, round Minnesota vowels, slightly out of breath, relentlessly polite and helpful, apologises to everyone, explodes into sudden breathless panic.", how='polite, then panicking',
        fly=[("Oh jeez oh", 'N', 'O', '')], dive=["Oh, for Pete's sake!"], rant=["Well now, that was just plain rude!", "I've got a casserole in the oven, you bastard!", "My hip! That's the good one!", "Sorry! Wait, why am I sorry? You hit me!"], show=["Don't mind me, I'm just resting.", "Well, that could've gone better."]),
    'rafe': dict(who="A vain, gorgeous leading man from a romantic action film. Male, thirties, deep, velvety, musical and unhurried with a faint European lilt, in love with his own voice, gives every noun its own spotlight. Screams like an opera singer.", how='smouldering, theatrical',
        fly=[("Not the", 'H', 'AI', 'R')], dive=["Not the face! Never the face!"], rant=["Do you know what this shirt cost?", "I am too beautiful to be roadkill!", "The pavement. It kissed me first.", "Somebody get my good side! Shit, not that side!"], show=["Even my bruises are handsome.", "Did you see me? I was magnificent."]),
    'perry': dict(who="A rubber-faced, manic physical comedian from a 1990s slapstick film. American male, thirties, starts in a tidy customer service voice, then panics: the pitch leaps between registers, cracks, squeals and snaps straight back to corporate cheerfulness. Hugely overacted.", how='manic, cracking up',
        fly=[("Per my last", 'E', 'E', 'MAIL')], dive=["Not today! Not today!"], rant=["I'm an accountant! What the fuck am I doing here!", "I have allergies! I have so many allergies!", "Great feedback! Really great! Ow!", "I should have been a dentist!"], show=["I'm fine! I'm fine. I'm not fine.", "Let's circle back to that."]),
    'dale': dict(who="A preening rookie action-movie cop who thinks he is the hero. American male, twenties, bright cocky baritone, announces everything like a press conference, collapses into squeaky indignation when it goes wrong.", how='cocky, then outraged',
        fly=[("Officer", 'D', 'OW', 'N')], dive=["Freeze! Don't freeze! Shit!"], rant=["You're under arrest! In a minute!", "That's assault with a deadly hatchback!", "I ironed these trousers!", "Nobody put this in the fucking report!"], show=["Textbook. Absolutely textbook.", "I let them do that."]),
    'walt': dict(who="A burned-out movie detective two days from retirement. American male, sixties, hoarse gravelly smoker's drawl, weary, sighs a lot, explodes into cracked shouting.", how='weary, then exploding',
        fly=[("Two days from", 'R', 'E', 'TIREMENT')], dive=["Not my doughnut!"], rant=["Two days! Two fucking days!", "I'm getting too old for gravity!", "My wife was right about you!", "I want my pension!"], show=["I've had worse Mondays.", "Tell my boat I love her."]),
    'trailer': dict(shy=1, who="The epic movie trailer announcer. American male, impossibly deep, booming, cinematic bass voice, dramatic pauses, treats absolutely everything as the biggest film of the summer.", how='epic movie trailer narrator',
        fly=[("This summer, one hot dog will", 'F', 'LY', '')], dive=["Coming soon. To a pavement."], rant=["In a world... without mustard.", "One man. One bun. No fucking brakes.", "This time... it's sausage.", "From the people who brought you ouch."], show=["He is... slightly bruised.", "The sequel nobody asked for."]),
    'cabbie': dict(who="A loudmouth big-city taxi driver from a comedy film. American male, forties, nasal, fast, sarcastic, constantly complaining at full volume.", how='yelling, sarcastic',
        fly=[("I'm flying", 'H', 'E', 'RE')], dive=["Hey! Hey! Hey!"], rant=["I was walking here! Past tense!", "Oh, nice! Real nice! Who taught you to drive, a goat?", "You call that a getaway? My grandma gets away faster!", "You drive like a bloody potato!"], show=["Ten out of ten. No notes.", "I've had worse cab rides."]),
    'femme': dict(high=1, who="A femme fatale from a noir film. Female, forties, smoky, sultry, bored and glamorous, drawls every line, then lets out completely unglamorous screams.", how='sultry and bored, then shrieking',
        fly=[("Darling,", 'F', 'U', 'CK')], dive=["Not the hair!"], rant=["These shoes cost more than your car, darling!", "I broke a nail. And a leg.", "You'll be hearing from my husband. All of them.", "Trouble? Honey, I just got hit by it."], show=["I woke up like this.", "How do I look? Don't answer."]),
    'granny': dict(high=1, who="A sweet little old lady. Female, eighties, warm wavering kindly voice, the nicest grandmother in the world, who swears like a sailor when provoked.", how='sweet, then furious',
        fly=[("Oh my", 'G', 'O', 'ODNESS')], dive=["Bugger me!"], rant=["You little shit! Come here so I can hit you with my bag!", "I survived the war for this bollocks?", "That was my good hip!", "Would you like a biscuit? Too fucking late!"], show=["Lovely landing, dear.", "I used to do that for fun."]),
}
PARTS = {'crew': ['silas', 'vern', 'rafe', 'perry'], 'law': ['dale', 'walt', 'dale', 'walt'], 'dog': 'trailer'}

SWEARS = [('Oh', 'F', 'U', 'CK'), ('', 'SH', 'I', 'T'), ('What the', 'F', 'U', 'CK'), ('Holy', 'SH', 'I', 'T'), ('Oh', 'D', 'A', 'MN'), ('Son of a', 'B', 'I', 'TCH'), ('Not the', 'F', 'A', 'CE')]
MILD = [('Oh', 'CR', 'U', 'MBS'), ('Holy', 'M', 'O', 'LY'), ('', 'N', 'O', '')]
YELPS = ['Aah!', 'Fuck!', 'Waah!', 'Shit!', 'Eek!']; YELPS_CLEAN = ['Aah!', 'Waah!', 'Eek!']
GO = {'go-left': ['Left!', 'Left, left, left!'], 'go-right': ['Right!', 'Right, right, right!'], 'go-up': ['Straight on!', 'Go, go, go!'], 'go-down': ['Brake! Brake!', 'Slow down!'],
      'go-left-again': ["Left! For fuck's sake, left!"], 'go-right-again': ["Right! For fuck's sake, right!"], 'go-up-again': ['Floor it! Fucking floor it!'], 'go-down-again': ['Brake! Oh fuck, brake!'],
      'clean-go-left-again': ['Left! I said left!'], 'clean-go-right-again': ['Right! I said right!'], 'clean-go-up-again': ['Floor it! Just floor it!'], 'clean-go-down-again': ['Brake! The big one! Brake!']}
NAV = {'nav-hit': ['You are killing the car!', 'The car is crying! I can hear it!', 'That was a wall! I told you about the wall!', 'Please! I have a family!'], 'nav-lost': ['Left! I said left! That is a building!', 'Why do I even have the map?', 'Nobody listens to the man with the map!'], 'nav-fast': ['Medium right! Medium! That was not medium!', 'Slow down! Slow! Down!']}
RUDE = ('fuck', 'shit', 'bastard', 'arse', 'bollocks', 'bugger', 'bitch')

# Everything one character says, as (kind, plain text or a held line, direction)
def script(name):
    c = CAST[name]; n = list(CAST).index(name); how = c['how']; some = [SWEARS[(n + i * 2) % len(SWEARS)] for i in range(4)]; L = []
    for q in some + c['fly']: L.append(('fly', q, '[screaming][falling from a height]'))
    for t in ['Oh, shit!'] + c['dive']: L.append(('dive', t, f'[shouting][{how}]'))
    for t in c['rant']: L.append(('rant', t, f'[{how}][angry]'))
    for k, t in zip(('tada', 'cool'), c['show']): L.append((k, t, f'[{how}][out of breath]'))
    L += [('tada', 'Ta-daaa!', '[out of breath][triumphant]'), ('bow', 'Thank you! Thank you!', f'[{how}][dizzy]'), ('jelly', 'Where are my legs?', '[dazed][slurring]'), ('faint', 'Oh, bugger.', '[weakly][collapsing]'), ('clean-faint', 'Nope.', '[weakly][collapsing]')]
    for t in ('Oof!', 'Ow!'): L.append(('oof', t, '[winded][in pain]'))
    for t in YELPS: L.append(('yelp', t, '[short startled scream]'))
    for t in YELPS_CLEAN: L.append(('clean-yelp', t, '[short startled scream]'))
    for i in (0, 1): L.append(('clean-fly', MILD[(n + i) % 3], '[screaming][falling from a height]'))
    L.append(('clean-dive', 'Whoa!', '[shouting]')); nice = [t for t in c['rant'] if not any(r in t.lower() for r in RUDE)]
    for t in nice: L.append(('clean-rant', t, f'[{how}][angry]'))
    if name in PARTS['crew']:
        for k, l in GO.items():
            for t in l: L.append((k, t, f'[shouting directions][{"desperate" if "again" in k else "urgent"}]'))
        L += [('mega', [('A', 'A', 'H'), ('F', 'U', 'CK'), ('SH', 'I', 'T'), ('F', 'U', 'CK')], '[screaming in terror]'), ('clean-mega', [('N', 'O', ''), ('CR', 'U', 'MBS'), ('N', 'O', '')], '[screaming in terror]')]
    if name == PARTS['crew'][1]:
        for k, l in NAV.items():
            for t in l: L.append((k, t, '[panicking][pleading]'))
    return L
word = lambda a, b, z, n=7: a + b * n + z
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
def pcm(mp3, extra=()): return array.array('h', subprocess.run(['ffmpeg', '-v', 'error', '-i', 'pipe:0', *extra, '-f', 's16le', '-ar', str(FS), '-ac', '1', 'pipe:1'], input=mp3, stdout=subprocess.PIPE, check=True).stdout)
# When each letter is said. The directions in brackets may or may not be counted, so find the words themselves
def letters(r, said, length):
    a = r.get('alignment') or r.get('normalized_alignment') or {}; ch = ''.join(c[:1] or ' ' for c in a.get('characters', [])); i = ch.rfind(said)
    if i >= 0: return a['character_start_times_seconds'][i:i + len(said)], a['character_end_times_seconds'][i:i + len(said)]
    n = len(said); return [length * k / n for k in range(n)], [length * (k + 1) / n for k in range(n)]
def clip(name, kind, q, how):
    r, _ = take(name, q, how); mp3 = base64.b64decode(r['audio_base64']); slow = kind.endswith('mega'); x = pcm(mp3); said = spoken(q); S, E = letters(r, said, len(x) / FS)
    # Cut to the noise itself
    top = max(map(abs, x), default=1) or 1; loud = [i for i in range(0, len(x), 60) if abs(x[i]) > top * .035]; a = max(0, (loud[0] if loud else 0) - 480); b = min(len(x), (loud[-1] if loud else len(x)) + 1400); x = x[a:b]; S = [max(0, t - a / FS) for t in S]; E = [max(0, t - a / FS) for t in E]
    if slow:   # like a tape with a thumb on it, until the last word
        k = .60; cut = min(len(x), max(1, int(S[said.rfind(' ') + 1] * FS))); raw = x[:cut].tobytes(); y = array.array('h', subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(FS), '-ac', '1', '-i', 'pipe:0', '-af', f'asetrate={int(FS * k)},aresample={FS}', '-f', 's16le', '-ar', str(FS), '-ac', '1', 'pipe:1'], input=raw, stdout=subprocess.PIPE, check=True).stdout)
        at = lambda t: t / k if t * FS <= cut else len(y) / FS + t - cut / FS; S, E = [at(t) for t in S], [at(t) for t in E]; x = y + x[cut:]
    busy = [v for v in x if abs(v) > 600] or [1]; gain = min(.24 * 32767 / math.sqrt(sum(v * v for v in busy) / len(busy)), 3.5); x = array.array('h', (int(32000 * math.tanh(v * gain / 32000)) for v in x))
    n = min(200, len(x) // 4)
    for i in range(n): x[i] = x[i] * i // n; x[-1 - i] = x[-1 - i] * i // n
    c = {'k': kind}; R = lambda t: round(t, 3)
    if isinstance(q, str): c['t'] = q.upper()
    elif isinstance(q, tuple): head, s, v, z = q; o = len(head) + 1 if head else 0; m = o + len(s); c.update(t=None, g=[head.upper(), s, v, z], h=R(S[o]), s=[R(S[m]), R(E[m + 7 * len(v) - 1])])
    else:
        o = 0; M = []
        for i, (s, v, z) in enumerate(q): reps = 1 if i == len(q) - 1 else 7; m = o + len(s); M.append([s, v, z, R(S[o]), R(S[m]), R(E[m + reps * len(v) - 1])]); o = m + reps * len(v) + len(z) + 2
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
    trial = '--try' in arg; work = {n: script(n) for n in (['perry', 'rafe', 'trailer'] if trial else CAST)}
    if trial: work = {n: [next(q for q in l if q[0] == k and (k != 'fly' or q[1] == tuple(CAST[n]['fly'][0]))) for k in ('rant', 'fly', 'tada', 'yelp')] for n, l in work.items()}
    todo = {(n, spoken(q), how) for n, l in work.items() for _, q, how in l if not os.path.exists(saved(n, q, how))}
    if todo:
        print(f'{len(todo)} lines to record, {sum(len(a) + len(b) + 1 for _, a, b in todo):,} characters counting the stage directions, plus making up {sum(not os.path.exists(kept(n + ".voice")) for n in work)} voices. That comes out of your ElevenLabs credits.')
        if '--price' in arg: return
        if '--yes' not in arg and input('Go ahead? [y/N] ').strip().lower() != 'y': sys.exit('Nothing recorded.')
        KEY = os.environ.get('ELEVENLABS_API_KEY') or getpass.getpass('ElevenLabs API key (it stays hidden): ').strip()
    index = {'cast': PARTS}; everything = array.array('h'); made = {}
    for name, lines in work.items():
        track, clips = array.array('h', bytes(4800)), []
        for i, (kind, q, how) in enumerate(lines):
            print(f'\r{name}: {i + 1} of {len(lines)}   ', end='', flush=True); c, x = clip(name, kind, q, how); c.update(a=round(len(track) / FS, 3), d=round(len(x) / FS, 3)); clips.append(c); track += x + array.array('h', bytes(3840))
        print(); index[name] = {'high': CAST[name].get('high', 0), 'shy': CAST[name].get('shy', 0), 'clips': clips}; made[name] = track; everything += track + array.array('h', bytes(FS))
    if trial: p = os.path.abspath('movie-voices-try.ogg'); ogg(everything, p); print(f'Have a listen: {p}\nLike them? Run this again without --try.'); return
    # Only touch the game once every last line is in
    new = OUT + '.new'; shutil.rmtree(new, ignore_errors=True); os.makedirs(new)
    for name, track in made.items(): ogg(track, os.path.join(new, name + '.ogg'))
    with open(os.path.join(new, 'index.json'), 'w') as f: json.dump(index, f, separators=(',', ':'))
    shutil.rmtree(OUT, ignore_errors=True); os.replace(new, OUT); print('Done. Refresh the game.')
if __name__ == '__main__':
    try: main()
    except KeyboardInterrupt: sys.exit('\nStopped. What was recorded is kept: run it again to carry on.')
