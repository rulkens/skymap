# Copy exemplars

The owner's taste in copy, taken from his own marks: lines he kept, rewrote or cut, with his reason where he gave one.
The `copy` skill (`.claude/skills/copy/SKILL.md`) feeds 3 to 5 of these to the writer as examples to aim at, not rules.
Every owner pick or "none, because…" from a copy round is appended under **Picks**, newest first.

Sources: the website review overlay's marks in `.superpowers/site/review/*.json` (main checkout, gitignored), harvested
2026-11-10. "Why" in quotes is the owner's own text; "why (inferred)" is ours, from a mark he left without a reason.

## Kept (and why)

1. **About page, opening paragraph** (`about.json`)
   > CosmoMap is a free, open-source web app that draws the mapped universe in three dimensions at true scale. Catalogued
   > stars, galaxies and quasars sit where published surveys put them. You fly the camera from a park in Copenhagen to
   > the edge of the observable universe in one continuous scene. It runs in a current browser, with no account and
   > nothing to install. The sources are named, and the site says which parts are measured, which are derived and which
   > are drawn.

   Why (inferred): plain declaratives, one fact per sentence, one real place (a park in Copenhagen), the claim backed by
   where it comes from. No adjective does the selling.

2. **Classroom page, intro** (`classroom.json`), kept with a note
   > Distances in space are hard to feel from a page. In CosmoMap your pupils fly across them, from the Moon to the
   > galaxies, at true scale.

   Why: "should be a one line". The idea is right; two sentences are one too many.

## Rewritten (before → his version, why)

3. **Classroom lesson question** (`classroom.json`)
   - Before: "Nobody has taken this picture. How could we know the shape of a galaxy we are inside?"
   - His version: **"Nobody has ever taken a picture of the milky way. How do we know its shape?"**

   Why (inferred): names the object instead of "this picture"; drops the clever clause ("a galaxy we are inside");
   asks the plain question a pupil would ask. A real question is fine; a rhetorical one is not.

## Cut (why)

Cut by the owner himself:

4. "The first needs no preparation." (`classroom.json`). Why (inferred): a side remark; nobody needs it to act.
5. "The planets’ orbits from above" (`classroom.json`, a lesson title over its picture). Why (inferred): restates the
   picture; the question under it ("How many times wider is Neptune’s?") carries the lesson.
6. "Each link opens what its line says." (`docs-guide-sharing.json`). Why (inferred): talks about the text itself.
7. The whole "Worked examples" block on the sharing page (`docs-guide-sharing.json`): eight sample links with a line
   each. Why (inferred): a list of examples where the reader wanted the rule; the reference page already has the links.
8. "CosmoMap is a free, open-source web app that draws the mapped universe in three dimensions at true scale. These pages
   document what it does, the data it is built from and how it draws that data." (`docs.json`). Why (inferred): the
   first sentence repeats the about page; the second announces the pages instead of being them.
9. "Tour controls / next, previous, pause and leave, by button or by key" (`features.json`, a term and its line).
   Why (inferred): interface mechanics on a page about what you can see.
10. "Captions / a heading and a sentence or two at each step" (`features.json`). Why (inferred): the same, a format
    detail nobody chooses the app for.

Proposed by a review agent on `/docs/start/scene/` and left marked "cut" by the owner (`docs-start-scene.json`; the
reason is the agent's, so weigh these below his own marks):

11. "Everything CosmoMap draws, from a park in Copenhagen to the edge of the observable universe, nearest first, and
    whether it is measured, derived or drawn." Why: announces the page; the title and the table already say it.
12. "The last column gives the main class. Most things combine the three, and each section says which part is which."
    Why: explains how to read the page; the page shows it.
13. "The search has 18 places on Earth; see Finding things." Why: a count that goes stale, plus a pointer elsewhere.
14. "The Moon orbits Earth at an average of 384,400 km, which light covers in about 1.3 seconds." Why: a true fact
    that answers a question the page did not ask.
15. "…less accurately than a planet’s: the Moon follows an average orbit, while the planets are corrected against
    NASA’s positions". Why: method detail; "Derived: its position" already answers the question.
16. "…, which is Solar System Scope’s, like the planets’". Why: a credit; it belongs with the credits.
17. "Up to 12.9 million load, depending on the data size. The app names 118 of them." Why: two counts that go stale.
18. "Andromeda (M31) is about 2.5 million light-years away (761 kiloparsecs, plus or minus 11 kiloparsecs)." Why: one
    object's distance on a page about what is drawn; error bars are precision theatre in running text.
19. "Laniakea is the supercluster of galaxies that contains the Milky Way, defined by the flow of galaxies towards its
    centre." Why: a definition; that is the glossary's and the card's job.
20. "by the Monte Carlo Physarum Machine". Why: names the algorithm where "computed from the positions of SDSS
    galaxies" is enough.
21. "That is a present-day distance in a flat Lambda-CDM model, the standard model of cosmology, with Planck 2018
    parameters, which is why it exceeds the age of the universe in years." Why: the model behind the number, stacked
    into one sentence.
22. The whole "What is not here" section. Why: it lists what is absent; the reader asked about what they see.

## His words on copy

- "plain english. really. i cant say this enough." (2026-09-21)
- "no LLM-style metaphors" (the Literal-and-short ruling in `ui-ux.md` § Copy)
- On feature lines: "You are being too pedantic… show some leniency when it comes to app features" and "Just use what I
  said" (2026-10-23). Science and data claims stay strictly true.

## Picks

Newest first. One entry per line the owner chose from, in this shape:

```
- YYYY-MM-DD · <surface: exhibit/palette/site> · <line id>
  - Picked: "<text>" (register: <name>)
  - Passed over: "<text>", "<text>"
  - Why: "<his words, or none given>"
```

A "none, because…" answer goes in the same shape with `Picked: none` and his reason under Why.

- 2026-12-03 · site source note · polyphorm description (after the 2MRS field moved to our own MCPM workbench)
  - Picked: kept the current text, "The program and the method behind the two density fields of the cosmic web."
  - Passed over: "The method behind both density fields of the cosmic web, and the program it was first built into." (recommended), "The program the cosmic web method was first built into.", "The Monte Carlo Physarum Machine, the method behind both density fields, and the first program to run it."
  - Why: none given
- 2026-12-03 · site source note · polyphorm shows
  - Picked: kept the current text, "“Cosmic Web (2MRS)” switch under Cosmic web density. Off at first."
  - Passed over: "“Cosmic Web (SDSS)” and “Cosmic Web (2MRS)” switches under Cosmic web density." (recommended), "“Cosmic Web (2MRS)” switch under Cosmic web density, a field CosmoMap computes with the same method. Off at first."
  - Why: none given
- 2026-12-03 · exhibit · cosmicWeb Software source link
  - Picked: kept "Software · Polyphorm · GitHub" (recommended)
  - Passed over: role relabelled "First software", a second Software row for the MCPM workbench
  - Why: none given
- 2026-11-26 · exhibit · qq8 label
  - Picked: "The flyby of 2026 QQ8" (register: plain; the judge's top)
  - Passed over: "Asteroid 2026 QQ8", "2026 QQ8 passes Earth"
  - Why: none given
- 2026-11-26 · exhibit · qq8 lede
  - Picked: "Asteroid 2026 QQ8 spent 225 days held by Earth's gravity. The line around Earth is its path, the circle the Moon's orbit." (register: on screen; the judge ranked it third, the only one that tells the two lines apart)
  - Passed over: "The line around Earth is the path of 2026 QQ8. For most of 2026, Earth's gravity held it." (the judge's top), "Astronomers first saw 2026 QQ8 on 19 August 2026, near its closest pass. The line around Earth is the path worked out from their measurements."
  - Why: none given
- 2026-11-26 · exhibit · qq8 capture section
  - Picked: "Captured for 225 days / From 26 April to 7 December 2026, the rock moved too slowly to escape Earth's gravity. Measured from the line between Earth and the Sun, it went three quarters of the way round us. Less than one full turn makes it a flyby." (register: plain; the judge's top)
  - Passed over: "Traced back and forward / Bryce Bolin's team used 71 positions of the rock…" (how we know), "Close to Earth's year / The rock goes round the Sun every 359 days…" (plain)
  - Why: none given
- 2026-11-26 · exhibit · qq8 timeline events
  - Picked: "Approach", "Captured", "Closest pass", "Capture ends" (register: plain; the judge's top for each)
  - Passed over: "Heading for Earth", "Still free"; "Too slow to escape", "Held by Earth"; "Closest to Earth", "1.4 Moon distances"; "Free again", "Leaves Earth's hold"
  - Why: none given
- 2026-11-26 · exhibit · qq8 size section
  - Picked: "Size from brightness / Telescopes see the rock only as a point of light. Bryce Bolin's team worked out its size from how bright it is. It is 1.4 to 2.5 metres across, depending on how much light its surface reflects." (register: how we know; the judge ranked it second)
  - Passed over: "Two to five cars / 2026 QQ8 weighs 3 to 8 tonnes, as much as two to five family cars. It is 1.4 to 2.5 metres across." (human scale, the judge's top), "About 1.6 metres / 2026 QQ8 is 1.4 to 2.5 metres across. It weighs 3 to 8 tonnes…"
  - Why: none given
- 2026-11-26 · exhibit · qq8 origin section
  - Picked: "Moon or asteroid belt? / 2026 QQ8 may be a piece of the Moon or a rock from the asteroid belt. The colours measured in November 2026 fit both." (register: plain; the judge ranked it third)
  - Passed over: "Colours from three telescopes / Bryce Bolin's team measured the rock's colours with three large telescopes in November 2026…" (how we know, the judge's top), "From the Moon? / The circle around Earth is the Moon's orbit. The rock may be a piece of the Moon itself…"
  - Why: none given
- 2026-11-26 · palette · qq8 blurb
  - Picked: "A small asteroid held by Earth's gravity from April to December 2026." (register: plain; the judge's top)
  - Passed over: "The small rock that travelled with Earth for 225 days in 2026."
  - Why: none given
- 2026-11-13 · app meta · title (index.html title, og, twitter)
  - Picked: "CosmoMap: the mapped universe at true scale, in your browser" (register: plain, the site's own title)
  - Passed over: "CosmoMap: fly from Earth to the cosmic web at true scale", "CosmoMap: the mapped universe at true scale"
  - Why: none given
- 2026-11-13 · app meta · description (meta, og, twitter, JSON-LD)
  - Picked: "CosmoMap draws the mapped universe in 3D at true scale, from Earth and the planets to stars, galaxies and the cosmic web. Free, no account, in a current browser." (register: plain; the judge ranked it third)
  - Passed over: "Fly from a Copenhagen park to the cosmic web in one continuous scene built from star and galaxy catalogues. Free, no account, in a current browser." (the site's own, the judge's top), "Catalogued stars and galaxies sit where published surveys put them. Fly from Earth to the cosmic web at true scale. Free, no account, in a current browser."
  - Why: none given
- 2026-11-10 · exhibit · cosmicFlows lede
  - Picked: "These ribbons show which way galaxies fall once the expansion of space is taken away. The Milky Way is falling too." (register: on screen)
  - Passed over: "Space carries the galaxies apart as it expands. With that expansion removed, each ribbon shows which way the galaxies near it are falling.", "The Milky Way is on one of these ribbons. Each one shows where galaxies fall once the expansion of space is removed."
  - Why: none given
- 2026-11-10 · exhibit · cosmicFlows what you're seeing
  - Picked: "The colour of a ribbon is its speed. Blue is the slow flow, and near-white is 1,200 km/s or faster. The ribbons run out of emptier regions and into crowded ones." (register: on screen)
  - Passed over: "The Milky Way is on one of these ribbons and moves at about 600 km/s. At that speed you would cross from Earth to the Moon in about eleven minutes." (the judge's top pick), "Each ribbon shows which way matter is falling at every point along it. The ribbons start in emptier regions and end where galaxies crowd together."
  - Why: none given
- 2026-11-10 · exhibit · cosmicFlows how it was made
  - Picked: "Nobody can see a galaxy move in a lifetime. So how do we know it moves? Its redshift, the stretching of its light, disagrees with its distance, and the difference is its own speed towards or away from us." (register: visitor's question)
  - Passed over: the plain and how-we-know options (copy-options run)
  - Why: none given
- 2026-11-10 · exhibit · cosmicFlows Laniakea
  - Picked: "In 2014 Brent Tully’s team mapped where galaxies, ours included, fall towards the Great Attractor. They named the region Laniakea, Hawaiian for “immense heaven”. It is 520 million light-years across." (register: how we know)
  - Passed over: the you-are-here and plain options
  - Why: none given
- 2026-11-10 · exhibit · cosmicWeb lede
  - Picked: "Every galaxy, ours included, sits somewhere in this web. Its strands and knots surround nearly empty voids." (register: you are here)
  - Passed over: the on-screen and plain options
  - Why: none given
- 2026-11-10 · exhibit · cosmicWeb what you're seeing
  - Picked: "The colour is density. Black is a void, almost empty. Pink is a filament, and pale yellow is a knot, where filaments cross and clusters of galaxies form." (register: on screen)
  - Passed over: the you-are-here and plain options
  - Why: none given
- 2026-11-10 · exhibit · cosmicWeb how it was made
  - Picked: "A slime mould, Physarum polycephalum, grows a network of tubes between pieces of food. In 2020 astronomers first used a simulated one to trace the cosmic web, with galaxies as the food. Here it grew from about 325,000 Sloan galaxies and a second survey of the sky near us." (register: how we know, story)
  - Passed over: the two-surveys and people options
  - Why: none given
- Pattern so far: the owner picked "on screen" for every What-you're-seeing line and the lede that names what is visible; story/people registers won the how-we-know sections.
