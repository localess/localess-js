<script lang="ts">
  import { getLocaless, defineLocaless } from '../localess-context.js';

  let { onReady }: { onReady: (client: unknown) => void } = $props();

  defineLocaless({ origin: 'https://example.com', spaceId: 'space-1', token: 'pub_publictoken' });
  onReady(getLocaless());
</script>
