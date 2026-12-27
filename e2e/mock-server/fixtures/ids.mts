/**
 * A fixture id: a UUID, as every id Localess 5 writes is. The CDN resolves links, references and assets by UUID only,
 * so a readable id like `e2e-home` would never resolve on a real space.
 */
function uuid(n: number): string {
  return `e2e00000-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
}

/** The id of every folder, document and asset of the mock space. */
export const IDS = {
  home: uuid(0x01),
  blogFolder: uuid(0x02),
  archiveFolder: uuid(0x03),
  helloWorld: uuid(0x04),
  firstPost: uuid(0x05),
  upcoming: uuid(0x06),
  components: uuid(0x07),
  heroAsset: uuid(0x08),
  targetsFolder: uuid(0x10),
  alpha: uuid(0x11),
  beta: uuid(0x12),
  gamma: uuid(0x13),
  delta: uuid(0x14),
  draftOnly: uuid(0x15),
  fieldsFolder: uuid(0x20),
  plain: uuid(0x21),
  translated: uuid(0x22),
  edgeCases: uuid(0x23),
  edgeCasesLegacy: uuid(0x25),
  nested: uuid(0x24),
  richText: uuid(0x26),
  redAsset: uuid(0x30),
  blueAsset: uuid(0x31),
  readmeAsset: uuid(0x32),
  /** Ids no document or asset has: a target deleted after the content pointed to it. */
  deletedDocument: uuid(0xdead),
  deletedAsset: uuid(0xdeaf),
} as const;
