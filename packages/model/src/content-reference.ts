/**
 * Content Reference defines reference to a Content.
 */
export type ContentReference = {
  /**
   * Define the type of `reference`
   */
  kind: 'reference';

  /**
   * Unique identifier for the Content Document.
   */
  uri: string;
};
