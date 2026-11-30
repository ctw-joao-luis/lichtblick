// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// Setup shared by every Vitest project.

// @testing-library only detects fake timers through a global `jest` object. Without it, `waitFor`
// polls with the (faked) setTimeout and never resolves while `vi.useFakeTimers()` is active.
// https://github.com/testing-library/dom-testing-library/issues/987
(globalThis as { jest?: unknown }).jest = {
  advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms),
};
