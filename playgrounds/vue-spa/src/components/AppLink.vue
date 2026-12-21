<script setup lang="ts">
import { RouterLink } from 'vue-router';

/** A link from a content field: through the router for a path of this site, a plain anchor for a URL, `#` or an empty link. */
defineProps<{ to: string }>();
</script>

<template>
  <RouterLink v-if="to.startsWith('/')" :to="to"><slot /></RouterLink>
  <a v-else :href="to"><slot /></a>
</template>
