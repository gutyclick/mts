import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Other sites cannot show ours inside a frame. Our own Meta frame is same-origin.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // API routes that return a page or a file set their own, stricter policy.
        source: "/((?!api/).*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/es/ayuda",
        destination: "/es/preguntas-frecuentes",
        permanent: true,
      },
      { source: "/en/help", destination: "/en/faq", permanent: true },
    ];
  },
};
export default nextConfig;
