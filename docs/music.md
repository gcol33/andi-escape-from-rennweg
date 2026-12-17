# Stefan's battle music

Both variations come from assets/music/BOSS_TIME.mp3 (Dark Gothic Battle Theme, screwhal). Run `node tools/music.mjs` at the project root. It regenerates and checks the MP3s. The final phase raises the 48 kHz rate by one equal-tempered semitone rounded to the nearest Hz, then corrects tempo to 1.20 times the original.

| Phase | Seconds | Integrated LUFS | True peak dBTP |
|---|---:|---:|---:|
| Original |169.960| -12.6 | +0.3 |
| Intense |151.753| -12.0 | -1.5 |
| Final |141.636| -12.1 | -1.3 |

Measured after decoding with ffprobe and FFmpeg ebur128. Both derivatives have headroom. The original is unchanged.

Run in assets/music

```sh
ffmpeg -y -i BOSS_TIME.mp3 -vn -af atempo=1.12,highshelf=f=4500:g=1.5,acompressor=threshold=0.25:ratio=1.5:attack=15:release=150:makeup=1.2,alimiter=limit=0.8:level=false -c:a libmp3lame -b:a 256k BOSS_TIME_INTENSE.mp3
ffmpeg -y -i BOSS_TIME.mp3 -vn -af asetrate=50854,aresample=48000,atempo=1.13266,acompressor=threshold=0.25:ratio=1.5:attack=15:release=150:makeup=1.2,alimiter=limit=0.8:level=false -c:a libmp3lame -b:a 256k BOSS_TIME_FINAL.mp3
```
