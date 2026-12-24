import type { LocalessReactRichTextComponentProps } from '@localess/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { leavesSite } from '../../utils/rich-text'
import { ContentLink } from '../content-link'

type RichTextLinkProps = LocalessReactRichTextComponentProps['link']

/** A link in a rich text: one to another site asks the visitor first, any other works as usual. */
export function RichTextLink(props: RichTextLinkProps) {
  return leavesSite(props.href) ? <LeaveSiteLink {...props} /> : <ContentLink data-e2e="site-link" {...props} />
}

/** Without JavaScript it is a plain link. */
function LeaveSiteLink({ children, ...link }: RichTextLinkProps) {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <a
        {...link}
        data-e2e="leave-link"
        className="text-teal-600 dark:text-teal-400"
        onClick={(event) => {
          event.preventDefault()
          setAsking(true)
        }}
      >
        {children}
      </a>
      {asking && createPortal(<LeaveSiteDialog href={link.href} onClose={() => setAsking(false)} />, document.body)}
    </>
  )
}

/** Rendered into `<body>`, since a link sits in a `<p>`, which can't hold a dialog. */
function LeaveSiteDialog({ href, onClose }: { href: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => dialog.current?.showModal(), [])
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      data-e2e="leave-dialog"
      aria-labelledby="leave-site"
      className="m-auto max-w-md rounded-lg bg-white p-6 text-zinc-800 shadow-xl backdrop:bg-zinc-900/60 dark:bg-zinc-800 dark:text-zinc-200"
    >
      <h2 id="leave-site" className="text-lg font-semibold">
        You are leaving our site
      </h2>
      <p className="my-4 break-words">{href} opens in a new tab.</p>
      <form method="dialog" className="flex justify-end gap-4">
        <button data-e2e="leave-stay">Stay here</button>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          data-e2e="leave-continue"
          className="font-semibold text-teal-600 dark:text-teal-400"
          onClick={() => dialog.current?.close()}
        >
          Continue
        </a>
      </form>
    </dialog>
  )
}
