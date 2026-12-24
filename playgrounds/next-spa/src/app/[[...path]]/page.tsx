import {BrowserOnly} from "./browser-only";

/** The one page of the build. The browser reads the URL and renders what is there. */
export function generateStaticParams() {
  return [{path: []}];
}

export default function Page() {
  return <BrowserOnly/>;
}
