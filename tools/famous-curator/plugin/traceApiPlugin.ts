import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createReadStream } from 'node:fs';
import { extname, resolve } from 'node:path';
import { readJsonBody } from '../../utils/http/readJsonBody.ts';
import { sendJson } from '../../utils/http/sendJson.ts';
import { reducedSubject } from './routes/reducedSubject.ts';
import { loadTraceSubjects } from './routes/traceSubjects.ts';
import { traceDustFile } from './routes/traceDustFile.ts';
import { handleTraceAnnotation } from './routes/traceAnnotation.ts';
import { ConflictError } from './routes/ConflictError.ts';
import { handleTracePhoto } from './routes/tracePhoto.ts';
import { UpstreamError } from './routes/resolve.ts';

const MIME: Readonly<Record<string, string>> = { '.png': 'image/png', '.jpg': 'image/jpeg' };

async function route(req: IncomingMessage, res: ServerResponse, path: string, repoRoot: string) {
  const method = req.method ?? 'GET';
  if (method === 'GET' && path === '/api/trace/subjects') {
    const subjects = loadTraceSubjects(repoRoot).map(
      ({ id, name, kind, status, hasDust, hasTrace, annotationError }) => ({
        id,
        name,
        kind,
        status,
        hasDust,
        hasTrace,
        annotationError,
      }),
    );
    return sendJson(res, 200, { subjects });
  }
  const one = /^\/api\/trace\/subjects\/([\w-]+)$/.exec(path);
  if (method === 'GET' && one) {
    const subject = loadTraceSubjects(repoRoot).find((s) => s.id === one[1]);
    return subject
      ? sendJson(res, 200, reducedSubject(subject))
      : sendJson(res, 404, { error: 'unknown galaxy' });
  }
  const save = /^\/api\/trace\/annotation\/([\w-]+)$/.exec(path);
  if ((method === 'PUT' || method === 'DELETE') && save) {
    const body = method === 'PUT' ? await readJsonBody(req) : null;
    const base = String(req.headers['x-annotation-base'] ?? '');
    return sendJson(res, 200, handleTraceAnnotation({ repoRoot, id: save[1]!, body, base }));
  }
  const photo = /^\/api\/trace\/photo\/([\w-]+)$/.exec(path);
  if (method === 'GET' && photo) {
    const { bytes, mediaType } = await handleTracePhoto(repoRoot, photo[1]!);
    res.setHeader('Content-Type', mediaType);
    return void res.end(bytes);
  }
  const dust = /^\/api\/trace\/dust\/([\w-]+)\/(column|coverage|photo)$/.exec(path);
  const file = method === 'GET' && dust ? traceDustFile(repoRoot, dust[1]!, dust[2]!) : null;
  if (file) {
    res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    return void createReadStream(file).pipe(res);
  }
  sendJson(res, 404, { error: 'not found', path });
}

/**
 * The trace view's `/api/trace/*` routes. Registered before `apiPlugin`, which answers 404 to
 * every other `/api/*` path.
 */
export function traceApiPlugin(): Plugin {
  const repoRoot = resolve(import.meta.dirname, '../../..');
  return {
    name: 'famous-curator-trace-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0]!;
        if (!path.startsWith('/api/trace/')) return next();
        route(req, res, path, repoRoot).catch((err: Error) => {
          let status = /annotation|JSON/.test(err.message) ? 400 : 500;
          if (err instanceof UpstreamError) status = 502;
          if (err instanceof ConflictError) status = 409;
          sendJson(res, status, { error: err.message });
        });
      });
    },
  };
}
