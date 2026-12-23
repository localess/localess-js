import { createServerFn } from '@tanstack/react-start'
import { LocalessApiError } from '@localess/react/ssr'
import type { Content } from '@localess/react/ssr'
import type { LocalessContentData } from '@/shared/models/localess'
import { client } from './localess.server'

export const getPageContent = createServerFn({ method: 'GET' })
  .validator((data: { locale?: string; slug: string }) => data)
  .handler(async ({ data }): Promise<Content<LocalessContentData> | null> => {
    console.log('Fetching page content for slug:', data.slug, 'locale:', data.locale)
    try {
      return await client.getContentBySlug<LocalessContentData>(data.slug, {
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
