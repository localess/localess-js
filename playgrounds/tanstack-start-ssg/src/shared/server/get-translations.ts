import { createServerFn } from '@tanstack/react-start'
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions'
import type { Translations } from '@localess/react/ssr'
import { client } from './localess.server'

export const getTranslations = createServerFn({ method: 'GET' })
  .middleware([staticFunctionMiddleware])
  .validator((data: { locale: string }) => data)
  .handler(async ({ data }): Promise<Translations> => client.getTranslations(data.locale))
