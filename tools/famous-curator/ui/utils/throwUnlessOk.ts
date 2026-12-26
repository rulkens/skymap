/** The response if it is ok; else throws the server's own error message. */
export async function throwUnlessOk(res: Response, url?: string): Promise<Response> {
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `HTTP ${res.status}${url ? ` for ${url}` : ''}`);
  }
  return res;
}
