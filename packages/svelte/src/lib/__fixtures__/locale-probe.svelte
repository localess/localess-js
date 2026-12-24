<script lang="ts">
  let { data, locale }: { data: { _schema: string; title?: string }; locale?: string } = $props();
</script>

<p>{data.title} ({locale})</p>
