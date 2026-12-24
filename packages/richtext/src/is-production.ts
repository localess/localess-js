/**
 * Whether the app is a production build. Read `process.env.NODE_ENV` as one whole expression: a bundler replaces exactly that, and a check
 * for `process` in front of it would be false in every browser, also in a production build.
 */
export function isProduction(): boolean {
  try {
    return process.env.NODE_ENV === 'production';
  } catch {
    return false;
  }
}
