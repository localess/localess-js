import { localessEditable, localessEditableField, LocalessComponent } from '@localess/react'
import type { LocalessSchemaProps } from '@localess/react'
import type { Level1, Level2, Level3, Level4, Level5, Nestedpage } from '#/shared/models/localess'

export type LevelLocalessProps = LocalessSchemaProps<Nestedpage | Level1 | Level2 | Level3 | Level4 | Level5>

/** Serves `nestedpage` and `level1` to `level5`: its title, then its child, which this component serves too. */
export function LevelLocaless({ data, links, references, assets, locale }: LevelLocalessProps) {
  return (
    <section {...localessEditable(data)} className="flex flex-col gap-2 border-l pl-4">
      <h2 {...localessEditableField('title')} data-e2e="level">
        {data.title}
      </h2>
      {'child' in data && data.child && (
        <LocalessComponent data={data.child} links={links} references={references} assets={assets} locale={locale} />
      )}
    </section>
  )
}

export default LevelLocaless
