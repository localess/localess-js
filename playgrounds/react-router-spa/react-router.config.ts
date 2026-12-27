import type { Config } from "@react-router/dev/config";

export default {
  // SPA mode: `ssr: false` without `prerender`. The build renders the root route alone, into build/client/index.html, and the host
  // answers every path with that file: the browser renders the page.
  ssr: false,
} satisfies Config;
