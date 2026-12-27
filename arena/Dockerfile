FROM node:22.24.0-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages ./packages
RUN npm ci --ignore-scripts --workspace=@ptcg/common --workspace=@ptcg/sets
RUN npm run compile -w @ptcg/common && npm run compile -w @ptcg/sets
COPY arena/package.json arena/package-lock.json ./arena/
RUN npm ci --prefix arena --workspaces=false
COPY arena/build-tv.cjs ./arena/
COPY arena/tv ./arena/tv
COPY arena/public/stadium.css ./arena/public/stadium.css
COPY arena/public/gyms.html ./arena/public/gyms.html
COPY arena/public/scenes ./arena/public/scenes
COPY arena/public/badges ./arena/public/badges
COPY arena/attack-profiles.cjs arena/kanto.json ./arena/
COPY arena/native/species.json arena/native/kanto_locations.json ./arena/native/
RUN npm run build:tv --prefix arena

FROM node:22.24.0-bookworm-slim
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
WORKDIR /app
COPY --from=build /app/packages/common/package.json ./packages/common/package.json
COPY --from=build /app/packages/common/dist ./packages/common/dist
COPY --from=build /app/packages/sets/package.json ./packages/sets/package.json
COPY --from=build /app/packages/sets/dist ./packages/sets/dist
COPY --from=build /app/node_modules/@progress ./node_modules/@progress
RUN mkdir -p node_modules/@ptcg && ln -s ../../packages/common node_modules/@ptcg/common
COPY packages/play/src/assets/i18n/en.json ./packages/play/src/assets/i18n/en.json
COPY arena/package.json arena/package-lock.json ./arena/
RUN npm ci --prefix arena --omit=dev --workspaces=false && npm cache clean --force
COPY arena ./arena
COPY --from=build /app/arena/public/dist ./arena/public/dist
RUN mkdir -p arena/public/art arena/public/models && chown -R node:node arena/public/art arena/public/models
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node", "arena/server.cjs"]
