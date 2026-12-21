export type VertexBufferSpec = {
  readonly kind: 'vertexBuffer';
  readonly label: string;
  readonly bytes: number;
  /** Written once at creation (a static quad's corners); absent for a buffer a draw fills. */
  readonly initial?: ArrayBufferView;
};
