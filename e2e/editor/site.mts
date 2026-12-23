import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';

import { space as mockSpace } from '../mock-server/fixtures/space.mts';
import { type Playground, ROOT } from '../playgrounds.mts';
import { startStaticServer } from '../static-server.mts';
import { ORIGIN, type Space } from './localess.mts';

const MOCK_ORIGIN = 'http://127.0.0.1:4400';

/**
 * Copies the build of a browser-only playground to `dir`, for `space` instead of the mock's: a browser-only build holds its
 * origin, space and Public token as they were written, so they are replaced in its files. Throws when one is not there.
 */
function copyBuild({ name, spa }: Playground, space: Space, dir: string): void {
  if (!spa) throw new Error(`${name} is not a browser-only app`);
  cpSync(join(ROOT, 'playgrounds', name, spa.dir), dir, { recursive: true });
  const values: [string, string][] = [
    [MOCK_ORIGIN, ORIGIN],
    [mockSpace.publicToken, space.publicToken],
    [mockSpace.id, space.id],
  ];
  const missing = new Set(values.map(([mock]) => mock));
  for (const file of readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(path => /\.(js|html)$/.test(path))) {
    let text = readFileSync(join(dir, file), 'utf8');
    for (const [mock, real] of values) {
      if (!text.includes(mock)) continue;
      missing.delete(mock);
      text = text.replaceAll(mock, real);
    }
    writeFileSync(join(dir, file), text);
  }
  if (missing.size > 0) throw new Error(`The build of ${name} does not hold ${[...missing].join(', ')}`);
}

/** Serves a browser-only playground's build for `space`, from a copy in `dir`, on a free port. */
export async function startSite(playground: Playground, space: Space, dir: string): Promise<{ url: string; server: Server }> {
  copyBuild(playground, space, dir);
  const server = await startStaticServer(dir, 0, { fallback: playground.spa?.fallback });
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server };
}
