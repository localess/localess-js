import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { localess } from "@localess/react/vite";

export default defineConfig({
  plugins: [
    tailwindcss(),
    localess({
      origin: "http://127.0.0.1:4400", // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
      spaceId: "e2e-space", // Replace it for your spaceId
      token: "pub_E2ePublicToken000000000000000000000000", // Replace it for your token: a public one, as it reaches the browser
      // Live editing in the Visual Editor, which works on a static build too: the browser applies the edits. It does nothing outside an
      // iframe. For a real site, build twice instead: the public site with sync off, a preview build for the editor with it on.
      enableSync: true,
      debug: true,
      // Components are registered from this folder: page.tsx serves the schema Page.
      componentsDir: "app/components/localess",
      // A schema whose name no file takes, or that shares a component: paths are relative to componentsDir.
      components: {
        fieldsplain: "fields.tsx",
        fieldsi18n: "fields.tsx",
        cardplain: "card.tsx",
        nestedpage: "level.tsx",
        level1: "level.tsx",
        level2: "level.tsx",
        level3: "level.tsx",
        level4: "level.tsx",
        level5: "level.tsx",
        targetref: "target.tsx",
      },
    }),
    reactRouter(),
  ],
  resolve: {
    tsconfigPaths: true,
  },
});
