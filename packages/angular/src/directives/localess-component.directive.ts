import {
  ComponentRef,
  DestroyRef,
  Directive,
  effect,
  inject,
  input,
  reflectComponentType,
  Type,
  untracked,
  ViewContainerRef,
} from '@angular/core';
import type { Assets, ContentData, Links, References } from '@localess/model';

import { LocalessMissingComponent } from '../components/missing-component.component';
import { LocalessComponentResolver } from '../services/component-resolver.service';

type PassedInputs = { links?: Links; references?: References; assets?: Assets; locale?: string };

// A component written before `locale` was passed may not declare it, and setInput throws on an unknown input.
function takesInput(componentType: Type<unknown>, name: string): boolean {
  return reflectComponentType(componentType)?.inputs.some(it => it.templateName === name) ?? false;
}

/**
 * Dynamically renders the component registered (via `withLocalessComponents()`) for the given
 * content's `_schema` key.
 *
 * Resolves the schema key through `LocalessComponentResolver` (supporting both eager and
 * lazy-loaded registry entries), then imperatively creates the matched component with
 * `ViewContainerRef.createComponent`. Recreates the component only when `_schema` changes;
 * otherwise reuses the existing instance and updates its `data`/`links`/`references`/`assets`/`locale`
 * inputs, so unrelated content edits don't tear down component state.
 *
 * A schema with no component renders the registered fallback: its component, or nothing when it is
 * `false`. Without a fallback it renders a message naming the schema (`<ll-missing-component>`), and
 * the resolver warns once per schema in the console.
 *
 * Renders directly at this directive's `ng-container` anchor — no wrapper element — so to
 * render a list, apply it inside an `@for` block rather than passing an array:
 *
 * @example
 * ```html
 * <ng-container [llComponent]="content.data" [links]="content.links" [references]="content.references" [assets]="content.assets" />
 *
 * @for (item of data().body; track item._id) {
 *   <ng-container [llComponent]="item" [links]="links()" [references]="references()" [assets]="assets()" [locale]="locale()" />
 * }
 * ```
 */
@Directive({
  selector: '[llComponent]',
})
export class LocalessComponentDirective {
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly resolver = inject(LocalessComponentResolver);
  private readonly destroyRef = inject(DestroyRef);

  readonly llComponent = input.required<ContentData | null | undefined>();
  readonly links = input<Links>();
  readonly references = input<References>();
  readonly assets = input<Assets>();
  /** The content's locale (`Content.locale`), set on components that declare a `locale` input, as `SchemaComponent` does. */
  readonly locale = input<string>();

  private componentRef: ComponentRef<unknown> | null = null;
  private missing = false;
  private currentSchema: string | null = null;
  private renderVersion = 0;
  private takesLocale = false;

  constructor() {
    effect(() => {
      const data = this.llComponent();
      const links = this.links();
      const references = this.references();
      const assets = this.assets();
      const locale = this.locale();
      untracked(() => this.render(data, { links, references, assets, locale }));
    });

    this.destroyRef.onDestroy(() => this.componentRef?.destroy());
  }

  private clear(): void {
    this.componentRef?.destroy();
    this.componentRef = null;
    this.currentSchema = null;
    this.missing = false;
    this.viewContainerRef.clear();
  }

  private async render(data: ContentData | null | undefined, inputs: PassedInputs): Promise<void> {
    const myVersion = ++this.renderVersion;

    if (!data) {
      this.clear();
      return;
    }

    const schema = data._schema;
    const componentType = await this.resolver.resolve(schema);

    if (myVersion !== this.renderVersion || this.destroyRef.destroyed) {
      return;
    }

    if (this.currentSchema !== schema) {
      this.clear();
      if (componentType) {
        this.componentRef = this.viewContainerRef.createComponent(componentType);
        this.takesLocale = takesInput(componentType, 'locale');
      } else if (componentType === null) {
        this.componentRef = this.viewContainerRef.createComponent(LocalessMissingComponent);
        this.missing = true;
      }
    }

    this.currentSchema = schema;
    if (this.missing) {
      this.componentRef?.setInput('data', data);
    } else {
      this.setInputs(data, inputs);
    }
  }

  /**
   * Sets the `data`/`links`/`references`/`assets` inputs every registered component declares
   * by extending `SchemaComponent`.
   */
  private setInputs(data: ContentData, { links, references, assets, locale }: PassedInputs): void {
    if (!this.componentRef) {
      return;
    }
    this.componentRef.setInput('data', data);
    this.componentRef.setInput('links', links);
    this.componentRef.setInput('references', references);
    this.componentRef.setInput('assets', assets);
    if (this.takesLocale) {
      this.componentRef.setInput('locale', locale);
    }
  }
}
