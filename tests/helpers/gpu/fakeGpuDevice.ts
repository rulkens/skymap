/**
 * fakeGpuDevice: the one fake GPUDevice for renderer tests. It records every
 * descriptor and command, and its pass encoders enforce WebGPU's bind-group
 * compatibility rule in setBindGroup: a bind group fits when its layout has
 * deep-equal entries to the pipeline's group-i layout. A real GPU raises a
 * mismatch at submit, far from the mistake; here it throws at the call, naming
 * both labels. setBindGroup before setPipeline is not checked: WebGPU validates
 * at draw. There is no getBindGroupLayout: layouts are explicit.
 *
 * Compiles: `create*PipelineAsync` resolves one microtask later, so a frame test sees
 * every row ready after one `await`. A real GPU takes frames. `device.compiles.hold()`
 * keeps every later async compile pending; `release(label?)` lands the held ones (all,
 * or those with that pipeline label) and `fail(label?)` rejects them. Both resolve once
 * the compile's own continuation has run, so `pipelineReady` / `rendererFailed` already
 * read the outcome. Use it for any code that records "the frame drew" while rows load.
 */

export type FakePassCommand = { readonly method: string; readonly args: readonly unknown[] };
export type FakePass = {
  readonly kind: 'render' | 'compute';
  readonly descriptor: GPURenderPassDescriptor | GPUComputePassDescriptor | undefined;
  readonly commands: FakePassCommand[];
};
export type FakeGpuCalls = {
  readonly createBuffer: GPUBufferDescriptor[];
  readonly createTexture: GPUTextureDescriptor[];
  readonly createSampler: (GPUSamplerDescriptor | undefined)[];
  readonly createShaderModule: GPUShaderModuleDescriptor[];
  readonly createBindGroupLayout: GPUBindGroupLayoutDescriptor[];
  readonly createPipelineLayout: GPUPipelineLayoutDescriptor[];
  readonly createBindGroup: GPUBindGroupDescriptor[];
  readonly createRenderPipeline: GPURenderPipelineDescriptor[];
  readonly createRenderPipelineAsync: GPURenderPipelineDescriptor[];
  readonly createComputePipeline: GPUComputePipelineDescriptor[];
  readonly createComputePipelineAsync: GPUComputePipelineDescriptor[];
  readonly writeBuffer: {
    buffer: GPUBuffer;
    offset: number;
    data: unknown;
    /** The element count passed to `writeBuffer`, when given. */
    size?: number;
    /** The bytes at the call: `data` is a live reference a later write may overwrite, as a shared staging array is. */
    bytes?: Uint8Array;
  }[];
  readonly writeTexture: { destination: GPUTexelCopyTextureInfo; data: unknown }[];
  /** Command encoder copy*, clearBuffer and resolveQuerySet calls, in order. */
  readonly copies: FakePassCommand[];
  readonly passes: FakePass[];
  /** One entry per `queue.submit`, the number of command buffers it carried. */
  readonly submits: number[];
};

type PipelineInfo = {
  readonly label: string;
  readonly layout: GPUPipelineLayout;
};

const descriptors = new WeakMap<object, unknown>();
const pipelineInfo = new WeakMap<object, PipelineInfo>();
const layoutOfBindGroup = new WeakMap<object, GPUBindGroupLayout>();
const layoutsOfPipelineLayout = new WeakMap<object, readonly GPUBindGroupLayout[]>();

/** The descriptor an object was created from. */
export function descriptorOf<T>(created: object): T {
  return descriptors.get(created) as T;
}

function made<T extends object>(obj: Record<string, unknown>, descriptor: unknown): T {
  descriptors.set(obj, descriptor);
  return obj as unknown as T;
}

function labelOf(o: object): string {
  return (descriptors.get(o) as { label?: string } | undefined)?.label ?? '(unlabelled)';
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return (
    ka.length === kb.length &&
    ka.every((k) => deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
  );
}

function entriesOf(layout: GPUBindGroupLayout): readonly GPUBindGroupLayoutEntry[] {
  return (descriptors.get(layout) as GPUBindGroupLayoutDescriptor)
    .entries as readonly GPUBindGroupLayoutEntry[];
}

function checkBindGroup(index: number, bg: GPUBindGroup, current: PipelineInfo | null): void {
  if (!current) return;
  const bgLayout = layoutOfBindGroup.get(bg);
  const fail = (why: string): never => {
    throw new Error(
      `setBindGroup(${index}): bind group '${labelOf(bg)}' (layout '${bgLayout ? labelOf(bgLayout) : '?'}') ` +
        `does not fit pipeline '${current.label}': ${why}`,
    );
  };
  const expected = layoutsOfPipelineLayout.get(current.layout)![index];
  if (!expected) return fail('the pipeline layout has no such group');
  if (!bgLayout || !deepEqual(entriesOf(bgLayout), entriesOf(expected)))
    fail(`entries differ from '${labelOf(expected)}'`);
}

function makePass(
  kind: 'render' | 'compute',
  descriptor: FakePass['descriptor'],
  passes: FakePass[],
  recorded: readonly string[],
): GPURenderPassEncoder & GPUComputePassEncoder {
  const commands: FakePassCommand[] = [];
  passes.push({ kind, descriptor, commands });
  let current: PipelineInfo | null = null;
  const pass: Record<string, unknown> = {
    setPipeline(pipeline: GPURenderPipeline | GPUComputePipeline) {
      current = pipelineInfo.get(pipeline)!;
      commands.push({ method: 'setPipeline', args: [pipeline] });
    },
    setBindGroup(index: number, bg: GPUBindGroup, ...rest: unknown[]) {
      checkBindGroup(index, bg, current);
      commands.push({ method: 'setBindGroup', args: [index, bg, ...rest] });
    },
  };
  for (const method of recorded) {
    pass[method] = (...args: unknown[]) => void commands.push({ method, args });
  }
  return pass as unknown as GPURenderPassEncoder & GPUComputePassEncoder;
}

const RENDER_METHODS = [
  'setVertexBuffer', 'setIndexBuffer', 'draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect',
  'setViewport', 'setScissorRect', 'setBlendConstant', 'setStencilReference',
  'pushDebugGroup', 'popDebugGroup', 'insertDebugMarker', 'end',
]; // prettier-ignore
const COMPUTE_METHODS = [
  'dispatchWorkgroups', 'dispatchWorkgroupsIndirect',
  'pushDebugGroup', 'popDebugGroup', 'insertDebugMarker', 'end',
]; // prettier-ignore
const COPY_METHODS = [
  'copyBufferToBuffer', 'copyBufferToTexture', 'copyTextureToBuffer', 'copyTextureToTexture',
  'clearBuffer', 'resolveQuerySet', 'pushDebugGroup', 'popDebugGroup', 'insertDebugMarker',
]; // prettier-ignore

export type FakeCompiles = {
  /** From now on async pipeline compiles stay pending until released or failed. */
  hold(): void;
  /** Land the held compiles (those labelled `label`, else all); the rest stay held. */
  release(label?: string): Promise<void>;
  /** Reject the held compiles (those labelled `label`, else all). */
  fail(label?: string): Promise<void>;
};

export function fakeGpuDevice(): GPUDevice & {
  readonly calls: FakeGpuCalls;
  readonly compiles: FakeCompiles;
} {
  const calls: FakeGpuCalls = {
    createBuffer: [], createTexture: [], createSampler: [], createShaderModule: [],
    createBindGroupLayout: [], createPipelineLayout: [], createBindGroup: [],
    createRenderPipeline: [], createRenderPipelineAsync: [],
    createComputePipeline: [], createComputePipelineAsync: [],
    writeBuffer: [], writeTexture: [], copies: [], passes: [], submits: [],
  }; // prettier-ignore

  let holding = false;
  const held: { label: string; settle: (fail: boolean) => void; settled: Promise<unknown> }[] = [];
  /** Resolves at once unless compiles are held; then when the test settles this one. */
  async function compileGate(label: string | undefined): Promise<void> {
    if (!holding) return;
    let settle!: (fail: boolean) => void;
    const gate = new Promise<void>((resolve, reject) => {
      settle = (fail) => (fail ? reject(new Error(`fake compile failed: ${label}`)) : resolve());
    });
    held.push({ label: label ?? '(unlabelled)', settle, settled: gate.catch(() => undefined) });
    return gate;
  }
  async function settleHeld(label: string | undefined, fail: boolean): Promise<void> {
    const mine = held.filter((h) => label === undefined || h.label === label);
    for (const h of mine) held.splice(held.indexOf(h), 1);
    if (label === undefined) holding = false;
    for (const h of mine) h.settle(fail);
    await Promise.all(mine.map((h) => h.settled));
    await Promise.resolve(); // the compile's own then-handler runs after the gate settles
    await Promise.resolve();
  }
  const compiles: FakeCompiles = {
    hold: () => void (holding = true),
    release: (label) => settleHeld(label, false),
    fail: (label) => settleHeld(label, true),
  };

  const createView = (desc?: GPUTextureViewDescriptor) => made<GPUTextureView>({}, desc ?? {});

  function pipelineOf<T extends object>(desc: {
    label?: string;
    layout: GPUPipelineLayout | GPUAutoLayoutMode;
  }): T {
    const layout = desc.layout as GPUPipelineLayout;
    const label = desc.label ?? '(unlabelled)';
    const info: PipelineInfo = { label, layout };
    const pipeline = made<T>({ label }, desc);
    pipelineInfo.set(pipeline, info);
    return pipeline;
  }

  const queue = {
    writeBuffer: (
      buffer: GPUBuffer,
      offset: number,
      data: unknown,
      _dataOffset?: number,
      size?: number,
    ) =>
      void calls.writeBuffer.push({
        buffer,
        offset,
        data,
        size,
        bytes: ArrayBuffer.isView(data)
          ? new Uint8Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))
          : undefined,
      }),
    writeTexture: (destination: GPUTexelCopyTextureInfo, data: unknown) =>
      void calls.writeTexture.push({ destination, data }),
    copyExternalImageToTexture: () => undefined,
    submit: (buffers: readonly unknown[]) => void calls.submits.push(buffers.length),
    onSubmittedWorkDone: async () => undefined,
  };

  const device = {
    calls,
    compiles,
    queue,
    features: new Set<string>(),
    limits: {
      minUniformBufferOffsetAlignment: 256,
      minStorageBufferOffsetAlignment: 256,
      maxTextureDimension2D: 8192,
      maxBufferSize: 268435456,
    },
    lost: new Promise(() => undefined),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    destroy: () => undefined,
    pushErrorScope: () => undefined,
    popErrorScope: async () => null,

    createBuffer(desc: GPUBufferDescriptor) {
      calls.createBuffer.push(desc);
      return made<GPUBuffer>(
        {
          label: desc.label,
          size: desc.size,
          usage: desc.usage,
          destroy: () => undefined,
          mapAsync: async () => undefined,
          getMappedRange: () => new ArrayBuffer(desc.size),
          unmap: () => undefined,
        },
        desc,
      );
    },
    createTexture(desc: GPUTextureDescriptor) {
      calls.createTexture.push(desc);
      const size = Array.isArray(desc.size) ? desc.size : [];
      const dict = desc.size as GPUExtent3DDict;
      return made<GPUTexture>(
        {
          label: desc.label,
          width: size[0] ?? dict.width,
          height: size[1] ?? dict.height ?? 1,
          depthOrArrayLayers: size[2] ?? dict.depthOrArrayLayers ?? 1,
          format: desc.format,
          mipLevelCount: desc.mipLevelCount ?? 1,
          sampleCount: desc.sampleCount ?? 1,
          dimension: desc.dimension ?? '2d',
          usage: desc.usage,
          createView,
          destroy: () => undefined,
        },
        desc,
      );
    },
    createSampler(desc?: GPUSamplerDescriptor) {
      calls.createSampler.push(desc);
      return made<GPUSampler>({ label: desc?.label }, desc ?? {});
    },
    createShaderModule(desc: GPUShaderModuleDescriptor) {
      calls.createShaderModule.push(desc);
      return made<GPUShaderModule>(
        { label: desc.label, getCompilationInfo: async () => ({ messages: [] }) },
        desc,
      );
    },
    createBindGroupLayout(desc: GPUBindGroupLayoutDescriptor) {
      calls.createBindGroupLayout.push(desc);
      return made<GPUBindGroupLayout>({ label: desc.label }, desc);
    },
    createPipelineLayout(desc: GPUPipelineLayoutDescriptor) {
      calls.createPipelineLayout.push(desc);
      const layout = made<GPUPipelineLayout>({ label: desc.label }, desc);
      layoutsOfPipelineLayout.set(layout, [...desc.bindGroupLayouts] as GPUBindGroupLayout[]);
      return layout;
    },
    createBindGroup(desc: GPUBindGroupDescriptor) {
      calls.createBindGroup.push(desc);
      const bg = made<GPUBindGroup>({ label: desc.label }, desc);
      layoutOfBindGroup.set(bg, desc.layout);
      return bg;
    },
    createRenderPipeline(desc: GPURenderPipelineDescriptor) {
      calls.createRenderPipeline.push(desc);
      return pipelineOf<GPURenderPipeline>(desc);
    },
    async createRenderPipelineAsync(desc: GPURenderPipelineDescriptor) {
      calls.createRenderPipelineAsync.push(desc);
      await compileGate(desc.label);
      return pipelineOf<GPURenderPipeline>(desc);
    },
    createComputePipeline(desc: GPUComputePipelineDescriptor) {
      calls.createComputePipeline.push(desc);
      return pipelineOf<GPUComputePipeline>(desc);
    },
    async createComputePipelineAsync(desc: GPUComputePipelineDescriptor) {
      calls.createComputePipelineAsync.push(desc);
      await compileGate(desc.label);
      return pipelineOf<GPUComputePipeline>(desc);
    },
    createCommandEncoder(desc?: GPUCommandEncoderDescriptor) {
      const encoder: Record<string, unknown> = {
        beginRenderPass: (d: GPURenderPassDescriptor) =>
          makePass('render', d, calls.passes, RENDER_METHODS),
        beginComputePass: (d?: GPUComputePassDescriptor) =>
          makePass('compute', d, calls.passes, COMPUTE_METHODS),
        finish: () => made<GPUCommandBuffer>({}, desc ?? {}),
      };
      for (const method of COPY_METHODS) {
        encoder[method] = (...args: unknown[]) => void calls.copies.push({ method, args });
      }
      return made<GPUCommandEncoder>(encoder, desc ?? {});
    },
  };
  return device as unknown as GPUDevice & {
    readonly calls: FakeGpuCalls;
    readonly compiles: FakeCompiles;
  };
}
