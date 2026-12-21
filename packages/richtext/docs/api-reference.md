# Exports

## `@localess/richtext`

```typescript
// Rendering (docs/rendering.md)
export { renderRichTextToHtml }; // (input: LocalessRichTextInput, options?: LocalessRichTextHtmlOptions) => string
export { escapeHtml }; // (text) => string: escapes & < >
export { escapeAttr }; // (value) => string: escapes & " < >
export { sanitizeUrl }; // (url) => string: http(s), mailto, tel and relative URLs kept; others ''
export type { LocalessRichTextHtmlOptions }; // { renderers?: LocalessRichTextRenderers<string> }
export type { LocalessRichTextRenderers }; // <TOut> Record<type, LocalessRichTextRenderer<TOut> | undefined>
export type { LocalessRichTextRenderer }; // <TOut> (props: LocalessRichTextRendererProps<TOut>) => TOut
export type { LocalessRichTextRendererProps }; // <TOut> { type, attrs?, text?, marks?, content?, children, context, _key? }

// The model (docs/model.md)
export type { LocalessRichTextDocument }; // { type: 'doc'; content?: LocalessRichTextNode[] }
export type { LocalessRichTextNode }; // the node union
export type { LocalessRichTextMark }; // the mark union
export type { LocalessRichTextLinkAttrs }; // { href, target?, rel?, class? }
export type { LocalessRichTextElement }; // every node and mark type name, and 'doc'
export type { LocalessRichTextInput }; // document | node | node[] | ContentRichText | null | undefined
export type { LocalessRichTextNodeWithKey }; // a node with an optional _key
export type { ContentRichText }; // from @localess/model

// Building a renderer (docs/walkers.md)
export { normalizeInput }; // (input, { withKeys? }?) => LocalessRichTextNodeWithKey[]
export { buildMarkTree }; // (textNodes) => MarkTreeSegment[]
export { marksEqual }; // (a, b) => boolean
export { processAttrs }; // (type, attrs, { attrMap? }?) => Record<string, any>
export { sanitizeElement }; // <T>(element: T) => T: a link with its href checked
export { NODE_RENDER_MAP, MARK_RENDER_MAP }; // the default element of each type
export { resolveHeadingTag }; // (attrs) => 'h1' … 'h6'
export type { NormalizeInputOptions, ProcessAttrsOptions, RichTextRenderSpec };
export type { MarkTreeSegment, MarkTreeText, MarkTreeMark };

// Parsing types, also exported by the parser entry points (docs/parsing.md)
export { RichTextParseError }; // Error with .element
export type { RichTextParseOptions }; // { unsupported?: 'unwrap' | 'skip' | 'throw' }
export type { RichTextParseResult }; // { doc: LocalessRichTextDocument; unsupported: RichTextUnsupportedReport[] }
export type { RichTextUnsupportedPolicy }; // 'unwrap' | 'skip' | 'throw'
export type { RichTextUnsupportedReport }; // { element, action: 'unwrapped' | 'skipped', count }
```

## `@localess/richtext/html-parser`

```typescript
export { parseHtmlToRichText }; // (html: string | null | undefined, options?) => RichTextParseResult
export { RichTextParseError };
export type { RichTextParseOptions, RichTextParseResult, RichTextUnsupportedPolicy, RichTextUnsupportedReport };
```

## `@localess/richtext/markdown-parser`

```typescript
export { parseMarkdownToRichText }; // (markdown: string | null | undefined, options?) => RichTextParseResult
export { RichTextParseError };
export type { RichTextParseOptions, RichTextParseResult, RichTextUnsupportedPolicy, RichTextUnsupportedReport };
```

## `@localess/richtext/test-utils`

```typescript
export { richTextFixtures }; // RichTextFixture[]: the corpus every renderer must pass
export type { RichTextFixture }; // { title, input, expected, parity }
```
