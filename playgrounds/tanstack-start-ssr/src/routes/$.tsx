import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { LocalessDocument } from '@localess/react'
import { getPageContent } from '@/shared/server/get-page-content'
import { SPACE_DEFAULT_LOCALE } from '@/shared/utils/locales'
import { resolveLocaleAndSlug } from '@/shared/utils/route'

export const Route = createFileRoute('/$')({
  loader: async ({ params }) => {
    if (!params._splat) {
      throw redirect({ href: `/${SPACE_DEFAULT_LOCALE}` })
    }
    const { locale, slug } = resolveLocaleAndSlug(params._splat)
    if (!locale) {
      throw notFound()
    }
    const document = await getPageContent({ data: { locale, slug } })
    if (!document) {
      throw notFound()
    }
    return { document }
  },
  component: CatchAllPage,
})

function CatchAllPage() {
  const { document } = Route.useLoaderData()
  return <LocalessDocument document={document} />
}
