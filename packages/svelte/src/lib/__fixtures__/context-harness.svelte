<script lang="ts">
  import { getLocaless, localessInit } from '../localess-context.js';

  let { onReady }: { onReady: (client: unknown) => void } = $props();

  localessInit({ origin: 'https://example.com', spaceId: 'space-1', token: 'pub_publictoken' });
  onReady(getLocaless());
</script>
