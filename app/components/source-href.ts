import { resumeData } from '@/chat/data';

/** Case-study slugs, listed here rather than imported: the case studies carry
 *  their diagrams as JSX, and the chat chunk has no reason to load them. */
const CASE_STUDY_SLUGS = new Set(['felix', 'memoturn', 'fold']);

const PROJECT_TARGETS = new Map<string, string>();
for (const project of resumeData.projects) {
  const slug = project.name.toLowerCase();
  const target = CASE_STUDY_SLUGS.has(slug)
    ? `/work/${slug}`
    : (project.github ?? project.website ?? null);
  if (!target) continue;
  PROJECT_TARGETS.set(slug, target);
  for (const alias of project.aliases ?? []) {
    if (!PROJECT_TARGETS.has(alias.toLowerCase())) PROJECT_TARGETS.set(alias.toLowerCase(), target);
  }
}

const COMPANIES = new Set(resumeData.experience.map(exp => exp.company.toLowerCase()));

/**
 * Where a citation chip should take the reader, or null when the source has no
 * page of its own (the profile, the skills list, a background note).
 *
 * The chips are the answer's provenance, and provenance that cannot be opened
 * is a claim rather than a citation.
 */
export function sourceHref(source: { label: string; title: string }): string | null {
  const title = source.title.trim().toLowerCase();

  if (CASE_STUDY_SLUGS.has(title)) return `/work/${title}`;

  if (source.label === 'Projects' || source.label === 'Case study') {
    return PROJECT_TARGETS.get(title) ?? null;
  }

  if (source.label === 'Relevant Experience' || source.label === 'Recognition') {
    return '/#record';
  }

  if (COMPANIES.has(title)) return '/#record';

  return null;
}

export function isExternal(href: string): boolean {
  return /^https?:\/\//.test(href);
}
