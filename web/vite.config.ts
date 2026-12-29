import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'zustand', 'lucide-react'],
          markdown: [
            'unified',
            'remark-parse',
            'remark-gfm',
            'remark-math',
            'remark-frontmatter',
            'remark-rehype',
            'rehype-raw',
            'rehype-sanitize',
            'rehype-katex',
            'rehype-highlight',
            'hast-util-to-jsx-runtime',
          ],
          editor: [
            '@codemirror/commands',
            '@codemirror/lang-markdown',
            '@codemirror/language',
            '@codemirror/search',
            '@codemirror/state',
            '@codemirror/view',
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
})
