FROM node:24-bookworm-slim AS dependencies
WORKDIR /app
ENV MONGOMS_DISABLE_POSTINSTALL=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM dependencies AS client-build
ARG REACT_APP_API_KEY
ARG REACT_APP_AUTH_DOMAIN
ARG REACT_APP_PROJECT_ID
ARG REACT_APP_APP_ID
ENV REACT_APP_API_KEY=$REACT_APP_API_KEY \
    REACT_APP_AUTH_DOMAIN=$REACT_APP_AUTH_DOMAIN \
    REACT_APP_PROJECT_ID=$REACT_APP_PROJECT_ID \
    REACT_APP_APP_ID=$REACT_APP_APP_ID
COPY public ./public
COPY src ./src
COPY tailwind.config.js postcss.config.js ./
RUN test -n "$REACT_APP_API_KEY" && test -n "$REACT_APP_AUTH_DOMAIN" && test -n "$REACT_APP_PROJECT_ID" && test -n "$REACT_APP_APP_ID"
RUN npm run build

FROM node:24-bookworm-slim AS api
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY --chown=node:node server ./server
USER node
EXPOSE 6000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s CMD node -e "fetch('http://127.0.0.1:6000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/main.js"]

FROM nginx:stable-alpine AS web
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=client-build /app/build /usr/share/nginx/html
ENV ML_UPSTREAM=http://host.docker.internal:5000
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s CMD wget -q -O /dev/null http://127.0.0.1/api/health || exit 1
