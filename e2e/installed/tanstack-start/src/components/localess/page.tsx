import { type ContentData, type ContentRichText, localessEditableField, LocalessRichText, type LocalessSchemaProps } from '@localess/react';

type PageData = ContentData & { _schema: 'Page'; title?: string; content?: ContentRichText };

export default function Page({ data }: LocalessSchemaProps<PageData>) {
  return (
    <main>
      <h1 {...localessEditableField<PageData>('title')}>{data.title}</h1>
      <LocalessRichText content={data.content} />
    </main>
  );
}
