import path from "node:path";
import { fileURLToPath } from "node:url";

// The landing page imports ../brand and ../locales, so the project root is the repo root.
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// House rules for the browser. They come with every page, like the sign on the door of a clinic.
const rules = [
  // Use only our own scripts, pictures and sounds. Next.js needs the small scripts inside the page.
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Nobody may show our page inside theirs and trick people into clicking.
  "frame-ancestors 'none'",
].join("; ");

const safetyHeaders = [
  { key: "Content-Security-Policy", value: rules },
  // Do not guess what a file is. Believe the label.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Tell other sites only our name, not which page the visitor was on.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // We never need these, so no script can ask for them.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config = {
  output: "standalone",
  poweredByHeader: false,
  turbopack: { root },
  outputFileTracingRoot: root,
  // Only for the finished website: the tools for developers need more freedom.
  async headers() {
    return process.env.NODE_ENV === "production" ? [{ source: "/:path*", headers: safetyHeaders }] : [];
  },
  // In Docker nginx sends /api to the Java service. In dev, and on Vercel (API_URL), we do it here.
  async rewrites() {
    const api = process.env.API_URL ?? (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8080" : "");
    return api ? [{ source: "/api/:path*", destination: `${api}/api/:path*` }] : [];
  },
};

export default config;
