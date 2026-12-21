# GPU device-loss recovery

**Readiness:** `needs-design` · deferred by the pipelines-as-data plan (#1232).

**Problem.** When the GPU device is lost (driver reset, tab backgrounded on some phones), nothing rebuilds it: the canvas stays blank until a reload.

**Shape.** Renderers are values (`createRenderer(device, def)`), pipelines compile from specs and resources from `ResourceSpec`s, so a new device could re-materialise every renderer from its def. What needs design: who owns the re-create (engine bootstrap), how Layer runtimes swap their renderer values, and what CPU state (uploads, bakes) must be replayed.
