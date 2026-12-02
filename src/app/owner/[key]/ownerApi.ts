/** POST to the owner API. Errors carry the server's code ("unauthorized" → show the login). */
export class OwnerApiError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function ownerPost<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new OwnerApiError("network", "No connection. Check the internet and try again.");
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: { code: string; message: string } }) | null;
  if (!res.ok || !data)
    throw new OwnerApiError(data?.error?.code ?? "network", data?.error?.message ?? "Something went wrong. Try again.");
  return data;
}
