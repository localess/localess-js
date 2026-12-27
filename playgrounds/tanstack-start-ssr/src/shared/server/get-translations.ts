import { createServerFn } from '@tanstack/react-start'
import type { Translations } from '@localess/react/ssr'
import { client } from './localess.server'

export const getTranslations = createServerFn({ method: 'GET' })
  .validator((data: { locale: string }) => data)
  .handler(async ({ data }): Promise<Translations> => client.getTranslations(data.locale))
