'use client';

import type {ComponentProps, MouseEvent} from "react";

/**
 * A link inside the site, without a full page load. Not `next/link`: it asks the host for the next page's files, which this build does
 * not have, and then loads the page in full. Next.js follows `history.pushState()`, so `usePathname()` gives the new URL.
 */
export function SiteLink({href, onClick, ...rest}: ComponentProps<"a"> & {href: string}) {
  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    // Leave a new tab or window, a download, and a click something else handled to the browser.
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (rest.target && rest.target !== "_self") return;
    event.preventDefault();
    window.history.pushState(null, "", href);
    window.scrollTo(0, 0);
  }

  return <a href={href} onClick={navigate} {...rest}/>;
}
