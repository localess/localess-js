'use client';

import {localessInit, LocalessDocument} from "@localess/react";
import type {Content} from "@localess/react";
import {components} from "@/shared/utils/localess-components";
import {localessOptions} from "@/shared/utils/localess-options";
import type {LocalessContentData} from "@/shared/models/localess";

// The browser's own localessInit(): Next.js bundles Client Components apart from the server's, so the server's call leaves this
// graph without a registry. Sync does nothing outside an iframe. For a real site, build twice instead: the public site with
// enableSync off, a preview build for the editor with it on.
localessInit({...localessOptions, enableSync: true, components});

/** Renders the document the page fetched at build time, and applies the Visual Editor's live edits to it in the browser. */
export default function PageClient({document}: {document: Content<LocalessContentData>}) {
  return <LocalessDocument document={document}/>;
}
