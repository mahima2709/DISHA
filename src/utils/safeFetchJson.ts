export async function safeFetchJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(input, init);
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const rawText = await response.text();
  const trimmed = rawText.trim();

  if (
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<')
  ) {
    throw new Error(
      `Server returned an HTML page (HTTP ${response.status}) instead of a JSON API response. Verify that the DISHA backend API route is reachable.`
    );
  }

  if (!contentType.includes('application/json')) {
    throw new Error(
      `Unexpected response format "${contentType || 'unknown'}" (HTTP ${response.status}). Expected application/json.`
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(
      `Invalid JSON payload received from API (HTTP ${response.status}).`
    );
  }

  if (!response.ok) {
    const errObj = parsed as { error?: string; message?: string };
    throw new Error(
      errObj?.error ||
        errObj?.message ||
        `API request failed with status ${response.status}.`
    );
  }

  return parsed as T;
}
