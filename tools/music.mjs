import { execFileSync, spawnSync } from 'node:child_process';
import console from 'node:console';
import process from 'node:process';
import { URL, fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../assets/music/', import.meta.url));
const source = 'BOSS_TIME.mp3';
const mixes = [
  ['INTENSE', 'atempo=1.12,highshelf=f=4500:g=1.5', 1.12],
  ['FINAL', 'asetrate=50854,aresample=48000,atempo=1.13266', 1.20],
];
function measure(file) {
  const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration',
    '-of', 'csv=p=0', file], { cwd }));
  const report = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-vn',
    '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  const summary = report.stderr.toString().split('Summary:').at(-1);
  const loudness = Number(/I:\s+([-\d.]+) LUFS/.exec(summary)?.[1]);
  const peak = Number(/Peak:\s+([-\d.]+) dBFS/.exec(summary)?.[1]);
  console.log(file, { duration, loudness, peak });
  return { duration, loudness, peak };
}

const original = measure(source);
for (const [phase, effect, speed] of mixes) {
  const output = 'BOSS_TIME_' + phase + '.mp3';
  const filter = effect + ',acompressor=threshold=0.25:ratio=1.5:attack=15:release=150:makeup=1.2,alimiter=limit=0.8:level=false';
  const args = ['-y', '-i', source, '-vn', '-af', filter, '-c:a', 'libmp3lame', '-b:a', '256k', output];
  console.log('ffmpeg', args.join(' '));
  execFileSync('ffmpeg', args, { cwd, stdio: 'pipe' });
  const result = measure(output);
  if (!(Math.abs(result.duration - original.duration / speed) < 0.1 &&
      Math.abs(result.loudness - original.loudness) <= 1 && result.peak < 0)) process.exitCode = 1;
}
