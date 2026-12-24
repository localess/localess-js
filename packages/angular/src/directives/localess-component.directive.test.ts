import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ContentData } from '@localess/model';
import { vi } from 'vitest';

import { SchemaComponent } from '../components/schema.component';
import { LOCALESS_COMPONENTS, LOCALESS_FALLBACK_COMPONENT } from '../localess.components';
import { LOCALESS_CONFIG } from '../localess.config';
import { LocalessAssetService } from '../services/asset.service';
import { LocalessComponentResolver } from '../services/component-resolver.service';
import { LocalessComponentDirective } from './localess-component.directive';

/** A generated-style block type: untyped `ContentData` has no `title`. */
interface TestBlock {
  _id: string;
  _schema: string;
  title?: string;
}

@Component({ selector: 'll-test-hero', template: 'hero: {{ data().title }}' })
class HeroComponent extends SchemaComponent<TestBlock> {}

@Component({ selector: 'll-test-teaser', template: 'teaser' })
class TeaserComponent extends SchemaComponent<TestBlock> {}

@Component({ selector: 'll-test-fallback', template: 'fallback: {{ data()._schema }}' })
class FallbackComponent extends SchemaComponent<TestBlock> {}

@Component({ selector: 'll-test-dated', template: 'dated: {{ data().title }} ({{ locale() }})' })
class DatedComponent extends SchemaComponent<TestBlock> {}

@Component({ selector: 'll-test-plain', template: 'plain: {{ data().title }}' })
class PlainComponent {
  data = input.required<TestBlock>();
  links = input<unknown>();
  references = input<unknown>();
  assets = input<unknown>();
}

@Component({
  standalone: true,
  imports: [LocalessComponentDirective],
  template: `<ng-container [llComponent]="data()" [locale]="locale()" />`,
})
class HostComponent {
  data = input<ContentData | null | undefined>();
  locale = input<string>();
}

/**
 * Waits for a macrotask tick, which only runs once the JS microtask queue has fully drained —
 * unlike `fixture.whenStable()`, this reliably flushes chained/nested promises (e.g. a lazy
 * loader awaited inside `LocalessComponentResolver.resolve()`) regardless of zone tracking.
 */
function flushAsync(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0));
}

describe('LocalessComponentDirective', () => {
  let fixture: ComponentFixture<HostComponent>;

  function setup(components: Record<string, unknown>, fallback?: unknown): void {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        LocalessComponentResolver,
        LocalessAssetService,
        { provide: LOCALESS_CONFIG, useValue: { origin: 'https://cms.example.com', spaceId: 'space-1' } },
        { provide: LOCALESS_COMPONENTS, useValue: components },
        ...(fallback !== undefined ? [{ provide: LOCALESS_FALLBACK_COMPONENT, useValue: fallback }] : []),
      ],
    });
    fixture = TestBed.createComponent(HostComponent);
  }

  it('renders the eagerly-registered component matching the data schema', async () => {
    setup({ hero: HeroComponent });
    fixture.componentRef.setInput('data', { _id: '1', _schema: 'hero', title: 'Hello' });
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('hero: Hello');
  });

  it('passes the locale to a component that declares it', async () => {
    setup({ dated: DatedComponent });
    fixture.componentRef.setInput('data', { _id: '1', _schema: 'dated', title: 'Hello' });
    fixture.componentRef.setInput('locale', 'de');
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('dated: Hello (de)');
  });

  it('renders a component that declares no locale input', async () => {
    setup({ plain: PlainComponent });
    fixture.componentRef.setInput('data', { _id: '1', _schema: 'plain', title: 'Hello' });
    fixture.componentRef.setInput('locale', 'de');
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('plain: Hello');
  });

  it('renders a lazy-loaded component after its loader resolves', async () => {
    setup({ teaser: () => Promise.resolve(TeaserComponent) });
    fixture.componentRef.setInput('data', { _id: '1', _schema: 'teaser' });
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('teaser');
  });

  it('updates the existing component instance instead of recreating it when the schema is unchanged', async () => {
    setup({ hero: HeroComponent });
    fixture.componentRef.setInput('data', { _id: '1', _schema: 'hero', title: 'First' });
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();
    const firstInstance = fixture.nativeElement.querySelector('ll-test-hero');

    fixture.componentRef.setInput('data', { _id: '1', _schema: 'hero', title: 'Second' });
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('hero: Second');
    expect(fixture.nativeElement.querySelector('ll-test-hero')).toBe(firstInstance);
  });

  it('recreates the component when the schema changes', async () => {
    setup({ hero: HeroComponent, teaser: TeaserComponent });
    fixture.componentRef.setInput('data', { _id: '1', _schema: 'hero', title: 'Hello' });
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();

    fixture.componentRef.setInput('data', { _id: '2', _schema: 'teaser' });
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('ll-test-hero')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('teaser');
  });

  it('renders the fallback component when the schema has no match', async () => {
    setup({ hero: HeroComponent }, FallbackComponent);
    fixture.componentRef.setInput('data', { _id: '1', _schema: 'unknown-schema' });
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('fallback: unknown-schema');
  });

  it('renders nothing for a schema with no match when the fallback is false, and renders again once it has one', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setup({ hero: HeroComponent }, false);
    const show = async (data: unknown) => {
      fixture.componentRef.setInput('data', data);
      fixture.detectChanges();
      await flushAsync();
      fixture.detectChanges();
    };

    await show({ _id: '1', _schema: 'hero', title: 'Hello' });
    await show({ _id: '1', _schema: 'unknown-schema' });
    expect(fixture.nativeElement.textContent.trim()).toBe('');
    expect(fixture.nativeElement.querySelector('ll-missing-component')).toBeNull();

    await show({ _id: '1', _schema: 'hero', title: 'Again' });
    expect(fixture.nativeElement.textContent).toContain('Again');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('names the missing component when the schema has no match and no fallback is registered', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setup({ hero: HeroComponent });
    fixture.componentRef.setInput('data', { _id: '1', _schema: 'teaser-card' });
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();

    const message = fixture.nativeElement.querySelector('ll-missing-component p');
    expect(message?.innerHTML).toBe('No component for schema <b>teaser-card</b>. Register a component for <b>teaser-card</b>.');
    expect(message?.dataset).toMatchObject({ llId: '1', llSchema: 'teaser-card' });

    fixture.componentRef.setInput('data', { _id: '2', _schema: 'teaser-card' });
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('ll-missing-component p')?.dataset['llId']).toBe('2');
    warn.mockRestore();
  });

  it('replaces the missing message once the schema has a component', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setup({ hero: HeroComponent });
    fixture.componentRef.setInput('data', { _id: '1', _schema: 'teaser-card' });
    fixture.detectChanges();
    await flushAsync();
    fixture.componentRef.setInput('data', { _id: '1', _schema: 'hero' });
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('ll-missing-component')).toBeNull();
    expect(fixture.nativeElement.querySelector('ll-test-hero')).not.toBeNull();
    warn.mockRestore();
  });

  it('renders nothing when data is not provided', async () => {
    setup({ hero: HeroComponent });
    fixture.detectChanges();
    await flushAsync();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent?.trim()).toBe('');
  });
});
