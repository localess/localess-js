# Exports

## `@localess/richtext`

```typescript
// Rendering (docs/rendering.md)
export { renderRichTextToHtml }; // (input: LocalessRichTextInput, options?: LocalessRichTextHtmlOptions) => string
export { escapeHtml }; // (text) => string: escapes & < >
export { escapeAttr }; // (value) => string: escapes & " < >
export { sanitizeUrl }; // (url) => string: http(s), mailto, tel and relative URLs kept; others ''
export type { LocalessRichTextHtmlOptions }; // { renderers?: LocalessRichTextRenderers<string>; attributes?: LocalessRichTextAttributes; assetLink?: LocalessRichTextAssetLink }
export type { LocalessRichTextAttributes }; // per type, attributes to add to its default element: an object, or a function of its props
export type { LocalessRichTextAttributeValues }; // Record<string, string | number | null | undefined>
export type { LocalessRichTextAssetLink }; // (asset: ContentAsset) => string: the `src` of an image that shows an asset
export type { LocalessRichTextRenderers }; // <TOut> Record<type, LocalessRichTextRenderer<TOut> | undefined>
export type { LocalessRichTextRenderer }; // <TOut> (props: LocalessRichTextRendererProps<TOut>) => TOut
export type { LocalessRichTextRendererProps }; // <TOut> { type, attrs?, text?, marks?, content?, children, context, _key? }

// The model (docs/model.md)
export type { LocalessRichTextDocument }; // { type: 'doc'; content?: LocalessRichTextNode[] }
export type { LocalessRichTextNode }; // the node union
export type { LocalessRichTextMark }; // the mark union
export type { LocalessRichTextLinkAttrs }; // { href, target?, rel?, class? }
export type { LocalessRichTextImageAttrs }; // { asset?, src?, alt?, title? }
export type { LocalessRichTextTableCellAttrs }; // { align?, colspan?, rowspan? }
export type { LocalessRichTextElement }; // every node and mark type name, and 'doc'
export type { LocalessRichTextInput }; // document | node | node[] | ContentRichText | null | undefined
export type { LocalessRichTextNodeWithKey }; // a node with an optional _key
export type { ContentRichText }; // from @localess/model

// Building a renderer (docs/walkers.md)
export { normalizeInput }; // (input, { withKeys?, assetLink? }?) => LocalessRichTextNodeWithKey[]
export { isInlineNode }; // (node) => boolean: text, image or hardBreak, which buildMarkTree takes
export { buildMarkTree }; // (inlineNodes) => MarkTreeSegment[]
export { marksEqual }; // (a, b) => boolean
export { processAttrs }; // (type, attrs, { attrMap? }?) => Record<string, any>
export { sanitizeElement }; // <T>(element: T) => T: a node or mark with its URLs checked, for a string renderer
export { resolveAttributes }; // (element, attributes, { attrMap? }?) => Record<string, any>[]: what the attributes option adds, to merge in order
export { mergeAttributes }; // (attrs, added, { attrMap? }?) => Record<string, any>: joins the class, replaces the rest
export { buildRichTextTree }; // (input, { components?, attributes?, assetLink? }?) => RichTextTreeNode[]: everything resolved, for a template to walk
export type { RichTextTreeOptions, RichTextTreeNode, RichTextTreeText, RichTextTreeElement, RichTextTreeComponent };
export { resolveOverride }; // (element, overrides) => { key, override } | undefined: a heading's level before `heading`
export { componentProps }; // (element, { attrMap? }?) => Record<string, any>: the flat props of a component renderer
export type { LocalessRichTextComponentProps }; // those props per type: LocalessRichTextComponentProps['link']
export { NODE_RENDER_MAP, MARK_RENDER_MAP }; // the default element of each type
export { resolveHeadingTag }; // (attrs) => 'h1' … 'h6'
export type { NormalizeInputOptions, ProcessAttrsOptions, RichTextRenderSpec };
export type { MarkTreeSegment, MarkTreeText, MarkTreeMark, MarkTreeNode };

// Parsing types, also exported by the parser entry points (docs/parsing.md)
export { RichTextParseError }; // Error with .element
export type { RichTextParseOptions }; // { target?: 'display' | 'field'; unsupported?: 'unwrap' | 'skip' | 'throw' }
export type { RichTextParseTarget }; // 'display' | 'field'
export type { RichTextParseResult }; // { doc: LocalessRichTextDocument; unsupported: RichTextUnsupportedReport[] }
export type { RichTextUnsupportedPolicy }; // 'unwrap' | 'skip' | 'throw'
export type { RichTextUnsupportedReport }; // { element, action: 'unwrapped' | 'skipped', count }
```

## `@localess/richtext/html-parser`

```typescript
export { parseHtmlToRichText }; // (html: string | null | undefined, options?) => RichTextParseResult
export { RichTextParseError };
export type { RichTextParseOptions, RichTextParseResult, RichTextParseTarget, RichTextUnsupportedPolicy, RichTextUnsupportedReport };
```

## `@localess/richtext/markdown-parser`

```typescript
export { parseMarkdownToRichText }; // (markdown: string | null | undefined, options?) => RichTextParseResult
export { RichTextParseError };
export type { RichTextParseOptions, RichTextParseResult, RichTextParseTarget, RichTextUnsupportedPolicy, RichTextUnsupportedReport };
```

## `@localess/richtext/test-utils`

```typescript
export { richTextFixtures }; // RichTextFixture[]: the corpus every renderer must pass
export { richTextAttributesFixtures }; // RichTextAttributesFixture[]: the corpus of the attributes option
export { richTextMarkdownFixtures, richTextMarkdownAttributesFixtures }; // the same for images, line breaks and tables
export { richTextAssetFixtures, richTextAssetLink }; // images that show an asset, and the `assetLink` to render them with
export type { RichTextAttributesFixture }; // { title, input, attributes, expected }
export type { RichTextFixture }; // { title, input, expected, parity }
```
