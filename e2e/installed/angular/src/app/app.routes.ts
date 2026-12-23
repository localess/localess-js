import { Component, inject, input } from '@angular/core';
import type { Routes } from '@angular/router';
import { type Content, LocalessContentService, LocalessDocument } from '@localess/angular';

@Component({
  selector: 'app-home',
  imports: [LocalessDocument],
  template: '<ll-document [document]="content()" />',
})
export class Home {
  readonly content = input.required<Content>();
}

export const routes: Routes = [
  {
    path: '**',
    component: Home,
    resolve: { content: () => inject(LocalessContentService).contentBySlug('home', { resolveLink: true }) },
  },
];
