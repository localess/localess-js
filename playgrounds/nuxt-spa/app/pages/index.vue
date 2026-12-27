<script setup lang="ts">
import { SPACE_DEFAULT_LOCALE } from '#shared/utils/locales';

// Every page is under a locale: `/` goes to the space's default one.
definePageMeta({ redirect: `/${SPACE_DEFAULT_LOCALE}` });
</script>

<template><div /></template>
