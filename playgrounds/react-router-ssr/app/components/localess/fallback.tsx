import {localessEditable} from "@localess/react";
import type {LocalessSchemaProps} from "@localess/react";

/** For a block whose schema has no component here, such as one added in Localess after this site was built. */
export default function FallbackLocaless({data}: LocalessSchemaProps) {
  return (
    <div {...localessEditable(data)} data-e2e="fallback" className="rounded-lg border border-dashed p-4">
      <b>{data._schema}</b> is not part of this site yet.
    </div>
  );
}
