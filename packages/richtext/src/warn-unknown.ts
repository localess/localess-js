/** Warns once per type, outside production, that a node or mark the model does not have was skipped. */
export function warnUnknown(warned: Set<string>, type: string): void {
  if (typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'production') return;
  if (warned.has(type)) return;
  warned.add(type);
  console.warn(`[@localess/richtext] Unknown rich text element "${type}" was skipped. Provide a custom renderer to handle it.`);
}
