import { Component } from '@angular/core';
import { SchemaComponent } from '@localess/angular';
import { Card, Cardplain } from '../../../models/localess';

/** Serves `card` and `cardplain`: shows the locale a nested block receives. */
@Component({
  selector: 'app-card',
  template: `
    <article class="rounded-lg border p-4">
      <h2 data-ll-field="title" data-e2e="card">{{ data().title }}</h2>
      <p data-e2e="card-locale">{{ locale() }}</p>
    </article>
  `,
})
export class CardComponent extends SchemaComponent<Card | Cardplain> {}
