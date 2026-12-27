import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // 按依赖与大型叙事分册拆包，优化微信 H5 并发下载与版本更新缓存命中
        manualChunks(id) {
          if (id.includes('node_modules')) {
            return 'vendor';
          }
          if (id.includes('/src/data/v2/worldRegimeEvents')) {
            return 'events-world';
          }
          if (
            id.includes('/src/data/v2/personalRouteEvents') ||
            id.includes('/src/data/v2/epilogues')
          ) {
            return 'events-personal';
          }
          if (
            id.includes('/src/data/v2/prologueLocationEvents') ||
            id.includes('/src/data/v2/coreSurvivalEvents')
          ) {
            return 'events-core';
          }
          return undefined;
        },
      },
    },
  },
});
