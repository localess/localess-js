<script lang="ts">
  import { page } from '$app/state';
</script>

<section data-e2e={page.status === 404 ? 'not-found' : 'error'} class="text-center">
  <h1>{page.status === 404 ? '404' : 'Error'}</h1>
  <p>{page.error?.message}</p>
</section>
