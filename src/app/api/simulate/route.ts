import { NextRequest, NextResponse } from "next/server";
import { runBlastRadiusSimulation } from "@/lib/gemini";
import { validateSimulateRequest } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const validation = validateSimulateRequest(body);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  try {
    const result = await runBlastRadiusSimulation(validation.data);
    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to execute blast radius simulation." },
      { status: 500 }
    );
  }
}
