<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';

import AppLink from '@/components/AppLink.vue';
import { leavesSite } from '@/utils/rich-text';

/** A link in a rich text: one to another site asks the visitor first, any other works as usual. */
const props = defineProps<{ href: string }>();
defineOptions({ inheritAttrs: false });

const leaves = computed(() => leavesSite(props.href));
const asking = ref(false);
const dialog = useTemplateRef('dialog');
watch(dialog, element => element?.showModal());
</script>

<template>
  <AppLink v-if="!leaves" v-bind="$attrs" :to="href" data-e2e="site-link"><slot /></AppLink>
  <template v-else>
    <a
      v-bind="$attrs"
      :href="href"
      data-e2e="leave-link"
      class="text-teal-600 dark:text-teal-400"
      @click.prevent="asking = true"
      ><slot
    /></a>
    <!-- In <body>, since a link sits in a <p>, which can't hold a dialog. -->
    <Teleport v-if="asking" to="body">
      <dialog
        ref="dialog"
        data-e2e="leave-dialog"
        aria-labelledby="leave-site"
        class="m-auto max-w-md rounded-lg bg-white p-6 text-zinc-800 shadow-xl backdrop:bg-zinc-900/60 dark:bg-zinc-800 dark:text-zinc-200"
        @close="asking = false"
      >
        <h2 id="leave-site" class="text-lg font-semibold">You are leaving our site</h2>
        <p class="my-4 break-words">{{ href }} opens in a new tab.</p>
        <form method="dialog" class="flex justify-end gap-4">
          <button data-e2e="leave-stay">Stay here</button>
          <a
            :href="href"
            target="_blank"
            rel="noopener noreferrer"
            data-e2e="leave-continue"
            class="font-semibold text-teal-600 dark:text-teal-400"
            @click="dialog?.close()"
          >
            Continue
          </a>
        </form>
      </dialog>
    </Teleport>
  </template>
</template>
