FROM node:24-alpine
WORKDIR /src/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY brand ../brand
COPY locales ../locales
COPY frontend ./
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run lint && npm run build
USER node
CMD ["node","node_modules/next/dist/bin/next","start","--hostname","0.0.0.0"]
