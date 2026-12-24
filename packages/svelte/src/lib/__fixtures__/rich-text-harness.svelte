<script lang="ts">
  import LocalessRichText from '../components/LocalessRichText.svelte';
  import { defineLocaless } from '../client.js';
  import type { LocalessRichTextInput } from '../models/index.js';

  let { content }: { content: LocalessRichTextInput } = $props();

  defineLocaless({ origin: 'https://cms.example.com', spaceId: 'space-1' });
</script>

<LocalessRichText {content} />
