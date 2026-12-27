<script setup lang="ts">
/** A `codeBlock` with its language as a caption. A syntax highlighter would take `text`, the code as one string. */
defineProps<{ language?: string; text: string }>();
</script>

<template>
  <figure>
    <figcaption v-if="language" data-e2e="code-language">{{ language }}</figcaption>
    <pre><code><slot /></code></pre>
  </figure>
</template>
