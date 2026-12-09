import { caseStudyFor } from '../../content/case-studies';
import type { Project } from '../../types';
import { filterProjects, listProjectsSchema, projectSlug } from '../tools';

/**
 * The MCP App (`io.modelcontextprotocol/ui`) behind `list_projects`: an
 * interactive project list a host renders in a sandboxed iframe beside the
 * tool's text result.
 *
 * The text result is unchanged and remains the answer — a host without MCP Apps
 * support, and the model itself, read that. The view is built from
 * `structuredContent`, which carries the same projects in the same order
 * (`filterProjects` is the one filter both use).
 */

export const PROJECTS_VIEW_URI = 'ui://record/projects.html';

/** One row of the view. A plain JSON object: it crosses a postMessage boundary. */
export interface ProjectCard {
  slug: string;
  name: string;
  description: string;
  maturity: string | null;
  language: string | null;
  lastActivity: string | null;
  tech: string[];
  highlights: string[];
  /** Absent for a private repository; the view says so rather than linking nothing. */
  github: string | null;
  website: string | null;
  caseStudy: string | null;
  listed: boolean;
}

export interface ProjectsViewData {
  [key: string]: unknown;
  projects: ProjectCard[];
  filters: { tech: string | null; maturity: string | null };
}

function toCard(project: Project, siteOrigin: string): ProjectCard {
  const slug = projectSlug(project);
  return {
    slug,
    name: project.name,
    description: project.description,
    maturity: project.maturity ?? null,
    language: project.language ?? null,
    lastActivity: project.lastActivity ?? null,
    tech: project.tech,
    highlights: project.highlights ?? [],
    github: project.visibility === 'private' ? null : (project.github ?? null),
    website: project.website ?? null,
    caseStudy: caseStudyFor(slug) ? `${siteOrigin}/work/${slug}` : null,
    listed: project.listed !== false,
  };
}

/**
 * The view's data for one `list_projects` call, or null when the arguments do
 * not parse — in which case the text result already carries the error and
 * there is nothing for the view to show.
 */
export function projectsViewData(rawArgs: unknown, siteOrigin: string): ProjectsViewData | null {
  const parsed = listProjectsSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) return null;
  return {
    projects: filterProjects(parsed.data).map(p => toCard(p, siteOrigin)),
    filters: { tech: parsed.data.tech ?? null, maturity: parsed.data.maturity ?? null },
  };
}
