# Capability-selected pipeline specs (dual-source)

**Problem.**
- The atmosphere shell (`src/layers/body/atmosphere/render/atmosphereShellRenderer.ts`) and aerial perspective (`aerialPerspectiveRenderer.ts`) each compile a multiply/add pipeline pair and a dual-source variant at boot.
- A device uses one or the other, so desktop GPUs with `dual-source-blending` compile 4 pipelines they never draw.

**Idea.** The spec functions take the device's features (`{ dualSource }`) and return only the pipelines that device draws. Phones likely lack dual-source blending and gain nothing, so the win is desktop boot only.

**Cost.** Small: two spec functions and their tests.
