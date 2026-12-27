import { Component, input } from '@angular/core';
import { LocalessDocument } from '@localess/angular';
import type { PageState } from '../app.routes';

@Component({
  selector: 'app-slug',
  imports: [LocalessDocument],
  templateUrl: './slug.component.html',
})
export class SlugComponent {
  readonly page = input.required<PageState>();
}
