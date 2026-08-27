import { NextResponse } from "next/server";
import {
  getTermination,
  isTerminationStage,
  moveTerminationStage,
} from "@/lib/terminations";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const item = await getTermination(id);
  if (!item) {
    return NextResponse.json(
      { error: "Termination case not found" },
      { status: 404 },
    );
  }
  return NextResponse.json({ item });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const body = (await request.json()) as { stage?: string };

  if (!body.stage || !isTerminationStage(body.stage)) {
    return NextResponse.json(
      { error: "Valid stage is required" },
      { status: 400 },
    );
  }

  const result = await moveTerminationStage(id, body.stage);
  if (!result) {
    return NextResponse.json(
      { error: "Termination case not found" },
      { status: 404 },
    );
  }

  return NextResponse.json(result);
}
