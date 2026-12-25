import type { DeepPartial } from './@types/DeepPartial';

/**
 * A test double typed against the real shape. Unlike `{...} as unknown as T`, an object literal
 * passed here gets excess-property checks at every depth, so renaming a field on T breaks the
 * fixture at compile time instead of failing a test at runtime.
 */
export function fake<T>(value: DeepPartial<T>): T {
  return value as unknown as T;
}
