/**
 * The CosmoMap Worker: every request goes to the static assets in `dist/`
 * unchanged, except the paths `wrangler.toml` names in `run_worker_first`:
 * `POST /api/contact`, and `/app`, which answers a permanent redirect to the
 * app's folder. Why the project has a Worker script at all is in
 * docs/DEPLOY.md, "Why there is a Worker".
 */
import type { WorkerEnv } from './@types/worker/WorkerEnv';
import { toolPages } from '../tools/utils/io/toolPages';
import { CONTACT_PATH } from './data/worker/contactConfig';
import { handleContact } from './services/worker/handleContact';

// Answered here, not by the assets' own trailing-slash redirect, so it is a permanent 301.
const APP_PATH = `/${toolPages.app}`;

export default {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === APP_PATH) {
      url.pathname = `${APP_PATH}/`;
      return Promise.resolve(Response.redirect(url.href, 301));
    }
    if (request.method === 'POST' && url.pathname === CONTACT_PATH) {
      return handleContact(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
