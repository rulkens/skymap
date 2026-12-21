/** Passes from the fake device, so every `setBindGroup` goes through its layout-compatibility check. */

import type { FakeGpuCalls, FakePassCommand } from './fakeGpuDevice';

type FakeDevice = GPUDevice & { readonly calls: FakeGpuCalls };

export function fakeRenderPass(device: FakeDevice): {
  pass: GPURenderPassEncoder;
  commands: readonly FakePassCommand[];
} {
  const pass = device.createCommandEncoder().beginRenderPass({ colorAttachments: [] });
  return { pass, commands: device.calls.passes.at(-1)!.commands };
}

export function fakeComputePass(device: FakeDevice): {
  pass: GPUComputePassEncoder;
  commands: readonly FakePassCommand[];
} {
  const pass = device.createCommandEncoder().beginComputePass();
  return { pass, commands: device.calls.passes.at(-1)!.commands };
}

export function commandsNamed(
  commands: readonly FakePassCommand[],
  method: string,
): readonly FakePassCommand[] {
  return commands.filter((c) => c.method === method);
}
