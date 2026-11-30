/** @vitest-environment jsdom */
// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import { Chart } from "chart.js";

import "./ChartRenderer.worker";

vi.mock("chart.js", async () => ({
  ...(await vi.importActual("chart.js")),
  Chart: {
    register: vi.fn(),
  },
}));
vi.mock("@lichtblick/comlink", () => ({ expose: vi.fn(), proxy: vi.fn() }));
vi.mock("@lichtblick/suite-base/panels/shared/loadFont", () => ({
  loadDefaultFont: vi.fn(async () => {}),
}));

describe("ChartRenderer.worker", () => {
  it("should register required Chart.js components", () => {
    expect(Chart.register).toHaveBeenCalled();
  });
});
