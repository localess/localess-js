/**
 * Content Asset defines reference to an Asset.
 */
export type ContentAsset = {
  /**
   * Define the type of Asset
   */
  kind: 'asset';

  /**
   * Unique identifier for the asset.
   */
  uri: string;
};
