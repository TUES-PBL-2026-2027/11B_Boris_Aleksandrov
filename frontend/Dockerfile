# Kitchen: has all the tools and cooks the website.
# It cooks once, on the builder's own processor: the server is plain JavaScript and every image is SVG.
# shortcut: sharp is only for that processor, install it per platform before adding resized photos.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
# The landing page imports ../brand and ../locales, so they sit next to frontend/.
WORKDIR /src/frontend
# Libraries first: Docker remembers this step, so changing our code does not download them again.
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
COPY brand/ /src/brand/
COPY locales/ /src/locales/
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# Plate: only the finished website. No tools, so it is small and safer.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0
# The tracing root is the repo root, so standalone nests the server under frontend/.
COPY --from=build /src/frontend/.next/standalone ./
COPY --from=build /src/frontend/.next/static ./frontend/.next/static
COPY --from=build /src/frontend/public ./frontend/public
# An ordinary user, not the all-powerful root.
USER node
CMD ["node","frontend/server.js"]
