import { throwUnlessOk } from '../../utils/throwUnlessOk';

export async function fetchOk(url: string, init?: RequestInit): Promise<Response> {
  return throwUnlessOk(await fetch(url, init), url);
}
