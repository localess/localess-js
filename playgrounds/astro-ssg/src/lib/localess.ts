import { localessClient } from '@localess/astro';
import { space } from '@/shared/utils/space.ts';

/** Fetches the content, while the site is built. Import it in frontmatter only, never in a `<script>` or a hydrated component. */
export const client = localessClient({
  ...space,
  token: 'prv_E2ePreviewToken00000000000000000000000', // Replace it for your token
});
