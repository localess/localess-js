import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LocalessComponentDirective, SchemaComponent } from '@localess/angular';
import { Edgecases, Target, Targetref } from '../../../models/localess';
import { isRouterPath, localeHref } from '../../../utils/route';

const LINKS = ['emptyLink', 'emptyContentLink', 'folderLink', 'unpublishedLink', 'deletedLink'] as const;
const REFERENCES = ['emptyReference', 'unpublishedReference', 'deletedReference', 'nestedReference'] as const;
const ASSETS = ['emptyAsset', 'deletedAsset'] as const;

/** Serves `edgecases`: what each link, reference and asset field resolves to, `none` when it resolves to nothing. */
@Component({
  selector: 'app-edgecases',
  imports: [LocalessComponentDirective, RouterLink],
  template: `
    <main class="flex flex-col gap-2">
      <h1>{{ data().title }}</h1>
      <ul>
        @for (key of LINKS; track key) {
          @let link = localeHref(findLink(data()[key]), data()[key], locale());
          <li>
            @if (isRouterPath(link)) {
              <a [attr.data-e2e]="key" [routerLink]="link">{{ key }}</a>
            } @else {
              <a [attr.data-e2e]="key" [href]="link">{{ key }}</a>
            }
          </li>
        }
      </ul>
      <ul>
        @for (key of REFERENCES; track key) {
          <li [attr.data-e2e]="key">{{ title(key) }}</li>
        }
      </ul>
      <ul>
        @for (key of ASSETS; track key) {
          <li [attr.data-e2e]="key" [attr.data-url]="assetUrl(data()[key])">{{ findAsset(data()[key])?.name ?? 'none' }}</li>
        }
      </ul>
      @if (nested()?.data; as nested) {
        <ng-container [llComponent]="nested" [links]="links()" [references]="references()" [assets]="assets()" [locale]="locale()" />
      }
    </main>
  `,
})
export class EdgecasesComponent extends SchemaComponent<Edgecases> {
  readonly localeHref = localeHref;
  readonly isRouterPath = isRouterPath;
  protected readonly LINKS = LINKS;
  protected readonly REFERENCES = REFERENCES;
  protected readonly ASSETS = ASSETS;

  readonly nested = computed(() => this.findReference<Targetref>(this.data().nestedReference));

  title(key: (typeof REFERENCES)[number]): string {
    return this.findReference<Target>(this.data()[key])?.data?.title ?? 'none';
  }
}
