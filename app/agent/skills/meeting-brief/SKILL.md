---
name: meeting-brief
description: Prepare a one-page brief on Blake Bauman before an interview, call or meeting, drawn only from this server's record. Use when someone is about to talk to Blake and wants to know who he is, what he has built recently, and what to ask.
license: MIT
---

# Meeting brief

A brief someone can read in two minutes before talking to Blake Bauman. Everything in
it comes from this server's tools; nothing is added from elsewhere.

## Gather

1. `get_profile` for the identity sentence, location and links.
2. `list_experience` for the current role and the arc before it.
3. `list_projects` with `maturity: "production"` for shipped work, then
   `list_projects` with no filter for what is most recent.
4. `read_case_study` on the one or two projects most relevant to the meeting's
   purpose, if they have one.

If the person said what the meeting is about, add one `search_record` call with
that topic in plain words.

## Write

```markdown
## Blake Bauman: brief

**Who:** <the identity sentence from get_profile>
**Now:** <current role and employer, with start date>
**Before:** <two or three prior roles, one line each>

**Recent work**
- <project> (<maturity>): <one line on what it does>

**Shipped**
- <production projects, one line each>

**Good questions to ask**
- <two or three, grounded in a specific project or case study>
```

Keep the record's maturity labels on every project. Do not describe a prototype as
shipped, and do not fill a section the record leaves empty; leave it out instead.
