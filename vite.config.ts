import { defineConfig } from 'vite';

// Relative base: works at user.github.io/any-repo-name/ as well as a custom domain.
export default defineConfig({ base: './', server: { host: true, port: 5173 }, build: { target: 'es2022', chunkSizeWarningLimit: 1200 } });
