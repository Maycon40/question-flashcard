import { NextResponse } from "next/server";

export const ANONYMOUS_FEATURES = [
  "read:status",
  "create:user",
  "create:session",
] as const;

export const DEFAULT_USER_FEATURES = [
  "read:user",
  "update:user",
  "read:questions",
  "create:question",
  "update:question",
  "delete:question",
  "create:answer",
  "read:stats",
  "export:questions",
  "delete:session",
] as const;

export const ADMIN_ONLY_FEATURES = [
  "read:user:others",
  "read:migration",
  "create:migration",
] as const;

export type Feature =
  | (typeof ANONYMOUS_FEATURES)[number]
  | (typeof DEFAULT_USER_FEATURES)[number]
  | (typeof ADMIN_ONLY_FEATURES)[number];

export interface AuthUser {
  id: string;
  username: string;
  features: string[];
}

export function getEffectiveFeatures(user: AuthUser | null): string[] {
  if (!user) {
    return [...ANONYMOUS_FEATURES];
  }
  return user.features;
}

export function can(user: AuthUser | null, feature: Feature): boolean {
  const features = getEffectiveFeatures(user);
  return features.includes(feature);
}

export function forbiddenResponse(feature: Feature) {
  return NextResponse.json(
    {
      error: "Você não possui permissão para executar esta ação.",
      required_feature: feature,
    },
    { status: 403 },
  );
}

export function unauthorizedResponse() {
  return NextResponse.json(
    { error: "Autenticação necessária para acessar este recurso." },
    { status: 401 },
  );
}
