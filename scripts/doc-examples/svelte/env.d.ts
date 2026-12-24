/// <reference types="@localess/svelte/vite/virtual-modules" />

/** The variables the docs declare in `src/env.ts`. */
declare module '$app/env/private' {
  export const LOCALESS_API_TOKEN: string;
}

declare module '$app/env/public' {
  export const LOCALESS_ORIGIN: string;
  export const LOCALESS_SPACE_ID: string;
  export const LOCALESS_PUBLIC_TOKEN: string;
  export const LOCALESS_PREVIEW: boolean;
}

/** Not installed here: the reader picks an adapter. */
declare module '@sveltejs/adapter-node' {
  export default function adapter(options?: object): import('@sveltejs/kit').Adapter;
}
