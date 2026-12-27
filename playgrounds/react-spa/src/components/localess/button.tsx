import {localessEditable, localessEditableField} from "@localess/react";
import type {LocalessSchemaProps} from "@localess/react";
import type {Button as ButtonModel} from "../../models/localess";

const BASE_CLASS =
  "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50";

export type ButtonLocalessProps = LocalessSchemaProps<ButtonModel>

export default function ButtonLocaless({data}: ButtonLocalessProps) {
  const variant = data.type === "primary" ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-secondary text-secondary-foreground hover:bg-secondary/80";
  return (
    <button {...localessEditable(data)} type="button" className={`${BASE_CLASS} ${variant}`}>
      <span {...localessEditableField("label")}>{data.label}</span>
    </button>
  );
}
