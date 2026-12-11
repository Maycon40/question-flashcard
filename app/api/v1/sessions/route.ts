import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSession,
  deleteSession,
  requireFeature,
  verifyUserCredentials,
} from "@/lib/auth-repo";

export async function POST(request: Request) {
  const auth = await requireFeature(request, "create:session");
  if (auth.response) return auth.response;

  try {
    const body = (await request.json()) as {
      username?: unknown;
      password?: unknown;
    };

    const username =
      typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!username || !password) {
      return NextResponse.json(
        { error: "Informe nome de usuário e senha." },
        { status: 400 },
      );
    }

    const user = await verifyUserCredentials(username, password);
    if (!user) {
      return NextResponse.json(
        { error: "Nome de usuário ou senha inválidos." },
        { status: 401 },
      );
    }

    const session = await createSession(user.id);
    const response = NextResponse.json(
      {
        token: session.token,
        expiresAt: session.expiresAt.toISOString(),
        user,
      },
      { status: 201 },
    );

    response.cookies.set(SESSION_COOKIE_NAME, session.token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      expires: session.expiresAt,
    });

    return response;
  } catch (error) {
    console.error("Erro ao criar sessão:", error);
    return NextResponse.json(
      { error: "Não foi possível realizar o login." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireFeature(request, "delete:session");
  if (auth.response) return auth.response;

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  if (token) {
    await deleteSession(token);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
