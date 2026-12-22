/** An answer in JSON; an `undefined` body sends none. */
export type Reply = { status: number; body: unknown; headers?: Record<string, string> };

export function json(status: number, body: unknown, headers?: Record<string, string>): Reply {
  return headers ? { status, body, headers } : { status, body };
}

/** An error as the platform's APIs answer it: `{ details?, message, status }`, `status` being its code. */
export function apiError(status: number, code: string, message: string, details?: unknown, headers?: Record<string, string>): Reply {
  return json(status, details === undefined ? { message, status: code } : { details, message, status: code }, headers);
}

/** The shape of a Localess 5 API token, as the platform checks it before any lookup. Its checksum is not checked here. */
export const TOKEN_PATTERN = /^(pub|prv|mgt)_[A-Za-z0-9]{38}$/;

/** Ids in a request path: a UUID, or a Firestore id that imported content still uses. */
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
