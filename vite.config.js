import { defineConfig, loadEnv } from 'vite';

// In development, run the /api server functions inside Vite, the same way
// Vercel runs them when the site is live. Server-only settings (without the
// VITE_ prefix) are given to the functions and never to the browser.
function localApi() {
  return {
    name: 'local-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [k, v] of Object.entries(env)) if (!k.startsWith('VITE_') && !(k in process.env)) process.env[k] = v;
      server.middlewares.use('/api', async (req, res, next) => {
        const name = new URL(req.url, 'http://localhost').pathname.replace(/^\/+|\/+$/g, '');
        if (!/^[a-z-]+$/.test(name)) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.js`);
          await mod.default(req, res);
        } catch (err) {
          if (err?.code === 'ERR_LOAD_URL' || /Failed to load url/.test(err?.message)) return next();
          console.error(err);
          res.statusCode = 500;
          res.end('{"status":"unavailable"}');
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [localApi()],
});
