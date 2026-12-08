# Shot — screenshot of any deep link

`npm run shot` opens each link in headless Chromium (or Firefox, with `--browser firefox`), waits
for the app to settle on it, and writes a JPEG (or PNG) of what the app shows. It prints one
absolute path per shot on stdout and everything else on stderr.

## Usage

```bash
npm run shot -- 'focus=body-saturn' --url http://localhost:5174   # against your dev server
npm run shot -- 'https://skymap.example/?dome#focus=body-saturn&t=1' --url http://localhost:5174
npm run shot -- 'focus=body-saturn'                               # starts its own dev server
npm run shot -- 'focus=body-saturn' --build                       # production build + preview
```

A link is a full share URL, a bare hash body (`focus=…`, with or without `#`), or `?query#hash`.
Origin and path are dropped: the shot always comes from the server the tool talks to. Several
links make several shots in one run.

## Flags

| flag               | default    | meaning                                                             |
| ------------------ | ---------- | ------------------------------------------------------------------- |
| `--url <base>`     | none       | Reuse a running server; never started or stopped. No query or hash. |
| `--build`          | off        | Rebuild into `tools/shot/.build` and serve it. Conflicts `--url`.   |
| `--out <file>`     | see below  | Output file; one link only.                                         |
| `--size WxH`       | `1600x900` | Viewport in CSS pixels.                                             |
| `--dpr <n>`        | `2`        | Device pixel ratio; the image is size × dpr.                        |
| `--png`            | off        | Lossless PNG instead of the default JPEG (quality 90).              |
| `--hide-ui`        | off        | Adds `cinema` to the link's query unless it is already there.       |
| `--hide-labels`    | off        | Turns every label off before the shot.                              |
| `--timeout <sec>`  | `30`       | How long to wait for the link to settle.                            |
| `--browser <name>` | `chromium` | `chromium` or `firefox`; see [Firefox](#firefox).                   |

With neither `--url` nor `--build` the tool runs `vite` on a free port from its own checkout.

`--hide-labels` also hides the selection ring and structure markers (the passes in
`tools/utils/capture/hiddenPasses.ts`). A relative `--out` and `data/shots/` resolve against the
project root, where `npm run` starts the tool.

## Output

Shots land in `data/shots/<subject>-<YYYYMMDD-HHMMSS>.jpg` (`.png` under `--png`; local time, gitignored). The subject is
the first of `focus`, `exhibit`, `tour`, `clip` in the hash, else `shot`; a second shot of the same
subject in one run gets `-2`, `-3`, ….

An `--out` file ending in `.png` is written as PNG without `--png`; any other name is JPEG, and
`--png` with such a name is an error.

## Capture path

Before shooting, the tool awaits `window.__skymap.settled()`. It resolves after two frames in a
row with nothing left to wait for: no focus flight or frame turn, no asset loading (including one
the destination only asks for once the camera nears it, such as a cosmic-web density cube), no
Layer still streaming tiles, no fade or label animation, and no frame that threw (a throwing frame
draws nothing, so the canvas would be blank). It never times out itself; `--timeout` is the
deadline. `window.__skymap.unsettled()` lists what it still waits for. Auto-rotate and a playing
clock do not hold it back; a playing `clip` or `tour` is not waited for either.

### Page stability

- **Code**: the page keeps the code it booted with. After boot the tool drops Vite's HMR messages,
  so an edit elsewhere in a shared tree can't hot-swap a module or reload the page mid-shot.
- **Wrong view**: a reload during boot (Vite's dependency-optimize reload) reopens the link itself.
  Reloading in place would boot from the hash the app has rewritten, which no longer carries `pose`.
  A page that reloads after boot fails the shot.

With `--hide-ui` the image is read straight from the WebGPU canvas (`toBlob`, in the same task as a
fresh frame, since a presented WebGPU canvas is cleared), so no page chrome can leak in; otherwise,
and whenever that read fails (stderr says so), it is a Playwright page screenshot.

## Firefox

`--browser firefox` runs Playwright's own Firefox build (`npx playwright install firefox`), to see
the app through naga, Firefox's WGSL compiler, instead of Chromium's Tint. It needs a GPU: Firefox
has no software adapter, so with no WebGPU adapter the run fails instead of falling back.

Both browsers log an uncaptured WebGPU error as a console warning, not an error; the shot reports
those as `page webgpu: …` lines beside the page's console errors. A frame whose command buffer
holds an invalid pipeline draws nothing in Firefox, so the canvas reads back empty and the shot is
black.

## Cloud containers (no GPU, no local data)

A Claude Code cloud container has no `public/data/` and no GPU. Serve the catalogs from R2 instead;
R2's CORS rule admits `http://localhost:5173` only, so keep the default port:

```bash
VITE_DATA_BASE_URL=https://skymap-data.rulkens.com npm run dev   # leave running
npm run shot -- 'focus=body-saturn' --url http://localhost:5173
```

The rest is automatic, in `launchChromium` (`tools/utils/browser/`). If Playwright's pinned browser
is missing, it uses the container's own Chromium at `/opt/pw-browsers/chromium`. With no WebGPU
adapter it relaunches on SwiftShader and installs `installSoftwareCanvas`, because presenting a
WebGPU canvas there destroys the device. Each screenshot then grabs the last frame from the GPU into
an overlay canvas, which takes about 15 s at 1280×720, so a shot takes a minute or two.
`npm run perf` timings are meaningless on SwiftShader, and `record`'s raw CDP captures get no frame.

## Timeouts and exit code

A link that does not settle within `--timeout` still gets an image of whatever is on screen, with a
notice on stderr naming what it still waited for (`camera flight`, `asset <key> loading`,
`last frame threw`, …). Every other browser call is bounded too, so a Chromium whose GPU process
wedges (seen while another browser held the GPU) fails the shot instead of hanging the run; a
launch whose WebGPU probe wedges is retried once. A link whose boot throws is reported on stderr and the remaining links still run.
The exit code is 1 if any shot timed out, errored or wrote no file; page console errors alone do
not change it.

## Wrong-checkout warning

If the server reports a different checkout than the one the tool runs from, a warning naming both
paths goes to stderr, once per run. A production build reports none. `npm run perf` prints the same warning.
