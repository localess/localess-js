import {PageLocaless} from "@/components/localess/page";
import {ButtonLocaless} from "@/components/localess/button";
import {CardLocaless} from "@/components/localess/card";
import {EdgecasesLocaless} from "@/components/localess/edgecases";
import {FieldsLocaless} from "@/components/localess/fields";
import {LevelLocaless} from "@/components/localess/level";
import {RichTextPageLocaless} from "@/components/localess/rich-text-page";
import {TargetLocaless} from "@/components/localess/target";

/** The schema components, registered by the browser's `localessInit()` in `page-client.tsx`. The server's needs none: it only fetches. */
export const components = {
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
