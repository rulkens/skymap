import path from 'node:path';

export const unixPath = (p: string): string => p.split(path.sep).join('/');
