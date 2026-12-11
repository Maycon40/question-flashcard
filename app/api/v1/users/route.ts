import { NextResponse } from "next/server";
import {
  UsernameAlreadyExistsError,
  createUser,
  listAllUsers,
  requireFeature,
} from "@/lib/auth-repo";

export async function GET(request: Request) {
  const auth = await requireFeature(request, "read:user:others");
  if (auth.response) return auth.response;

  try {
    const users = await listAllUsers();
    return NextResponse.json({ users });
  } catch (error) {
    console.error("Erro ao listar usuários:", error);
    return NextResponse.json(
      { error: "Não foi possível listar os usuários." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireFeature(request, "create:user");
  if (auth.response) return auth.response;

  try {
    const body = (await request.json()) as {
      username?: unknown;
      password?: unknown;
    };

    const username =
      typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (username.length < 3 || username.length > 60) {
      return NextResponse.json(
        { error: "O nome de usuário deve ter entre 3 e 60 caracteres." },
        { status: 400 },
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "A senha deve ter pelo menos 6 caracteres." },
        { status: 400 },
      );
    }

    const user = await createUser({ username, password });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    if (error instanceof UsernameAlreadyExistsError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Erro ao cadastrar usuário:", error);
    return NextResponse.json(
      { error: "Não foi possível cadastrar o usuário." },
      { status: 500 },
    );
  }
}
