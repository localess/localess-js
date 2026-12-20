import type { ContentData, ContentDataSchema } from '@localess/model';

/**
 * Adds Localess editable attributes to a content item.
 * @param content
 * @returns An object containing data-ll-id and data-ll-schema attributes.
 */
export function localessEditable(content: ContentDataSchema) {
  return {
    'data-ll-id': content._id,
    'data-ll-schema': content._schema,
  };
}

/**
 * The field names `localessEditableField` accepts: the fields of `T` but `_id`/`_schema`, or any name when `T` is the
 * bare `ContentData` (no generic given), which has no other fields to check against.
 */
type EditableFieldName<T extends ContentData> = [ContentData] extends [T] ? string : Exclude<keyof T, keyof ContentDataSchema>;

/**
 * Adds Localess editable field attribute to a specific field.
 * With a generic (`localessEditableField<Page>('title')`), `fieldName` must be a field of that type; without one, any
 * name is accepted.
 * @param fieldName
 * @returns An object containing data-ll-field attribute.
 */
export function localessEditableField<T extends ContentData = ContentData>(fieldName: EditableFieldName<T>) {
  return {
    'data-ll-field': fieldName,
  };
}
