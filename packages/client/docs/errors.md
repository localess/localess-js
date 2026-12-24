# Errors, retries and cancellation

## The two errors

`getContentBySlug`, `getContentById`, `getLinks` and `getTranslations` reject when a request fails. None of them resolves to empty data, so
handle the rejection.

| Error                  | When                                                                                  | Properties                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `LocalessApiError`     | The API answered with a non-2xx status, or with a body that is not JSON               | `status`, `statusText`, `url` (token hidden), `body` (the parsed response, or the text received), `hint`, `attempts` |
| `LocalessNetworkError` | No answer: DNS, connection refused, TLS, timeout; or your `signal` cancelled the call | `origin`, `url` (token hidden), `hint`, `cause` (the underlying error), `attempts`, `aborted`                        |

```typescript
import { LocalessApiError, LocalessNetworkError } from '@localess/client';

try {
  return await client.getContentBySlug<Page>(slug, { locale });
} catch (error) {
  if (error instanceof LocalessApiError && error.status === 404) return notFound();
  if (error instanceof LocalessNetworkError && error.aborted) return;
  throw error;
}
```

Both are also printed before they are thrown, except a cancellation: to `console.error`, as a box with the cause and a hint. A document that
does not exist or is not published is an ordinary event on a public site, so it gets one line, in `console.warn`:

```
[Localess:Client] getContentBySlug: 404, This document has no published version (or does not exist). … https://cms.example.com/api/…?token=***
```

Any other `404` prints the box: it usually means that `origin` is not a Localess. What is printed has colours in a terminal only, and none
when `NO_COLOR` or `NEXT_RUNTIME` is set.

## Reading `hint`

`hint` says what probably went wrong and what to check, for the status received. It also folds in what the API sent (`message`, `code`,
`details`); `body` keeps the raw values.

| Status        | Usual cause                                                                                                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `401`         | The token is wrong or was deleted, or `spaceId` is not the space it belongs to. The hint ends with a link to the space's token settings                                                                                   |
| `403`         | The token may not make this request, such as `version: 'draft'` with a Public token: use a Preview token. The hint names the token types allowed and ends with a link to the space's token settings                       |
| `404`         | No document with that slug or id, or it has no published version and you read published content. For translations: they were never published. Also thrown without a request for a slug with an empty, `.` or `..` segment |
| `429`, `5xx`  | A server error, or a limit set by a proxy in front of Localess, which has none of its own; retried first (below). `503` with `Retry-After`: the space is being imported                                                   |
| 2xx, not JSON | `origin` points at something other than Localess, such as your own site or a proxy page; `body` holds what came back                                                                                                      |

## Retries and timeouts

On by default, so one dropped connection does not fail a build.

| Option                | Default                          | What it does                                                                    |
| --------------------- | -------------------------------- | ------------------------------------------------------------------------------- |
| `timeoutMs`           | `15000`                          | Time limit of each attempt, in milliseconds; `false` waits indefinitely         |
| `retry.attempts`      | `3`                              | Requests per call, the first included; `1` or `retry: false` turns retrying off |
| `retry.baseDelayMs`   | `300`                            | Base of the exponential backoff between attempts                                |
| `retry.maxDelayMs`    | `5000`                           | Longest wait between attempts, including one the server asks for                |
| `retry.retryStatuses` | `[408, 429, 500, 502, 503, 504]` | Statuses that are retried                                                       |

```typescript
localessClient({ ...options, timeoutMs: 5000, retry: { attempts: 5, maxDelayMs: 10_000 } });
```

- Retried: network failures, timeouts, a body that breaks off while it is read, and `retryStatuses`. Every other status, `401`, `403` and
  `404` among them, throws at once.
- The wait before each retry is random, up to the backoff for that attempt, so parallel build workers do not retry in step. A `Retry-After`
  header on the response replaces it, capped at `maxDelayMs`.
- Each attempt gets its own timeout: the worst case is about `attempts × timeoutMs` plus the waits, about 45 seconds with the defaults
  against an origin that never answers.
- `attempts` on either error says how many requests were made. The console box shows it when more than one was.

## Cancellation

Every fetching method takes a `signal`, combined with the client's own timeout:

```typescript
const controller = new AbortController();
const pending = client.getContentBySlug('home', { signal: controller.signal });
controller.abort();
```

A cancellation is your decision, so it is never retried: the call rejects at once, even during a wait between retries, with a
`LocalessNetworkError` whose `aborted` is `true`, and prints no box. An already-aborted signal sends no request. A timeout is a failure, not
a cancellation: it is retried.
