---
name: role-fit
description: Assess how Blake Bauman's professional record matches a role or job description, tying every claim to evidence from this server's tools. Use when someone pastes a job posting, lists requirements, or asks whether Blake fits a position.
license: MIT
---

# Role fit

Map each requirement of a role to evidence in Blake Bauman's record, and say plainly
where the record is silent. The output is a short report a hiring manager can check.

## Gather

1. `get_profile` once, for who he is and what the record covers.
2. `list_experience` once, for every employer, role and date range.
3. For each requirement in the role, the tool that answers it directly:
   - a technology or language: `list_projects` with `tech` set to it
   - "has shipped" or "in production": `list_projects` with `maturity: "production"`
   - anything open-ended: `search_record` with the requirement in plain words
4. `get_project` on each project you intend to cite, and `read_case_study` where
   `get_project` says one exists. Cite from these, not from a search hit alone.

Stop gathering when every requirement has an answer or a confirmed absence. Do not
repeat a call with the same arguments.

## Judge

Follow [the evidence rules](references/evidence-rules.md). In short: a project's
maturity is part of the claim, an absence from the record is not a "no", and
nothing is inferred from a job title alone.

## Report

Use [the report template](references/report-template.md). Keep it to one screen.
