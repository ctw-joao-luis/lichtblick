// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// Transitional typings while suite-base runs under both Jest and Vitest: describe/it/expect still
// come from @types/jest, so only the Vitest-specific `vi` global is declared here.
declare global {
  const vi: typeof import("vitest")["vi"];
}

export {};
