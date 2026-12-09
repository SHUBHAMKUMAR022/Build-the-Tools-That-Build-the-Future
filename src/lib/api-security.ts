import { NextRequest, NextResponse } from "next/server";

export type JsonBodyParseResult =
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse };

/**
 * Safely parses a JSON request body after verifying Content-Type and enforcing
 * a hard raw-byte size ceiling before JSON deserialization.
 */
export async function parseBoundedJsonRequest(
  req: NextRequest,
  maxBytes: number
): Promise<JsonBodyParseResult> {
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Content-Type must be application/json." },
        { status: 415, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: `Request body exceeds the ${maxBytes}-byte safety limit.` },
          { status: 413, headers: { "Cache-Control": "no-store" } }
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unable to read request body." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  if (new TextEncoder().encode(rawText).length > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Request body exceeds the ${maxBytes}-byte safety limit.` },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }

  try {
    return { ok: true, data: JSON.parse(rawText) as unknown };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
}
