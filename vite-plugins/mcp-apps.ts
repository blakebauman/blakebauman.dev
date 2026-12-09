import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

/**
 * Serves each MCP App view as a virtual module whose default export is one
 * self-contained HTML document: `import html from 'virtual:mcp-app/projects'`.
 *
 * An MCP App is a single HTML resource rendered in a sandboxed iframe whose CSP
 * refuses every external script, so the view's TypeScript and the
 * `@modelcontextprotocol/ext-apps` bridge it imports are bundled and inlined
 * here, at build time, from `app/agent/apps/<name>-view/{index.html,view.ts}`.
 * Nothing generated is committed, and the Worker, the dev server and Vitest all
 * build the same document from the same sources.
 *
 * Plain object rather than a typed `Plugin`: Vite 8 (the site) and Vitest's own
 * Vite both load it, and their plugin types disagree.
 */

const PREFIX = 'virtual:mcp-app/';
const RESOLVED = `\0${PREFIX}`;

export function mcpApps() {
  let root = process.cwd();

  return {
    name: 'mcp-apps',

    configResolved(config: { root: string }) {
      root = config.root;
    },

    resolveId(id: string) {
      return id.startsWith(PREFIX) ? `\0${id}` : undefined;
    },

    async load(this: { addWatchFile(id: string): void }, id: string) {
      if (!id.startsWith(RESOLVED)) return undefined;
      const name = id.slice(RESOLVED.length);
      if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`Bad MCP App name: ${name}`);
      const dir = join(root, 'app/agent/apps', `${name}-view`);

      const bundle = await build({
        entryPoints: [join(dir, 'view.ts')],
        bundle: true,
        format: 'esm',
        platform: 'browser',
        target: 'es2022',
        minify: true,
        legalComments: 'none',
        write: false,
        metafile: true,
      });
      for (const input of Object.keys(bundle.metafile.inputs)) {
        if (!input.includes('node_modules')) this.addWatchFile(resolve(input));
      }
      this.addWatchFile(join(dir, 'index.html'));

      const script = (bundle.outputFiles[0]?.text ?? '').replace(/<\/script/gi, '<\\/script');
      const template = await readFile(join(dir, 'index.html'), 'utf8');
      if (!template.includes('</body>')) throw new Error(`${name}-view/index.html has no </body>`);
      const html = template.replace(
        '</body>',
        () => `  <script type="module">${script}</script>\n  </body>`
      );
      return `export default ${JSON.stringify(html)};`;
    },
  };
}
