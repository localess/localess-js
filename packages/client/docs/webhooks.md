# Webhooks: refresh a site after a publish

Localess calls a URL of yours when content or translations change. Use it to clear a cache, or to rebuild a static site. Without one, a
server-rendered site shows a publish once its caches expire ([caching.md](caching.md)), and a static site after its next build.

Create webhooks in Localess, in your space's Settings → Webhooks (only a Space Admin or an Admin can; before Localess 5.2.0, a developer or
an admin, in Developers → Webhooks): a URL, the events, optional request headers, and **Sign deliveries** when the receiver is your own
code.

| Your site                                               | Point the webhook at                                                                                           |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Static (SSG)                                            | your host's build or deploy hook, unsigned: the secret is in the hook's URL                                    |
| Next.js, cached with `fetchInit`                        | a route handler that calls `revalidateTag()`                                                                   |
| Rendered on a server, cached by the client (`cacheTTL`) | nothing: its cache is in each process and cannot be cleared. Lower `cacheTTL`, or pass a `cache` you can clear |
| Browser-only (SPA)                                      | nothing: a visitor who loads the page gets the new version, at most a minute late                              |

## Events

| Event                                          | Sent when                                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `content.published`, `content.unpublished`     | a document or folder is published or unpublished                                                             |
| `content.changed`                              | a draft is saved; a document or folder is renamed, moved or deleted                                          |
| `translation.published`, `translation.changed` | the translations are published; a stored translation changes, which visitors see only after the next publish |

A published site needs `content.published`, `content.unpublished` and `translation.published`. Add `content.changed` so that a deleted or
moved page is noticed too: it also comes with every saved draft, which is cheap for a cache but one more build for a static site. A site
that shows drafts needs all five.

The body is JSON:

```typescript
type LocalessWebhook = { spaceId: string; timestamp: string } & (
  | {
      event: 'content.published' | 'content.unpublished' | 'content.changed';
      data: { id: string; fullSlug: string; previousFullSlug?: string }; // previousFullSlug: after a rename or a move
    }
  | { event: 'translation.published' | 'translation.changed'; data: {} }
);
```

A folder sends **one** event with its own slug when it is published, unpublished, renamed or moved: it stands for every document under it.
Deleting a folder sends one event per deleted item. A page also shows other documents, through `references` and `links`, so refreshing
everything in the space is the safe choice; the slug alone leaves those pages old.

## Check the signature

Anyone can call your URL, so check that a call comes from Localess. A signed delivery follows
[Standard Webhooks](https://www.standardwebhooks.com): the `standardwebhooks` package verifies it, and so do these lines. The secret
(`whsec_…`) is shown once, when the webhook is saved.

```typescript
// localess-webhook.ts
import { createHmac, timingSafeEqual } from 'node:crypto';

/** Whether `body`, exactly as received, was signed by Localess with `secret` in the last 5 minutes. */
export function isLocalessWebhook(headers: Headers, body: string, secret: string): boolean {
  const key = Buffer.from(secret.replace('whsec_', ''), 'base64');
  if (key.length === 0) throw new Error('The webhook secret is empty');

  const timestamp = headers.get('webhook-timestamp');
  if (!(Math.abs(Date.now() / 1000 - Number(timestamp)) < 300)) return false; // an old request, replayed

  const signed = `${headers.get('webhook-id')}.${timestamp}.${body}`;
  const expected = Buffer.from('v1,' + createHmac('sha256', key).update(signed).digest('base64'));
  const received = Buffer.from(headers.get('webhook-signature') ?? '');
  return received.length === expected.length && timingSafeEqual(received, expected);
}
```

Read the body as text and check it before `JSON.parse()`: JSON written out again may differ from what was signed.

## Next.js: revalidate

```typescript
// app/api/revalidate/route.ts
import { localessCacheTags } from '@localess/client';
import { revalidateTag } from 'next/cache';
import { isLocalessWebhook } from '../../../localess-webhook';

export async function POST(request: Request) {
  const body = await request.text();
  if (!isLocalessWebhook(request.headers, body, process.env.LOCALESS_WEBHOOK_SECRET!)) {
    return new Response('Unauthorized', { status: 401 });
  }
  const spaceTag = localessCacheTags(process.env.LOCALESS_SPACE_ID!, { kind: 'links' })[1]; // everything in the space
  revalidateTag(spaceTag, { expire: 0 }); // Next.js 15 and earlier: revalidateTag(spaceTag)
  return Response.json({ revalidated: spaceTag });
}
```

## What to expect of a delivery

- **It is sent once.** Localess does not retry by itself when your endpoint fails or takes longer than 30 seconds, so keep an expiry as
  well, such as `revalidate: 3600`. The webhook's page in Localess lists each delivery with the answer it got.
- **Send Again** (Localess 5.3.0 and later), in a delivery on that page, sends its event once more, also one that succeeded: with the same
  `webhook-id`, and a new `webhook-timestamp` and signature, so the check above accepts it. A receiver that must not handle an event twice
  keeps the ids it has handled.
- **The URL** is `https`, on the standard port and a public host. A redirect is not followed: use the final address. A Localess started with
  `LOCALESS_WEBHOOK_ALLOW_INTERNAL=true`, for development only, also calls `http://localhost`.
- **With a CDN in front of Localess**, the CDN can still answer with the version before for a minute after the call, and your site would
  cache that. Set the token's Cache TTL to `0` ([caching.md](caching.md#what-browsers-and-cdns-cache)).
- **Headers:** `webhook-id`, `webhook-timestamp` (seconds), `webhook-signature` when signed, `X-Webhook-Event` with the event's name, and
  those you added.
