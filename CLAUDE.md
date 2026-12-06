## Agent skills

### Issue tracker

Issues and specs live as GitHub Issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Visual work

The maintainer doesn't write code. Agents build everything, including UI; the maintainer shapes the look by comparing options. For any visual ticket (popup, style packs, onboarding, settings):

1. **Question round first.** If the direction is unclear, ask a few short questions before building.
2. **Several variants.** Build 2–4 clearly different sketches/prototypes, not small tweaks of one idea. Post screenshots/GIFs on the issue, each with a one-line note on what makes it different.
3. **Pick and combine.** The maintainer picks one or combines parts of several; build that and iterate on feedback.
4. **Approval.** Close only after the maintainer approves the final screenshot/GIF.
