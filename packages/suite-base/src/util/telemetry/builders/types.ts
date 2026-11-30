// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import type { Mock } from "vitest";

import { ITelemetry } from "../types";

/**
 * `ITelemetry` double whose members are `Mock`s. Declared with property signatures (not
 * `Mocked<ITelemetry>`, which keeps the interface's method declarations) so tests can pass
 * `telemetry.counter` etc. to `expect()` without tripping `@typescript-eslint/unbound-method`.
 */
export type TelemetryMock = {
  isEnabled: Mock<(...args: []) => boolean>;
  gauge: Mock<(...args: Parameters<ITelemetry["gauge"]>) => void>;
  counter: Mock<(...args: Parameters<ITelemetry["counter"]>) => void>;
  observe: Mock<(...args: Parameters<ITelemetry["observe"]>) => void>;
  event: Mock<(...args: Parameters<ITelemetry["event"]>) => void>;
  ingest: Mock<(...args: Parameters<ITelemetry["ingest"]>) => void>;
};
