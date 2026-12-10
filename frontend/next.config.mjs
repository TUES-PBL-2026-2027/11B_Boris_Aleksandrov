export default {
  output: "standalone",
  poweredByHeader: false,
  // The landing page is static HTML; the staff app lives at /staff.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/home.html" }] };
  },
};
