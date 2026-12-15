import type { NextConfig } from "next";

// Public Storage objects of the Supabase project (derived from the env, with the known project as fallback).
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "https://uedbfjhktbzvddbsxumd.supabase.co";
  }
})();

const adminHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Cache-Control", value: "no-store" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const siteHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
];

const nextConfig: NextConfig = {
  images: {
    qualities: [75, 90],
    remotePatterns: [new URL(`${supabaseOrigin}/storage/v1/object/public/assets/**`)],
  },
  experimental: {
    // Image uploads (max 5 MB) go through a Server Action.
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [
      { source: "/:path*", headers: siteHeaders },
      // Later entries override earlier ones for the same key; the proxy replaces the CSP with the nonce-based one.
      { source: "/admin/:path*", headers: adminHeaders },
    ];
  },
};

export default nextConfig;
