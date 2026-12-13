import { afterEach, describe, expect, it, vi } from "vitest";
import proxy from "../api/[...path].ts";

type ProxyRequest = Parameters<typeof proxy>[0];
type ProxyResponse = Parameters<typeof proxy>[1];

function request(body = ""): ProxyRequest {
  const source = {
    method: "POST",
    url: "/api/auth/login?returnTo=%2Fbookings",
    headers: {
      cookie: "csrf_token=signed-cookie",
      origin: "https://events.example.vercel.app",
      "x-csrf-token": "signed-header",
      "content-type": "application/json",
      host: "events.example.vercel.app",
    },
    async *[Symbol.asyncIterator]() {
      if (body) yield body;
    },
  };
  return source as ProxyRequest;
}

function responseRecorder() {
  const output: { statusCode: number; headers: Record<string, string | string[]>; body?: string | Uint8Array } = {
    statusCode: 200,
    headers: {},
  };
  const response = {
    setHeader(name: string, value: string | string[]) {
      output.headers[name.toLowerCase()] = value;
    },
    end(body?: string | Uint8Array) {
      if (body !== undefined) output.body = body;
    },
  };
  return { output, response: response as ProxyResponse };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  const environment = (globalThis as typeof globalThis & { process?: { env: Record<string, string | undefined> } }).process?.env;
  if (environment) {
    delete environment.BACKEND_API_ORIGIN;
    delete environment.BACKEND_PREVIEW_BYPASS_SECRET;
    delete environment.VERCEL_ENV;
  }
});

describe("same-origin Vercel API proxy", () => {
  it("forwards cookies and CSRF, preserves upstream cookies, and uses the Preview origin", async () => {
    const environment = (globalThis as typeof globalThis & { process: { env: Record<string, string | undefined> } }).process.env;
    environment.BACKEND_API_ORIGIN = "https://booking-api-preview.vercel.app";
    environment.BACKEND_PREVIEW_BYPASS_SECRET = "preview-only-secret";
    environment.VERCEL_ENV = "preview";

    const upstreamHeaders = new Headers({ "content-type": "application/json" });
    Object.assign(upstreamHeaders, { getSetCookie: () => ["access_token=jwt; HttpOnly; SameSite=Lax; Path=/api"] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      status: 200,
      headers: upstreamHeaders,
      arrayBuffer: async () => new TextEncoder().encode('{"success":true}').buffer,
    }));
    const { output, response } = responseRecorder();

    await proxy(request('{"email":"person@example.test"}'), response);

    const [url, options] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(String(url)).toBe("https://booking-api-preview.vercel.app/api/auth/login?returnTo=%2Fbookings");
    expect(options?.method).toBe("POST");
    expect(new Headers(options?.headers).get("cookie")).toBe("csrf_token=signed-cookie");
    expect(new Headers(options?.headers).get("x-csrf-token")).toBe("signed-header");
    expect(new Headers(options?.headers).get("origin")).toBe("https://events.example.vercel.app");
    expect(new Headers(options?.headers).get("x-vercel-protection-bypass")).toBe("preview-only-secret");
    expect(output.statusCode).toBe(200);
    expect(output.headers["set-cookie"]).toEqual(["access_token=jwt; HttpOnly; SameSite=Lax; Path=/api"]);
    expect(output.headers["cache-control"]).toBe("no-store");
  });
});
