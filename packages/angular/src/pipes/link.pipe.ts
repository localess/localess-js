import { Pipe, PipeTransform } from '@angular/core';
import type { ContentLink, Links } from '@localess/model';

import { findLink } from '../utils';

@Pipe({
  name: 'llLink',
  standalone: true,
})
export class LinkPipe implements PipeTransform {
  transform(links: Links | undefined, link: ContentLink | undefined): string {
    return findLink(links, link);
  }
}
