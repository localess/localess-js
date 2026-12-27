import { Component, computed } from '@angular/core';
import { SchemaComponent } from '@localess/angular';
import { Target, Targetref } from '../../../models/localess';

/** Serves `target` and `targetref`: its title, and the title of the document a `targetref` references. */
@Component({
  selector: 'app-target',
  template: `
    <main class="flex flex-col gap-2">
      <h1 data-ll-field="title" data-e2e="target">{{ data().title }}</h1>
      @if (referenced(); as referenced) {
        <p data-e2e="target-reference">{{ referenced }}</p>
      }
    </main>
  `,
})
export class TargetComponent extends SchemaComponent<Target | Targetref> {
  readonly referenced = computed(() => {
    const data = this.data();
    return 'reference' in data ? (this.findReference<Target>(data.reference)?.data?.title ?? 'none') : undefined;
  });
}
