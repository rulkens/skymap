# Samplers as spec consts

**Problem.** About 25 files call `device.createSampler({...})` inline. These are the last device objects still described in code rather than as data, now that pipelines, modules and layouts go through the materialiser (`packages/shared/src/services/gpu/pipelines/`).

**Idea.**
- `GPUSamplerDescriptor` consts with a per-device cache: `sampler(device, SPEC)`.
- Extend the ESLint ban to `createSampler`.

**Value.** Low. Samplers are cheap and nothing depends on their identity, so the gain is one style and a complete ratchet.
