import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Não foi possível obter uma porta livre."));
        return;
      }
      const { port } = address;
      server.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

async function waitForServer(
  url: string,
  proc: ChildProcess,
  timeoutMs = 30000,
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      throw new Error(
        `Servidor Next.js encerrou prematuramente com código ${proc.exitCode}.`,
      );
    }
    try {
      const res = await fetch(url);
      if (res.status > 0) return;
    } catch {
      // Aguardando servidor ficar pronto
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timeout aguardando o servidor responder em ${url}.`);
}

function stopServer(proc: ChildProcess | null): Promise<void> {
  if (!proc || proc.exitCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const forceTimer = setTimeout(() => {
      if (proc.exitCode === null) {
        proc.kill("SIGKILL");
      }
    }, 5000);

    proc.once("exit", () => {
      clearTimeout(forceTimer);
      resolve();
    });

    proc.kill("SIGTERM");
  });
}

const samplePayload = {
  question: "Qual a capital do Brasil?",
  options: ["São Paulo", "Brasília", "Rio de Janeiro"],
  answer: "Brasília",
  comment: "Inaugurada em 1960.",
  topics: ["Geografia"],
};

describe("E2E Rotas /api/v1 (servidor e banco reais)", () => {
  let serverProcess: ChildProcess | null = null;
  let baseUrl = "";
  let authHeaders: Record<string, string> = {};

  beforeAll(async () => {
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const nextBin = `${process.cwd()}/node_modules/.bin/next`;

    serverProcess = spawn(
      nextBin,
      ["start", "-p", String(port), "-H", "127.0.0.1"],
      {
        cwd: process.cwd(),
        stdio: "ignore",
      },
    );

    await waitForServer(`${baseUrl}/api/v1/status`, serverProcess);

    const testUsername = `e2e_user_${Date.now()}`;
    const testPassword = "senha_segura_123";
    await fetch(`${baseUrl}/api/v1/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: testUsername, password: testPassword }),
    });

    const loginRes = await fetch(`${baseUrl}/api/v1/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: testUsername, password: testPassword }),
    });
    const loginBody = (await loginRes.json()) as { token?: string };
    authHeaders = loginBody.token
      ? { Authorization: `Bearer ${loginBody.token}` }
      : {};
  });

  beforeEach(async () => {
    await fetch(`${baseUrl}/api/v1/questions`, {
      method: "DELETE",
      headers: authHeaders,
    });
  });

  afterAll(async () => {
    if (baseUrl) {
      await fetch(`${baseUrl}/api/v1/questions`, {
        method: "DELETE",
        headers: authHeaders,
      }).catch(() => undefined);
    }
    await stopServer(serverProcess);
  });

  it("GET /api/v1/status retorna status ok e a data/hora atual em ISO 8601", async () => {
    const before = Date.now();
    const res = await fetch(`${baseUrl}/api/v1/status`);
    const after = Date.now();

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(typeof body.updated_at).toBe("string");

    const parsedTime = Date.parse(body.updated_at);
    expect(Number.isNaN(parsedTime)).toBe(false);
    expect(parsedTime).toBeGreaterThanOrEqual(before - 1000);
    expect(parsedTime).toBeLessThanOrEqual(after + 1000);

    expect(typeof body.dependencies?.database?.version).toBe("string");
    expect(body.dependencies.database.version.length).toBeGreaterThan(0);
    expect(typeof body.dependencies.database.max_connections).toBe("number");
    expect(body.dependencies.database.max_connections).toBeGreaterThan(0);
    expect(typeof body.dependencies.database.opened_connections).toBe("number");
    expect(body.dependencies.database.opened_connections).toBeGreaterThan(0);
  });

  it("POST, GET, PATCH, DELETE /api/v1/questions e /api/v1/questions/[id] persistem no banco", async () => {
    const postRes = await fetch(`${baseUrl}/api/v1/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify(samplePayload),
    });
    expect(postRes.status).toBe(201);
    const postBody = await postRes.json();
    expect(postBody.insertedCount).toBe(1);
    const createdId = postBody.questions[0].id;

    const listRes = await fetch(`${baseUrl}/api/v1/questions`, {
      headers: authHeaders,
    });
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.questions).toHaveLength(1);
    expect(listBody.questions[0].id).toBe(createdId);

    const simuladoRes = await fetch(
      `${baseUrl}/api/v1/questions?mode=simulado`,
      { headers: authHeaders },
    );
    expect(simuladoRes.status).toBe(200);
    const simuladoBody = await simuladoRes.json();
    expect(simuladoBody.questions).toHaveLength(1);

    const patchRes = await fetch(`${baseUrl}/api/v1/questions/${createdId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        ...samplePayload,
        question: "Qual é a capital federal do Brasil?",
      }),
    });
    expect(patchRes.status).toBe(200);
    const patchBody = await patchRes.json();
    expect(patchBody.question.question).toBe(
      "Qual é a capital federal do Brasil?",
    );

    const deleteOneRes = await fetch(
      `${baseUrl}/api/v1/questions/${createdId}`,
      { method: "DELETE", headers: authHeaders },
    );
    expect(deleteOneRes.status).toBe(200);
    expect(await deleteOneRes.json()).toEqual({ deleted: true });

    const notFoundRes = await fetch(
      `${baseUrl}/api/v1/questions/${createdId}`,
      { method: "DELETE", headers: authHeaders },
    );
    expect(notFoundRes.status).toBe(404);
  });

  it("POST /api/v1/questions/[id]/answer, GET /api/v1/stats e GET /api/v1/questions/export funcionam ponta a ponta", async () => {
    const postRes = await fetch(`${baseUrl}/api/v1/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify(samplePayload),
    });
    const { questions } = await postRes.json();
    const createdId = questions[0].id;

    const answerRes = await fetch(
      `${baseUrl}/api/v1/questions/${createdId}/answer`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ userAnswer: "Brasília" }),
      },
    );
    expect(answerRes.status).toBe(200);
    const answerBody = await answerRes.json();
    expect(answerBody.isCorrect).toBe(true);

    const statsRes = await fetch(`${baseUrl}/api/v1/stats`, {
      headers: authHeaders,
    });
    expect(statsRes.status).toBe(200);
    const statsBody = await statsRes.json();
    expect(statsBody.summary.totalQuestions).toBe(1);
    expect(statsBody.summary.totalAttempts).toBeGreaterThanOrEqual(1);

    const exportRes = await fetch(`${baseUrl}/api/v1/questions/export`, {
      headers: authHeaders,
    });
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers.get("Content-Disposition")).toContain(
      "attachment",
    );
    const exported = JSON.parse(await exportRes.text());
    expect(exported).toHaveLength(1);
    expect(exported[0].question).toBe(samplePayload.question);
  });

  it("retorna 400 para payloads inválidos nas rotas /api/v1", async () => {
    const invalidJsonRes = await fetch(`${baseUrl}/api/v1/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: "{invalid",
    });
    expect(invalidJsonRes.status).toBe(400);

    const invalidQuestionRes = await fetch(`${baseUrl}/api/v1/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({ question: "" }),
    });
    expect(invalidQuestionRes.status).toBe(400);

    const invalidIdRes = await fetch(`${baseUrl}/api/v1/questions/abc`, {
      method: "DELETE",
      headers: authHeaders,
    });
    expect(invalidIdRes.status).toBe(400);
  });

  it("valida cadastro, login, autorização por features e rota de migrations", async () => {
    const anonUserRes = await fetch(`${baseUrl}/api/v1/user`);
    expect(anonUserRes.status).toBe(401);

    const anonMigrationsRes = await fetch(`${baseUrl}/api/v1/migrations`);
    expect(anonMigrationsRes.status).toBe(401);

    const meRes = await fetch(`${baseUrl}/api/v1/user`, {
      headers: authHeaders,
    });
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as {
      user: { username: string; features: string[] };
    };
    expect(meBody.user.features).toContain("read:user");
    expect(meBody.user.features).toContain("create:question");

    const listUsersForbidden = await fetch(`${baseUrl}/api/v1/users`, {
      headers: authHeaders,
    });
    expect(listUsersForbidden.status).toBe(403);

    const migrationsForbidden = await fetch(`${baseUrl}/api/v1/migrations`, {
      headers: authHeaders,
    });
    expect(migrationsForbidden.status).toBe(403);

    const { ADMIN_ONLY_FEATURES, DEFAULT_USER_FEATURES } =
      await import("@/lib/authorization");
    const adminUsername = `admin_${Date.now()}`;
    const adminPassword = "admin_password_123";
    const { createUser } = await import("@/lib/auth-repo");
    await createUser({
      username: adminUsername,
      password: adminPassword,
      features: [...DEFAULT_USER_FEATURES, ...ADMIN_ONLY_FEATURES],
    });

    const adminLoginRes = await fetch(`${baseUrl}/api/v1/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: adminUsername,
        password: adminPassword,
      }),
    });
    expect(adminLoginRes.status).toBe(201);
    const adminLoginBody = (await adminLoginRes.json()) as { token: string };
    const adminHeaders = { Authorization: `Bearer ${adminLoginBody.token}` };

    const adminUsersRes = await fetch(`${baseUrl}/api/v1/users`, {
      headers: adminHeaders,
    });
    expect(adminUsersRes.status).toBe(200);
    const adminUsersBody = (await adminUsersRes.json()) as {
      users: Array<{ username: string }>;
    };
    expect(adminUsersBody.users.length).toBeGreaterThanOrEqual(2);

    const adminMigrationsGet = await fetch(`${baseUrl}/api/v1/migrations`, {
      headers: adminHeaders,
    });
    expect(adminMigrationsGet.status).toBe(200);

    const adminMigrationsPost = await fetch(`${baseUrl}/api/v1/migrations`, {
      method: "POST",
      headers: adminHeaders,
    });
    expect([200, 201]).toContain(adminMigrationsPost.status);
  });

  it("isola questões e estatísticas por usuário (sem compartilhamento entre usuários)", async () => {
    const createRes = await fetch(`${baseUrl}/api/v1/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify(samplePayload),
    });
    expect(createRes.status).toBe(201);
    const { questions } = (await createRes.json()) as {
      questions: Array<{ id: number }>;
    };
    const userAQuestionId = questions[0].id;

    const answerRes = await fetch(
      `${baseUrl}/api/v1/questions/${userAQuestionId}/answer`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ userAnswer: "São Paulo" }),
      },
    );
    expect(answerRes.status).toBe(200);

    const userBName = `user_b_${Date.now()}`;
    const userBPass = "senha_user_b_123";
    const regB = await fetch(`${baseUrl}/api/v1/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: userBName, password: userBPass }),
    });
    expect(regB.status).toBe(201);

    const loginB = await fetch(`${baseUrl}/api/v1/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: userBName, password: userBPass }),
    });
    expect(loginB.status).toBe(201);
    const { token: tokenB } = (await loginB.json()) as { token: string };
    const headersB = { Authorization: `Bearer ${tokenB}` };

    const listB = await fetch(`${baseUrl}/api/v1/questions`, {
      headers: headersB,
    });
    expect(listB.status).toBe(200);
    const listBBody = (await listB.json()) as { questions: unknown[] };
    expect(listBBody.questions).toHaveLength(0);

    const statsB = await fetch(`${baseUrl}/api/v1/stats`, {
      headers: headersB,
    });
    expect(statsB.status).toBe(200);
    const statsBBody = (await statsB.json()) as {
      summary: { totalQuestions: number; totalAttempts: number };
      recentErrors: unknown[];
    };
    expect(statsBBody.summary.totalQuestions).toBe(0);
    expect(statsBBody.summary.totalAttempts).toBe(0);
    expect(statsBBody.recentErrors).toHaveLength(0);

    const patchB = await fetch(
      `${baseUrl}/api/v1/questions/${userAQuestionId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headersB },
        body: JSON.stringify(samplePayload),
      },
    );
    expect(patchB.status).toBe(404);

    const delB = await fetch(`${baseUrl}/api/v1/questions/${userAQuestionId}`, {
      method: "DELETE",
      headers: headersB,
    });
    expect(delB.status).toBe(404);
  });

  it("preserva as estatísticas de tentativas ao excluir uma questão", async () => {
    const createRes = await fetch(`${baseUrl}/api/v1/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify(samplePayload),
    });
    expect(createRes.status).toBe(201);
    const { questions } = (await createRes.json()) as {
      questions: Array<{ id: string }>;
    };
    const questionId = questions[0].id;

    const wrongRes = await fetch(
      `${baseUrl}/api/v1/questions/${questionId}/answer`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ userAnswer: "São Paulo" }),
      },
    );
    expect(wrongRes.status).toBe(200);

    const correctRes = await fetch(
      `${baseUrl}/api/v1/questions/${questionId}/answer`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ userAnswer: "Brasília" }),
      },
    );
    expect(correctRes.status).toBe(200);

    const statsBeforeRes = await fetch(`${baseUrl}/api/v1/stats`, {
      headers: authHeaders,
    });
    expect(statsBeforeRes.status).toBe(200);
    const statsBefore = (await statsBeforeRes.json()) as {
      summary: {
        totalAttempts: number;
        totalCorrect: number;
        totalWrong: number;
        accuracyRate: number;
      };
      dailyPerformance: Array<{
        date: string;
        total: number;
        correct: number;
        wrong: number;
      }>;
      recentErrors: Array<{
        questionId: string;
        question: string;
      }>;
    };

    const deleteRes = await fetch(`${baseUrl}/api/v1/questions/${questionId}`, {
      method: "DELETE",
      headers: authHeaders,
    });
    expect(deleteRes.status).toBe(200);

    const statsAfterRes = await fetch(`${baseUrl}/api/v1/stats`, {
      headers: authHeaders,
    });
    expect(statsAfterRes.status).toBe(200);
    const statsAfter = (await statsAfterRes.json()) as typeof statsBefore;

    expect(statsAfter.summary.totalAttempts).toBe(
      statsBefore.summary.totalAttempts,
    );
    expect(statsAfter.summary.totalCorrect).toBe(
      statsBefore.summary.totalCorrect,
    );
    expect(statsAfter.summary.totalWrong).toBe(statsBefore.summary.totalWrong);
    expect(statsAfter.summary.accuracyRate).toBe(
      statsBefore.summary.accuracyRate,
    );
    expect(statsAfter.dailyPerformance).toEqual(statsBefore.dailyPerformance);
    expect(statsAfter.recentErrors).toEqual([]);
  });

  it("suporta questões de simulado, promoção para revisão espaçada, simulado automático e estatísticas por matéria", async () => {
    const createRes = await fetch(`${baseUrl}/api/v1/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify([
        {
          question: "Questão de Simulado - Constitucional",
          options: ["A", "B"],
          answer: "A",
          comment: "Explicação A",
          topics: ["Constituição"],
          subject: "Direito Constitucional",
          questionType: "simulado",
        },
        {
          question: "Questão de Revisão - Matemática",
          options: ["10", "20"],
          answer: "10",
          comment: "Explicação 10",
          topics: ["Álgebra"],
          subject: "Matemática",
          questionType: "review",
        },
      ]),
    });
    expect(createRes.status).toBe(201);
    const createdBody = (await createRes.json()) as {
      questions: Array<{ id: string; questionType: string; subject: string }>;
    };
    const simuladoId = createdBody.questions.find(
      (q) => q.questionType === "simulado",
    )?.id;
    expect(simuladoId).toBeTruthy();

    // Questão de simulado NÃO deve aparecer na fila de revisão diária
    const dailyRes = await fetch(`${baseUrl}/api/v1/questions?mode=simulado`, {
      headers: authHeaders,
    });
    expect(dailyRes.status).toBe(200);
    const dailyBody = (await dailyRes.json()) as {
      questions: Array<{ id: string; questionType: string }>;
    };
    expect(dailyBody.questions.some((q) => q.id === simuladoId)).toBe(false);
    expect(dailyBody.questions.every((q) => q.questionType === "review")).toBe(
      true,
    );

    // Responder questão de simulado com erro
    const wrongRes = await fetch(
      `${baseUrl}/api/v1/questions/${simuladoId}/answer`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ userAnswer: "B" }),
      },
    );
    expect(wrongRes.status).toBe(200);

    // Estatísticas devem exibir desempenho por matéria
    const statsRes = await fetch(`${baseUrl}/api/v1/stats`, {
      headers: authHeaders,
    });
    expect(statsRes.status).toBe(200);
    const statsBody = (await statsRes.json()) as {
      subjectPerformance: Array<{
        subject: string;
        total: number;
        correct: number;
        wrong: number;
        accuracyRate: number;
      }>;
    };
    const dirConst = statsBody.subjectPerformance.find(
      (s) => s.subject === "Direito Constitucional",
    );
    expect(dirConst).toBeDefined();
    expect(dirConst?.wrong).toBeGreaterThanOrEqual(1);

    // Promover questão de simulado errada para revisão espaçada
    const promoteRes = await fetch(
      `${baseUrl}/api/v1/questions/${simuladoId}/promote`,
      {
        method: "POST",
        headers: authHeaders,
      },
    );
    expect(promoteRes.status).toBe(200);
    const promoteBody = (await promoteRes.json()) as {
      question: { id: string; questionType: string };
    };
    expect(promoteBody.question.questionType).toBe("review");

    // Agora a questão promovida deve aparecer na fila de revisão diária
    const dailyAfterPromoteRes = await fetch(
      `${baseUrl}/api/v1/questions?mode=simulado`,
      { headers: authHeaders },
    );
    const dailyAfterPromoteBody = (await dailyAfterPromoteRes.json()) as {
      questions: Array<{ id: string }>;
    };
    expect(
      dailyAfterPromoteBody.questions.some((q) => q.id === simuladoId),
    ).toBe(true);

    // Gerar simulado automático filtrando por matéria
    const genRes = await fetch(`${baseUrl}/api/v1/questions/simulado`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        count: 5,
        source: "both",
        subjects: ["Matemática"],
      }),
    });
    expect(genRes.status).toBe(200);
    const genBody = (await genRes.json()) as {
      questions: Array<{ subject: string }>;
      totalGenerated: number;
    };
    expect(genBody.totalGenerated).toBe(1);
    expect(genBody.questions[0].subject).toBe("Matemática");

    // Payload inválido para geração de simulado retorna 400
    const badGenRes = await fetch(`${baseUrl}/api/v1/questions/simulado`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({ count: 0, source: "invalido" }),
    });
    expect(badGenRes.status).toBe(400);
  });
});
