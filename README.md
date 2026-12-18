# video-contact-sheet-mcp

[![CI](https://github.com/rhinorescuejason-cpu/video-contact-sheet-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/rhinorescuejason-cpu/video-contact-sheet-mcp/actions/workflows/ci.yml)
[![GitHub stars](https://img.shields.io/github/stars/rhinorescuejason-cpu/video-contact-sheet-mcp?style=social)](https://github.com/rhinorescuejason-cpu/video-contact-sheet-mcp/stargazers)
[![Glama MCP Server](https://glama.ai/mcp/servers/rhinorescuejason-cpu/video-contact-sheet-mcp/badges/score.svg)](https://glama.ai/mcp/servers/rhinorescuejason-cpu/video-contact-sheet-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](package.json)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-rhinorescuejason-cpu-video-contact-sheet-mcp-3fb1e141/badge.svg)](https://www.tensorblock.co/mcp/servers/github-rhinorescuejason-cpu-video-contact-sheet-mcp-3fb1e141)

**Let Claude Code, Codex (GPT-6.3 Astra), and Cursor watch any local video in 1 low-token contact-sheet PNG + a structured `VIDEO.md` shot timeline—100% locally via FFmpeg with zero npm dependencies.**

<p align="center">
  <img src="assets/demo-preview.svg" width="840" alt="video-contact-sheet-mcp 3x3 contact sheet and VIDEO.md shot timeline" />
</p>

> Analyze any generated `VIDEO.md` visually in your browser (zero upload): [VIDEO.md Shot Pacing Analyzer](https://shortscutai.com/calculators/video-md-pacing-analyzer).

## MCP Server Setup (Claude Code / Codex / Cursor)

```bash
git clone https://github.com/rhinorescuejason-cpu/video-contact-sheet-mcp.git
claude mcp add video-contact-sheet -- node /path/to/video-contact-sheet-mcp/bin/video-contact-sheet-mcp.mjs --mcp
```

| MCP Tool | Purpose |
| :--- | :--- |
| `detect_scene_cuts` | Detect scene-change timestamps, shot count & average cut length via FFmpeg |
| `render_contact_sheet` | Render a single `3×3` or `4×4` keyframe PNG grid (`-n` no-clobber) — saves ~90% multimodal tokens |
| `export_video_md` | Export a `VIDEO.md` shot breakdown (optionally aligned with an `.srt` transcript) |
| `extract_keyframe_strip` | Extract crisp 720px keyframe PNGs at exact timestamps (`-n` no-clobber) |

## CLI Quick Start

```bash
cd video-contact-sheet-mcp
npm test
node ./bin/video-contact-sheet-mcp.mjs sheet my_short.mp4 --cols 3 --rows 3 --out sheet.png
node ./bin/video-contact-sheet-mcp.mjs video-md my_short.mp4 --srt captions.srt --out VIDEO.md
```

## Companion ShortsCutAI Open-Source Video Suite (MIT)

- [`video-qc-mcp`](https://github.com/rhinorescuejason-cpu/video-qc-mcp) (Glama A · Official MCP Registry) — Stream QC, `-14 LUFS` & `9:16` safe-zone proofs
- [`podcast-srt-mcp`](https://github.com/rhinorescuejason-cpu/podcast-srt-mcp) (Glama A · Official MCP Registry) — SRT/VTT cleaner, viral hooks & safe-zone `.ass`
- [`astra-video-guard`](https://github.com/rhinorescuejason-cpu/astra-video-guard) (Glama A · Official MCP Registry) — GPT-6.3 Astra 272K/512MB guard & A/V sync audit
- [`video-edl-nle-mcp`](https://github.com/rhinorescuejason-cpu/video-edl-nle-mcp) (Glama A · Official MCP Registry) — AI JSON EDL → DaVinci / Premiere / FCPXML
- **Full Open-Source Hub & 14 Free Local Creator Tools:** https://shortscutai.com/open-source

## Glama MCP Server Listing

[![video-contact-sheet-mcp MCP server](https://glama.ai/mcp/servers/rhinorescuejason-cpu/video-contact-sheet-mcp/badges/score.svg)](https://glama.ai/mcp/servers/rhinorescuejason-cpu/video-contact-sheet-mcp)

Official Glama listing & inspection details: https://glama.ai/mcp/servers/rhinorescuejason-cpu/video-contact-sheet-mcp

## Support

If `video-contact-sheet-mcp` saved you time or VLM tokens, please consider giving it a ⭐ on [GitHub](https://github.com/rhinorescuejason-cpu/video-contact-sheet-mcp) — it helps others discover the project!

## License

[MIT](LICENSE)
