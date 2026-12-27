'use client';

import dynamic from "next/dynamic";

/** The app, never rendered in the build: the page it writes is served for every URL, so it can hold nothing that depends on one. */
export const BrowserOnly = dynamic(() => import("@/site").then(module => module.Site), {ssr: false});
