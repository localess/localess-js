import { LocalessRichText } from '@localess/react'
import type { LocalessReactRichTextAttributes, LocalessReactRichTextComponents } from '@localess/react'
import type { ComponentProps } from 'react'
import { headingId } from '../../utils/rich-text'
import { CodeBlock } from './code-block'
import { RichTextLink } from './rich-text-link'

/** What renders with a component of this app, instead of the default element. */
const components: LocalessReactRichTextComponents = {
  link: RichTextLink,
  codeBlock: CodeBlock,
}

/** What keeps the default element, with attributes added. */
const attributes: LocalessReactRichTextAttributes = {
  heading: ({ text }) => ({ id: headingId(text) }),
  h1: { className: 'text-teal-600 dark:text-teal-400' },
  blockquote: { className: 'border-teal-500' },
}

/** Rich text as this site shows it, from a rich text field or parsed markdown: one place for its overrides. */
export function SiteRichText({ content }: Pick<ComponentProps<typeof LocalessRichText>, 'content'>) {
  return <LocalessRichText content={content} components={components} attributes={attributes} />
}
