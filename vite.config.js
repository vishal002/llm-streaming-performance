import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base './' so the build works on GitHub Pages under /llm-stream-jank-demo/
export default defineConfig({ plugins: [react()], base: './' });
