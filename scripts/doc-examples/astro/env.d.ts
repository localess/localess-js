/// <reference types="astro/client" />

/** The variables the docs declare in `astro.config.mjs`. */
declare module 'astro:env/server' {
  export const LOCALESS_API_TOKEN: string;
  export const LOCALESS_PREVIEW: boolean;
}
