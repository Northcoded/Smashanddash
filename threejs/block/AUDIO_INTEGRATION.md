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
| person.burst | position. Somebody's gone off like a fountain. Rare |
| film.hit | kind (gore, cop, eject, slip, wall, blast, shop, crash, person, bits, miss, loot), slow. Something happens again in the film at the end, when everything else is silent |
| film.skip | seconds. The film runs fast for this long |
| gadget.used | kind (nitro or oil), position |
| slide.boost | time, position |
| hustle.add | kind, count (place in the chain, from 1), position |
| hustle.bank, hustle.lost | amount, position |
| part.fitted | part, position. Fires on the pick screen, when everything else is silent |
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

### Recorded sound effects

`sound-kit.js` loads what's listed in `assets/sounds/index.json`, in one or more versions, and never plays the same version of a hit twice running. Anything not listed falls back to the built-in sound in `drive-sound.js`, so the set can grow a piece at a time. Rain, the shop alarm, cash and car doors have no built-in version, so removing their recordings makes them silent.

Everything is recorded except `engine` and `load`. `glass` (car side windows) has only one good take and `metal` and `fruit` have two, so those are the first to add to.

- To add files from anywhere, name them like `crash-1.mp3` and run `python3 threejs/tools/sounds.py --take FOLDER`. It trims, evens out loudness, hides the join in loops and writes `credits.json`.
- To record the whole list with the key stored on GitHub: Actions, Sound effects, Run workflow.
- Impacts go to the `effects` volume in `voices.js`, never `street`, which drops while the crew are talking.
- `engine` and `load` have to come from the same recording session, at a steady pitch, or the car changes voice as it pulls away. The built-in pair is still in use.
- `approved` in `credits.json` is false until someone has listened. The first set was made on ElevenLabs' free plan: check commercial use before release.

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

## The crew's director

`banter.js` decides who in the car talks and when. It only listens: `block.js` tells it what happened, `voices.js` does the talking. `banter.test.mjs` plays the real script through it.

- **Reactions.** `banter.remark('person', { beat: .9 })` says something happened. It waits its beat, takes its turn by importance, and gives up if the moment has passed. `KINDS` holds the weights and how long before each one is allowed again.
- **Conversations.** `CHATS` in `crew.py`. They start when it's quiet, prefer a subject that just came up, and carry on through a police chase. A crash cuts them off, and once it's quiet somebody picks up the thread. If only the punchline is left, it's said with no warning.
- **Pauses.** The harder the crash, the longer nobody speaks.
- **Letter sounds.** `mouth.js` finds the vowel someone is on when they get hit, and holds it, rising, until it's knocked out of them. It works from the sound itself, so new voices need no extra data. Bumps in the road shake their voices too.
- **Where things are.** They point out police to the left, right or behind, which side the shop's on, and when you've driven past it.
- **Dispatch.** They have a scanner. `ANSWERS` in `crew.py` pairs a line from `radio/lines.json` with a reply. Nobody talks over the radio.

After changing `crew.py`, run `python3 threejs/tools/crew.py` to check it, then `python3 threejs/tools/voices.py MODEL_FOLDER silas vern rafe perry` to record it for free. `movie_voices.py --crew` records the same script with ElevenLabs.

The crew in the game now are the ElevenLabs ones, and they're not finished: five conversations, most radio answers, and what they say about near misses, people and where the police are haven't been recorded. The director leaves out whatever's missing. To finish, once there are credits: Actions, Movie voices, `crew`. Uncut recordings are on the `movie-voices-kept` branch, so nothing is paid for twice. Don't delete it. Don't run `voices.py` for the crew now, or it'll replace them with the free voices.

## Audio direction for Claude

The goal is four amateurs trying to sound competent while the world falls apart around them. Give players enough quiet to hear the consequences. A hubcap tipping over after everyone stops screaming can carry the whole joke.

The event list above describes the current game. The following sections are the proposed audio work.

### Production workflow

| Tool | Use |
| --- | --- |
| [ElevenLabs v4](https://elevenlabs.io/docs/overview/capabilities/text-to-speech) | Audition four distinct voices. Generate expressive dialogue, exertion and reactions in batches. |
| [ElevenLabs Sound Effects](https://elevenlabs.io/sound-effects) | Make unusual one-shots and seamless loops such as a rattling cart, a dragging bumper or a struggling 1980s engine. |
| [Freesound](https://freesound.org/) | Source real mechanical, street and material sounds. Prefer CC0. Verify the licence of each recording. |
| Kokoro | Keep the existing offline generator in [voices.py](../tools/voices.py) for prototypes, background characters and fallback lines. |
| FFmpeg | Trim dead air, match perceived levels within each sound family, check loop seams and export approved OGG assets. |
| Web Audio API | Play local clips, layer impacts, synthesize small variations and mix positions and time changes at runtime. |

Generate during development. Keep provider keys in the developer environment, out of source control, browser bundles and logs. Estimate credits before large batches. Start with a small audition set and review takes before spending more. Check [current plans](https://elevenlabs.io/pricing) and commercial rights before publishing. Record the source, creator, licence, attribution, generation model and approval status as applicable for each shipped asset.

Use the existing [voices.js](voices.js) loader and [voice manifest](assets/voices/index.json) as the compatibility contract. Stage new takes separately so rerunning the Kokoro script cannot overwrite approved work. Rebuild clip offsets, durations and caption timing when changing audio. Test with provider access disabled. Gameplay must never wait on a cloud request.

### Cast and performance

The crew are Silas, Vern, Rafe and Perry, as written in [CAST.md](CAST.md). Everything they say is in [crew.py](../tools/crew.py). There's no other cast.

Treat bracketed tags as performance directions. Keep them out of captions. Audition each voice on a calm line, an interrupted line, a short yelp and a sustained scream. Include nervous laughter, landing grunts and recovery breaths. Preserve clean and uncensored variants, mute, captions and the existing M key cycle. Keep each voice tied to its seat through human and AI handoffs.

### Mix and comic timing

- Give speech, vehicles, impacts and ambience separate gain controls. Unlock audio on user interaction. Keep the mix intelligible with four players sharing one car.
- Use world position for attenuation and camera-relative panning. Crossfade engine loops with speed and load. Vary impact takes and pitch slightly. Avoid immediate repeats.
- Use a small audio director to prioritize warnings and the clearest reaction. Suppress overlapping dialogue, allow interruptions and leave space after a big hit. Check existing Voices calls before adding a second listener for the same joke.
- Keep the initial impact sharp through hitstop. Let sustained sounds follow slow motion, then recover smoothly. Cancel delayed cues and stop stale loops on restart.
- Use actual events to pick layers. A crash can trigger a low thump, suspension compression and metal crunch scaled by impactSpeed. Add glass only for a broken window, tumbling merchandise for a shelf and a separate clatter for a detached bumper. Let quiet follow the impact.
- The current crash event has no material or contact angle. Continuous engine load, surface scraping, reset signals and a rolling hubcap may need additional hooks. Agree on those before extending the contract. Never infer a broken part from speed alone.

### First playable sound test

Start with Quick Stop. Record one short performance set per crew member, then build the engine, tyre, glass, shelf, bumper and landing layers. Drive the same route several times and listen for repetition.

1. Approach in the rain. Check engine transitions, stereo positioning and speech clarity.
2. Smash a window and a shelf. Confirm each break plays once and sounds distinct.
3. Trigger an ejection, slow motion and a landing. Check the scream cuts off naturally and the delayed clatter has space.
4. Switch between solo and local co-op. Check seat identity, captions, clean mode and mute.
5. Restart during the chaos. Confirm silence from the old run, one listener per event and no provider requests.
