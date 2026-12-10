import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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

describe("Servidor de produção Next.js", () => {
  let serverProcess: ChildProcess | null = null;
  let baseUrl = "";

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

    await waitForServer(baseUrl, serverProcess);
  });

  afterAll(async () => {
    await stopServer(serverProcess);
  });

  it('retorna 200 e exibe "Question Flashcard" na página inicial', async () => {
    const response = await fetch(`${baseUrl}/`);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Question Flashcard");
  });

  it("retorna 404 para um endereço inexistente", async () => {
    const response = await fetch(`${baseUrl}/endereco-que-nao-existe`);

    expect(response.status).toBe(404);
  });
});
