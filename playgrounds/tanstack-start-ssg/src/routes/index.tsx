import { createFileRoute } from '@tanstack/react-router'
import { SPACE_DEFAULT_LOCALE } from '@/shared/utils/locales'

/** `/`: a static site has no server to redirect it, so a meta refresh sends the browser on to the space's default locale. */
export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ httpEquiv: 'refresh', content: `0;url=/${SPACE_DEFAULT_LOCALE}` }] }),
  component: () => <a href={`/${SPACE_DEFAULT_LOCALE}`}>Go to the default locale</a>,
})
