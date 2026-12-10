import { cloudflare } from '@cloudflare/vite-plugin';
import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { mcpApps } from './vite-plugins/mcp-apps';

// Remote bindings need a Cloudflare preview session, which the account's
// workers.dev preview subdomain has rejected with error 1031 ("Invalid Workers
// Preview configuration"), and CI has no credentials for one at all. Local
// bindings cover everything except the chatbot: AI and Vectorize have no local
// implementation. Run `REMOTE_BINDINGS=true pnpm run dev` for the full stack.
const useRemoteBindings = process.env.REMOTE_BINDINGS === 'true';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    cloudflare({ viteEnvironment: { name: 'ssr' }, remoteBindings: useRemoteBindings }),
    mcpApps(),
    tailwindcss(),
    reactRouter(),
  ],
});
