type FunctionRequest = AsyncIterable<Uint8Array | string> & {
  headers: Record<string, string | string[] | undefined>;
  method?: string;
  url?: string;
};

type FunctionResponse = {
  statusCode: number;
  setHeader(name: string, value: string | string[]): void;
  end(body?: string | Uint8Array): void;
};

declare const process: { env: Record<string, string | undefined> };

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

const REQUEST_BODY_LIMIT = 32 * 1024;

function fail(response: FunctionResponse, status: number, code: string, message: string): void {
  response.statusCode = status;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.setHeader("cache-control", "no-store");
  response.end(JSON.stringify({ success: false, error: { code, message } }));
}

async function readRequestBody(request: FunctionRequest): Promise<string> {
  const chunks: Uint8Array[] = [];
  let length = 0;

  for await (const chunk of request) {
    const buffer = typeof chunk === "string" ? new TextEncoder().encode(chunk) : chunk;
    length += buffer.length;
    if (length > REQUEST_BODY_LIMIT) {
      throw new Error("REQUEST_BODY_TOO_LARGE");
    }
    chunks.push(buffer);
  }

  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(bytes);
}

export default async function proxy(request: FunctionRequest, response: FunctionResponse): Promise<void> {
  const backendOrigin = process.env.BACKEND_API_ORIGIN;
  if (!backendOrigin) {
    fail(response, 503, "API_UNAVAILABLE", "The API proxy is not configured.");
    return;
  }

  let destination: URL;
  try {
    const origin = new URL(backendOrigin);
    if (
      !["http:", "https:"].includes(origin.protocol) ||
      origin.username ||
      origin.password ||
      origin.pathname !== "/" ||
      origin.search ||
      origin.hash
    ) {
      throw new Error("Invalid origin");
    }

    const incomingUrl = new URL(request.url ?? "/api", "http://vercel.local");
    if (!incomingUrl.pathname.startsWith("/api/")) {
      fail(response, 404, "NOT_FOUND", "The requested API route was not found.");
      return;
    }
    destination = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, origin);
  } catch {
    fail(response, 500, "API_PROXY_MISCONFIGURED", "The API proxy origin is invalid.");
    return;
  }

  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    const lowerName = name.toLowerCase();
    if (
      value === undefined ||
      lowerName === "host" ||
      lowerName === "content-length" ||
      lowerName === "x-vercel-protection-bypass" ||
      HOP_BY_HOP_HEADERS.has(lowerName)
    ) {
      continue;
    }
    headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }

  const previewBypassSecret = process.env.BACKEND_PREVIEW_BYPASS_SECRET;
  if (process.env.VERCEL_ENV === "preview" && previewBypassSecret) {
    headers.set("x-vercel-protection-bypass", previewBypassSecret);
  }

  let body: string | undefined;
  const method = (request.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    try {
      body = await readRequestBody(request);
    } catch {
      fail(response, 413, "PAYLOAD_TOO_LARGE", "The request body exceeds the 32 KB limit.");
      return;
    }
  }

  try {
    const upstream = await fetch(destination, {
      method,
      headers,
      ...(body === undefined ? {} : { body }),
      redirect: "manual",
    });

    response.statusCode = upstream.status;
    upstream.headers.forEach((value, name) => {
      const lowerName = name.toLowerCase();
      if (
        lowerName === "set-cookie" ||
        lowerName === "content-length" ||
        lowerName === "content-encoding" ||
        HOP_BY_HOP_HEADERS.has(lowerName)
      ) {
        return;
      }
      response.setHeader(name, value);
    });

    const setCookies = (
      upstream.headers as Headers & { getSetCookie(): string[] }
    ).getSetCookie();
    if (setCookies.length > 0) response.setHeader("set-cookie", setCookies);
    response.setHeader("cache-control", "no-store");
    response.end(new Uint8Array(await upstream.arrayBuffer()));
  } catch {
    fail(response, 502, "API_UPSTREAM_UNAVAILABLE", "The API service is temporarily unavailable.");
  }
}
