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
      process.env.LOCAL_DEV = '1';                      // emails are saved as previews, not sent
      process.env.SITE_URL ||= 'http://localhost:5173';
      // DEVELOPMENT ONLY (this file is not used by the live site): signs this
      // browser in as one of the made-up test salespeople, so the staff pages
      // can be checked before sign-in emails are switched on. Only answers
      // requests from this computer, and only for the test accounts.
      server.middlewares.use('/__dev/sign-in-as', async (req, res) => {
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
        const who = new URL(req.url, 'http://localhost').searchParams.get('who');
        const email = { a: env.TEST_STAFF_A_EMAIL, b: env.TEST_STAFF_B_EMAIL }[who];
        if (!local || !email || !email.endsWith('@example.test')) { res.statusCode = 404; return res.end(); }
        const { createClient } = await import('@supabase/supabase-js');
        const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
        const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email });
        if (error) { res.statusCode = 500; return res.end('Could not sign in'); }
        res.statusCode = 302;
        res.setHeader('Location', `/staff/sign-in?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=magiclink`);
        res.end();
      });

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
  build: {
    rollupOptions: {
      // Two entry pages: index.html (private, never indexed) and show.html
      // (public shows, which search engines may find).
      input: { index: 'index.html', show: 'show.html' },
    },
  },
});
