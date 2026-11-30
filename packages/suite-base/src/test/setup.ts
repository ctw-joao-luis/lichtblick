// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// This Source Code Form is subject to the terms of the Mozilla Public
// License, v2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/
//
// This file incorporates work covered by the following copyright and
// permission notice:
//
//   Copyright 2018-2021 Cruise LLC
//
//   This source code is licensed under the Apache License, Version 2.0,
//   found at http://www.apache.org/licenses/LICENSE-2.0
//   You may not use this file except in compliance with the License.

import util from "node:util";
import React from "react";

import setImmediate from "@lichtblick/suite-base/util/setImmediate";

process.env.WASM_LZ4_ENVIRONMENT = "NODE";

// While suite-base runs under both Jest and Vitest, shared test helpers use the Vitest `vi` API.
// Under Jest, alias it to Jest's equivalent object.
if (typeof jest !== "undefined" && typeof vi === "undefined") {
  (globalThis as { vi?: unknown }).vi = jest;
}

// Values injected by webpack's DefinePlugin in the app, provided as real globals in tests so they
// can be overridden or deleted per test.
const definedGlobals = globalThis as Record<string, unknown>;
definedGlobals.ReactNull ??= null;
definedGlobals.LICHTBLICK_SUITE_VERSION ??= "TEST";
definedGlobals.API_URL ??= "/";
definedGlobals.DEV_WORKSPACE ??= "";
definedGlobals.OTLP_ENDPOINT ??= null;

function noOp() {
  // no-op
}

if (typeof window !== "undefined") {
  global.TextDecoder = util.TextDecoder as typeof TextDecoder;

  if (typeof window.URL.createObjectURL === "undefined") {
    Object.defineProperty(window.URL, "createObjectURL", { value: noOp });
  }

  // jsdom's window has no setImmediate, but we have tests & app code that use it
  (window as { setImmediate?: typeof setImmediate }).setImmediate ??= setImmediate;
}

global.TextEncoder = util.TextEncoder as unknown as typeof TextEncoder;

// React available everywhere (matches webpack config)
global.React = React;

// jsdom does not include ResizeObserver.
class ResizeObserverMock {
  #callback: ResizeObserverCallback;

  public constructor(callback: ResizeObserverCallback) {
    this.#callback = callback;
  }

  public disconnect() {}

  public observe() {
    const entry = {
      contentRect: { width: 150, height: 150 },
    };
    this.#callback([entry as ResizeObserverEntry], this);
  }

  public unobserve() {}
}

global.ResizeObserver = ResizeObserverMock;
