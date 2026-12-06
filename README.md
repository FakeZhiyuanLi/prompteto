# prompteto

**Prompts worth stealing, from engineers worth following.**

prompteto is a hand-curated index of the prompts, rules files and agent skills that respected engineers have shared publicly: people like [Lauren Tan (@poteto)](https://x.com/poteto), Simon Willison, Mitchell Hashimoto, Kent Beck, Geoffrey Huntley, Harper Reed, Matt Pocock and Jesse Vincent. Each entry is summarised, tagged by the stage of work it helps with, and linked straight to the original.

It's a static site with no build step: `index.html`, a little CSS and JavaScript, and two JSON files.

## Browse it

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. (Opening `index.html` directly from disk won't work, because the page fetches its JSON.)

What you can do:

- **Search** across titles, summaries, techniques, tools and people. Press `/` or `⌘K` to jump to the search box.
- **Filter** by engineer (the row of faces), by stage (Interview, Plan & spec, Build & loop, Test & TDD, Debug, Review & verify, Context & memory, Rules files, Git & ship, Writing), and by type (prompt, skill, rules file, command, workflow…).
- **Open** any card for the full breakdown: what it tells the agent, the techniques it uses, a short quote, a copyable starter prompt, and a button to the original. Use `←` / `→` to step through results, `C` to copy the starter and `Esc` to close.
- **Share** any view: filters and the open prompt live in the URL.

## What's in the index

| Engineer | What's indexed |
| --- | --- |
| Lauren Tan (@poteto) | pstack, poteto-mode, prove-it-works, trusting agents, making corrections stick |
| Simon Willison | Artifacts rules, proofreader, alt text, podcast highlights, function specs, options research, codebase overview |
| Mitchell Hashimoto | Plan-only sessions, scaffold-then-fill, "anything else?", harness engineering, Ghostty's AGENTS.md |
| Geoffrey Huntley | The Ralph loop, gap-analysis planning, no-cheating, search-before-assuming, test rationale |
| Harper Reed | Idea honing, TDD prompt plan, execute-next-step, code review, missing tests |
| Kent Beck | TDD + Tidy First CLAUDE.md, augmented-coding warning signs |
| Andrej Karpathy *(inspired)* | The community CLAUDE.md distilled from his LLM-coding pitfalls post |
| Matt Pocock | grill-me, grill-with-docs, tdd, diagnosing-bugs |
| Peter Steinberger | Global AGENTS.MD, shipping at inference speed |
| Armin Ronacher | /discuss, agentic coding recommendations |
| Dex Horthy (HumanLayer) | Frequent intentional compaction, research → plan → implement |
| Jesse Vincent | Superpowers: brainstorming, writing-plans, TDD, systematic-debugging |
| Boris Cherny | /commit-push-pr, shared CLAUDE.md, verification loops |
| Addy Osmani | Spec-first chunks, human-in-the-loop review |
| Steve Yegge | Beads: ending a session, task tracking, non-interactive shells |
| Kieran Klaassen (Every) | Compound Engineering: /ce-plan, /ce-work, /ce-compound |
| Thorsten Ball | Three tools and a loop (agent tool descriptions) |
| Claude Code team | Lean CLAUDE.md, spec interview, review against spec, specific prompts |

## Content policy

prompteto **links to prompts; it doesn't republish them.** Many of these prompts sit in blog posts and repositories with no stated license, and even the openly licensed ones are best read in context, alongside their authors' explanations.

So every entry has:

- a **summary** and **key points** written in our own words;
- at most **one short verbatim quote** (12 words or fewer, enforced by the validator);
- an optional **starter prompt**: our own condensed wording of the idea, clearly labelled as a distillation, to get you going;
- a **link to the original**, which is always the real thing.

Entries that are *inspired by* someone rather than written by them (for example the Karpathy-inspired CLAUDE.md) carry a `derived` block and are labelled as such in the UI.

## Adding a prompt

1. If the engineer is new, add them to [`data/people.json`](data/people.json).
2. Add an entry to [`data/prompts.json`](data/prompts.json):

```jsonc
{
  "id": "author-short-name",            // lowercase kebab-case, unique
  "title": "What people call it",
  "author": "person-id",                // from people.json
  "kind": "prompt",                     // prompt | skill | rules | command | workflow | collection | tool-spec
  "stages": ["plan", "review"],         // interview | plan | build | test | debug | review | context | rules | ship | write
  "tools": ["Claude Code"],
  "date": "2025-06-25",                 // YYYY, YYYY-MM, YYYY-MM-DD, or null
  "featured": false,                    // true = shows first, marked Essential
  "source": { "url": "https://…", "label": "Where it lives" },
  "license": "MIT",                     // or null if none is stated
  "summary": "One or two sentences, in your own words.",
  "points": ["What it tells the agent, paraphrased", "…"],
  "techniques": ["plan/execute split", "…"],
  "quote": "Optional, verbatim, 12 words max",
  "starter": "Optional short prompt in your own words",
  "derived": { "by": "who packaged it", "note": "why it's attributed this way", "original": "https://…" }
}
```

3. Run the validator, then open a pull request:

```bash
node scripts/validate.mjs
```

## Deploying

Live at **<https://prompteto.betanine.dev/>**, served as static files by nginx on the `vps1` server. The [`deploy/`](deploy/) folder holds everything:

- `deploy/release.sh <rev>` publishes a committed revision (only `index.html`, `assets/` and `data/`) into a timestamped release folder and switches the `current` symlink. Roll back by pointing `current` at an earlier release.
- `deploy/setup.sh` is run once with sudo: it installs the nginx site and gets a Let's Encrypt certificate.
- `deploy/prompteto.betanine.dev.conf` sets a strict Content-Security-Policy. The page has no inline scripts or handlers; it loads only Google Fonts and GitHub avatars from other origins.

It also works on GitHub Pages as is (Settings → Pages → `main` / root).

## License

The code is MIT (see [LICENSE](LICENSE)). The prompts themselves belong to their authors; follow each source's license.
