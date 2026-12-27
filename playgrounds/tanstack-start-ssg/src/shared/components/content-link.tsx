import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

type ContentLinkProps = { href: string; target?: string; rel?: string; className?: string; children?: ReactNode; 'data-e2e'?: string }

/**
 * A link from content: an internal path (`/de/targets/beta`) goes through the router, so it navigates without a full page
 * load; anything else (`#`, `https://…`) stays a plain `<a>`.
 */
export function ContentLink({ href, target, children, ...rest }: ContentLinkProps) {
  if (!href.startsWith('/') || href.startsWith('//')) {
    return (
      <a href={href} target={target} {...rest}>
        {children}
      </a>
    )
  }
  return (
    <Link to="/$" params={{ _splat: href.slice(1) }} target={target} {...rest}>
      {children}
    </Link>
  )
}
