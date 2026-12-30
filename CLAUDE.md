# Smash and Dash

The active game is the Three.js city block in [threejs/block](threejs/block/README.md).

## Claude's audio and speech work

Read [Block sound integration](threejs/block/AUDIO_INTEGRATION.md) before changing voices, sound effects or mixing. It contains the current event contract, the crew's voice direction, the recommended production workflow and a first playable sound test.

The crew are the four in [CAST.md](threejs/block/CAST.md). Everything they say is in [crew.py](threejs/tools/crew.py), and `banter.js` decides when they say it. Swearing is welcome, but every kind of line needs a clean version for polite mode.

Keep audio playback independent of gameplay decisions. Coordinate new gameplay events with the gameplay developer. The existing speech system, clean mode and user controls should keep working while new material is auditioned.
