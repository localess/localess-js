import { schemaTypeName } from '@localess/vue';

import type { ComponentCollision } from './registry';
import { componentFileNameOf, resolveComponentRegistry } from './registry';

/** One discovered `.vue` file, or `components` entry, and the schema name it serves. */
export interface DevtoolsComponent {
  /** The file, or the `components` entry's path as configured. */
  file: string;
  /** The file name without `.vue` and Nuxt's mode suffixes, or the `components` key. */
  key: string;
  /** The schema type name it serves: every `_schema` spelling with this name finds it. */
  resolvesAs: string;
  /** `true` when this entry came from the `components` map. */
  override?: boolean;
  /** `true` when it is not registered: another component took its name, or it is a server component. */
  ignored?: boolean;
}

/** Everything the panel renders. Deliberately contains no token values. */
export interface DevtoolsPayload {
  origin: string;
  spaceId: string;
  /** Whether a public token is configured — never the value. */
  hasPublicToken: boolean;
  /** Whether a secret server token is configured — never the value. */
  hasServerToken: boolean;
  /** The resolved folder, or `undefined` when `componentsDir` is not set. */
  componentsDir?: string;
  components: DevtoolsComponent[];
  /** Components left out because another took their key; an override replacing a file is not one. */
  collisions: ComponentCollision[];
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Builds the payload the panel renders from the module's resolved options and
 * the files discovered under `componentsDir`.
 *
 * `resolvesAs` is the whole point of the component table: it is the schema type
 * name a content `_schema` must have, so a mismatch between a file name and a
 * schema name is visible instead of showing up as a "No component for
 * schema" message at render time.
 */
export function buildDevtoolsPayload(options: {
  origin: string;
  spaceId: string;
  token?: string;
  serverToken?: string;
  componentsDir?: string;
  files: string[];
  overrides: Record<string, string>;
}): DevtoolsPayload {
  const resolved = resolveComponentRegistry(
    options.files,
    Object.entries(options.overrides).map(([key, importPath]) => ({ key, importPath }))
  );
  const registered = new Set(resolved.components.map(component => component.source));

  const discovered: DevtoolsComponent[] = options.files.map(file => {
    const key = componentFileNameOf(file);
    return { file, key, resolvesAs: schemaTypeName(key), ignored: !registered.has(file) };
  });

  const overrides: DevtoolsComponent[] = Object.entries(options.overrides).map(([key, path]) => ({
    file: path,
    key,
    resolvesAs: schemaTypeName(key),
    override: true,
    ignored: !registered.has(`components.${key}`),
  }));

  return {
    origin: options.origin,
    spaceId: options.spaceId,
    hasPublicToken: Boolean(options.token),
    hasServerToken: Boolean(options.serverToken),
    componentsDir: options.componentsDir,
    components: [...discovered, ...overrides],
    collisions: resolved.collisions,
  };
}

/**
 * Renders the panel as a standalone HTML document.
 *
 * Self-contained — no scripts, no external assets — so it is safe to serve from
 * a dev-only route and cheap to render on every request, which keeps it in sync
 * with the component directory as files are added or removed.
 */
export function renderDevtoolsPage(payload: DevtoolsPayload): string {
  const tokenRow = (label: string, present: boolean, note: string) =>
    `<tr><th>${label}</th><td>${present ? '<span class="ok">configured</span>' : '<span class="off">not set</span>'} <span class="note">${escapeHtml(note)}</span></td></tr>`;

  const componentRows = payload.components.length
    ? payload.components
        .map(
          component =>
            `<tr>
              <td><code>${escapeHtml(component.key)}</code>${component.override ? ' <span class="tag">override</span>' : ''}${component.ignored ? ' <span class="tag">not registered</span>' : ''}</td>
              <td><code>${escapeHtml(component.resolvesAs)}</code></td>
              <td class="muted">${escapeHtml(component.file)}</td>
            </tr>`
        )
        .join('')
    : `<tr><td colspan="3" class="muted">${
        payload.componentsDir
          ? `No components found under <code>${escapeHtml(payload.componentsDir)}</code>.`
          : 'No components: set <code>componentsDir</code> or <code>components</code>.'
      }</td></tr>`;

  const collisionBlock = payload.collisions.length
    ? `<div class="warn"><strong>Naming collision.</strong> Two components resolve to one schema name, so only the first is registered:
        <ul>${payload.collisions.map(c => `<li><code>${escapeHtml(c.key)}</code>: <code>${escapeHtml(c.kept)}</code> is used, <code>${escapeHtml(c.ignored)}</code> is ignored</li>`).join('')}</ul>
      </div>`
    : '';

  const studioUrl = `${payload.origin.replace(/\/+$/, '')}/spaces/${encodeURIComponent(payload.spaceId)}`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Localess</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 13px/1.5 ui-sans-serif, system-ui, sans-serif; margin: 0; padding: 16px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; opacity: .6; margin: 24px 0 8px; }
  h2:first-of-type { margin-top: 0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid color-mix(in oklab, currentColor 12%, transparent); vertical-align: top; }
  th { width: 160px; font-weight: 600; opacity: .7; }
  thead th { width: auto; }
  code { font-family: ui-monospace, monospace; font-size: 12px; }
  .muted { opacity: .6; }
  .note { opacity: .55; }
  .ok { color: #16a34a; font-weight: 600; }
  .off { opacity: .6; }
  .tag { font-size: 11px; border: 1px solid currentColor; border-radius: 4px; padding: 0 4px; opacity: .6; }
  .warn { border: 1px solid #f59e0b; background: color-mix(in oklab, #f59e0b 12%, transparent); padding: 10px 12px; border-radius: 6px; margin: 12px 0; }
  .warn ul { margin: 6px 0 0; padding-left: 18px; }
  a { color: inherit; }
</style>
</head>
<body>
  <h2>Configuration</h2>
  <table>
    <tr><th>Origin</th><td><code>${escapeHtml(payload.origin)}</code></td></tr>
    <tr><th>Space</th><td><code>${escapeHtml(payload.spaceId)}</code> &middot; <a href="${escapeHtml(studioUrl)}" target="_blank" rel="noreferrer">open in Studio</a></td></tr>
    ${tokenRow('Public token', payload.hasPublicToken, 'reaches the browser; enables useLocaless()')}
    ${tokenRow('Server token', payload.hasServerToken, 'server only; enables useLocalessServerClient()')}
    <tr><th>Components dir</th><td>${payload.componentsDir ? `<code>${escapeHtml(payload.componentsDir)}</code>` : '<span class="off">not set</span>'}</td></tr>
  </table>

  <h2>Component registry</h2>
  ${collisionBlock}
  <p class="muted">A content block renders when its <code>_schema</code> has the schema name in the middle column: <code>hero-banner</code> and <code>HeroBanner</code> both have <code>HeroBanner</code>.</p>
  <table>
    <thead><tr><th>File name or key</th><th>Schema name</th><th>Source</th></tr></thead>
    <tbody>${componentRows}</tbody>
  </table>
</body>
</html>`;
}
