import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  outputFileTracingExcludes: { "*": ["./project/**", "./council/**", "./rivals/**", "./refs/**", "./rad/**", "./data/**", "./shots/**"] },
  // The search opens this file while it runs, so a host must take it along.
  outputFileTracingIncludes: { "/api/family/*": ["./content/word-table.bin"], "/proof": ["./content/word-table.bin"] },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    }];
  },
};
export default config;
