import { writeFile } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';

/** Dev server only, and only from this computer: saves the lyric timings tapped in with ?sync next to the songs. */
const saveLyrics: Plugin = {
  name: 'save-lyrics', apply: 'serve',
  configureServer(s) {
    s.middlewares.use('/__lrc', (req, res) => {
      const from = req.socket.remoteAddress ?? ''; if (req.method !== 'POST' || !/^(::1|(::ffff:)?127\.0\.0\.1)$/.test(from)) { res.statusCode = 403; res.end(); return; }
      let body = ''; req.on('data', (d) => { body += d; if (body.length > 1e5) req.destroy(); });
      req.on('end', async () => { try { const { file, text } = JSON.parse(body); if (!/^0[1-5]-[a-z-]+\.lrc$/.test(file) || typeof text !== 'string') throw new Error('bad name'); await writeFile(`public/audio/${file}`, text); res.end('ok'); } catch { res.statusCode = 400; res.end(); } });
    });
  },
};

// Relative base: works at user.github.io/any-repo-name/ as well as a custom domain.
export default defineConfig({ base: './', plugins: [saveLyrics], server: { host: true, port: 5173 }, build: { target: 'es2022', chunkSizeWarningLimit: 1200 } });
