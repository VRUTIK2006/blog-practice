import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// runs the Express API inside the dev server, so one command starts everything
const api = () => ({
  name: 'express-api',
  async configureServer(server) {
    Object.assign(process.env, loadEnv('development', process.cwd(), ''));
    const { default: app } = await import('./server/app.js');
    server.middlewares.use((req, res, next) => (req.url.startsWith('/api') ? app(req, res) : next()));
  },
});

export default defineConfig({ plugins: [react(), api()] });
