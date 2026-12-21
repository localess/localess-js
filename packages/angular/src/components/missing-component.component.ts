import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'll-missing-component',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<p>No component for schema <b>{{ schema() }}</b>. Register a component for <b>{{ schema() }}</b>.</p>',
})
export class LocalessMissingComponent {
  readonly schema = input.required<string>();
}
