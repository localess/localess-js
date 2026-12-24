import { LocalessDocument } from '@localess/react/rsc';

import { client } from '@/lib/localess';

export const dynamic = 'force-dynamic';

export default async function Home() {
  return <LocalessDocument document={await client.getContentBySlug('home', { resolveLink: true })} />;
}
