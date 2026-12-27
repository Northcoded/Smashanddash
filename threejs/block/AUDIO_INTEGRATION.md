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
