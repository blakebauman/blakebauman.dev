import {
  memorySkillFiles,
  type SkillCatalog,
  SkillsExtension,
} from '@modelcontextprotocol/server/ext/skills';

/**
 * The MCP Skills extension (`io.modelcontextprotocol/skills`): procedures an
 * agent can load for a task over this record, served from `skill://` URIs.
 *
 * A tool answers one question; a skill says which tools to call, in what order,
 * and what to do with the results. The skills here encode the same discipline
 * as the on-site assistant's prompt — maturity travels with every claim, an
 * absence from the record is not a no — so an external agent writing a report
 * is held to it too.
 *
 * The files live in `skills/<name>/` as plain Markdown and ship inside the
 * Worker. The SDK builds the catalog (digests, sizes, frontmatter checks) and
 * serves `skills/list`, `skills/get` and `resources/read`.
 */

// Keys are paths relative to `skills/`, e.g. `role-fit/SKILL.md`, which is
// exactly the layout the SDK's catalog expects.
const SKILL_FILES: Record<string, string> = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('./skills/**/*.md', { query: '?raw', import: 'default', eager: true })
  ).map(([path, text]) => [path.slice('./skills/'.length), text])
);

// Same reasoning as the tool list's TTL: the skills ship with the Worker and
// cannot change without a deploy, and every caller gets the same catalog.
const SKILLS_TTL_MS = 5 * 60 * 1000;

let catalog: Promise<SkillCatalog> | undefined;

/**
 * The catalog, built once per isolate. Building hashes every file, so it is
 * not repeated per request; a failed build is not cached, so the next request
 * retries rather than serving no skills until the isolate is recycled.
 */
export function skillCatalog(): Promise<SkillCatalog> {
  if (!catalog) {
    catalog = SkillsExtension.load(memorySkillFiles(SKILL_FILES), {
      // A malformed skill fails the build here and in CI, rather than being
      // skipped with a warning nobody reads.
      strict: true,
      cacheHint: { ttlMs: SKILLS_TTL_MS, cacheScope: 'public' },
    }).catch(error => {
      catalog = undefined;
      throw error;
    });
  }
  return catalog;
}

export interface SkillSummary {
  name: string;
  description: string;
  uri: string;
}

/**
 * Name, description and URI of every skill, read synchronously from the same
 * files the catalog serves — for the surfaces that advertise the skills
 * (llms.txt, the /mcp page, get_profile) and cannot await the catalog.
 *
 * Only the two single-line frontmatter fields are read. A test holds this
 * equal to what `skills/list` returns, so the advertisement cannot drift from
 * the catalog.
 */
export function skillSummaries(): SkillSummary[] {
  return Object.entries(SKILL_FILES)
    .filter(([path]) => /^[^/]+\/SKILL\.md$/.test(path))
    .map(([path, text]) => {
      const frontmatter = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
      const field = (key: string) =>
        frontmatter.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1]?.trim() ?? '';
      return {
        name: field('name'),
        description: field('description'),
        uri: `skill://${path}`,
      };
    })
    .sort((a, b) => a.uri.localeCompare(b.uri));
}
