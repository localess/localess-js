import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { localessInit } from "@localess/react";

import Button from "./components/localess/button";
import Card from "./components/localess/card";
import Edgecases from "./components/localess/edgecases";
import Fields from "./components/localess/fields";
import Level from "./components/localess/level";
import Page from "./components/localess/page";
import RichTextPage from "./components/localess/rich-text-page";
import Target from "./components/localess/target";
import { router } from "./router";
import "./app.css";

localessInit({
  origin: "http://127.0.0.1:4400", // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: "e2e-space", // Replace it for your spaceId
  token: "pub_E2ePublicToken000000000000000000000000", // Replace it for your token — public: it is in the bundle every visitor downloads
  // Live editing in the Visual Editor: the browser applies the edits. It does nothing outside an iframe. For a real site, turn it
  // on only in the deployment editors use.
  enableSync: true,
  debug: true,
  components: {
    Page,
    Button,
    fieldsplain: Fields,
    fieldsi18n: Fields,
    card: Card,
    cardplain: Card,
    nestedpage: Level,
    level1: Level,
    level2: Level,
    level3: Level,
    level4: Level,
    level5: Level,
    target: Target,
    targetref: Target,
    edgecases: Edgecases,
    "rich-text-page": RichTextPage,
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
