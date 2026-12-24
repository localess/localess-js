import { findReference, localessEditable, localessEditableField } from '@localess/react'
import type { LocalessSchemaProps } from '@localess/react'
import type { Target, Targetref } from '#/shared/models/localess'

export type TargetLocalessProps = LocalessSchemaProps<Target | Targetref>

/** Serves `target` and `targetref`: its title, and the title of the document a `targetref` references. */
export function TargetLocaless({ data, references }: TargetLocalessProps) {
  return (
    <main {...localessEditable(data)} className="flex flex-col gap-2">
      <h1 {...localessEditableField('title')} data-e2e="target">
        {data.title}
      </h1>
      {'reference' in data && <p data-e2e="target-reference">{findReference<Target>(references, data.reference)?.data?.title ?? 'none'}</p>}
    </main>
  )
}

export default TargetLocaless
