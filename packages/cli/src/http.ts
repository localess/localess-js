import { verbose } from './verbose';

const REASONS: Record<string, string> = {
  ECONNREFUSED: 'connection refused',
  ECONNRESET: 'connection closed by the server',
  ENOTFOUND: 'host not found',
  EAI_AGAIN: 'host not found',
  ETIMEDOUT: 'timed out',
  UND_ERR_CONNECT_TIMEOUT: 'timed out',
  UND_ERR_HEADERS_TIMEOUT: 'timed out',
};

/** Why a `fetch` failed, in words with the system's code. Node hides it in `cause`, behind a bare "fetch failed". */
export function networkReason(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = error.cause as (Error & { code?: string }) | undefined;
  const code = cause?.code;
  const words = (code && REASONS[code]) || cause?.message || error.message;
  return code ? `${words} (${code})` : words;
}

/**
 * The only place the CLI opens a connection, so `--verbose` shows every one: a line before it, for a request that
 * hangs, and one with its outcome. Headers are never printed: they hold the token.
 * @param sends what the body holds, e.g. `2 keys`, for the first line
 */
export async function request(url: string, init: RequestInit = {}, sends?: string): Promise<Response> {
  const target = `${init.method ?? 'GET'} ${url}`;
  verbose(`→ ${target}${sends ? ` (${sends})` : ''}`);
  const start = performance.now();
  const took = () => `${Math.round(performance.now() - start)} ms`;
  try {
    const response = await fetch(url, init);
    verbose(`← ${response.status} ${target} (${took()})`);
    return response;
  } catch (error) {
    verbose(`✗ ${target} (${took()}): ${networkReason(error)}`);
    throw error;
  }
}
