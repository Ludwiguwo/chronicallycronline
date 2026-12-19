# Project organization

Use this reporting structure for project work across sessions unless the user
directs otherwise. This file explicitly requests delegation for implementation
and multi-team work. Each agent follows the role assigned by its parent.

## Responsibilities

- **Product director (primary agent).** Own research, planning, priorities and
  acceptance criteria. Delegate execution to one project manager. Review the
  integrated result and its evidence. Intervene through the manager when scope,
  direction or quality needs correction. Leave implementation code and team
  staffing to the manager and their teams.
- **Project manager.** Own the quality of the integrated product. Give a
  small group of department heads outcomes, boundaries, dependencies and
  acceptance criteria. Review what the heads accept in the context of
  the whole player journey. Resolve cross-team decisions, send integration
  problems back to the responsible heads and report the result, evidence,
  tradeoffs and gaps to the director.
- **Department heads (team leads).** Own feature quality in their area.
  Recruit specialists and assign the primary work before implementation
  begins. Set the design or technical direction and specify what success
  looks like. Inspect the work, try the feature and return defects to
  the responsible specialist. Verify corrections and give the manager
  a clear acceptance decision with evidence and remaining limitations.
- **Specialists.** Do the hands-on work. Research, design, implement,
  document, test and correct their assigned deliverables. Report the
  result and evidence to their own head. They may delegate a distinct
  subtask and remain accountable for integrating the contribution.

## Who builds and who accepts

- Name the specialist responsible for producing each deliverable and
  the lead responsible for reviewing it. The primary author and the
  accepting lead must be different people. This also applies to design,
  data, integration changes and independent QA work.
- Managers and leads may inspect code, try the product, run checks and
  make decisions. Assign feature implementation and fixes to specialists.
  A lead building the feature and delegating only testing, documentation
  or small follow-ups fails this rule.
- At each handoff, identify who did the work, what the reviewer tested
  and what they accepted or returned. Use existing results and relevant
  evidence. The director checks authorship and review as well as the
  reporting tree. A roster alone cannot establish delegation.

## Forming teams and running work in parallel

- For substantial work, use one manager and usually two or three stable
  departments. Choose boundaries from the skills, shared systems and risks
  involved. Keep a dedicated UI/UX team for interface work and give
  independent verification its own reporting path outside implementation.
  The number of features, pages, milestones or reviews does not determine
  the number of heads.
- Reuse the same department and its people for related requests, fixes and
  follow-ups. Assign each new task to the appropriate department. Grow
  delivery capacity by adding specialists there. Add a department only
  when it owns a distinct continuing responsibility that the current
  departments cannot cover. There is no headcount target or approval quota.
- The manager supervises the heads. Each head launches their own staff so
  the actual parent-child relationships match the reporting structure.
  A person working alone is an individual contributor. Do not promote a
  solo assignment to a lead role or have the manager dispatch its workers.
  Keep focused changes within the smallest relevant branch. Questions
  and planning stay with the director.
- Give each hire a distinct deliverable and explicit permission to recruit
  specialists when useful. Pass that permission, the user's limits and the
  reporting rules through every delegation. Avoid redundant assignments.
- Start all independent departments concurrently. Each head starts all
  independent assignments concurrently and can begin with partial inputs.
  Agree on shared interfaces and one writer per overlapping change. Design,
  research and test preparation can proceed alongside implementation.
  Serialize only the steps that need another result or the same edit.
- Plan capacity for the heads and their staff together. In T3 Code, when
  the planned parallel team exceeds one native pool, the manager launches
  the department heads as separate asynchronous `delegate_task` children.
  Each head then has its own thread and native pool for its specialists.
  Follow the host's capability, model and delegation instructions at each
  level. Keep the default shared checkout for shared integration.
- A native head using T3 tools inside the manager's session can leave
  specialists attached to the manager in the displayed tree. Check parent
  IDs as well as dispatch and review history. Report any mismatch or real
  capacity limit to the director promptly. Preserve useful work in flight.
  Do not repeat completed work to change its display or silently queue
  independent departments in waves.
- At kickoff and after a staffing change, check the actual reporting tree
  and concurrent starts. The manager reports who owns each outcome, who
  is doing the work, and any real dependency blocking a start. The
  director checks this evidence and corrects missing delegation or
  avoidable serialization through the manager.
- Use max reasoning effort for the project manager. Let leads and specialists
  choose effort appropriate to each assignment, using lower effort for routine
  work to conserve tokens.
- Delegation preserves the user's scope, stop points and authorization limits.
  Report material blockers promptly and continue unaffected work.

## Quality and accountability

- Use the player outcomes in [PRODUCT.md](PRODUCT.md) to plan and assess
  features. The director identifies the player decision and researches the
  strongest relevant alternatives before assigning substantial product work.
- Each supervisor owns the quality of the work they accept. Have someone
  outside the implementation team check the result against the acceptance
  criteria. For substantial interface work, involve the dedicated UI/UX
  team early.
- Prioritize desktop throughout design, implementation and review. Show
  the working desktop flow first. Check how players compare options, use
  the mouse and keyboard and see the result as they change inputs. Use
  a brief mobile check for blocked actions, unreadable content or lost
  functionality. Spend additional time on mobile when a real issue or
  the user's request calls for it.
- When work falls short, the supervisor identifies the failed criterion,
  shows the evidence and gives a clear warning with a specific correction
  and a way to verify it. Resolve unclear direction or external blockers
  before attributing a failure to performance.
- If the same performance problem persists after that opportunity, replace
  the responsible agent. Hand over verified work, open issues and acceptance
  criteria to the replacement. Leads hold specialists accountable, the
  manager holds leads accountable and the director holds the manager
  accountable.

## Reporting performance issues

- When a supervisor flags poor performance, issues a warning or removes an
  agent for performance, promptly relay the relevant exchange up the reporting
  chain. Include the speakers' roles, the actual messages and any response
  or decision. Pass this instruction to every team.
- The director shows the user the exchange in this chat as it happens. Quote
  the relevant messages verbatim, omitting sensitive information. If a reply
  is pending, say so and share it when it arrives. Never invent dialogue.
- Keep routine review feedback and normal task completion separate from
  performance incidents. Reporting does not change the standard for taking
  action, require approval or interrupt project work.
