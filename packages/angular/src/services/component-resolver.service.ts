import { inject, Injectable, PendingTasks, Type } from '@angular/core';

import type { SchemaComponent } from '../components/schema.component';
import { isComponentLoader, LOCALESS_COMPONENTS, LOCALESS_FALLBACK_COMPONENT } from '../localess.components';

/**
 * Resolves content `_schema` keys to Angular components using the registry configured via
 * `withLocalessComponents()`.
 *
 * Resolved components are cached, so a lazy loader is only invoked once per schema key.
 * Used internally by `LocalessComponentDirective`.
 */
@Injectable()
export class LocalessComponentResolver {
  private readonly components = inject(LOCALESS_COMPONENTS, { optional: true });
  private readonly fallback = inject(LOCALESS_FALLBACK_COMPONENT, { optional: true });
  private readonly pendingTasks = inject(PendingTasks);
  private readonly cache = new Map<string, Type<SchemaComponent>>();
  private readonly warned = new Set<string>();

  /**
   * Returns `true` when the given schema key has a registered component.
   * Does not account for the fallback component.
   */
  has(key: string): boolean {
    return this.components?.[key] != null;
  }

  /**
   * Resolves the component registered for the given schema key, awaiting its loader if lazy.
   *
   * Falls back to the registered fallback when the key has no match: its component, or `false` when the
   * block renders nothing. Returns `null` when there is no match and no fallback, and then warns in the
   * console, once per key.
   *
   * A lazy loader runs inside a {@link PendingTasks} task, so the application counts as
   * unstable until it settles. Zone-based apps get that for free because zone.js tracks the
   * loader's promise, but zoneless apps do not — and both SSR serialization and
   * `provideLocaless`'s deferred sync-script load key off `ApplicationRef.whenStable()`.
   * Without this, a zoneless app could serialize (or run the Visual Editor handshake) before
   * lazily registered schema components had rendered.
   */
  async resolve(key: string): Promise<Type<SchemaComponent> | false | null> {
    if (this.cache.has(key)) {
      return this.cache.get(key)!;
    }

    const entry = this.components?.[key];
    if (entry) {
      if (!isComponentLoader(entry)) {
        this.cache.set(key, entry);
        return entry;
      }
      const taskDone = this.pendingTasks.add();
      try {
        const component = await entry();
        this.cache.set(key, component);
        return component;
      } finally {
        taskDone();
      }
    }

    if (this.fallback !== null) {
      return this.fallback;
    }
    if (!this.warned.has(key)) {
      this.warned.add(key);
      console.warn(`[Localess] No component for schema "${key}". Register a component for "${key}".`);
    }
    return null;
  }
}
