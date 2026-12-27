<script lang="ts">
  import { localessEditable, localessEditableField } from '../utils/index.js';

  let { data }: { data: { _id: string; _schema: string; title: string } } = $props();
</script>

<section {...localessEditable(data)}>
  <h1 {...localessEditableField('title')}>{data.title}</h1>
</section>
