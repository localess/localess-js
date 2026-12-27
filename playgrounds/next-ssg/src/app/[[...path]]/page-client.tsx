'use client';

import {defineLocaless, LocalessDocument} from "@localess/react";
import type {Content} from "@localess/react";
import {components} from "@/shared/utils/localess-components";
import {localessOptions} from "@/shared/utils/localess-options";
import type {LocalessContentData} from "@/shared/models/localess";

// The blocks render here, in a Client Component, so the components are registered here. It takes no token: the page already holds its
// content, and the editor sends the edits. Sync does nothing outside an iframe. For a real site, build twice instead: the public site
// with enableSync off, a preview build for the editor with it on.
defineLocaless({...localessOptions, enableSync: true, components});

/** Renders the document the page fetched at build time, and applies the Visual Editor's live edits to it in the browser. */
export default function PageClient({document}: {document: Content<LocalessContentData>}) {
  return <LocalessDocument document={document}/>;
}
