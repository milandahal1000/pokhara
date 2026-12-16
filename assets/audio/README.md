# Sound credits

The recordings in this table illustrate Pokhara's soundscape. They come from a variety of locations. Each contributor released their recording on Freesound under [Creative Commons Zero 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Local clip | Recording and contributor |
| --- | --- |
| urbanmarket.mp3 | [urbanmarket2](https://freesound.org/people/kayaker25/sounds/849935/) by kayaker25 |
| birds.mp3 | [Birds with reduced background noise1](https://freesound.org/people/Audeption/sounds/425169/) by Audeption |
| wind.mp3 | [WIND AND LEAVES - 2](https://freesound.org/people/SamuelGremaud/sounds/546527/) by SamuelGremaud |
| water.mp3 | [Water lapping on lake Pukaki, South Island, New Zealand](https://freesound.org/people/laughatlantic/sounds/528067/) by laughatlantic |
| falls.mp3 | [Waterfall 01 (loop)](https://freesound.org/people/VKProduktion/sounds/215712/) by VKProduktion |
| paddle.mp3 | [Paddles rowing on a calm water stream](https://freesound.org/people/brunoboselli/sounds/249707/) by brunoboselli |
| grass.mp3 | [Right Grass/Grassy Footstep 4](https://freesound.org/people/Ali_6868/sounds/384869/) by Ali_6868 |
| stone.mp3, stone2.mp3 | [Hiking Boot Footsteps on Stone](https://freesound.org/people/Fission9/sounds/521590/) by Fission9 |
| pedals.mp3 | [Bicycle spokes loop](https://freesound.org/people/TiesWijnen/sounds/337080/) by TiesWijnen |
| motor.mp3 | [Motorcycle Yamaha Tenere 250CC Enduro Idle](https://freesound.org/people/Singular_Estudio/sounds/510231/) by Singular_Estudio |
| traffic.mp3 | [Background of the side streets of Rhodes, scooter](https://freesound.org/people/mario1298/sounds/155777/) by mario1298 |

Clips were trimmed, high-pass filtered, level adjusted, downmixed to mono and encoded as 24 kHz MP3. Continuous sounds have crossfaded loop points. The local server uses these files directly. The standalone build embeds the clips for offline playback.

## Dialogue and footsteps

The 26 `say-*.mp3` clips contain original English lines for pedestrians and vendors. They were synthesized offline with [Kokoro-82M ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) using the voices `af_heart`, `am_michael`, `bf_emma` and `bm_george`. The game plays the bundled clips without a speech service.

The game layers synthesized heel and toe impacts over the grass and stone recordings to make wood, tile and soil sound distinct. These extra sounds use the browser's Web Audio API.
