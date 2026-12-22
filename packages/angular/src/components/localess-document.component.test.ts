import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { LiveEdit } from '@localess/live-preview';
import type { Content, ContentData } from '@localess/model';
import { vi } from 'vitest';

import { LOCALESS_COMPONENTS } from '../localess.components';
import { LOCALESS_CONFIG } from '../localess.config';
import { LocalessClientService } from '../services/client.service';
import { LocalessComponentResolver } from '../services/component-resolver.service';
import { LocalessSyncService } from '../services/sync.service';
import { LocalessDocument } from './localess-document.component';
import { SchemaComponent } from './schema.component';

/** A generated-style block type: untyped `ContentData` has no `title`. */
interface TestBlock {
  _id: string;
  _schema: string;
  title?: string;
}

@Component({ selector: 'll-test-hero', template: 'hero: {{ data().title }} {{ locale() }}' })
class HeroComponent extends SchemaComponent<TestBlock> {}

@Component({
  selector: 'll-test-maps',
  template: `maps: {{ data().title }} {{ links()?.['x']?.slug }} {{ references()?.['x']?.slug }} {{ assets()?.['x']?.name }}`,
})
class MapsComponent extends SchemaComponent<TestBlock> {}

type EditCallback = (data: ContentData, event: LiveEdit) => void;

const maps = (name: string) => ({
  links: { x: { slug: `${name}-link` } },
  references: { x: { slug: `${name}-reference` } },
  assets: { x: { name: `${name}-asset` } },
});

@Component({
  standalone: true,
  imports: [LocalessDocument],
  template: `<ll-document [document]="document()" />`,
})
class HostComponent {
  document = input.required<Content>();
}

function flushAsync(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0));
}

describe('LocalessDocument', () => {
  let fixture: ComponentFixture<HostComponent>;
  let subscriptions: { documentId: string; callback: EditCallback; active: boolean }[];

  function setup(): void {
    subscriptions = [];
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        LocalessComponentResolver,
        LocalessClientService,
        { provide: LOCALESS_CONFIG, useValue: { origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' } },
        { provide: LOCALESS_COMPONENTS, useValue: { hero: HeroComponent, maps: MapsComponent } },
        {
          provide: LocalessSyncService,
          useValue: {
            onDocument: (documentId: string, callback: EditCallback) => {
              const subscription = { documentId, callback, active: true };
              subscriptions.push(subscription);
              return () => (subscription.active = false);
            },
          },
        },
      ],
    });
    fixture = TestBed.createComponent(HostComponent);
  }

  async function flush(): Promise<void> {
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();
  }

  it("renders the document's initial data", async () => {
    setup();
    fixture.componentRef.setInput('document', { id: 'doc-1', data: { _id: '1', _schema: 'hero', title: 'Hello' } });
    await flush();

    expect(fixture.nativeElement.textContent).toContain('hero: Hello');
  });

  it('passes document.locale to the component', async () => {
    setup();
    fixture.componentRef.setInput('document', { id: 'doc-1', locale: 'de', data: { _id: '1', _schema: 'hero', title: 'Hello' } });
    await flush();

    expect(fixture.nativeElement.textContent).toContain('hero: Hello de');
  });

  it('re-renders with the updated data when a Visual Editor sync change event fires', async () => {
    setup();
    fixture.componentRef.setInput('document', { id: 'doc-1', data: { _id: '1', _schema: 'hero', title: 'Hello' } });
    await flush();

    const updated: TestBlock = { _id: '1', _schema: 'hero', title: 'Updated live' };
    subscriptions[0].callback(updated, { data: updated });
    await flush();

    expect(fixture.nativeElement.textContent).toContain('hero: Updated live');
  });

  it('renders the links, references and assets sent with an edit, and keeps them for an edit without them', async () => {
    setup();
    const shown = () => fixture.nativeElement.textContent.trim();
    const send = async (title: string, rest: object = {}) => {
      const data: TestBlock = { _id: '1', _schema: 'maps', title };
      subscriptions[0].callback(data, { data, ...rest });
      await flush();
    };
    fixture.componentRef.setInput('document', { id: 'doc-1', data: { _id: '1', _schema: 'maps', title: 'Hello' }, ...maps('old') });
    await flush();
    expect(shown()).toBe('maps: Hello old-link old-reference old-asset');

    await send('First', maps('new'));
    expect(shown()).toBe('maps: First new-link new-reference new-asset');

    await send('Second');
    expect(shown()).toBe('maps: Second new-link new-reference new-asset');
    expect(subscriptions).toHaveLength(1);

    fixture.componentRef.setInput('document', { id: 'doc-2', data: { _id: '2', _schema: 'maps', title: 'Other' }, ...maps('other') });
    await flush();
    expect(shown()).toBe('maps: Other other-link other-reference other-asset');
  });

  // Filtering by documentId itself is covered in LocalessSyncService.onDocument's tests.
  it('subscribes to its own document, and follows a document change', async () => {
    setup();
    fixture.componentRef.setInput('document', { id: 'doc-1', data: { _id: '1', _schema: 'hero', title: 'Hello' } });
    await flush();
    fixture.componentRef.setInput('document', { id: 'doc-2', data: { _id: '2', _schema: 'hero', title: 'About' } });
    await flush();

    expect(subscriptions.map(it => [it.documentId, it.active])).toEqual([
      ['doc-1', false],
      ['doc-2', true],
    ]);
  });

  it('logs an error and renders nothing when the document has no data', async () => {
    setup();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    fixture.componentRef.setInput('document', { id: 'doc-1' });
    await flush();

    expect(consoleError).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('ll-test-hero')).toBeNull();

    consoleError.mockRestore();
  });
});
