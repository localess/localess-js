import { createFileRoute, redirect } from '@tanstack/react-router'
import { SPACE_DEFAULT_LOCALE } from '@/shared/utils/locales'

/** Every page is under a locale: `/` goes to the space's default one. */
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: '/$', params: { _splat: SPACE_DEFAULT_LOCALE } })
  },
})
