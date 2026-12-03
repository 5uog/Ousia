/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const BRIDGE_KEY = "ousia";
export const CONTRACT_VERSION = 1;
const channel = (name: string) => `${BRIDGE_KEY}:${name}`;
export const IPC = Object.freeze({ snapshot: channel("snapshot"), ready: channel("ready"), appearance: channel("appearance"), navigate: channel("navigate"), restart: channel("restart"), quit: channel("quit"), exportLogs: channel("logs:export"), reportClientFailure: channel("logs:client-failure"), changed: channel("changed") });
