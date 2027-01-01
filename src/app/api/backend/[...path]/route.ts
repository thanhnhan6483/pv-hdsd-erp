import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, getLaravelApiUrl } from "@/lib/auth";

export const runtime = "nodejs";

async function fetchWithRetry(targetUrl: string, init: RequestInit, retries = 1): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetch(targetUrl, init);
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  }
  throw lastError;
}

async function proxy(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const subPath = path.map(encodeURIComponent).join("/");
  const search = req.nextUrl.search || "";
  const targetUrl = `${getLaravelApiUrl()}/api/${subPath}${search}`;

  const token = req.cookies.get(AUTH_COOKIE)?.value;
  const headers = new Headers();
  headers.set("Accept", "application/json");
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const contentType = req.headers.get("content-type");
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  let body: ArrayBuffer | undefined;

  if (hasBody) {
    if (contentType) headers.set("Content-Type", contentType);
    body = await req.arrayBuffer();
  }

  try {
    const upstream = await fetchWithRetry(
      targetUrl,
      {
        method: req.method,
        headers,
        body: hasBody && body && body.byteLength > 0 ? body : undefined,
        cache: "no-store",
      },
      1,
    );

    const responseHeaders = new Headers();
    const upstreamType = upstream.headers.get("content-type");
    const disposition = upstream.headers.get("content-disposition");
    if (upstreamType) responseHeaders.set("Content-Type", upstreamType);
    if (disposition) responseHeaders.set("Content-Disposition", disposition);

    const payload = await upstream.arrayBuffer();
    const res = new NextResponse(payload, {
      status: upstream.status,
      headers: responseHeaders,
    });

    if (upstream.status === 401) {
      res.cookies.set(AUTH_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
    }

    return res;
  } catch (err) {
    console.error(`[api/backend proxy] ${req.method} ${targetUrl} failed:`, err);
    return NextResponse.json(
      { error: "Không kết nối được máy chủ Laravel API. Vui lòng thử lại." },
      { status: 502 },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
