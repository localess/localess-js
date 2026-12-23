import type { LocalessClientOptions } from './client.js';
import { localessTokenType } from './token.js';

/** The settings {@link logLocalessConfig} prints. A setting left out is shown with its default. */
export type LocalessConfigMessage = Pick<
  LocalessClientOptions,
  'origin' | 'spaceId' | 'version' | 'cacheTTL' | 'cache' | 'fetchInit' | 'debug'
> & {
  /** The package that was set up, such as `@localess/react`. */
  sdk: string;
  /**
   * The token's value: only its type is printed. Leave the property out in a package that sets up rendering alone: the client's rows,
   * `Token`, `Version` and `Cache`, are then left out.
   */
  token?: string;
  /** The token a server reads with, where a package takes one apart from `token`. Only its type is printed. */
  serverToken?: string;
  /** What to print for a token that is not set, `not set` by default: a build, for one, cannot see a token set at run time. */
  unsetToken?: string;
  /** Whether the Visual Editor sync script loads. */
  enableSync?: boolean;
  /**
   * Whether edits show as they are typed, where a package has an option for it apart from `enableSync`, which then
   * reloads the page after a save.
   */
  livePreview?: boolean;
  /** Whether the app runs in development, where a framework has its own way to tell. By default `NODE_ENV` tells. */
  development?: boolean;
  /**
   * The registered schema components. Leave the property out where only a client is created: the rows about rendering, `Components`,
   * `Fallback` and `Visual Editor`, are then left out, and the title says `client`.
   */
  components?: {
    /** How many were registered by hand. */
    registered: number;
    /** The folder components are read from, as the user wrote it. */
    dir?: string;
    /** How many component files {@link LocalessConfigMessage.components.dir} holds; `undefined` when it does not exist. */
    files?: number;
  };
  /** The fallback component's name or path, `false` when it is turned off, or `undefined` when none is set. */
  fallbackComponent?: string | false;
};

const PRINTED = Symbol.for('localess.config.printed');
const TOKEN_LABELS = {
  public: 'Public, published content only',
  preview: 'Preview, can read drafts',
  management: 'Management ⚠ for @localess/cli only',
};

/** A bundler replaces the whole expressions, and a browser has no `process`: without either, only the framework can tell. */
function isDevelopment(development: boolean | undefined): boolean {
  try {
    return development === undefined ? process.env.NODE_ENV === 'development' : development && process.env.NODE_ENV !== 'test';
  } catch {
    return development === true;
  }
}

/** Next.js renders in short-lived worker processes besides its server, each of which would print the configuration again. */
function isNextWorker(): boolean {
  try {
    return process.env.IS_NEXT_WORKER === 'true';
  } catch {
    return false;
  }
}

function tokenLabel(token: string | undefined, unset = 'not set'): string {
  if (!token) return unset;
  const type = localessTokenType(token);
  return type ? TOKEN_LABELS[type] : '⚠ not a Localess API token';
}

function toggleLabel(value: boolean | undefined): string {
  if (value === undefined) return 'disabled (default)';
  return value ? 'enabled' : 'disabled';
}

function visualEditorLabel(config: LocalessConfigMessage): string {
  if (config.livePreview) return 'enabled, edits show as they are typed';
  return toggleLabel(config.enableSync) + (config.enableSync && 'livePreview' in config ? ', the page reloads after a save' : '');
}

function durationLabel(seconds: number): string {
  const [amount, unit] = seconds > 0 && seconds % 60 === 0 ? [seconds / 60, 'minute'] : [seconds, 'second'];
  return `${amount} ${unit}${amount === 1 ? '' : 's'}`;
}

function cacheLabel({ cache, cacheTTL, fetchInit }: LocalessConfigMessage): string {
  if (fetchInit?.next !== undefined || fetchInit?.cache !== undefined) return 'left to `fetchInit`';
  if (cache) return 'your own `cache`';
  if (cacheTTL === false) return 'disabled';
  return cacheTTL === undefined ? '5 minutes (default)' : durationLabel(cacheTTL);
}

function componentsLabel({ registered, dir, files }: NonNullable<LocalessConfigMessage['components']>): string {
  if (dir !== undefined) {
    const byHand = registered > 0 ? `, ${registered} set by hand` : '';
    if (files === undefined) return `⚠ the folder ${dir} does not exist${byHand}`;
    if (files > 0 || registered > 0) return `${files} from ${dir}${byHand}`;
    return `⚠ none found in ${dir}: no block has a component to render it`;
  }
  return registered > 0 ? `${registered} registered` : '⚠ none registered: no block has a component to render it';
}

function fallbackLabel(fallback: string | false | undefined): string {
  if (fallback === undefined) return 'message naming the schema (default)';
  return fallback === false ? 'disabled: unknown blocks render nothing' : fallback;
}

type ConfigRow = [label: string, value: string];

function rowsIf(condition: boolean, row: ConfigRow): ConfigRow[] {
  return condition ? [row] : [];
}

function configRows(config: LocalessConfigMessage): ConfigRow[] {
  const fetches = 'token' in config;
  return [
    ['Origin', config.origin],
    ['Space', config.spaceId],
    ...rowsIf(fetches, ['Token', tokenLabel(config.token, config.unsetToken)]),
    ...rowsIf('serverToken' in config, ['Server token', tokenLabel(config.serverToken, config.unsetToken)]),
    ...rowsIf(fetches, ['Version', config.version ?? 'published (default)']),
    ...(config.components
      ? ([
          ['Components', componentsLabel(config.components)],
          ['Fallback', fallbackLabel(config.fallbackComponent)],
          ['Visual Editor', visualEditorLabel(config)],
        ] satisfies ConfigRow[])
      : []),
    ...rowsIf(fetches, ['Cache', cacheLabel(config)]),
    ['Debug', toggleLabel(config.debug)],
  ];
}

/**
 * Prints how the SDK is configured: each setting, whether it is on, off or at its default, and a `⚠` on a likely mistake.
 * A token's type is printed, never its value. Each framework package calls it once it is set up; the same text prints once
 * per process or page load.
 *
 * Without `log` it prints to the console, in development (`NODE_ENV` is `development`, or the package says so with
 * `development`) or with `debug: true` only, so visitors do not see it: as text on a server, as a collapsed group in a
 * browser.
 *
 * @param config the settings to print
 * @param log where to print instead, whatever `NODE_ENV` is: a build tool's logger
 *
 * @example
 * ```ts
 * logLocalessConfig({ sdk: '@localess/react', origin, spaceId, token, components: { registered: 12 }, enableSync: true });
 * ```
 */
export function logLocalessConfig(config: LocalessConfigMessage, log?: (message: string) => void): void {
  if (!log && (isNextWorker() || !(config.debug || isDevelopment(config.development)))) return;

  const title = `[Localess] ${config.sdk} ${__LOCALESS_VERSION__}${config.components ? '' : ' client'}`;
  const rows = configRows(config);
  const width = Math.max(...rows.map(([label]) => label.length)) + 3;
  const body = rows.map(([label, value]) => `  ${label.padEnd(width)}${value}`).join('\n');

  const store = globalThis as { [PRINTED]?: Set<string> };
  const printed = (store[PRINTED] ??= new Set());
  if (printed.has(title + body)) return;
  printed.add(title + body);

  if (log) {
    log(`${title}\n\n${body}\n`);
  } else if (typeof window === 'undefined') {
    console.log(`${title}\n\n${body}\n`);
  } else {
    console.groupCollapsed(`${title} configuration${body.includes('⚠') ? ' ⚠' : ''}`);
    console.log(body);
    console.groupEnd();
  }
}
