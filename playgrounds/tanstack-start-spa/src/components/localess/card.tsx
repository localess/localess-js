import { localessEditable, localessEditableField } from '@localess/react'
import type { LocalessSchemaProps } from '@localess/react'
import type { Card, Cardplain } from '#/shared/models/localess'

export type CardLocalessProps = LocalessSchemaProps<Card | Cardplain>

/** Serves `card` and `cardplain`: shows the locale a nested block receives. */
export function CardLocaless({ data, locale }: CardLocalessProps) {
  return (
    <article {...localessEditable(data)} className="rounded-lg border p-4">
      <h2 {...localessEditableField('title')} data-e2e="card">
        {data.title}
      </h2>
      <p data-e2e="card-locale">{locale}</p>
    </article>
  )
}

export default CardLocaless
