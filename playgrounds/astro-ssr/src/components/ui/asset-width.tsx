import { resolveAsset } from '@localess/astro';
import { useState } from 'react';

const WIDTHS = [400, 800];

/** A hydrated component: `resolveAsset()` builds the address on the server, then in the browser at each click. */
export function AssetWidth({ uri }: { uri: string }) {
  const [index, setIndex] = useState(0);
  return (
    <button type="button" data-e2e="asset-width" onClick={() => setIndex((index + 1) % WIDTHS.length)}>
      {resolveAsset({ kind: 'asset', uri }, { w: WIDTHS[index] })}
    </button>
  );
}
