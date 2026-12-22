import type { LocalessReactRichTextComponentProps, LocalessReactRichTextComponents } from '@localess/react'
import { markClasses } from '../../utils/rich-text'

/** A component for every node and mark: `h1` has its own, and `heading` takes the other levels. */
export const everyElement: LocalessReactRichTextComponents = {
  paragraph: ({ children }) => (
    <p data-override="paragraph" className="leading-loose">
      {children}
    </p>
  ),
  h1: ({ children }) => (
    <h1 data-override="h1" className="text-center">
      {children}
    </h1>
  ),
  heading: ({ level, children }) => {
    const Tag = `h${level}` as const
    return (
      <Tag data-override="heading" className="text-teal-600">
        {children}
      </Tag>
    )
  },
  bulletList: ({ children }) => (
    <ul data-override="bulletList" className="marker:text-teal-600">
      {children}
    </ul>
  ),
  orderedList: ({ start, children }) => (
    <ol data-override="orderedList" start={start} className="list-[upper-roman]">
      {children}
    </ol>
  ),
  listItem: ({ children }) => (
    <li data-override="listItem" className="pl-2">
      {children}
    </li>
  ),
  codeBlock: ({ language, children }) => (
    <pre data-override="codeBlock" data-language={language}>
      <code>{children}</code>
    </pre>
  ),
  blockquote: ({ children }) => (
    <aside data-override="blockquote" className="border-l-4 border-teal-500 pl-4">
      {children}
    </aside>
  ),
  horizontalRule: () => (
    <div data-override="horizontalRule" role="separator" className="text-center">
      * * *
    </div>
  ),
  table: ({ children }) => (
    <table data-override="table" className="w-full text-left">
      {children}
    </table>
  ),
  tableRow: ({ children }) => (
    <tr data-override="tableRow" className="border-b border-teal-500">
      {children}
    </tr>
  ),
  tableHeader: ({ children, ...cell }) => (
    <th {...cell} data-override="tableHeader" scope="col" className="text-teal-600">
      {children}
    </th>
  ),
  tableCell: ({ children, ...cell }) => (
    <td {...cell} data-override="tableCell" className="py-1">
      {children}
    </td>
  ),
  image: ({ src, alt, title }) => <img data-override="image" src={src} alt={alt} title={title} loading="lazy" className="rounded" />,
  hardBreak: () => <br data-override="hardBreak" />,
  bold: ({ children }) => <b data-override="bold">{children}</b>,
  italic: ({ children }) => <i data-override="italic">{children}</i>,
  strike: ({ children }) => <del data-override="strike">{children}</del>,
  underline: ({ children }) => <ins data-override="underline">{children}</ins>,
  code: ({ children }) => <kbd data-override="code">{children}</kbd>,
  link: ({ children, ...link }) => (
    <a {...link} data-override="link" className="font-semibold">
      {children}
    </a>
  ),
}

/** Replaces `text`, which stands for its marks too: the components and attributes of `bold`, `link`… no longer apply. */
export function TextRun({ text, marks }: LocalessReactRichTextComponentProps['text']) {
  return (
    <span data-override="text" className={markClasses(marks)}>
      {text}
    </span>
  )
}
