import { Component, computed } from '@angular/core';
import { LocalessComponentDirective, SchemaComponent } from '@localess/angular';
import { Level1, Level2, Level3, Level4, Level5, Nestedpage } from '../../../models/localess';

/** Serves `nestedpage` and `level1` to `level5`: its title, then its child, which this component serves too. */
@Component({
  selector: 'app-level',
  imports: [LocalessComponentDirective],
  template: `
    <section class="flex flex-col gap-2 border-l pl-4">
      <h2 data-ll-field="title" data-e2e="level">{{ data().title }}</h2>
      @if (child(); as child) {
        <ng-container [llComponent]="child" [links]="links()" [references]="references()" [assets]="assets()" [locale]="locale()" />
      }
    </section>
  `,
})
export class LevelComponent extends SchemaComponent<Nestedpage | Level1 | Level2 | Level3 | Level4 | Level5> {
  readonly child = computed(() => {
    const data = this.data();
    return 'child' in data ? data.child : undefined;
  });
}
