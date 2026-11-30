// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// The canvas mock patches jsdom's HTMLCanvasElement, so it is only installed for jsdom tests.
if (typeof window !== "undefined") {
  await import("vitest-canvas-mock");
}

export {};
