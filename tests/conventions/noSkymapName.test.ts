/**
 * No live file names the product "skymap": the rename to CosmoMap leaves no stray old name behind.
 * History (completed plans and specs, research, grill sessions, the powers-of-ten notes, archived
 * plans, ADR bodies) and the rename plan itself keep what was written. What must outlive the rename
 * until the cut (docs/superpowers/plans/2026-12-20-cosmomap-rename.md, "The cut") is allowed one
 * literal token per file below; the cut deletes the entries, and the test then forbids the token.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const HISTORY = [
  /^package-lock\.json$/,
  /(^|\/)completed\//,
  /^docs\/research\//,
  /^docs\/grill-sessions\//,
  /^docs\/powers-of-ten\//,
  /^docs\/superpowers\/plans\/archive\//,
  /^docs\/adrs\//,
  /^tests\/conventions\/noSkymapName\.test\.ts$/, // this file names what it forbids
  /^docs\/superpowers\/plans\/2026-12-20-cosmomap-rename\.md$/,
];

type Allowed = { token: string; why: string; files: string[] };

const OUTREACH = 'docs/superpowers/plans/2026-05-05-outreach-and-promotion';

const ALLOWED: Allowed[] = [
  {
    token: 'skymap-data',
    why: 'the R2 bucket keeps its name; visitors only see data.cosmomap.org',
    files: [
      '.env.production',
      'package.json',
      'docs/DEPLOY.md',
      '.github/workflows/live-dataset.yml',
      'tools/deploy/syncR2.ts',
      'tools/deploy/uploadSiteMedia.sh',
    ],
  },
  {
    token: 'skymap.rulkens',
    why: 'the old app host and its workers.dev previews stay served and CORS-allowed until cut step 9',
    files: ['docs/DEPLOY.md', 'tools/deploy/r2Cors.json'],
  },
  {
    token: '`skymap` Worker',
    why: 'the old Worker keeps deploying main until the cut, then stays frozen as the way back',
    files: ['docs/DEPLOY.md', 'docs/backlog/2026-12-21-path-deep-links.md'],
  },
  {
    token: '`skymap` redirector',
    why: 'same Worker, named in the backlog index line',
    files: ['docs/BACKLOG.md'],
  },
  {
    token: 'rulkens/skymap',
    why: 'the GitHub repo is renamed at cut step 6; a cosmomap link would 404 before that',
    files: [
      '.claude/skills/ship/SKILL.md',
      'ATTRIBUTIONS.md',
      'CITATION.cff',
      'README.md',
      'package.json',
      'public/llms.txt',
      'packages/website/src/content/docs/guide/dome-setup.mdx',
      'src/components/Splash/Splash.tsx',
      'tests/packages/website/linkIcon.test.ts',
      'tools/famous-curator/plugin/apiPlugin.ts',
      'tools/famous/buildFamousThumbs.ts',
      'tools/fetch/fetchSbdbDiameters.ts',
      'docs/backlog/2026-09-21-dead-host-set-browser-check.md',
      `${OUTREACH}/TODO.md`,
      `${OUTREACH}/task-0-release.md`,
      `${OUTREACH}/task-1-repo-polish.md`,
      `${OUTREACH}/task-3-joss-paper.md`,
      `${OUTREACH}/task-6-rnaas.md`,
    ],
  },
];

const git = (args: string[]) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n');

/** One `git grep` over the text files, not a read per file: the repo holds large data files. */
function offenders(): string[] {
  const live = (file: string) => !HISTORY.some((re) => re.test(file));
  const names = git(['ls-files']).filter((file) => live(file) && /skymap/i.test(file));
  const lines = git(['grep', '-I', '-n', '-i', 'skymap']).filter((hit) => {
    const [file = '', , ...rest] = hit.split(':');
    if (!live(file)) return false;
    const tokens = ALLOWED.filter((entry) => entry.files.includes(file)).map((e) => e.token);
    const text = tokens.reduce((acc, token) => acc.split(token).join(''), rest.join(':'));
    return /skymap/i.test(text);
  });
  return [...names.map((name) => `${name} (the file name)`), ...lines].filter(Boolean);
}

describe('the rename to CosmoMap', () => {
  it('no live file names skymap', () => {
    const found = offenders();
    expect(found, found.join('\n')).toEqual([]);
  });

  it('every allowlist entry is still needed', () => {
    const stale = ALLOWED.flatMap((entry) =>
      entry.files
        .filter((file) => !readFileSync(file, 'utf8').includes(entry.token))
        .map((file) => `${entry.token} in ${file}`),
    );
    expect(stale).toEqual([]);
  });
});
