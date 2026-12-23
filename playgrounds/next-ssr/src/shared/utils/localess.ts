import "server-only";
import {defineLocaless, localessClient} from "@localess/react/rsc";
import {PageLocaless} from "@/components/localess/page";
import {ButtonLocaless} from "@/components/localess/button";
import {CardLocaless} from "@/components/localess/card";
import {EdgecasesLocaless} from "@/components/localess/edgecases";
import {FieldsLocaless} from "@/components/localess/fields";
import {LevelLocaless} from "@/components/localess/level";
import {RichTextPageLocaless} from "@/components/localess/rich-text-page";
import {TargetLocaless} from "@/components/localess/target";

const origin = "http://127.0.0.1:4400"; // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
const spaceId = "e2e-space"; // Replace it for your spaceId

// The deployment editors open in the Visual Editor: start its server with LOCALESS_PREVIEW=true, and it shows drafts.
const preview = process.env.LOCALESS_PREVIEW === "true";

/** Fetches the content. `server-only` fails the build if a Client Component imports this file, so the token stays on the server. */
export const client = localessClient({
  origin,
  spaceId,
  token: "prv_E2ePreviewToken00000000000000000000000", // Replace it for your token: drafts need a Preview token
  version: preview ? "draft" : undefined,
  cacheTTL: preview ? false : 300, // No cache in preview, so a reload shows what was just saved.
  debug: true,
});

/** Sets up rendering: the components, and live editing in the Visual Editor. It takes no token. */
defineLocaless({
  origin,
  spaceId,
  enableSync: true,
  debug: true,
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
