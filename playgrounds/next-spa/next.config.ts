import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The build writes one page, out/index.html, and the host answers every path it has no file for with it: the browser renders the page.
  // `next dev` keeps its server, since with `output: 'export'` it refuses every path that is not listed in generateStaticParams().
  output: process.env.NODE_ENV === 'production' ? 'export' : undefined,
};

export default nextConfig;
