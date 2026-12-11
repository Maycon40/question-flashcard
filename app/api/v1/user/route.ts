import { NextResponse } from "next/server";
import { requireFeature } from "@/lib/auth-repo";

export async function GET(request: Request) {
  const auth = await requireFeature(request, "read:user");
  if (auth.response) return auth.response;

  return NextResponse.json({ user: auth.user });
}
