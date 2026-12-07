import { z } from 'zod';

/**
 * How far along a project actually is. Indexed and surfaced to the chatbot so
 * it has concrete language for the difference between something deployed and
 * something that is a working prototype — without it the model reaches for
 * "production-ready" by default and overstates the record.
 */
export const MaturitySchema = z.enum(['production', 'prototype', 'reference', 'archived']);

/**
 * Schema for a project in the resume
 */
export const ProjectSchema = z.object({
  name: z.string(),
  description: z.string(),
  context: z.string().optional(),
  tech: z.array(z.string()),
  github: z.string().optional(),
  website: z.string().optional(),
  year: z.string().optional(),
  status: z.string().optional(),
  visibility: z.string().optional(),
  // Retrieval-facing additions. All optional so existing entries keep validating.
  //
  // `highlights` exist because a single prose `description` embeds as one
  // averaged vector: a question about one specific capability matches it only
  // weakly. Each highlight becomes its own chunk.
  highlights: z.array(z.string()).optional(),
  // Alternate names a visitor might use ("the MCP gateway", "felix harness").
  // Feeds both the chunk title line and the guardrail's on-topic matching, so
  // adding a project no longer means hand-editing a keyword list.
  aliases: z.array(z.string()).optional(),
  role: z.string().optional(),
  org: z.string().optional(),
  language: z.string().optional(),
  maturity: MaturitySchema.optional(),
  // Date of the most recent push to the repository (YYYY-MM-DD), maintained by
  // `pnpm run sync:github`. Hand-written `year` strings do not change when you
  // push, so "what is the most recent project?" was being answered from data
  // that silently went stale.
  lastActivity: z.string().optional(),
  // Whether the project appears in the rendered list. Absent means listed.
  //
  // Deliberately separate from `visibility`, which describes the repository.
  // A project can have a public repo and still not earn a slot on the page, and
  // conflating the two would make the chunker announce "Repository: private, no
  // public source available" about a repo anyone can clone.
  //
  // Unlisted projects stay indexed, so the assistant can still discuss them.
  listed: z.boolean().optional(),
});

/**
 * Schema for work experience entry
 */
export const ExperienceSchema = z.object({
  company: z.string(),
  role: z.string(),
  years: z.string(),
  description: z.string(),
  // Same reasoning as ProjectSchema.highlights: without these, "what did Blake
  // use at Capgemini?" has nothing to retrieve but one averaged paragraph.
  highlights: z.array(z.string()).optional(),
  tech: z.array(z.string()).optional(),
  location: z.string().optional(),
  clientContext: z.string().optional(),
});

/**
 * Schema for recognition/awards entry
 */
export const RecognitionSchema = z.object({
  title: z.string(),
  year: z.string(),
  description: z.string(),
});

/**
 * Schema for section intro copy
 */
export const SectionIntrosSchema = z.object({
  tools: z.string(),
  exploring: z.string(),
  projects: z.string(),
  contact: z.string(),
});

/**
 * Schema for the blockquote with highlighted word
 */
export const BlockquoteSchema = z.object({
  text: z.string(),
  highlight: z.string(),
});

/**
 * Schema for the full resume data structure
 */
export const HeroSchema = z.object({
  headline: z.string(),
  /** The phrase inside `headline` that sets in italic. */
  emphasis: z.string().optional(),
  subheadline: z.string(),
});

/**
 * Schema for editorial copy used in the resume UI
 */
export const CopySchema = z.object({
  subhead: z.string(),
  // The four layers the Position prose argues for, each naming the project
  // that is that layer. Set as the section's margin column, so the argument can
  // be scanned and each layer reached in one click.
  positionLayers: z.array(z.object({ layer: z.string(), project: z.string() })),
  artifactHeading: z.string(),
  artifactSubhead: z.string(),
  colophon: z.string(),
  // The colophon's note that the page is also an MCP server. Optional so the
  // schema keeps validating a record that predates the endpoint.
  mcp: z.string().optional(),
});

export const ResumeDataSchema = z.object({
  name: z.string(),
  title: z.string(),
  location: z.string(),
  hero: HeroSchema.optional(),
  email: z.string(),
  phone: z.string().optional(),
  linkedin: z.string(),
  github: z.string(),
  website: z.string(),
  skills: z.array(z.string()),
  tools: z.union([z.array(z.string()), z.record(z.string(), z.array(z.string()))]),
  exploring: z.union([z.array(z.string()), z.record(z.string(), z.array(z.string()))]),
  projects: z.array(ProjectSchema),
  experience: z.array(ExperienceSchema),
  recognition: z.array(RecognitionSchema).optional(),
  summary: z.array(z.string()),
  blockquote: BlockquoteSchema,
  sections: SectionIntrosSchema,
  copy: CopySchema.optional(),
  bluesky: z.string().optional(),
  // Further profiles of the same person, emitted as schema.org `sameAs`. Every
  // one that points back here corroborates which Blake Bauman this is.
  profiles: z.array(z.object({ network: z.string(), url: z.string() })).optional(),
  // Site-relative path to a portrait, used as the Person image in JSON-LD.
  image: z.string().optional(),
  // Last substantive edit to the record (YYYY-MM-DD): sitemap lastmod and
  // ProfilePage dateModified.
  updated: z.string().optional(),
});

/**
 * Schema for chunk metadata used in vector storage
 */
export const ChunkTypeSchema = z.enum([
  'personal',
  'skills',
  'experience',
  'tools',
  'exploring',
  'projects',
  'summary',
  'recognition',
  'ai_context',
]);

// Vectorize metadata values must be primitives, so list-shaped fields (topics)
// are stored comma-joined rather than as arrays.
export const ChunkMetadataSchema = z.object({
  type: ChunkTypeSchema,
  section: z.string(),
  text: z.string(),
  // Human-readable name for the thing this chunk is about ("felix",
  // "Adobe — Principal Technical Architect"). Rendered as a source chip in the
  // UI and used as the chunk's first embedded line.
  title: z.string().optional(),
  // The entity this chunk came from, so several chunks of one project can be
  // collapsed to a single citation.
  sourceId: z.string().optional(),
  topics: z.string().optional(),
  kind: z.string().optional(),
  company: z.string().optional(),
  role: z.string().optional(),
  years: z.string().optional(),
});

/**
 * Schema for a single vector match result
 */
export const VectorMatchSchema = z.object({
  id: z.string(),
  score: z.number(),
  metadata: ChunkMetadataSchema.optional(),
});

/**
 * Schema for Vectorize query response
 */
export const VectorQueryResultSchema = z.object({
  matches: z.array(VectorMatchSchema),
  count: z.number(),
});

// Export inferred types
export type Project = z.infer<typeof ProjectSchema>;
export type Experience = z.infer<typeof ExperienceSchema>;
export type Recognition = z.infer<typeof RecognitionSchema>;
export type ResumeData = z.infer<typeof ResumeDataSchema>;
export type Maturity = z.infer<typeof MaturitySchema>;
export type ChunkType = z.infer<typeof ChunkTypeSchema>;
export type ChunkMetadata = z.infer<typeof ChunkMetadataSchema>;
export type VectorMatch = z.infer<typeof VectorMatchSchema>;
export type VectorQueryResult = z.infer<typeof VectorQueryResultSchema>;
