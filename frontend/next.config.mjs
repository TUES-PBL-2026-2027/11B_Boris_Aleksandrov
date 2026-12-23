import path from "node:path";
import { fileURLToPath } from "node:url";

// The landing page imports ../brand and ../locales, so the project root is the repo root.
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

export default {
  output: "standalone",
  poweredByHeader: false,
  turbopack: { root },
  outputFileTracingRoot: root,
  // In Docker nginx sends /api to the Java service. In dev, and on Vercel (API_URL, set by scripts/live.command), we do it here.
  async rewrites() {
    const api = process.env.API_URL ?? (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8080" : "");
    return api ? [{ source: "/api/:path*", destination: `${api}/api/:path*` }] : [];
  },
};
