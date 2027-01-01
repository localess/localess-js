import type { APIRequestContext, APIResponse } from '@playwright/test';

import type { FixtureAsset } from './mock-server/types.mts';

/** The platform's image: its newest `dev` build, or another one, such as a release, in `LOCALESS_IMAGE`. */
export const IMAGE = process.env['LOCALESS_IMAGE'] ?? 'ghcr.io/localess/localess:dev';

/** Not on `127.0.0.1`, where the sites are: the editor shows sites of other origins only. */
const originAt = (port: number) => `http://localhost:${port}`;

/** The administrator the server creates, who must replace `firstPassword` at the first sign-in. Made up, as the server is thrown away. */
const ADMIN = { email: 'admin@e2e.localess.test', firstPassword: 'e2e-admin-first-password', password: 'e2e-admin-password' };

/** The platform's test-only template with one field of every kind, which the mock's `fixtures/fields.mts` copies. */
const TEMPLATE = 'contents_fields';

/** The App API refuses a change without this header, its guard against cross-site requests. */
const HEADERS = { 'X-Requested-With': 'XMLHttpRequest' };

/** A Localess to start: the server and its database in one container, removed with its data once stopped. */
export function localessServer(image: string, container: string, port: number) {
  const origin = originAt(port);
  const command = [
    `docker run --rm --name ${container} -p 127.0.0.1:${port}:3000`,
    `-e LOCALESS_PUBLIC_URL=${origin}`,
    `-e LOCALESS_ADMIN_EMAIL=${ADMIN.email}`,
    `-e LOCALESS_ADMIN_PASSWORD=${ADMIN.firstPassword}`,
    '-e LOCALESS_LOGIN_RATE_LIMIT=10000',
    '-e LOCALESS_TEST_TEMPLATES=true',
    image,
  ].join(' ');
  return { image, container, origin, command };
}
export type LocalessServer = ReturnType<typeof localessServer>;

/** The Localess the tests start, of {@link IMAGE}. */
export const LOCALESS = localessServer(IMAGE, 'localess-e2e', 4700);

export const { container: CONTAINER, origin: ORIGIN, command: RUN_COMMAND } = LOCALESS;

/** A document or folder of a space, as `GET /links` lists it. */
export type Item = { id: string; kind: 'document' | 'folder'; name: string; fullSlug: string };

/** A space with the template's documents published, and its tokens. */
export type Space = { id: string; publicToken: string; previewToken: string; items: Item[] };

async function answered<T>(response: APIResponse): Promise<T> {
  const text = await response.text();
  if (!response.ok()) throw new Error(`${response.url().replace(/token=[^&]+/, 'token=***')}: ${response.status()} ${text}`);
  return (text ? JSON.parse(text) : undefined) as T;
}

/** A schema of a space, as the App API answers it: `id` is not the name that code knows it by. */
export type SpaceSchema = { id: string; name: string; type: string; fields?: { name: string }[]; values?: { value: string }[] };

/** The App API, the one the editor uses, on a request context that keeps its session. */
export class AppApi {
  private readonly request: APIRequestContext;
  private readonly origin: string;

  constructor(request: APIRequestContext, origin: string = ORIGIN) {
    this.request = request;
    this.origin = origin;
  }

  private async post<T>(path: string, data?: object): Promise<T> {
    return answered<T>(await this.request.post(`${this.origin}/api${path}`, { headers: HEADERS, data }));
  }

  private async put(path: string, data: object): Promise<void> {
    await answered(await this.request.put(`${this.origin}/api${path}`, { headers: HEADERS, data }));
  }

  /** Signs in for the first time, which asks for a new password. */
  async activateAdmin(): Promise<void> {
    await this.post('/auth/login', { email: ADMIN.email, password: ADMIN.firstPassword });
    const data = { currentPassword: ADMIN.firstPassword, newPassword: ADMIN.password };
    await this.put('/app/me/password', data);
  }

  async signIn(): Promise<void> {
    await this.post('/auth/login', { email: ADMIN.email, password: ADMIN.password });
  }

  /**
   * The platform's version and when it was built, for the test output: its `dev` image changes without a change here. Asked of the
   * Management API, which names the version in 5.0.0 too, where no other answer does; 5.0.0 doesn't name the time.
   */
  async version(): Promise<string> {
    const headers = (await this.request.get(`${this.origin}/api/management/v1/spaces/none/schemas`)).headers();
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
      await this.request.get(`${this.origin}/api/cdn/v1/spaces/${id}/links?version=draft&token=${previewToken}`)
    );
    const items = Object.values(links);
    for (const item of items) {
      if (item.kind === 'document') await this.post(`/app/spaces/${id}/contents/${item.id}/publish`);
    }
    await this.post(`/app/spaces/${id}/translations/publish`);
    return { id, publicToken, previewToken, items };
  }

  /** Creates a space with nothing in it, served in English and German, and answers where it is and its tokens. */
  async createEmptySpace(name: string): Promise<{ origin: string; id: string; publicToken: string; managementToken: string }> {
    const { id } = await this.post<{ id: string }>('/app/spaces', { name });
    await this.post(`/app/spaces/${id}/locales`, { localeId: 'de' });
    const token = (type: string) => this.post<{ token: string }>(`/app/spaces/${id}/tokens`, { name: `Token ${type}`, type });
    return { origin: this.origin, id, publicToken: (await token('public')).token, managementToken: (await token('management')).token };
  }

  async schemas(spaceId: string): Promise<SpaceSchema[]> {
    return answered(await this.request.get(`${this.origin}/api/app/spaces/${spaceId}/schemas`));
  }

  /** Creates a schema as the Schemas page does, and saves `update`, its fields or values, to it. */
  async createSchema(spaceId: string, name: string, type: 'root' | 'node' | 'enum', update: object): Promise<void> {
    await this.post(`/app/spaces/${spaceId}/schemas`, { name, type });
    await this.updateSchema(spaceId, name, update);
  }

  async updateSchema(spaceId: string, name: string, update: object): Promise<void> {
    await this.put(`/app/spaces/${spaceId}/schemas/${await this.schemaId(spaceId, name)}`, update);
  }

  /** Deletes a schema, which Localess refuses while a document or a field uses it. */
  async deleteSchema(spaceId: string, name: string): Promise<void> {
    const id = await this.schemaId(spaceId, name);
    await answered(await this.request.delete(`${this.origin}/api/app/spaces/${spaceId}/schemas/${id}`, { headers: HEADERS }));
  }

  private async schemaId(spaceId: string, name: string): Promise<string> {
    const schema = (await this.schemas(spaceId)).find(it => it.name === name);
    if (!schema) throw new Error(`The space has no schema ${name}`);
    return schema.id;
  }

  /** Creates a document, and answers its id. */
  async createDocument(spaceId: string, schema: string, slug: string): Promise<string> {
    const document = { kind: 'document', name: slug, slug, schema, parentId: null };
    return (await this.post<{ id: string }>(`/app/spaces/${spaceId}/contents`, document)).id;
  }

  /** Saves a document and publishes it, as an editor does. */
  async publish(spaceId: string, documentId: string, data: object): Promise<void> {
    await this.put(`/app/spaces/${spaceId}/contents/${documentId}/data`, { data });
    await this.post(`/app/spaces/${spaceId}/contents/${documentId}/publish`);
  }

  /** What the website gets of a published document. */
  async published(space: { id: string; publicToken: string }, documentId: string, locale = 'en'): Promise<Record<string, unknown>> {
    const url = `${this.origin}/api/cdn/v1/spaces/${space.id}/contents/${documentId}?locale=${locale}&token=${space.publicToken}`;
    return (await answered<{ data: Record<string, unknown> }>(await this.request.get(url))).data;
  }

  /** Adds the site the space's Visual Editor shows. */
  async addEnvironment(space: Space, name: string, url: string): Promise<void> {
    await this.post(`/app/spaces/${space.id}/environments`, { name, url });
  }

  async uploadAsset(space: Space, { metadata, bytes }: FixtureAsset): Promise<string> {
    const file = { name: `${metadata.name}${metadata.extension}`, mimeType: metadata.type, buffer: Buffer.from(bytes) };
    const base = `${this.origin}/api/app/spaces/${space.id}/assets`;
    const { id } = await answered<{ id: string }>(
      await this.request.post(`${base}/files`, { headers: HEADERS, multipart: { parentId: '', file } })
    );
    await answered(await this.request.patch(`${base}/${id}`, { headers: HEADERS, data: { alt: metadata.alt } }));
    return id;
  }

  /** The draft of a document in the default locale, as the CDN serves it: what Save stored. */
  async draft<T>(space: Space, id: string): Promise<T> {
    const url = `${this.origin}/api/cdn/v1/spaces/${space.id}/contents/${id}?version=draft&token=${space.previewToken}`;
    return (await answered<{ data: T }>(await this.request.get(url))).data;
  }
}
