import {
  detectSceneCuts,
  exportVideoMd,
  extractKeyframeStrip,
  renderContactSheet,
} from './sheet-engine.mjs';

const HELP = `video-contact-sheet-mcp v0.1.0 — Local FFmpeg Contact Sheet & VIDEO.md MCP Server + CLI

USAGE
  video-contact-sheet-mcp --mcp
  video-contact-sheet-mcp cuts     <video> [--threshold 0.3] [--json]
  video-contact-sheet-mcp sheet    <video> [--out contact.png] [--cols 3] [--rows 3] [--tile-width 360] [--json]
  video-contact-sheet-mcp video-md <video> [--srt captions.srt] [--out VIDEO.md] [--json]
  video-contact-sheet-mcp frames   <video> [--out-dir ./keyframes] [--at 0.5,2.0,4.5] [--json]
`;

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t.startsWith('--')) {
      const k = t.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) flags[k] = true;
      else { flags[k] = next; i++; }
    } else {
      positionals.push(t);
    }
  }
  return { positionals, flags };
}

export async function runCli(argv) {
  if (!argv.length || argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP);
    return;
  }
  const { positionals, flags } = parseArgs(argv);
  const [cmd, target] = positionals;
  const asJson = Boolean(flags.json);

  if (cmd === 'cuts') {
    const res = detectSceneCuts(target, { threshold: flags.threshold ? Number(flags.threshold) : 0.3 });
    console.log(asJson ? JSON.stringify(res, null, 2) : `Detected ${res.shotCount} shot(s) (avg ${res.avgShotDurationSec}s)`);
    return;
  }
  if (cmd === 'sheet') {
    const res = renderContactSheet(target, {
      outputPath: flags.out,
      cols: flags.cols ? Number(flags.cols) : 3,
      rows: flags.rows ? Number(flags.rows) : 3,
      tileWidth: flags['tile-width'] ? Number(flags['tile-width']) : 360,
    });
    console.log(asJson ? JSON.stringify(res, null, 2) : `Rendered ${res.grid} contact sheet -> ${res.outputPath}`);
    return;
  }
  if (cmd === 'video-md') {
    const res = exportVideoMd(target, { srtPath: flags.srt, outputPath: flags.out });
    console.log(asJson ? JSON.stringify(res, null, 2) : res.markdown);
    return;
  }
  if (cmd === 'frames') {
    const ts = flags.at ? String(flags.at).split(',').map(Number) : undefined;
    const res = extractKeyframeStrip(target, { outDir: flags['out-dir'], timestampsSec: ts });
    console.log(asJson ? JSON.stringify(res, null, 2) : `Extracted ${res.frameCount} frame(s) into ${res.outDir}`);
    return;
  }
  throw new Error(`Unknown command "${cmd}". Run --help for usage.`);
}
