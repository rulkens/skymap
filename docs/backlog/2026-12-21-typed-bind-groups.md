# Typed bind groups checked against the layout spec

From the pipelines-as-data effort, which put every layout in a `bindGroupLayoutSpec` const (packages/shared/src/services/gpu/pipelines/).

**Problem.** `device.createBindGroup({ layout, entries })` takes free-form entries. A resource of the wrong kind (a buffer where the spec has a texture) or a missing binding fails only at bind-group creation, and only on a real GPU. The fake device checks a bind group's layout against the pipeline, not its resources against the layout.

**Idea.**
- `bindGroupLayoutSpec` keeps its entries as a literal tuple type.
- `bindGroup(device, SPEC, resources)` takes the resources positionally, typed from that tuple. A type error means a wrong kind or a wrong count.
- Sweep every `createBindGroup` (about 100 sites).

**Cost.** One generic type, one helper and the sweep. TypeScript's inference over `as const` entry tuples needs a spike first.
