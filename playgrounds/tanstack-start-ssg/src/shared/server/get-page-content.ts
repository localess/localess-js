import { createServerFn } from '@tanstack/react-start'
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions'
import 'virtual:localess-init'
import { getLocalessClient, LocalessApiError } from '@localess/react/ssr'
import type { Content } from '@localess/react/ssr'
import type { LocalessContentData } from '@/shared/models/localess'

export const getPageContent = createServerFn({ method: 'GET' })
  .middleware([staticFunctionMiddleware])
  .validator((data: { locale?: string; slug: string }) => data)
  .handler(async ({ data }): Promise<Content<LocalessContentData> | null> => {
    try {
      return await getLocalessClient().getContentBySlug<LocalessContentData>(data.slug, {
        locale: data.locale,
        resolveLink: true,
        resolveReference: true,
        resolveAsset: true,
      })
    } catch (error) {
      if (error instanceof LocalessApiError && error.status === 404) {
        return null
      }
      throw error
    }
  })
