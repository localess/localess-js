import {Component, computed, inject, resource} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {NavigationEnd, Router, RouterLink, RouterOutlet} from '@angular/router';
import {filter, map} from 'rxjs';
import {LocalessTranslationService} from '@localess/angular';
import {localeName, LOCALES, SPACE_DEFAULT_LOCALE} from './shared/utils/locales';
import {resolveLocaleAndSlug} from './shared/utils/route';
import {ThemeService} from './shared/services/theme.service';

function localeFromUrl(url: string): string {
  const segments = url.split('?')[0].split('/').filter(Boolean);
  return resolveLocaleAndSlug(segments).locale ?? '';
}

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'angular-ssr';
  LOCALES = LOCALES
  localeName = localeName
  themeService = inject(ThemeService);
  private router = inject(Router);

  currentLocale = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(event => localeFromUrl(event.urlAfterRedirects))
    )
  );

  private translationService = inject(LocalessTranslationService);
  translations = resource({
    params: () => {
      const locale = this.currentLocale();
      return locale === undefined ? undefined : locale || SPACE_DEFAULT_LOCALE;
    },
    loader: ({params}) => this.translationService.fetch(params),
  });

  /** The translations once loaded; `undefined` while they load or when they fail, so the header shows each locale's own name. */
  readonly loadedTranslations = computed(() => (this.translations.hasValue() ? this.translations.value() : undefined));

  constructor() {
    console.log('Hello from AppComponent');
  }

  localeLinkClass(id: string): string {
    const classes = 'relative block px-3 py-2 transition hover:text-teal-500 dark:hover:text-teal-400';
    return id === this.currentLocale() ? classes + ' text-teal-500 dark:text-teal-400' : classes;
  }
}
