import type { APIRequestContext, APIResponse } from '@playwright/test';

import type { FixtureAsset } from '../mock-server/types.mts';

/** The platform's image: its newest `dev` build, or another one, such as a release, in `EDITOR_IMAGE`. */
export const IMAGE = process.env['EDITOR_IMAGE'] ?? 'ghcr.io/localess/localess:dev';

const PORT = 4700;

/** The Localess the tests start. Not on `127.0.0.1`, where the sites are: the editor shows sites of other origins only. */
export const ORIGIN = `http://localhost:${PORT}`;

/** The administrator the server creates, who must replace `firstPassword` at the first sign-in. Made up, as the server is thrown away. */
const ADMIN = { email: 'admin@e2e.localess.test', firstPassword: 'e2e-admin-first-password', password: 'e2e-admin-password' };

/** The platform's test-only template with one field of every kind, which the mock's `fixtures/fields.mts` copies. */
const TEMPLATE = 'contents_fields';

/** The App API refuses a change without this header, its guard against cross-site requests. */
const HEADERS = { 'X-Requested-With': 'XMLHttpRequest' };

/** The command that runs the image: the server and its database in one container, removed with its data once stopped. */
export const RUN_COMMAND = [
  `docker run --rm --name localess-e2e-editor -p 127.0.0.1:${PORT}:3000`,
  `-e LOCALESS_PUBLIC_URL=${ORIGIN}`,
  `-e LOCALESS_ADMIN_EMAIL=${ADMIN.email}`,
  `-e LOCALESS_ADMIN_PASSWORD=${ADMIN.firstPassword}`,
  '-e LOCALESS_LOGIN_RATE_LIMIT=10000',
  '-e LOCALESS_TEST_TEMPLATES=true',
  IMAGE,
].join(' ');

/** A document or folder of a space, as `GET /links` lists it. */
export type Item = { id: string; kind: 'document' | 'folder'; name: string; fullSlug: string };

/** A space with the template's documents published, and its tokens. */
export type Space = { id: string; publicToken: string; previewToken: string; items: Item[] };

async function answered<T>(response: APIResponse): Promise<T> {
  const text = await response.text();
  if (!response.ok()) throw new Error(`${response.url().replace(/token=[^&]+/, 'token=***')}: ${response.status()} ${text}`);
  return (text ? JSON.parse(text) : undefined) as T;
}

/** The App API, the one the editor uses, on a request context that keeps its session. */
export class AppApi {
  private readonly request: APIRequestContext;

  constructor(request: APIRequestContext) {
    this.request = request;
  }

  private async post<T>(path: string, data?: object): Promise<T> {
    return answered<T>(await this.request.post(`${ORIGIN}/api${path}`, { headers: HEADERS, data }));
  }

  /** Signs in for the first time, which asks for a new password. */
  async activateAdmin(): Promise<void> {
    await this.post('/auth/login', { email: ADMIN.email, password: ADMIN.firstPassword });
    const data = { currentPassword: ADMIN.firstPassword, newPassword: ADMIN.password };
    await answered(await this.request.put(`${ORIGIN}/api/app/me/password`, { headers: HEADERS, data }));
  }

  async signIn(): Promise<void> {
    await this.post('/auth/login', { email: ADMIN.email, password: ADMIN.password });
  }

  /**
   * The platform's version and when it was built, for the test output: its `dev` image changes without a change here. Asked of the
   * Management API, which names the version in 5.0.0 too, where no other answer does; 5.0.0 doesn't name the time.
   */
  async version(): Promise<string> {
    const headers = (await this.request.get(`${ORIGIN}/api/management/v1/spaces/none/schemas`)).headers();
    const built = headers['x-localess-build-time'];
    return `${headers['x-localess-version'] ?? 'of an unknown version'}${built ? `, built ${built}` : ''}`;
  }

  /** Creates a space from the template and publishes all of it, as the template leaves its documents unpublished. */
  async createSpace(name: string): Promise<Space> {
    const { id } = await this.post<{ id: string }>('/app/spaces', { name, template: TEMPLATE });
    const token = (type: string) => this.post<{ token: string }>(`/app/spaces/${id}/tokens`, { name: `Site ${type}`, type });
    const publicToken = (await token('public')).token;
    const previewToken = (await token('preview')).token;
    const links = await answered<Record<string, Item>>(
      await this.request.get(`${ORIGIN}/api/cdn/v1/spaces/${id}/links?version=draft&token=${previewToken}`)
    );
    const items = Object.values(links);
    for (const item of items) {
      if (item.kind === 'document') await this.post(`/app/spaces/${id}/contents/${item.id}/publish`);
    }
    await this.post(`/app/spaces/${id}/translations/publish`);
    return { id, publicToken, previewToken, items };
  }

  /** Adds the site the space's Visual Editor shows. */
  async addEnvironment(space: Space, name: string, url: string): Promise<void> {
    await this.post(`/app/spaces/${space.id}/environments`, { name, url });
  }

  async uploadAsset(space: Space, { metadata, bytes }: FixtureAsset): Promise<string> {
    const file = { name: `${metadata.name}${metadata.extension}`, mimeType: metadata.type, buffer: Buffer.from(bytes) };
    const base = `${ORIGIN}/api/app/spaces/${space.id}/assets`;
    const { id } = await answered<{ id: string }>(
      await this.request.post(`${base}/files`, { headers: HEADERS, multipart: { parentId: '', file } })
    );
    await answered(await this.request.patch(`${base}/${id}`, { headers: HEADERS, data: { alt: metadata.alt } }));
    return id;
  }

  /** The draft of a document in the default locale, as the CDN serves it: what Save stored. */
  async draft<T>(space: Space, id: string): Promise<T> {
    const url = `${ORIGIN}/api/cdn/v1/spaces/${space.id}/contents/${id}?version=draft&token=${space.previewToken}`;
    return (await answered<{ data: T }>(await this.request.get(url))).data;
  }
}
