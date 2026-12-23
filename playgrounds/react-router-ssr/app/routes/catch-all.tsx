import { LocalessApiError, LocalessDocument } from "@localess/react";
import type { Content } from "@localess/react";
import { redirect } from "react-router";
import { SPACE_DEFAULT_LOCALE } from "~/shared/utils/locales";
import { client } from "~/shared/server/localess.server";
import { resolveLocaleAndSlug } from "~/shared/utils/route";
import type {LocalessContentData} from "~/shared/models/localess";
import type { Route } from "./+types/catch-all";

export async function loader({ params }: Route.LoaderArgs) {
  console.log('loader', params)
  if (!params["*"]) {
    throw redirect(`/${SPACE_DEFAULT_LOCALE}`);
  }
  const { locale, slug } = resolveLocaleAndSlug(params["*"]);
  if (!locale) {
    throw new Response("Not Found", { status: 404 });
  }
  let document: Content<LocalessContentData> | null;
  try {
    document = await client.getContentBySlug<LocalessContentData>(slug, {locale, resolveLink: true, resolveReference: true, resolveAsset: true});
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) {
      document = null;
    } else {
      throw error;
    }
  }
  if (!document) {
    throw new Response("Not Found", { status: 404 });
  }
  return { document };
}

export default function CatchAllPage({ loaderData }: Route.ComponentProps) {
  return <LocalessDocument document={loaderData.document} />;
}
