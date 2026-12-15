import readline from 'node:readline';
import {
  detectSceneCuts,
  exportVideoMd,
  extractKeyframeStrip,
  renderContactSheet,
} from './sheet-engine.mjs';

export const SERVER_INFO = {
  name: 'video-contact-sheet-mcp',
  version: '0.1.0',
};

export const TOOLS = [
  {
    name: 'detect_scene_cuts',
    description:
      'Detect scene-change cut timestamps in a local video via FFmpeg scene scoring, returning shot ranges, shot count, and average cut duration.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to local MP4/MOV/MKV video file.' },
        threshold: { type: 'number', description: 'FFmpeg scene change threshold 0.1-0.6 (default: 0.3).' },
        maxCuts: { type: 'number', description: 'Max cuts to return (default: 60).' },
      },
      required: ['filePath'],
    },
  },
  {
    name: 'render_contact_sheet',
    description:
      'Render a single low-token 3x3 or 4x4 tiled keyframe contact-sheet PNG from any local video (-n no-clobber) so coding agents can inspect the entire video in one image.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to local video file.' },
        outputPath: { type: 'string', description: 'Optional non-existing output PNG path.' },
        cols: { type: 'number', description: 'Grid columns 2-6 (default: 3).' },
        rows: { type: 'number', description: 'Grid rows 2-6 (default: 3).' },
        tileWidth: { type: 'number', description: 'Width of each cell in pixels (default: 360).' },
      },
      required: ['filePath'],
    },
  },
  {
    name: 'export_video_md',
    description:
      'Generate a structured VIDEO.md shot-by-shot timeline from any local video (optionally merging an .srt transcript into each detected shot) for AI agents and pacing analysis.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to local video file.' },
        srtPath: { type: 'string', description: 'Optional matching .srt transcript file to align lines into shots.' },
        outputPath: { type: 'string', description: 'Optional non-existing VIDEO.md output path.' },
        threshold: { type: 'number', description: 'Scene detection threshold (default: 0.3).' },
      },
      required: ['filePath'],
    },
  },
  {
    name: 'extract_keyframe_strip',
    description:
      'Extract crisp 720px-wide keyframe PNGs at specific timestamps (-n no-clobber) for fine-grained agent visual inspection.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to local video file.' },
        outDir: { type: 'string', description: 'Directory to write extracted PNG frames.' },
        timestampsSec: {
          type: 'array',
          items: { type: 'number' },
          description: 'Optional list of timestamps in seconds (defaults to start/middle/end).',
        },
      },
      required: ['filePath'],
    },
  },
];

export function callTool(name, args = {}) {
  switch (name) {
    case 'detect_scene_cuts':
      return detectSceneCuts(args.filePath, { threshold: args.threshold, maxCuts: args.maxCuts });
    case 'render_contact_sheet':
      return renderContactSheet(args.filePath, {
        outputPath: args.outputPath,
        cols: args.cols,
        rows: args.rows,
        tileWidth: args.tileWidth,
      });
    case 'export_video_md':
      return exportVideoMd(args.filePath, {
        srtPath: args.srtPath,
        outputPath: args.outputPath,
        threshold: args.threshold,
      });
    case 'extract_keyframe_strip':
      return extractKeyframeStrip(args.filePath, {
        outDir: args.outDir,
        timestampsSec: args.timestampsSec,
      });
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export function handleJsonRpcMessage(msg) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return { jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' } };
  }
  const isNotification = msg.id === undefined || msg.id === null;
  if (msg.method === 'notifications/initialized' || msg.method === 'notifications/cancelled') return null;

  if (msg.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id: msg.id,
      result: {
        protocolVersion: msg.params?.protocolVersion || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    };
  }
  if (msg.method === 'ping') return { jsonrpc: '2.0', id: msg.id, result: {} };
  if (msg.method === 'tools/list') return { jsonrpc: '2.0', id: msg.id, result: { tools: TOOLS } };
  if (msg.method === 'tools/call') {
    const toolName = msg.params?.name;
    const toolArgs = msg.params?.arguments || {};
    if (!toolName || !TOOLS.some((t) => t.name === toolName)) {
      return { jsonrpc: '2.0', id: msg.id, error: { code: -32602, message: `Unknown tool "${toolName}"` } };
    }
    try {
      const output = callTool(toolName, toolArgs);
      return {
        jsonrpc: '2.0',
        id: msg.id,
        result: { content: [{ type: 'text', text: JSON.stringify(output, null, 2) }], isError: false },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id: msg.id,
        result: { content: [{ type: 'text', text: `Error: ${err.message}` }], isError: true },
      };
    }
  }
  if (isNotification) return null;
  return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: `Method not found: ${msg.method}` } };
}

export function startMcpServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
      return;
    }
    const response = handleJsonRpcMessage(parsed);
    if (response) process.stdout.write(JSON.stringify(response) + '\n');
  });
}
