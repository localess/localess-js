import {
  ComponentRef,
  Directive,
  ElementRef,
  EmbeddedViewRef,
  HostAttributeToken,
  inject,
  Injectable,
  input,
  OnChanges,
  reflectComponentType,
  Renderer2,
  TemplateRef,
  Type,
  ViewContainerRef,
} from '@angular/core';

import type { RichTextComponentNode, RichTextNode } from '../models/rich-text';

type NodeContext = { $implicit: RichTextNode };

/**
 * The templates of one `ll-rich-text`: one per tag, and `#text`, `#component` and `#unknown`, which renders the
 * children of an element whose tag has no template: one a newer `@localess/richtext` may add. Internal.
 */
@Injectable()
export class RichTextTemplates extends Map<string, TemplateRef<NodeContext>> {
  private readonly missing = new Set<string>();

  of(node: RichTextNode): TemplateRef<NodeContext> {
    const name = node.kind === 'element' ? node.tag : `#${node.kind}`;
    const template = this.get(name);
    if (template) return template;
    if (!this.missing.has(name)) {
      this.missing.add(name);
      console.warn(`[Localess] ll-rich-text cannot render <${name}>, only its content. Update @localess/angular.`);
    }
    return this.get('#unknown')!;
  }
}

/** Registers its `ng-template` under the name it is given. Internal. */
@Directive({ selector: 'ng-template[llRichTextTemplate]' })
export class RichTextTemplateDirective {
  constructor() {
    inject(RichTextTemplates).set(inject(new HostAttributeToken('llRichTextTemplate')), inject(TemplateRef));
  }
}

/**
 * Renders nodes at its anchor, each with the template of its tag. A view is kept as long as its place in the
 * list keeps its template, so components keep their state through live edits. One container for a whole list,
 * where `@for` with `@switch` leaves a comment in the DOM for every tag of every node. Internal.
 */
@Directive({ selector: '[llRichTextNodes]' })
export class RichTextNodesDirective implements OnChanges {
  private readonly container = inject(ViewContainerRef);
  private readonly templates = inject(RichTextTemplates);
  private readonly views: Array<{ template: TemplateRef<NodeContext>; view: EmbeddedViewRef<NodeContext> }> = [];

  readonly llRichTextNodes = input.required<RichTextNode[]>();

  ngOnChanges(): void {
    const nodes = this.llRichTextNodes();
    while (this.views.length > nodes.length) {
      this.views.pop();
      this.container.remove(this.views.length);
    }
    nodes.forEach((node, index) => {
      const template = this.templates.of(node);
      const current = this.views[index];
      if (current?.template === template) {
        current.view.context.$implicit = node;
        return;
      }
      if (current) this.container.remove(index);
      this.views[index] = { template, view: this.container.createEmbeddedView(template, { $implicit: node }, { index }) };
    });
  }
}

/**
 * Creates the component of a node at its anchor and sets the inputs it declares, since setting another throws.
 * The children are an input holding a template, not projected nodes: with hydration, Angular throws on the server
 * (NG0503) for a component created with `projectableNodes`. Internal.
 */
@Directive({ selector: '[llRichTextComponent]' })
export class RichTextComponentDirective implements OnChanges {
  private readonly container = inject(ViewContainerRef);
  private component?: Type<unknown>;
  private ref?: ComponentRef<unknown>;
  private declared: string[] = [];
  private set = new Set<string>();

  readonly llRichTextComponent = input.required<RichTextComponentNode>();
  readonly llRichTextChildren = input.required<TemplateRef<unknown>>();

  ngOnChanges(): void {
    const { component, props } = this.llRichTextComponent();
    if (this.component !== component) {
      this.container.clear();
      this.ref = this.container.createComponent(component);
      this.component = component;
      this.declared = reflectComponentType(component)?.inputs.map(it => it.templateName) ?? [];
      this.set = new Set();
    }
    const values: Record<string, unknown> = { ...props, children: this.llRichTextChildren() };
    for (const name of this.declared) {
      if (!(name in values) && !this.set.has(name)) continue;
      this.ref!.setInput(name, values[name]);
      this.set.add(name);
    }
  }
}

/** Sets a map of attributes on its element, since a template cannot bind names it does not know. Internal. */
@Directive({ selector: '[llRichTextAttributes]' })
export class RichTextAttributesDirective implements OnChanges {
  private readonly element: Element = inject(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private current: Record<string, unknown> = {};

  readonly llRichTextAttributes = input.required<Record<string, unknown>>();

  ngOnChanges(): void {
    const next = this.llRichTextAttributes();
    for (const name of Object.keys(this.current)) {
      if (!(name in next)) this.renderer.removeAttribute(this.element, name);
    }
    for (const [name, value] of Object.entries(next)) {
      if (this.current[name] !== value) this.renderer.setAttribute(this.element, name, String(value));
    }
    this.current = next;
  }
}
