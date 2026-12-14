# MCP server of the 3D explorer (spec model3d/ai-connector). Built from
# leoiot-3d/ (build-context: ..), because it uses the explorer's room logic
# (design D2); Dockerfile.dockerignore keeps the context to the files it needs.

# Stage 1: type-check and bundle into one file
FROM node:22-alpine AS build
WORKDIR /app
COPY explorer/package.json explorer/
COPY explorer/src explorer/src
COPY mcp/package.json mcp/package-lock.json mcp/
WORKDIR /app/mcp
RUN npm ci
COPY mcp/tsconfig.json ./
COPY mcp/scripts scripts
COPY mcp/src src
RUN npm run build

# Stage 2: Node.js and the bundle only
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/mcp/dist/server.js ./server.js
USER node
EXPOSE 8095
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8095/3d/mcp/healthz || exit 1
CMD ["node", "server.js"]
