import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { detectSceneCuts, exportVideoMd, extractKeyframeStrip, renderContactSheet } from '../src/sheet-engine.mjs';
import { handleJsonRpcMessage, TOOLS } from '../src/mcp-server.mjs';

const BIN = path.resolve(import.meta.dirname, '..', 'bin', 'video-contact-sheet-mcp.mjs');

test('MCP protocol initialize, tools/list, and stdio --mcp respond cleanly', () => {
  const init = handleJsonRpcMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.serverInfo.name, 'video-contact-sheet-mcp');
  const list = handleJsonRpcMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.equal(list.result.tools.length, 4);
  assert.deepEqual(list.result.tools.map((t) => t.name), TOOLS.map((t) => t.name));

  const payload = JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/list' }) + '\n';
  const res = spawnSync(process.execPath, [BIN, '--mcp'], { input: payload, encoding: 'utf8' });
  assert.equal(res.status, 0);
  assert.equal(JSON.parse(res.stdout.trim()).result.tools.length, 4);
});

test('real FFmpeg E2E: contact sheet PNG, scene cuts, VIDEO.md & keyframe strip', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vcs-mcp-test-'));
  const mp4 = path.join(tmp, 'sample.mp4');
  const sheetPng = path.join(tmp, 'sheet_3x3.png');
  const videoMd = path.join(tmp, 'VIDEO.md');
  const framesDir = path.join(tmp, 'frames');

  try {
    execFileSync(
      'ffmpeg',
      ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=24:duration=4', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', mp4],
      { stdio: 'ignore' }
    );

    const cuts = detectSceneCuts(mp4, { threshold: 0.3 });
    assert.ok(cuts.shotCount >= 1);

    const sheet = renderContactSheet(mp4, { outputPath: sheetPng, cols: 3, rows: 3, tileWidth: 240 });
    assert.equal(fs.existsSync(sheetPng), true);
    assert.ok(sheet.sizeBytes > 1000);
    assert.throws(() => renderContactSheet(mp4, { outputPath: sheetPng }), /Refusing to overwrite/);

    const md = exportVideoMd(mp4, { outputPath: videoMd });
    assert.equal(fs.existsSync(videoMd), true);
    assert.match(md.markdown, /# VIDEO\.md/);

    const strip = extractKeyframeStrip(mp4, { outDir: framesDir, timestampsSec: [0.5, 2.0] });
    assert.equal(strip.frameCount, 2);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
