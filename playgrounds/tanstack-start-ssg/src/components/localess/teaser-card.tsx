import { localessEditable, localessEditableField } from '@localess/react'
import type { LocalessSchemaProps } from '@localess/react'
import type { TeaserCard } from '#/shared/models/localess'

export type TeaserCardLocalessProps = LocalessSchemaProps<TeaserCard>

export default function TeaserCardLocaless({ data }: TeaserCardLocalessProps) {
  return (
    <article {...localessEditable(data)} className="w-full max-w-md rounded-lg border p-4">
      <h2 {...localessEditableField('title')} className="font-semibold">
        {data.title}
      </h2>
      <p {...localessEditableField('text')}>{data.text}</p>
    </article>
  )
}
