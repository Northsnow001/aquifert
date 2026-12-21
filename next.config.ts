import type { NextConfig } from "next";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY;

// The Vercel project predates this app and may only define the legacy VITE_/SUPABASE_ names.
const env: Record<string, string> = {};
if (supabaseUrl) env.NEXT_PUBLIC_SUPABASE_URL = supabaseUrl;
if (supabaseAnonKey) env.NEXT_PUBLIC_SUPABASE_ANON_KEY = supabaseAnonKey;

const nextConfig: NextConfig = {
  env,
  serverExternalPackages: ["unpdf", "imapflow", "mailparser"],
  experimental: {
    // One supplier file can be 4 MB. The request also carries the form fields.
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  outputFileTracingIncludes: {
    "/admin/import/plugin": ["./wordpress/aquifert-export/**/*"],
  },
  redirects: async () => [
    { source: "/legal/terms-of-trading", destination: "/legal/terms", permanent: true },
    { source: "/legal/payments-and-refunds", destination: "/legal/payments", permanent: true },
    { source: "/hub/tools/analytics/home", destination: "/hub/dashboard", permanent: false },
    { source: "/hub/tools/analytics/calculator", destination: "/hub/freight-calculator", permanent: false },
    { source: "/hub/tools/analytics/board", destination: "/hub/tools/analytics/freight", permanent: false },
    { source: "/hub/tools/analytics/enquiries", destination: "/hub/tools/analytics/freight", permanent: false },
    { source: "/hub/tools/analytics/market", destination: "/hub/tools/analytics/tracker/TUR", permanent: false },
    { source: "/hub/tools/analytics/producers", destination: "/hub/tools/analytics/exporters", permanent: false },
    { source: "/hub/tools/analytics/reports", destination: "/hub/tools/analytics", permanent: false },
    { source: "/hub/tools/analytics/alerts", destination: "/hub/tools/analytics", permanent: false },
    { source: "/hub/tools/analytics/plans", destination: "/hub/plans/aq-analytics", permanent: false },
    { source: "/hub/tools/analytics/admin/argus", destination: "/admin/argus", permanent: false },
  ],
};

export default nextConfig;
