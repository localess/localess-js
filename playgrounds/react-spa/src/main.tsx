import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { defineLocaless } from "@localess/react";

import Button from "./components/localess/button";
import Card from "./components/localess/card";
import Edgecases from "./components/localess/edgecases";
import Fields from "./components/localess/fields";
import Level from "./components/localess/level";
import Page from "./components/localess/page";
import RichTextPage from "./components/localess/rich-text-page";
import Target from "./components/localess/target";
import { localessOptions } from "./localess";
import { router } from "./router";
import "./app.css";

defineLocaless({
  ...localessOptions,
  // Live editing in the Visual Editor: the browser applies the edits. It does nothing outside an iframe. For a real site, turn it
  // on only in the deployment editors use.
  enableSync: true,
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
