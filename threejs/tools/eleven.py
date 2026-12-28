"""Stage ElevenLabs auditions locally. No network or charges without --generate."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.error import HTTPError, URLError
from urllib.request import Request, build_opener, HTTPRedirectHandler

OUT = Path(__file__).resolve().parents[1] / 'block/assets/auditions'
CAST = {
    'driver': "[confidently] Relax. I've done this before.",
    'red': "[shouts] Who put that THERE?!",
    'green': "[panicked] I'd like to get out now, please!",
    'goldie': "[excited] They've got a microwave!",
}
FX = {
    'window': (1.5, 'Shop window shatters sharply, tiny shards rain onto pavement.'),
    'shelf': (2, 'Metal shop shelf collapses, soup cans tumble then settle.'),
    'bumper': (1.5, 'Loose steel bumper drops on asphalt, double clank then scrape.'),
    'crash': (1, 'Heavy car body crunch, suspension thud, no glass.'),
    'engine': (5, 'Close American V8 sedan tailpipe, uneven cross-plane exhaust pulses, throaty bass at constant 950 RPM, dry, no revs.'),
    'load': (5, 'Same big naturally aspirated V8 under hard load, constant 2900 RPM, gritty intake roar, deep exhaust bark, no shifts.'),
    'road': (4, 'Low close wheel well perspective, broad tyre roar on broken damp asphalt, fine spray and grit, steady speed.'),
    'city': (7, 'Busy downtown street canyon from curb level, distant trucks rumbling, muffled horns, traffic wash, no clear foreground.'),
    'siren': (4, 'Single urban police car siren sweeping low to high to low twice, steady distance, no engine.'),
    'metal': (1.5, 'Heavy steel street bin punched sideways, sharp hollow clang, clattering lid and ragged scrape.'),
    'wood': (1, 'Thick wooden market stall smashed apart, low thwack, cracking boards and scattered splinters.'),
    'tyres': (3, 'Heavy rear tyres sliding on coarse asphalt, sustained fierce rubber squeal with gritty low scrub, no engine.'),
}

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def request_for(cue):
    if cue in CAST:
        var = 'ELEVENLABS_VOICE_' + cue.upper()
        voice = os.getenv(var, '')
        if not re.fullmatch('[a-zA-Z0-9_-]+', voice):
            raise SystemExit('Set ' + var + ' to a voice ID')
        return 'text-to-speech/' + voice, dict(text=CAST[cue], model_id='eleven_v4')
    seconds, prompt = FX[cue]
    return 'sound-generation', dict(text=prompt + ' Isolated, no voices or music.',
        duration_seconds=seconds, loop=cue in ('engine', 'load', 'road', 'tyres', 'city', 'siren'), model_id='eleven_text_to_sound_v2')

def render(route, body, key, dest):
    req = Request('https://api.elevenlabs.io/v1/' + route + '?output_format=mp3_44100_128',
                  data=json.dumps(body).encode(), headers={'Content-Type': 'application/json',
                  'xi-api-key': key, 'Accept': 'audio/mpeg'})
    try:
        with build_opener(NoRedirect).open(req, timeout=90) as response:
            if not response.headers.get_content_type().startswith('audio/'):
                raise SystemExit('Expected audio from ElevenLabs')
            data = response.read()
    except HTTPError as e:
        raise SystemExit(f'ElevenLabs HTTP {e.code}. Check access, voice ID and quota.') from None
    except URLError:
        raise SystemExit('ElevenLabs connection failed') from None
    filters = [] if body.get('loop') else ['silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.02']
    filters.append('loudnorm=I=-19:TP=-2:LRA=8')
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        staged = Path(tmp) / 'take.ogg'
        subprocess.run(['ffmpeg', '-v', 'error', '-f', 'mp3', '-i', 'pipe:0', '-af',
                        ','.join(filters), '-ar', '44100', '-ac', '1', '-c:a', 'libvorbis',
                        '-q:a', '5', str(staged)], input=data, check=True)
        duration = float(subprocess.check_output(['ffprobe', '-v','error','-show_entries',
            'format=duration','-of','csv=p=0',str(staged)]))
        if not 0 < duration < 60:
            raise SystemExit('Invalid take duration')
        staged.replace(dest)
        return duration

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('cues', nargs='+', choices=[*CAST, *FX])
    p.add_argument('--generate', action='store_true', help='Spend credits on missing takes')
    args = p.parse_args()
    cues = list(dict.fromkeys(args.cues))
    chars = sum(len(CAST.get(c,'')) for c in cues)
    seconds = sum(FX[c][0] for c in cues if c in FX)
    print(f'Before cache: {chars} speech characters, {seconds:g}s effects. '
          f'Estimate at 1/char and 40/sec: {chars + 40*seconds:g} credits. Check plan rates.')
    if not args.generate:
        return
    key = os.getenv('ELEVENLABS_API_KEY')
    if not key:
        p.error('Set ELEVENLABS_API_KEY')
    jobs = [(c, *request_for(c)) for c in cues]
    OUT.mkdir(parents=True, exist_ok=True)
    index = OUT / 'index.json'
    manifest = json.loads(index.read_text()) if index.exists() else {}
    for cue, route, body in jobs:
        digest = hashlib.sha256(json.dumps([route, body]).encode()).hexdigest()[:16]
        dest = OUT / f'{cue}-{digest}.ogg'
        if dest.exists():
            print('Cached', cue)
            duration = float(subprocess.check_output(['ffprobe','-v','error','-show_entries',
                'format=duration','-of','csv=p=0',str(dest)]))
        else:
            duration = render(route, body, key, dest)
        manifest[cue] = dict(file=dest.name, source='ElevenLabs', creator=route,
            approval='pending', licence='verify plan before release', attribution='pending',
            request=body, a=0, d=duration, t=re.sub(r'^\[.*?\] *', '', CAST.get(cue, '')))
        temp = index.with_suffix('.tmp')
        temp.write_text(json.dumps(manifest, indent=2))
        temp.replace(index)
        print('Staged', cue)

if __name__ == '__main__':
    main()
