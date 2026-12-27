import { localess } from '@localess/react/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    localess({
      origin: process.env.LOCALESS_ORIGIN!,
      spaceId: process.env.LOCALESS_SPACE_ID!,
      componentsDir: 'src/components/localess',
      fallbackComponent: false,
      enableSync: true,
    }),
    tanstackStart(),
    react(),
  ],
  preview: { port: Number(process.env.PORT), strictPort: true },
});
