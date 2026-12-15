FROM node:22-alpine

LABEL io.modelcontextprotocol.server.name="io.github.rhinorescuejason-cpu/video-contact-sheet-mcp"
LABEL org.opencontainers.image.source="https://github.com/rhinorescuejason-cpu/video-contact-sheet-mcp"
LABEL org.opencontainers.image.description="Zero-dependency local FFmpeg MCP Server & CLI for scene-cut detection, 3x3/4x4 keyframe contact-sheet PNGs, and VIDEO.md timelines"
LABEL org.opencontainers.image.licenses="MIT"

RUN apk add --no-cache ffmpeg

WORKDIR /app
COPY package.json ./
COPY bin ./bin
COPY src ./src

ENTRYPOINT ["node", "/app/bin/video-contact-sheet-mcp.mjs", "--mcp"]
