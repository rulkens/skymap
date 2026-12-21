/**
 * Plain: what crosses the worker boundary. Structured-clonable data only, so the compiler
 * refuses a task that returns a function or a class instance.
 */
export type Plain =
  | string
  | number
  | boolean
  | null
  | undefined
  | bigint
  | ArrayBufferView
  | ArrayBuffer
  | readonly Plain[]
  | { readonly [key: string]: Plain };
