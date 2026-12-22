/** Warns once per type, outside production, that a node or mark the model does not have was skipped. */
export function warnUnknown(warned: Set<string>, type: string): void {
  warnOnce(warned, type, `Unknown rich text element "${type}" was skipped. Provide a custom renderer to handle it.`);
}

/** Warns once, outside production, that an image of an asset has no address, and so renders as its `alt` text. */
export function warnImageWithoutLink(warned: Set<string>): void {
  warnOnce(
    warned,
    '#asset',
    'An image of an asset has no address, so its alt text was rendered. Initialize Localess where the rich text renders, or pass `assetLink`.'
  );
}

function warnOnce(warned: Set<string>, key: string, message: string): void {
  if (typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'production') return;
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(`[@localess/richtext] ${message}`);
}
