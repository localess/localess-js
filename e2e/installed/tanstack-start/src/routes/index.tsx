import { LocalessDocument } from '@localess/react';
import { createFileRoute } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

import { client } from '../localess.server';

const getHome = createServerFn({ method: 'GET' }).handler(() => client.getContentBySlug('home', { resolveLink: true }));

export const Route = createFileRoute('/')({ loader: () => getHome(), component: Home });

function Home() {
  return <LocalessDocument document={Route.useLoaderData()} />;
}
