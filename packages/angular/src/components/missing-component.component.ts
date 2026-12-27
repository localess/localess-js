import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ContentData } from '@localess/model';

@Component({
  selector: 'll-missing-component',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // prettier-ignore
  template: `<p [attr.data-ll-id]="data()._id" [attr.data-ll-schema]="data()._schema">No component for schema <b>{{ data()._schema }}</b>. Register a component for <b>{{ data()._schema }}</b>.</p>`,
})
export class LocalessMissingComponent {
  readonly data = input.required<ContentData>();
}
