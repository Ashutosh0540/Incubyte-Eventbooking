const apiBase = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api";

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error?: { code: string; message: string };
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let csrfToken: string | null = null;
let csrfRequest: Promise<string> | null = null;

export async function getCsrfToken(force = false): Promise<string> {
  if (csrfToken !== null && !force) return csrfToken;
  if (csrfRequest !== null && !force) return csrfRequest;

  csrfRequest = fetch(`${apiBase}/auth/csrf`, { credentials: "include" })
    .then(async (response) => {
      const envelope = (await response.json()) as ApiEnvelope<{ csrfToken: string }>;
      if (!response.ok || !envelope.success) {
        throw new ApiError("Unable to establish request security.", response.status, "CSRF_BOOTSTRAP_FAILED");
      }
      csrfToken = envelope.data.csrfToken;
      return csrfToken;
    })
    .finally(() => {
      csrfRequest = null;
    });
  return csrfRequest;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const headers = new Headers(options.headers);
  if (options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!new Set(["GET", "HEAD", "OPTIONS"]).has(method)) {
    headers.set("X-CSRF-Token", await getCsrfToken());
  }

  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });
  if (response.status === 204) return undefined as T;

  const envelope = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || !envelope.success) {
    throw new ApiError(
      envelope.error?.message ?? "The request could not be completed.",
      response.status,
      envelope.error?.code ?? "REQUEST_FAILED",
    );
  }
  return envelope.data;
}

export function clearCsrfToken(): void {
  csrfToken = null;
}
