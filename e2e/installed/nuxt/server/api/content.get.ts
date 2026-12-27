import { useLocalessServerClient } from '#localess/server';

export default defineEventHandler(() => useLocalessServerClient().getContentBySlug('home', { resolveLink: true }));
