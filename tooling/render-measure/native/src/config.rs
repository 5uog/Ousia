// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub const DPI_PER_MONITOR_V2: isize = -4;
pub const GA_ROOT: u32 = 2;
pub const WM_NCHITTEST: u32 = 0x0084;
pub const SMTO_ABORTIFHUNG: u32 = 2;
pub const HIT_TEST_TIMEOUT_MS: u32 = 250;
pub const VK_LBUTTON: i32 = 1;
pub const KEY_DOWN: u16 = 0x8000;
pub const INPUT_MOUSE: u32 = 0;
pub const MOUSEEVENTF_LEFTDOWN: u32 = 0x0002;
pub const MOUSEEVENTF_LEFTUP: u32 = 0x0004;
pub const COORDINATE_MASK: u32 = 0xffff;
pub const COORDINATE_BITS: u32 = 16;
pub const ARGUMENT_COUNT: usize = 14;
pub const DWMWA_EXTENDED_FRAME_BOUNDS: u32 = 9;
pub const SM_CXSIZEFRAME: i32 = 32;
pub const SM_CYSIZEFRAME: i32 = 33;
pub const SM_CXPADDEDBORDER: i32 = 92;

pub const EDGE_HITS: [(&str, i32, i32, isize); 8] = [
  ("left", -1, 0, 10),
  ("right", 1, 0, 11),
  ("top", 0, -1, 12),
  ("top-left", -1, -1, 13),
  ("top-right", 1, -1, 14),
  ("bottom", 0, 1, 15),
  ("bottom-left", -1, 1, 16),
  ("bottom-right", 1, 1, 17),
];
pub const HIT_TEST_MESSAGE_FAILURE: &str = "native-resize-hit-test-message";
pub const HIT_TEST_INTERRUPTED: &str = "native-resize-hit-test-interrupted";
pub const HIT_TEST_FAILURE: &str = "native-resize-hit-test";
pub const START_HIT_TEST_FAILURE: &str = "native-resize-start-hit-test";
pub const ANCHOR_HIT_TEST_FAILURE: &str = "native-resize-anchor-hit-test";
pub const ANCHOR_BUTTON_HELD: &str = "native-resize-anchor-button-held";
pub const ACTIVATION_FAILURE: &str = "native-resize-activation-failed";
pub const ACTIVATION_INTERRUPTED: &str = "native-resize-activation-interrupted";
pub const RECORD_TEMP_SUFFIX: &str = ".tmp";
