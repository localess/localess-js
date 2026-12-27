import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const ENTRY = fileURLToPath(new URL('./index.ts', import.meta.url));

/** The names `index.ts` re-exports from `@localess/live-preview`, and whether TypeScript sees each as deprecated. */
function livePreviewReExports(): Record<string, boolean> {
  const program = ts.createProgram([ENTRY], {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const result: Record<string, boolean> = {};
  const entry = program.getSourceFile(ENTRY);
  if (!entry) throw new Error(`TypeScript did not load ${ENTRY}`);
  for (const statement of entry.statements) {
    if (!ts.isExportDeclaration(statement) || !statement.exportClause || !ts.isNamedExports(statement.exportClause)) continue;
    if ((statement.moduleSpecifier as ts.StringLiteral).text !== '@localess/live-preview') continue;
    for (const { name } of statement.exportClause.elements) {
      const tags = checker.getSymbolAtLocation(name)?.getJsDocTags(checker) ?? [];
      result[name.text] = tags.some(tag => tag.name === 'deprecated');
    }
  }
  return result;
}

describe('@localess/client entry point', () => {
  it('marks each re-export from @localess/live-preview as deprecated, so editors warn', () => {
    expect(livePreviewReExports()).toEqual({
      EventCallback: true,
      EventToApp: true,
      EventToAppOf: true,
      EventToAppType: true,
      LocalessSync: true,
      isBrowser: true,
      isIframe: true,
      isServer: true,
      loadLocalessSync: true,
      localessEditable: true,
      localessEditableField: true,
    });
  });
});

describe('@localess/client content helpers', () => {
  it("re-exports @localess/model's findLink, findReference and findAsset, so existing imports keep working", async () => {
    const client = await import('./index.js');
    const model = await import('@localess/model');

    expect(client.findLink).toBe(model.findLink);
    expect(client.findReference).toBe(model.findReference);
    expect(client.findAsset).toBe(model.findAsset);
  });
});
