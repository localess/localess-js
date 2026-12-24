<script lang="ts">
  let { data, links, references, assets }: { data: any; links?: any; references?: any; assets?: any } = $props();
</script>

<p>{[data.title, links?.x?.slug, references?.x?.slug, assets?.x?.name].join(' | ')}</p>
