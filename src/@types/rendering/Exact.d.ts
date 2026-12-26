/** `T` if it has no key beyond `Shape`'s, else an error at the extra key: how `rendererDef` refuses a stray field. */
export type Exact<Shape, T extends Shape> = T & Record<Exclude<keyof T, keyof Shape>, never>;
