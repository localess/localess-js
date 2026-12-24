import { LocalessRichText, localessEditable, localessEditableField } from '@localess/react'
import type { LocalessSchemaProps } from '@localess/react'
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser'
import type { RichTextPage } from '#/shared/models/localess'
import { SiteRichText } from '#/shared/components/rich-text/site-rich-text'
import { VARIANTS } from '#/shared/components/rich-text/variants'

const PROSE = 'prose min-w-0 max-w-none dark:prose-invert **:data-override:outline-1 **:data-override:outline-teal-500/40'

/** Serves `rich-text-page`: a rich text and a markdown field, with the default elements and with every way to change them. */
export function RichTextPageLocaless({ data }: LocalessSchemaProps<RichTextPage>) {
  const markdown = parseMarkdownToRichText(data.markdown).doc
  return (
    <main {...localessEditable(data)} className="flex flex-col gap-12">
      {VARIANTS.map(({ name, title, ...options }) => (
        <section key={name}>
          <h2 data-e2e="variant" className="mb-4 text-2xl font-semibold">
            {title}
          </h2>
          <div className="grid gap-8 md:grid-cols-2">
            <div {...localessEditableField('richtext')} data-e2e={`${name}-richtext`} className={PROSE}>
              <LocalessRichText content={data.richtext} {...options} />
            </div>
            <div {...localessEditableField('markdown')} data-e2e={`${name}-markdown`} className={PROSE}>
              <LocalessRichText content={markdown} {...options} />
            </div>
          </div>
        </section>
      ))}
      <section>
        <h2 data-e2e="variant" className="mb-4 text-2xl font-semibold">
          This site&apos;s overrides
        </h2>
        <div className="grid gap-8 md:grid-cols-2">
          <div {...localessEditableField('richtext')} data-e2e="site-richtext" className={PROSE}>
            <SiteRichText content={data.richtext} />
          </div>
          <div {...localessEditableField('markdown')} data-e2e="site-markdown" className={PROSE}>
            <SiteRichText content={markdown} />
          </div>
        </div>
      </section>
    </main>
  )
}

export default RichTextPageLocaless
