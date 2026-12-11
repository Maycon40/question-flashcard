import { NextResponse } from "next/server";
import {
  InvalidCurrentPasswordError,
  requireFeature,
  updateUserPassword,
} from "@/lib/auth-repo";

export async function GET(request: Request) {
  const auth = await requireFeature(request, "read:user");
  if (auth.response) return auth.response;

  return NextResponse.json({ user: auth.user });
}

export async function PATCH(request: Request) {
  const auth = await requireFeature(request, "update:user");
  if (auth.response) return auth.response;
  if (!auth.user) {
    return NextResponse.json(
      { error: "Autenticação necessária." },
      { status: 401 },
    );
  }

  try {
    const body = (await request.json()) as {
      currentPassword?: unknown;
      newPassword?: unknown;
    };

    const currentPassword =
      typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword =
      typeof body.newPassword === "string" ? body.newPassword : "";

    if (!currentPassword) {
      return NextResponse.json(
        { error: "Informe a senha atual." },
        { status: 400 },
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "A nova senha deve ter pelo menos 6 caracteres." },
        { status: 400 },
      );
    }

    await updateUserPassword(auth.user.id, currentPassword, newPassword);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof InvalidCurrentPasswordError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Erro ao atualizar senha:", error);
    return NextResponse.json(
      { error: "Não foi possível atualizar a senha." },
      { status: 500 },
    );
  }
}
