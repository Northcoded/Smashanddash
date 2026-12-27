# Block sound integration

Audio, speech and voice assets remain independent of gameplay. The existing Voices calls still run. For new sounds, import the shared EventTarget from events.js in the audio module and subscribe once at startup. Do not import block.js from a sound module.

```js
import { events } from './events.js';
events.addEventListener('loot.loaded', ({ detail }) => {
  console.debug(detail.amount, detail.total);
});
```

Events are notifications, not commands. Use window.game.events in the browser console to inspect them. Seat numbers are stable across pad changes. Seat 0 is the driver, 1 Red, 2 Green and 3 Goldie. The driver currently uses the Adam fallback. Positions are world coordinates in metres.

| Event | detail |
| --- | --- |
| job.started | jobId, position |
| crew.exited, crew.aboard, crew.arrested | crewId, position |
| crew.ejected | crewId, position, velocity (horizontal x and z before impact) |
| crew.rescued | crewId, helperId, position |
| loot.grabbed | crewId, amount, safe, position |
| loot.loaded | crewId, amount, total |
| police.heatChanged | previousLevel, currentLevel (0 or 1 for Quick Stop) |
| vehicle.crash | vehicleId, position, impactSpeed (speed lost in metres per second) |

Keep playback state in the sound module. Remove listeners when replacing a sound system during development. A restart reuses the same event target.

Additional events for impact and warning sounds

- `vehicle.partLost` carries part and position.
- `store.broken` carries kind (window or shelf) and position.
- `crew.arrestWarning` carries crewId and position when a pursuit reaches the final half-second before cuffing. Breaking contact cancels the arrest.

## Local ElevenLabs auditions

Use Python 3.10+, FFmpeg with libvorbis, and ffprobe. From the repository root,
preview the batch without an account or network access.

```sh
python3 threejs/tools/eleven.py driver red green goldie
python3 threejs/tools/eleven.py window shelf crash bumper engine tyres
python3 threejs/tools/test_eleven.py
```

For a paid take, export ELEVENLABS_API_KEY in the developer shell and set the
voice IDs in ELEVENLABS_VOICE_DRIVER, ELEVENLABS_VOICE_RED,
ELEVENLABS_VOICE_GREEN and ELEVENLABS_VOICE_GOLDIE. Only selected seats need IDs.
Use voices you have permission to use. Keep the key out of the game and repository.
The generator reads shell variables directly. Check current plan rates first.
Start with one line and one effect.

```bash
read -rsp 'ElevenLabs key ' ELEVENLABS_API_KEY
export ELEVENLABS_API_KEY
read -rp 'Driver voice ID ' ELEVENLABS_VOICE_DRIVER
export ELEVENLABS_VOICE_DRIVER
python3 threejs/tools/eleven.py --generate driver window
unset ELEVENLABS_API_KEY
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/threejs/block/?eleven and click to load the pack.
After loading, Shift+1 through Shift+4 audition Driver, Red, Green and Goldie.
Missing previews stay silent. Normal gameplay keeps the original Kokoro clips
for missing takes, background actors, screams and landings. M cycles the original
voice settings and also silences audition effects in off mode. The four new lines
are clean. Try speeding, provoking Red, diving with Green and celebrating with
Goldie. Check window vs shelf breaks, bumper loss, tyre slides and engine pitch.
Restart during a crash to check cleanup. Remove the query flag for the built-in mix.

Each cue has a separate OGG in the ignored assets/auditions directory.
The manifest contains generation details, voice IDs, captions and review status.
Keep that directory off public servers. The tool reuses identical takes and
retains prior files when prompts or voices change. Reload after generating.
Review timing, loop seams, volume, licence and attribution before shipping.
No takes are approved or published by this tool.

### GitHub Actions

The ElevenLabs auditions workflow maps the repository secret SMASH to the API
key only for the steps that need it. The initial feature branch push checks
Voices read access. It never records the catalogue. After merge, use Actions
→ ElevenLabs auditions → Run workflow on main. Check is a read-only request.
Estimate takes space-separated cue names and works without a key.

For speech, copy the desired IDs from My Voices to the repository Actions
variables listed above. Effects alone need no voice IDs. For example, estimate
window first, then choose generate and explicitly confirm if ready to publish.
Each fresh run starts without a cache and can charge again. A failed batch
can still have paid takes. Check the artifact before starting another run.

This repository is public. Anyone able to download artifacts can copy the
audio and captions during the one-day retention period. Use only cleared
material. For private auditions use the local CLI instead. Extract the
auditions artifact into threejs/block/assets/auditions/ to play it locally.

### Driving and street mix

The standard game now synthesizes car and street effects locally after the first
key press or pointer interaction. M cycles full, polite and muted audio.
A four-speed model controls two exhaust layers. Lateral slip, handbrake and
wheelspin control tyre squeal. Passes use relative velocity, police audio follows
the nearest cruiser and heavy impacts briefly duck the continuous sounds.

With ?eleven, individual decoded effects replace their synthesized counterparts.
Additional cue names include load, road, city, siren, wood and metal. Without
the flag the game uses the built-in mix and the original speech bank.
Run node threejs/block/drive-sound.test.mjs to check slip, shifts, traffic,
event limits and mute. Listen for the engine dropping in pitch on upshifts,
a passing car moving across the speakers and silence on replay entry.
