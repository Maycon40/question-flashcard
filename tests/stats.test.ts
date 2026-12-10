import { describe, expect, it } from "vitest";
import { calculateAccuracyRate, formatDayLabel } from "../lib/stats";

describe("calculateAccuracyRate", () => {
  it("retorna 0 quando não há tentativas", () => {
    expect(calculateAccuracyRate(0, 0)).toBe(0);
  });

  it("calcula a porcentagem arredondada corretamente", () => {
    expect(calculateAccuracyRate(3, 4)).toBe(75);
    expect(calculateAccuracyRate(2, 3)).toBe(67);
    expect(calculateAccuracyRate(5, 5)).toBe(100);
  });
});

describe("formatDayLabel", () => {
  it("formata YYYY-MM-DD para DD/MM/YYYY", () => {
    expect(formatDayLabel("2026-12-10")).toBe("10/12/2026");
  });

  it("retorna a string original se o formato for inesperado", () => {
    expect(formatDayLabel("invalido")).toBe("invalido");
  });
});
