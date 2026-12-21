// `import SHADER from './x.wesl?static'` resolves to the linked shader, labelled
// with its `.wesl` path (tools/utils/vite/weslStaticPlugin.ts). The type is
// spelled as an import() because an ambient module cannot import relatively.
declare module '*.wesl?static' {
  const shader: import('../../packages/shared/src/@types/rendering/pipelines/ShaderSource').ShaderSource;
  export default shader;
}
