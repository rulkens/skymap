// eslint.config.js
//
// Narrow, bug-catching lint gate — deliberately NOT eslint:recommended.
//
// TypeScript already runs in `strict` + `noUncheckedIndexedAccess`, so a broad
// style ruleset would only restate what the compiler and Prettier already
// enforce, and would bury the few rules that catch real bugs the type checker
// structurally cannot see. This config carries only those: React's Rules of
// Hooks (a hook behind `||` crashed the app once — the reason this gate exists),
// exhaustive effect deps, and the two type-aware promise rules that catch
// unhandled async work in the engine layer.
//
// Two house conventions ride along as one-line built-ins: `type` over
// `interface`, and no `react-redux` import inside `state/` (the store boundary).
// The remaining file-level conventions (one export per util/@types file,
// filename === export name) live in tests/conventions/ as structural tests —
// a per-file AST linter is the wrong shape for file-level facts.
//
// Scope is `src`, `tools`, `packages/shared/src` and `packages/mcpm-workbench`; tests are excluded
// because the hooks rules false-positive on `useX()` test helpers. The two trees have separate
// tsconfigs, so each gets its own parser block.

import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import comments from '@eslint-community/eslint-plugin-eslint-comments';

// The bug-catching core. Every rule here flags a latent runtime bug, never a
// style preference — which is what lets the gate hard-fail CI on day one.
const CORRECTNESS_RULES = {
  'react-hooks/rules-of-hooks': 'error',
  'react-hooks/exhaustive-deps': 'error',
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/no-misused-promises': 'error',
};

// House conventions expressible as stock rules.
const CONVENTION_RULES = {
  '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
};

// Any escape-hatch `eslint-disable` must carry a reason, so a suppression can
// never silently paper over a real finding.
const COMMENT_RULES = {
  '@eslint-community/eslint-comments/require-description': ['error', { ignore: [] }],
};

// Pipelines, shader modules and layouts are data: only the services/gpu/pipelines materialiser makes them.
const PIPELINE_AS_DATA_SELECTORS = [
  {
    selector:
      'CallExpression[callee.property.name=/^(createRenderPipeline|createRenderPipelineAsync|createComputePipeline|createComputePipelineAsync|createShaderModule|createBindGroupLayout|createPipelineLayout)$/]',
    message:
      'Pipelines, shader modules and layouts come from services/gpu/pipelines (renderPipeline, computePipeline, bindGroupLayout).',
  },
  {
    selector: "Property[key.name='layout'][value.value='auto']",
    message:
      "No layout: 'auto'. Declare a BindGroupLayoutSpec and use bindGroupLayout(device, SPEC).",
  },
  {
    selector: "CallExpression[callee.property.name='getBindGroupLayout']",
    message: 'Take the layout from bindGroupLayout(device, SPEC), not from the pipeline.',
  },
  {
    selector: "CallExpression[callee.name='createShaderModuleWithDevLog']",
    message: 'Shader modules come from services/gpu/pipelines (shaderModule).',
  },
  {
    selector: ':function CallExpression[callee.name=/^bindGroupLayout(Spec|Of)$/]',
    message: 'Layout specs are module-level consts (one source of entries per layout).',
  },
];

// A bind group is `bindGroup(device, LAYOUT, { name: resource })`: one group per set of resources.
const BIND_GROUP_SELECTOR = {
  selector: 'CallExpression[callee.property.name=createBindGroup]',
  message:
    'Bind groups come from bindGroup(device, LAYOUT, { name: resource }) in services/gpu/resources.',
};

// A renderer declares its buffers, textures and samplers; services/gpu/resources makes them.
const RESOURCE_SELECTORS = [
  BIND_GROUP_SELECTOR,
  {
    selector: 'CallExpression[callee.property.name=/^(createBuffer|createTexture|createSampler)$/]',
    message:
      'A renderer declares its resources: a ResourceSpec on the def (uniformBuffer, storageBuffer, textureSpec, samplerSpec, ...) or a helper in services/gpu/resources (setDynamicBuffer, createBufferResource, createTextureResource, sampler).',
  },
];

// Outside a job, a renderer never compiles: its pipelines are `specs` entries and a draw reads `ready.pipelines`.
const PIPELINE_CALL_SELECTOR = {
  selector:
    'CallExpression[callee.name=/^(pipeline|renderPipeline|computePipeline|computePipelineOf)$/]',
  message:
    'Declare the pipeline as a spec in render/pipelines/ and list it in the renderer def; a draw reads ready.pipelines. Only a render/jobs/ function may await a compile.',
};

// A renderer starts with its declared contents (`initial` on a resource); nothing writes after create.
const INITIAL_CONTENTS_SELECTOR = {
  selector:
    'CallExpression[callee.property.name=/^(writeBuffer|writeTexture|copyExternalImageToTexture)$/]',
  message:
    'A renderer factory and a Layer create.ts write nothing: give the resource its contents (uniformBuffer/textureSpec `initial`, storageBuffer/vertexBuffer `initial`).',
};

// A buffer's use is its role kind (`storageBuffer`, `vertexBuffer`, ...) plus named flags, never raw usage bits.
const RAW_BUFFER_USAGE_SELECTOR = {
  selector: "MemberExpression[object.name='GPUBufferUsage']",
  message:
    "Name the buffer's use with its role kind and flags (storageBuffer/vertexBuffer/uniformBuffer/indexBuffer, { resizable, indirect, vertex, copySource }), not GPUBufferUsage bits.",
};

// A pass or compute row declares what it draws and computes the values; the GPU calls live in
// the renderer's draw/, dispatch/ and encode/ functions.
const ROW_GPU_CALL_SELECTOR = {
  selector:
    'CallExpression[callee.property.name=/^(beginComputePass|beginRenderPass|clearBuffer|setPipeline|setBindGroup|dispatchWorkgroups|dispatchWorkgroupsIndirect|draw|drawIndexed|drawIndirect|drawIndexedIndirect|write[A-Z]\\w*|copy[A-Z]\\w*)$/]',
  message:
    'A pass or compute row holds no GPU calls: compute the values in present/ and call a draw/, dispatch/ or encode/ function of the renderer.',
};

const plugins = {
  '@typescript-eslint': tseslint.plugin,
  'react-hooks': reactHooks,
  '@eslint-community/eslint-comments': comments,
};

export default tseslint.config(
  {
    ignores: [
      'dist',
      'coverage',
      'public',
      'node_modules',
      '.vitest-cache',
      'tools/stars-rs/target',
      '**/*.wesl',
    ],
  },

  // Product code and the shared package → root tsconfig.json (discovered via projectService).
  {
    files: ['src/**/*.{ts,tsx}', 'packages/shared/src/**/*.{ts,tsx}'],
    plugins,
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: { ...CORRECTNESS_RULES, ...CONVENTION_RULES, ...COMMENT_RULES },
  },

  // Layout caches key on the spec object, so a spec built per call defeats them.
  {
    files: [
      'packages/shared/src/services/gpu/pipelines/**/*.ts',
      'packages/shared/src/services/gpu/shaderCompileLogger.ts',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: ':function CallExpression[callee.name=/^bindGroupLayout(Spec|Of)$/]',
          message: 'Layout specs are module-level consts (one source of entries per layout).',
        },
      ],
    },
  },

  // The pipelines materialiser is the only creator of pipelines, shader modules and layouts;
  // everything else describes them as data. Own block: a later `no-restricted-syntax` replaces
  // an earlier one wholesale, so it cannot share the spec rule's block with this `ignores`; the
  // renderer blocks below repeat PIPELINE_AS_DATA_SELECTORS for the same reason.
  {
    files: [
      'src/**/*.{ts,tsx}',
      'packages/shared/src/**/*.{ts,tsx}',
      'packages/mcpm-workbench/src/**/*.{ts,tsx}',
      'tools/**/*.{ts,tsx}',
    ],
    ignores: [
      'packages/shared/src/services/gpu/pipelines/**',
      'packages/shared/src/services/gpu/shaderCompileLogger.ts',
    ],
    rules: { 'no-restricted-syntax': ['error', ...PIPELINE_AS_DATA_SELECTORS] },
  },

  // GPU helpers outside the renderer blocks below (those carry BIND_GROUP_SELECTOR themselves).
  {
    files: ['src/services/gpu/**/*.{ts,tsx}', 'src/utils/gpu/**/*.{ts,tsx}'],
    ignores: [
      'src/services/gpu/resources/cachedBindGroup.ts',
      'packages/shared/src/services/gpu/pipelines/**',
    ],
    rules: {
      'no-restricted-syntax': ['error', ...PIPELINE_AS_DATA_SELECTORS, BIND_GROUP_SELECTOR],
    },
  },

  // `cachedBindGroup` is `bindGroup`'s cache: a caller binds by WGSL variable name, never by position.
  // The scene workbench's shaders sit outside wesl.toml (no generated `bindings`), so it keeps
  // positional layouts and is not covered.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/services/gpu/resources/bindGroup.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/cachedBindGroup'],
              message:
                'Bind with bindGroup(device, LAYOUT, { name: resource }); cachedBindGroup is its internal cache.',
            },
          ],
        },
      ],
    },
  },

  // Renderer code (a Layer, a shared renderer, the scene workbench's renderers) declares its GPU
  // objects as data: buffers, textures and samplers come from `services/gpu/resources` (a spec on
  // the renderer def, or a helper there), pipelines from the renderer's `specs`. Executors
  // (`ready.ts`, `createRenderer.ts`) and `services/gpu/resources/` are outside this scope.
  {
    files: [
      'src/layers/**/*.{ts,tsx}',
      'src/services/gpu/renderers/**/*.{ts,tsx}',
      'tools/scene-workbench/src/render/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...PIPELINE_AS_DATA_SELECTORS,
        ...RESOURCE_SELECTORS,
        PIPELINE_CALL_SELECTOR,
      ],
    },
  },

  // A job (`render/jobs/`) may await a pipeline compile; it still creates no buffer, texture or sampler.
  {
    files: ['src/**/render/jobs/**/*.ts', 'tools/scene-workbench/src/render/jobs/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...PIPELINE_AS_DATA_SELECTORS, ...RESOURCE_SELECTORS],
    },
  },

  // The factory file and the Layer's create.ts hold declarations only: no queue writes.
  {
    files: [
      'src/**/*Renderer.ts',
      'tools/scene-workbench/src/**/*Renderer.ts',
      'src/layers/**/create.ts',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...PIPELINE_AS_DATA_SELECTORS,
        ...RESOURCE_SELECTORS,
        PIPELINE_CALL_SELECTOR,
        INITIAL_CONTENTS_SELECTOR,
        RAW_BUFFER_USAGE_SELECTOR,
      ],
    },
  },

  // Rows hold no GPU calls. `no-restricted-syntax` replaces wholesale, so this repeats the
  // sets the same files get from the blocks above.
  {
    files: ['src/**/passes/**/*.ts', 'src/**/computes/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...PIPELINE_AS_DATA_SELECTORS,
        ...RESOURCE_SELECTORS,
        PIPELINE_CALL_SELECTOR,
        ROW_GPU_CALL_SELECTOR,
      ],
    },
  },

  // Build pipeline + dev sub-apps → tsconfig.tools.json (not auto-discovered,
  // since the nearest tsconfig.json up-tree excludes tools/).
  {
    files: ['tools/**/*.{ts,tsx}', 'packages/mcpm-workbench/**/*.{ts,tsx}'],
    ignores: ['packages/mcpm-workbench/tests/**'],
    plugins,
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { project: './tsconfig.tools.json', tsconfigRootDir: import.meta.dirname },
    },
    rules: { ...CORRECTNESS_RULES, ...CONVENTION_RULES, ...COMMENT_RULES },
  },

  // Desktop app (Electron main process and the React control page) → its own tsconfig.
  {
    files: ['packages/desktop/**/*.{ts,tsx}'],
    plugins,
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: './packages/desktop/tsconfig.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: { ...CORRECTNESS_RULES, ...CONVENTION_RULES, ...COMMENT_RULES },
  },

  // The store-boundary convention: state/ owns pure RTK slices/selectors/sagas
  // and must not reach for react-redux — that binding lives in store/ + hooks/.
  {
    files: ['src/state/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-redux',
              message:
                'state/ must not import react-redux — the store boundary lives in store/ and hooks/.',
            },
          ],
        },
      ],
    },
  },

  // A disable directive that suppresses nothing is dead weight and usually a
  // stale copy-paste; treat it as an error so the set stays honest.
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
);
