import {localessInit} from "@localess/react/rsc";
import {PageLocaless} from "@/components/localess/page";
import {ButtonLocaless} from "@/components/localess/button";
import {CardLocaless} from "@/components/localess/card";
import {EdgecasesLocaless} from "@/components/localess/edgecases";
import {FieldsLocaless} from "@/components/localess/fields";
import {LevelLocaless} from "@/components/localess/level";
import {RichTextPageLocaless} from "@/components/localess/rich-text-page";
import {TargetLocaless} from "@/components/localess/target";

export const localessClient = localessInit({
  origin: "http://127.0.0.1:4400", // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: "e2e-space", // Replace it for your spaceId
  token: "prv_E2ePreviewToken00000000000000000000000", // Replace it for your token — read on the server only (Server Components)
  debug: true,
  enableSync: true,
  components: {
    'Page': PageLocaless,
    'Button': ButtonLocaless,
    'fieldsplain': FieldsLocaless,
    'fieldsi18n': FieldsLocaless,
    'card': CardLocaless,
    'cardplain': CardLocaless,
    'nestedpage': LevelLocaless,
    'level1': LevelLocaless,
    'level2': LevelLocaless,
    'level3': LevelLocaless,
    'level4': LevelLocaless,
    'level5': LevelLocaless,
    'target': TargetLocaless,
    'targetref': TargetLocaless,
    'edgecases': EdgecasesLocaless,
    'rich-text-page': RichTextPageLocaless,
  }
})

export type Locale = {
  id: string;
  name: string;
}

export const LOCALES: Locale[] = [
  {
    id: 'en',
    name: 'English'
  },
  {
    id: 'fr',
    name: 'French'
  },
  {
    id: 'de',
    name: 'German'
  },
  {
    id: 'es',
    name: 'Spanish'
  },
  {
    id: 'ro',
    name: 'Romanian'
  },
  {
    id: 'ru',
    name: 'Russian'
  }
]

/** The space's default locale: `/` redirects to it, and a page outside every locale (a 404) shows its translations. Replace it for your space's. */
export const SPACE_DEFAULT_LOCALE = 'en';

/** The locale's name in the page's language, from the space's translations (`locale.<id>`); its `name` without them. */
export function localeName(locale: Locale, translations?: Record<string, string>): string {
  return translations?.[`locale.${locale.id}`] ?? locale.name;
}
