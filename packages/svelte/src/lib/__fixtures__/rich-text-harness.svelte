<script lang="ts">
  import LocalessRichText from '../components/LocalessRichText.svelte';
  import { localessInit } from '../localess-context.js';
  import type { LocalessRichTextInput } from '../models/index.js';

  let { content }: { content: LocalessRichTextInput } = $props();

  localessInit({ origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' });
</script>

<LocalessRichText {content} />
