import {
  findAsset,
  findLink,
  findReference,
  LocalessRichText,
  localessEditable,
  localessEditableField,
  resolveAsset,
  LocalessComponent,
} from '@localess/react'
import type { LocalessSchemaProps } from '@localess/react'
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser'
import type { Fieldsi18n, Fieldsplain, Target } from '#/shared/models/localess'
import { ContentLink } from '#/shared/components/content-link'
import { SiteRichText } from '#/shared/components/rich-text/site-rich-text'
import { localeHref } from '#/shared/utils/route'

export type FieldsLocalessProps = LocalessSchemaProps<Fieldsplain | Fieldsi18n>

/** Serves `fieldsplain` and `fieldsi18n`: one field of every kind. */
export function FieldsLocaless({ data, links, references, assets, locale }: FieldsLocalessProps) {
  const reference = findReference<Target>(references, data.reference)
  const asset = findAsset(assets, data.asset)
  return (
    <main {...localessEditable(data)} className="flex flex-col gap-2">
      <h1 {...localessEditableField('text')} data-e2e="text">
        {data.text}
      </h1>
      <p {...localessEditableField('textarea')} data-e2e="textarea" className="whitespace-pre-line">
        {data.textarea}
      </p>
      {data.richtext && (
        <div {...localessEditableField('richtext')} className="prose dark:prose-invert">
          <LocalessRichText content={data.richtext} />
        </div>
      )}
      <div data-e2e="markdown" className="prose dark:prose-invert">
        <LocalessRichText content={parseMarkdownToRichText(data.markdown).doc} />
      </div>
      <div data-e2e="custom-richtext" className="prose dark:prose-invert">
        <SiteRichText content={data.richtext} />
      </div>
      <div data-e2e="custom-markdown" className="prose dark:prose-invert">
        <SiteRichText content={parseMarkdownToRichText(data.markdown).doc} />
      </div>
      <p data-e2e="number">{data.number}</p>
      <p data-e2e="color" style={{ color: data.color }}>
        {data.color}
      </p>
      <time data-e2e="date" dateTime={data.date}>
        {data.date}
      </time>
      <time data-e2e="datetime" dateTime={data.datetime}>
        {data.datetime}
      </time>
      <p data-e2e="boolean">{String(data.boolean)}</p>
      <p data-e2e="option">{data.option}</p>
      <p data-e2e="options">{data.options?.join(', ')}</p>
      <ContentLink data-e2e="link" href={localeHref(findLink(links, data.link), data.link, locale)} target={data.link?.target}>
        {data.link?.type}
      </ContentLink>
      <p data-e2e="reference">{reference?.data?.title ?? 'none'}</p>
      <ul>
        {data.references?.map((item, index) => (
          <li key={index} data-e2e="references">
            {findReference<Target>(references, item)?.data?.title ?? 'none'}
          </li>
        ))}
      </ul>
      {data.asset && (
        <figure>
          <img data-e2e="asset" src={resolveAsset(data.asset)} alt={asset?.alt ?? ''} width={asset?.width} height={asset?.height} />
          <figcaption data-e2e="asset-name">{asset?.name ?? 'none'}</figcaption>
        </figure>
      )}
      <ul>
        {data.assets?.map((item, index) => (
          <li key={index} data-e2e="assets">
            {findAsset(assets, item)?.name ?? 'none'}
          </li>
        ))}
      </ul>
      <p data-e2e="locale">{locale}</p>
      {data.block && <LocalessComponent data={data.block} links={links} references={references} assets={assets} locale={locale} />}
      {data.blocks?.map((block) => (
        <LocalessComponent key={block._id} data={block} links={links} references={references} assets={assets} locale={locale} />
      ))}
    </main>
  )
}

export default FieldsLocaless
