/**
 * The browser half of the projects MCP App. Bundled with its dependencies
 * into a single HTML document by `vite-plugins/mcp-apps.ts` and served as
 * `ui://record/projects.html`; it runs in the host's sandboxed iframe and talks
 * to the host only through the `App` bridge.
 *
 * Every string it renders comes from the tool result and goes in through
 * `textContent`, never `innerHTML`.
 */
import {
  App,
  applyDocumentTheme,
  applyHostFonts,
  applyHostStyleVariables,
  type McpUiHostContext,
} from '@modelcontextprotocol/ext-apps';
import type { ProjectCard, ProjectsViewData } from '../projects';

const MATURITY_ORDER = ['production', 'prototype', 'reference', 'archived'];

const app = new App({ name: 'blakebauman-projects', version: '1.0.0' });

const summary = document.getElementById('summary') as HTMLElement;
const filters = document.getElementById('filters') as HTMLElement;
const list = document.getElementById('projects') as HTMLUListElement;

let projects: ProjectCard[] = [];
let activeMaturity: string | null = null;
let openSlug: string | null = null;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  children: Array<Node | string> = []
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  // appendChild rather than append: the Workers types this file is checked
  // against redeclare `Element.append` for HTMLRewriter.
  for (const child of children) {
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function isViewData(value: unknown): value is ProjectsViewData {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { projects?: unknown }).projects)
  );
}

/** Only https links leave the frame, and only through the host. */
function openExternal(url: string): void {
  if (!url.startsWith('https://')) return;
  void app.openLink({ url });
}

function linkButton(label: string, url: string): HTMLButtonElement {
  return el('button', { type: 'button', textContent: label, onclick: () => openExternal(url) });
}

function renderDetail(project: ProjectCard): HTMLElement {
  const detail = el('div', { className: 'detail', id: `detail-${project.slug}` });
  if (project.highlights.length) {
    detail.appendChild(
      el(
        'ul',
        {},
        project.highlights.map(h => el('li', { textContent: h }))
      )
    );
  }
  detail.appendChild(el('div', { className: 'meta', textContent: project.tech.join(' · ') }));

  const actions = el('div', { className: 'actions' }, [
    el('button', {
      type: 'button',
      textContent: 'Ask about this',
      // Puts a follow-up in the conversation as if the person typed it, so the
      // answer comes from the model and the record, not from this view.
      onclick: () =>
        void app.sendMessage({
          role: 'user',
          content: [{ type: 'text', text: `Tell me more about ${project.name}.` }],
        }),
    }),
  ]);
  if (project.caseStudy) actions.appendChild(linkButton('Read the case study', project.caseStudy));
  if (project.website) actions.appendChild(linkButton('Website', project.website));
  if (project.github) actions.appendChild(linkButton('Source', project.github));
  if (!project.github) {
    actions.appendChild(el('span', { className: 'meta', textContent: 'Private repository' }));
  }
  detail.appendChild(actions);
  return detail;
}

function toggle(project: ProjectCard): void {
  openSlug = openSlug === project.slug ? null : project.slug;
  render();
  // Tell the model what the person is looking at, so "what about this one?"
  // has a referent. It does not start a turn; it rides along with the next one.
  if (openSlug) {
    void app.updateModelContext({
      content: [
        {
          type: 'text',
          text: `The user expanded "${project.name}" (slug ${project.slug}) in the projects view.`,
        },
      ],
    });
  }
}

function renderFilters(): void {
  const present = MATURITY_ORDER.filter(m => projects.some(p => p.maturity === m));
  filters.replaceChildren();
  if (present.length < 2) return;
  for (const maturity of [null, ...present]) {
    filters.appendChild(
      el('button', {
        type: 'button',
        textContent: maturity ?? 'all',
        ariaPressed: String(activeMaturity === maturity),
        onclick: () => {
          activeMaturity = maturity;
          render();
        },
      })
    );
  }
}

function render(): void {
  const visible = activeMaturity ? projects.filter(p => p.maturity === activeMaturity) : projects;
  summary.textContent = `${visible.length} of ${projects.length}, most recent activity first`;
  renderFilters();

  if (!projects.length) {
    list.replaceChildren(
      el('li', { className: 'empty', textContent: 'No projects in the record match.' })
    );
    return;
  }

  list.replaceChildren(
    ...visible.map(project => {
      const open = openSlug === project.slug;
      const facts = [project.language, project.lastActivity && `active ${project.lastActivity}`]
        .filter(Boolean)
        .join(' · ');
      const badge = el('span', {
        className: 'badge',
        textContent: project.maturity ?? 'unrecorded',
      });
      badge.dataset.maturity = project.maturity ?? '';
      const row = el(
        'button',
        { type: 'button', className: 'row', onclick: () => toggle(project) },
        [
          el('span', { className: 'name', textContent: project.name }),
          badge,
          el('span', { className: 'meta', textContent: facts }),
          el('span', { className: 'desc', textContent: project.description }),
        ]
      );
      row.setAttribute('aria-expanded', String(open));
      row.setAttribute('aria-controls', `detail-${project.slug}`);
      const item = el('li', { className: 'project' }, [row]);
      if (open) item.appendChild(renderDetail(project));
      return item;
    })
  );
}

function applyContext(context: McpUiHostContext | undefined): void {
  if (!context) return;
  if (context.theme) applyDocumentTheme(context.theme);
  if (context.styles?.variables) applyHostStyleVariables(context.styles.variables);
  if (context.styles?.css?.fonts) applyHostFonts(context.styles.css.fonts);
}

app.ontoolinput = () => {
  summary.textContent = 'Loading…';
};

app.ontoolresult = result => {
  if (!isViewData(result.structuredContent)) {
    summary.textContent = result.isError ? 'The tool reported an error.' : 'Nothing to show.';
    return;
  }
  projects = result.structuredContent.projects;
  activeMaturity = result.structuredContent.filters.maturity;
  openSlug = null;
  render();
};

app.onhostcontextchanged = context => applyContext(context);

app.connect().then(() => applyContext(app.getHostContext()));
