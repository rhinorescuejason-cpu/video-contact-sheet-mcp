import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

export function requireBinaries() {
  for (const bin of ['ffmpeg', 'ffprobe']) {
    try {
      execFileSync(bin, ['-version'], { stdio: 'ignore' });
    } catch {
      throw new Error(`Missing required CLI binary "${bin}" on PATH. Install FFmpeg first.`);
    }
  }
}

export function formatTs(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

export function probeVideo(filePath) {
  requireBinaries();
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) throw new Error(`Video not found: ${abs}`);
  const raw = execFileSync(
    'ffprobe',
    [
      '-v', 'error',
      '-show_entries', 'format=duration,size',
      '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate',
      '-of', 'json',
      abs,
    ],
    { encoding: 'utf8' }
  );
  const parsed = JSON.parse(raw);
  const v = (parsed.streams || []).find((s) => s.codec_type === 'video');
  if (!v) throw new Error(`No video stream found in ${abs}`);
  return {
    filePath: abs,
    durationSec: Number(Number(parsed.format?.duration || 0).toFixed(3)),
    sizeBytes: Number(parsed.format?.size || 0),
    width: Number(v.width || 0),
    height: Number(v.height || 0),
    codec: v.codec_name,
    frameRate: v.r_frame_rate,
  };
}

export function detectSceneCuts(filePath, options = {}) {
  const media = probeVideo(filePath);
  const threshold = Number.isFinite(options.threshold) ? options.threshold : 0.3;
  const maxCuts = Number(options.maxCuts || 60);

  const res = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-i', media.filePath,
      '-vf', `select='gt(scene,${threshold})',showinfo`,
      '-vsync', 'vfr',
      '-f', 'null',
      '-',
    ],
    { encoding: 'utf8' }
  );
  if (res.error) throw res.error;
  const stderr = String(res.stderr || '');

  const cutTimes = [];
  for (const line of stderr.split(/\r?\n/)) {
    const m = line.match(/pts_time:([0-9.]+)/);
    if (m) {
      const t = Number(Number(m[1]).toFixed(3));
      if (t > 0.15 && t < media.durationSec - 0.15) {
        if (!cutTimes.length || t - cutTimes[cutTimes.length - 1] >= 0.4) {
          cutTimes.push(t);
        }
      }
    }
  }

  const bounded = cutTimes.slice(0, maxCuts);
  const boundaries = [0, ...bounded, media.durationSec];
  const shots = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const startSec = Number(boundaries[i].toFixed(3));
    const endSec = Number(boundaries[i + 1].toFixed(3));
    const durationSec = Number((endSec - startSec).toFixed(3));
    if (durationSec <= 0.05) continue;
    shots.push({
      shotIndex: shots.length + 1,
      startSec,
      endSec,
      durationSec,
      range: `${formatTs(startSec)} - ${formatTs(endSec)}`,
    });
  }

  return {
    filePath: media.filePath,
    durationSec: media.durationSec,
    threshold,
    cutTimestampsSec: bounded,
    shotCount: shots.length,
    avgShotDurationSec: Number((media.durationSec / Math.max(1, shots.length)).toFixed(2)),
    shots,
  };
}

export function renderContactSheet(filePath, options = {}) {
  const media = probeVideo(filePath);
  const cols = Math.max(2, Math.min(6, Number(options.cols || 3)));
  const rows = Math.max(2, Math.min(6, Number(options.rows || 3)));
  const tileWidth = Math.max(160, Math.min(640, Number(options.tileWidth || 360)));
  const totalFrames = cols * rows;

  const outPath = path.resolve(
    options.outputPath ||
      path.join(path.dirname(media.filePath), `${path.basename(media.filePath, path.extname(media.filePath))}_contact_${cols}x${rows}.png`)
  );
  if (fs.existsSync(outPath)) {
    throw new Error(`Refusing to overwrite existing contact sheet: ${outPath} (-n no-clobber policy).`);
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const sampleFps = Math.max(0.02, totalFrames / Math.max(0.5, media.durationSec));
  const vf = `fps=${sampleFps.toFixed(6)},scale=${tileWidth}:-2:flags=lanczos,tile=${cols}x${rows}:padding=6:margin=8:color=0x161618`;

  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-n',
      '-i', media.filePath,
      '-frames:v', '1',
      '-vf', vf,
      outPath,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const stat = fs.statSync(outPath);
  const stepSec = media.durationSec / totalFrames;
  const frameTimestamps = Array.from({ length: totalFrames }, (_, i) => ({
    cell: i + 1,
    timestampSec: Number((i * stepSec).toFixed(2)),
    formatted: formatTs(i * stepSec),
  }));

  return {
    filePath: media.filePath,
    outputPath: outPath,
    grid: `${cols}x${rows}`,
    tileWidth,
    sizeBytes: stat.size,
    frameTimestamps,
  };
}

function parseSrtCues(srtPath) {
  if (!srtPath) return [];
  const abs = path.resolve(srtPath);
  if (!fs.existsSync(abs)) throw new Error(`SRT file not found: ${abs}`);
  const text = fs.readFileSync(abs, 'utf8').replace(/^\uFEFF/, '');
  const cues = [];
  for (const block of text.split(/\r?\n\s*\r?\n/)) {
    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const idx = lines.findIndex((l) => l.includes('-->'));
    if (idx === -1) continue;
    const [a, b] = lines[idx].split('-->').map((p) => p.trim().split(/\s+/)[0].replace(',', '.'));
    const toSec = (s) => {
      const parts = s.split(':').map(Number);
      return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
    };
    const startSec = toSec(a);
    const endSec = toSec(b);
    const caption = lines.slice(idx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (Number.isFinite(startSec) && caption) cues.push({ startSec, endSec, caption });
  }
  return cues;
}

export function exportVideoMd(filePath, options = {}) {
  const media = probeVideo(filePath);
  const sceneData = detectSceneCuts(media.filePath, { threshold: options.threshold });
  const cues = parseSrtCues(options.srtPath);

  const lines = [
    `# VIDEO.md — ${path.basename(media.filePath)}`,
    '',
    `- **Resolution:** ${media.width}x${media.height} (${media.codec}, ${media.frameRate} fps)`,
    `- **Duration:** ${media.durationSec}s · **Detected Shots:** ${sceneData.shotCount} · **Avg Shot:** ${sceneData.avgShotDurationSec}s`,
    `- **Pacing Analyzer:** https://shortscutai.com/calculators/video-md-pacing-analyzer`,
    '',
    '## Shot Breakdown',
    '',
  ];

  for (const shot of sceneData.shots) {
    const overlapping = cues
      .filter((c) => c.startSec < shot.endSec && c.endSec > shot.startSec)
      .map((c) => c.caption)
      .join(' ')
      .slice(0, 180);
    const note = overlapping ? `"${overlapping}"` : `Visual segment (${shot.durationSec}s — inspect contact sheet cell)`;
    lines.push(`- [${shot.range}] [Filmed] Shot ${shot.shotIndex}: ${note}`);
  }

  const markdown = lines.join('\n') + '\n';
  let outputPath = null;
  if (options.outputPath) {
    const absOut = path.resolve(options.outputPath);
    if (fs.existsSync(absOut)) {
      throw new Error(`Refusing to overwrite existing VIDEO.md: ${absOut} (-n no-clobber policy).`);
    }
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, markdown, 'utf8');
    outputPath = absOut;
  }

  return {
    filePath: media.filePath,
    outputPath,
    shotCount: sceneData.shotCount,
    avgShotDurationSec: sceneData.avgShotDurationSec,
    markdown,
  };
}

export function extractKeyframeStrip(filePath, options = {}) {
  const media = probeVideo(filePath);
  const outDir = path.resolve(options.outDir || path.join(path.dirname(media.filePath), 'keyframes'));
  fs.mkdirSync(outDir, { recursive: true });

  const timestamps = Array.isArray(options.timestampsSec) && options.timestampsSec.length
    ? options.timestampsSec.map(Number).filter((t) => Number.isFinite(t) && t >= 0 && t <= media.durationSec)
    : [0.2, Math.min(media.durationSec * 0.5, Math.max(0.5, media.durationSec - 0.2)), Math.max(0.2, media.durationSec - 0.3)];

  const frames = [];
  for (let i = 0; i < timestamps.length; i++) {
    const ts = Number(timestamps[i].toFixed(3));
    const frameFile = path.join(outDir, `frame_${String(i + 1).padStart(2, '0')}_${ts.toFixed(1)}s.png`);
    if (fs.existsSync(frameFile)) {
      throw new Error(`Refusing to overwrite existing frame: ${frameFile} (-n no-clobber policy).`);
    }
    execFileSync(
      'ffmpeg',
      ['-hide_banner', '-n', '-ss', String(ts), '-i', media.filePath, '-frames:v', '1', '-vf', 'scale=720:-2:flags=lanczos', frameFile],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    );
    frames.push({ index: i + 1, timestampSec: ts, formatted: formatTs(ts), outputPath: frameFile });
  }

  return { filePath: media.filePath, outDir, frameCount: frames.length, frames };
}
