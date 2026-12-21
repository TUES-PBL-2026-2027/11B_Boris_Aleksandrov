import path from "node:path";
import { fileURLToPath } from "node:url";

// The landing page imports ../brand and ../locales, so the project root is the repo root.
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

export default {
  output: "standalone",
  poweredByHeader: false,
  turbopack: { root },
  outputFileTracingRoot: root,
  // In production nginx sends /api to the Java service; in dev we do it here.
  async rewrites() {
    return process.env.NODE_ENV === "development"
      ? [{ source: "/api/:path*", destination: "http://127.0.0.1:8080/api/:path*" }]
      : [];
  },
};
