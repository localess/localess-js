import { findAsset, findLink, findReference, localessEditable, resolveAsset, LocalessComponent } from '@localess/react'
import type { LocalessSchemaProps } from '@localess/react'
import type { Edgecases, Target, Targetref } from '#/shared/models/localess'
import { ContentLink } from '#/shared/components/content-link'
import { localeHref } from '#/shared/utils/route'

export type EdgecasesLocalessProps = LocalessSchemaProps<Edgecases>

const LINKS = ['emptyLink', 'emptyContentLink', 'folderLink', 'unpublishedLink', 'deletedLink'] as const
const REFERENCES = ['emptyReference', 'unpublishedReference', 'deletedReference', 'nestedReference'] as const
const ASSETS = ['emptyAsset', 'deletedAsset'] as const

/** Serves `edgecases`: what each link, reference and asset field resolves to, `none` when it resolves to nothing. */
export function EdgecasesLocaless({ data, links, references, assets, locale }: EdgecasesLocalessProps) {
  const nested = findReference<Targetref>(references, data.nestedReference)
  return (
    <main {...localessEditable(data)} className="flex flex-col gap-2">
      <h1>{data.title}</h1>
      <ul>
        {LINKS.map((key) => (
          <li key={key}>
            <ContentLink data-e2e={key} href={localeHref(findLink(links, data[key]), data[key], locale)}>
              {key}
            </ContentLink>
          </li>
        ))}
      </ul>
      <ul>
        {REFERENCES.map((key) => (
          <li key={key} data-e2e={key}>
            {findReference<Target>(references, data[key])?.data?.title ?? 'none'}
          </li>
        ))}
      </ul>
      <ul>
        {ASSETS.map((key) => (
          <li key={key} data-e2e={key} data-url={resolveAsset(data[key])}>
            {findAsset(assets, data[key])?.name ?? 'none'}
          </li>
        ))}
      </ul>
      {nested?.data && <LocalessComponent data={nested.data} links={links} references={references} assets={assets} locale={locale} />}
    </main>
  )
}

export default EdgecasesLocaless
