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

| Seat | Direction | Audition line |
| --- | --- | --- |
| 0 · Driver | Breezy confidence that evaporates halfway through a sentence | [confidently] Relax. I've done this before. |
| 1 · Red | Raspy, impatient, blames the scenery | [shouts] Who put that THERE?! |
| 2 · Green | Breathless, tries to stay polite even in a panic | [panicked] I'd like to get out now, please! |
| 3 · Goldie | Delighted by the least useful item in the shop | [excited] They've got a microwave! |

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
