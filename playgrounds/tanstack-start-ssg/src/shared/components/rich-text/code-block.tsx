import type { LocalessReactRichTextComponentProps } from '@localess/react'

/** A `codeBlock` with its language as a caption. A syntax highlighter would take `text`, the code as one string. */
export function CodeBlock({ language, children }: LocalessReactRichTextComponentProps['codeBlock']) {
  return (
    <figure>
      {language && <figcaption data-e2e="code-language">{language}</figcaption>}
      <pre>
        <code>{children}</code>
      </pre>
    </figure>
  )
}
