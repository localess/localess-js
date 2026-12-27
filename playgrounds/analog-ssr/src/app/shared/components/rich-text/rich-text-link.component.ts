import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, ElementRef, input, signal, type TemplateRef, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { leavesSite } from '../../utils/rich-text';
import { isRouterPath } from '../../utils/route';

/** A link in a rich text: one to another site asks the visitor first, any other works as usual. */
@Component({
  selector: 'app-rich-text-link',
  imports: [NgTemplateOutlet, RouterLink],
  template: `
    @if (leaves()) {
      <a
        [href]="href()"
        [attr.target]="target()"
        [attr.rel]="rel()"
        data-e2e="leave-link"
        class="text-teal-600 dark:text-teal-400"
        (click)="ask($event)"
        ><ng-container [ngTemplateOutlet]="children()"
      /></a>
      @if (asking()) {
        <dialog
          #dialog
          (close)="asking.set(false)"
          data-e2e="leave-dialog"
          aria-labelledby="leave-site"
          class="not-prose m-auto max-w-md rounded-lg bg-white p-6 text-zinc-800 shadow-xl backdrop:bg-zinc-900/60 dark:bg-zinc-800 dark:text-zinc-200"
        >
          <h2 id="leave-site" class="text-lg font-semibold">You are leaving our site</h2>
          <p class="my-4 break-words">{{ href() }} opens in a new tab.</p>
          <form method="dialog" class="flex justify-end gap-4">
            <button data-e2e="leave-stay">Stay here</button>
            <a
              [href]="href()"
              target="_blank"
              rel="noopener noreferrer"
              data-e2e="leave-continue"
              class="font-semibold text-teal-600 dark:text-teal-400"
              (click)="dialog.close()"
              >Continue</a
            >
          </form>
        </dialog>
      }
    } @else if (isRouterPath(href())) {
      <a [routerLink]="href()" [attr.target]="target()" data-e2e="site-link"><ng-container [ngTemplateOutlet]="children()" /></a>
    } @else {
      <a [href]="href()" [attr.target]="target()" [attr.rel]="rel()" data-e2e="site-link"
        ><ng-container [ngTemplateOutlet]="children()"
      /></a>
    }
  `,
})
export class RichTextLinkComponent {
  readonly href = input.required<string>();
  readonly target = input<string>();
  readonly rel = input<string>();
  readonly children = input.required<TemplateRef<unknown>>();

  readonly isRouterPath = isRouterPath;
  readonly leaves = computed(() => leavesSite(this.href()));
  readonly asking = signal(false);
  /** Created on the click, not in the server's HTML: a link sits in a `<p>`, which can't hold a dialog there. */
  readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => this.dialog()?.nativeElement.showModal());
  }

  ask(event: Event): void {
    event.preventDefault();
    this.asking.set(true);
  }
}
