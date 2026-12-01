# MedGrid — one container serves the React app and the API on $PORT.
# node:sqlite is built into Node 22.13+; Node 24 LTS is used here.

FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run validate && npm test && npm run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3001 \
    MEDGRID_DB=/app/data/medgrid.sqlite
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY server ./server
COPY shared ./shared
# The prediction engine reads its trained model at runtime.
COPY ml/artifacts/ridge_model.json ./ml/artifacts/ridge_model.json
COPY tsconfig.json ./
RUN mkdir -p /app/data && chown -R node:node /app/data
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD node -e "fetch('http://localhost:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["npx", "tsx", "server/index.ts"]
