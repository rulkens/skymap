/** A bench input from the dev server. A missing file comes back as the SPA's index.html with a
 * 200, so the HTML content type is the real "not found". */
export async function fetchBenchAsset(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok || (response.headers.get('content-type') ?? '').includes('text/html')) {
    throw new Error(`eye bench: ${url} is missing (git-ignored; see packages/eye-bench/README.md)`);
  }
  return response;
}
