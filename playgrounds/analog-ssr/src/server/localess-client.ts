const preview = process.env['LOCALESS_PREVIEW'] === 'true';

/**
 * How to fetch from Localess. Only `app.config.server.ts` and the static playground's `vite.config.ts` import this file, so the
 * token never reaches the browser.
 */
export const LOCALESS_CLIENT_OPTIONS = {
  token: process.env['LOCALESS_API_TOKEN'] || 'prv_E2ePreviewToken00000000000000000000000', // The mock's. Drafts need a Preview token
  version: preview ? ('draft' as const) : undefined,
  cacheTTL: preview ? (false as const) : 300, // No cache in preview, so a reload shows what was just saved.
};
