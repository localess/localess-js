import { createServerFn } from '@tanstack/react-start'
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions'
import 'virtual:localess-init'
import { getLocalessClient } from '@localess/react/ssr'
import type { Translations } from '@localess/react/ssr'

export const getTranslations = createServerFn({ method: 'GET' })
  .middleware([staticFunctionMiddleware])
  .validator((data: { locale: string }) => data)
  .handler(async ({ data }): Promise<Translations> => getLocalessClient().getTranslations(data.locale))
