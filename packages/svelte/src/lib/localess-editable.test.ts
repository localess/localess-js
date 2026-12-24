// @vitest-environment node
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';

import EditableBlock from './__fixtures__/editable-block.svelte';

describe('localessEditable', () => {
  it('puts the block and field attributes in the server-rendered HTML', () => {
    const { body } = render(EditableBlock, { props: { data: { _id: 'abc', _schema: 'hero', title: 'Hello' } } });
    expect(body).toContain('<section data-ll-id="abc" data-ll-schema="hero">');
    expect(body).toContain('<h1 data-ll-field="title">Hello</h1>');
  });
});
