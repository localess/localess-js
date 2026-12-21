import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Assets, ContentData, Links, References } from '@localess/model';

import { LocalessClientService } from '../services/client.service';
import { SchemaComponent } from './schema.component';

type Author = ContentData & { name: string };

@Component({ selector: 'll-test-block', template: '' })
class BlockComponent extends SchemaComponent {}

const links: Links = { l1: { fullSlug: 'about' } as Links[string] };
const references: References = { r1: { id: 'r1', data: { _id: 'd1', _schema: 'Author', name: 'Ada' } } as unknown as References[string] };
const assets: Assets = { a1: { id: 'a1', name: 'hero', extension: '.png', type: 'image/png', size: 1 } };

describe('SchemaComponent', () => {
  function create(): BlockComponent {
    TestBed.configureTestingModule({ providers: [{ provide: LocalessClientService, useValue: {} }] });
    const fixture = TestBed.createComponent(BlockComponent);
    fixture.componentRef.setInput('data', { _id: 'b1', _schema: 'Block' });
    fixture.componentRef.setInput('links', links);
    fixture.componentRef.setInput('references', references);
    fixture.componentRef.setInput('assets', assets);
    return fixture.componentInstance;
  }

  it('resolves a link field from the links input', () => {
    expect(create().findLink({ kind: 'link', type: 'content', target: '_self', uri: 'l1' })).toBe('/about');
  });

  it('gives # for an empty link field', () => {
    expect(create().findLink(undefined)).toBe('#');
  });

  it('finds a referenced document from the references input, typed by the generic', () => {
    expect(create().findReference<Author>({ kind: 'reference', uri: 'r1' })?.data?.name).toBe('Ada');
  });

  it('finds asset metadata from the assets input', () => {
    expect(create().findAsset({ kind: 'asset', uri: 'a1' })?.name).toBe('hero');
  });

  it('returns undefined for an empty field or one the inputs do not hold', () => {
    const block = create();

    expect(block.findReference(undefined)).toBeUndefined();
    expect(block.findAsset({ kind: 'asset', uri: 'missing' })).toBeUndefined();
  });
});
