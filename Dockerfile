# ── Build stage ──────────────────────────────────────────────────────────────
FROM node:22-slim AS builder
WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy source and build frontend
COPY . .
RUN npm run build

# ── Production stage ──────────────────────────────────────────────────────────
FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001

# Install production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev

# Copy built frontend and server source
COPY --from=builder /app/dist ./dist
COPY server ./server
COPY tsconfig*.json ./

# Ensure data dir exists for SQLite
RUN mkdir -p server/data

# Install tsx for running TypeScript server
RUN npm install -g tsx

EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD \
  wget -qO- http://localhost:3001/api/health || exit 1

CMD ["tsx", "server/index.ts"]
