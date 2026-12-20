import { defineEnum } from '@localess/schema';

export const Size = defineEnum({
  id: 'Size',
  displayName: 'Size',
  description: 'How much room a card or an article takes.',
  values: [
    { name: 'Small', value: 'small' },
    { name: 'Medium', value: 'medium' },
    { name: 'Large', value: 'large' },
  ],
});
