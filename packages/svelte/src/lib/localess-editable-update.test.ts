import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';

import EditableBlock from './__fixtures__/editable-block.svelte';

describe('localessEditable in the browser', () => {
  it('updates the attributes when the block changes', async () => {
    const { rerender } = render(EditableBlock, { data: { _id: 'abc', _schema: 'hero', title: 'Hello' } });
    await rerender({ data: { _id: 'xyz', _schema: 'banner', title: 'Hi' } });
    const section = screen.getByText('Hi').closest('section');
    expect(section).toHaveAttribute('data-ll-id', 'xyz');
    expect(section).toHaveAttribute('data-ll-schema', 'banner');
  });
});
