// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub(crate) mod projection;
pub(crate) mod protocol;

pub(crate) mod runtime_contract {
  include!(concat!(env!("OUT_DIR"), "/runtime_contract.rs"));
}
