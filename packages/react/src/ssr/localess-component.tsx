import type { Assets, ContentData, Links, References } from '@localess/model';
import { forwardRef } from 'react';

import { FONT_BOLD, FONT_NORMAL } from '../console.js';
import { getComponent, getFallbackComponent } from '../core/client.js';
import { MissingComponent } from '../core/components/missing-component.js';

/**
 * Props for {@link LocalessServerComponent}.
 *
 * @template T - The content data shape. Defaults to the base {@link ContentData} type.
 */
export type LocalessServerComponentProps<T extends ContentData = ContentData> = {
  /**
   * The content data object to render. Must have a `_schema` field that matches a key
   * in the component registry configured via `defineLocaless`.
   */
  data: T;
  /**
   * Optional map of content links keyed by link ID.
   * Pass through to child components so they can resolve {@link ContentLink} values with `findLink`.
   */
  links?: Links;
  /**
   * Optional map of resolved content references keyed by reference ID.
   * Pass through to child components that consume referenced content.
   */
  references?: References;
  /**
   * Optional map of resolved content assets keyed by asset ID.
   * Pass through to child components that consume asset content.
   */
  assets?: Assets;
  /**
   * The locale the content was fetched in, as the API resolved it (`Content.locale`): `LocalessDocument`
   * passes `document.locale`. Pass it down to nested blocks with `links`, to format dates and numbers.
   */
  locale?: string;
};

/**
 * Server-safe dynamic schema-to-component renderer for SSR and static-export environments.
 *
 * Equivalent to {@link LocalessComponent} but intentionally omits Visual Editor sync
 * attribute injection (`localessEditable`), making it safe for:
 * - Next.js static exports (`output: 'export'`)
 * - Server-side rendering where live editing is not needed
 *
 * Looks up `data._schema` in the component registry, renders the matched component,
 * falls back to the `fallbackComponent` if registered, or renders a message naming the missing component, and
 * warns once per schema in the console.
 *
 * **No `'use client'` directive** — safe to render in React Server Components.
 * If you need live Visual Editor editing use {@link LocalessComponent} from
 * `@localess/react` or `@localess/react/rsc` instead.
 *
 * @template T - The content data shape. Defaults to {@link ContentData}.
 *
 * @example
 * ```tsx
 * import { LocalessServerComponent } from '@localess/react/ssr';
 *
 * <LocalessServerComponent data={content.data} links={content.links} references={content.references} />
 * ```
 */
export const LocalessServerComponent = forwardRef<HTMLElement, LocalessServerComponentProps>(
  ({ data, assets, links, references, locale, ...restProps }, ref) => {
    if (!data) {
      console.error('LocalessServerComponent property %cdata%c is not provided.', FONT_BOLD, FONT_NORMAL);
      return (
        <div>
          LocalessServerComponent property <b>data</b> is not provided.
        </div>
      );
    }
    // Find Component from Mapping
    const Comp = getComponent(data._schema);
    if (Comp) {
      return <Comp ref={ref} data={data} assets={assets} links={links} references={references} locale={locale} {...restProps} />;
    }
    // Try to use Fallback Component
    const FallbackComponent = getFallbackComponent();
    if (FallbackComponent === false) return null;
    if (FallbackComponent) {
      return (
        <FallbackComponent ref={ref} data={data} assets={assets} links={links} references={references} locale={locale} {...restProps} />
      );
    }
    return <MissingComponent schema={data._schema} />;
  }
);
