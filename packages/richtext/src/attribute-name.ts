const ATTRIBUTE_NAME = /^[^\s"'<>/=]+$/;

/** Whether a name can be written as an HTML attribute; `setAttribute` throws for one that cannot. */
export function isAttributeName(name: string): boolean {
  return ATTRIBUTE_NAME.test(name);
}
