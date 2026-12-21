import { createServerFn } from '@tanstack/react-start'
import 'virtual:localess-init'
import { getLocalessClient } from '@localess/react'
import type { Translations } from '@localess/react'

export const getTranslations = createServerFn({ method: 'GET' })
  .validator((data: { locale: string }) => data)
  .handler(async ({ data }): Promise<Translations> => getLocalessClient().getTranslations(data.locale))
