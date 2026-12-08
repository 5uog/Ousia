// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use std::collections::BTreeMap;
use std::io;
use std::mem::size_of;

use super::{Contract, Failure, GetForegroundWindow, Point, Rect, bounds_json};
use crate::config::{
  COORDINATE_BITS, COORDINATE_MASK, DWMWA_EXTENDED_FRAME_BOUNDS, GA_ROOT, HIT_TEST_INTERRUPTED,
  HIT_TEST_MESSAGE_FAILURE, HIT_TEST_TIMEOUT_MS, SM_CXPADDEDBORDER, SM_CXSIZEFRAME, SM_CYSIZEFRAME,
  SMTO_ABORTIFHUNG, WM_NCHITTEST,
};

#[link(name = "user32")]
unsafe extern "system" {
  fn GetDpiForWindow(hwnd: isize) -> u32;
  fn GetSystemMetricsForDpi(index: i32, dpi: u32) -> i32;
  fn WindowFromPoint(point: Point) -> isize;
  fn GetAncestor(hwnd: isize, flags: u32) -> isize;
  fn SendMessageTimeoutW(
    hwnd: isize,
    message: u32,
    wparam: usize,
    lparam: isize,
    flags: u32,
    timeout: u32,
    result: *mut usize,
  ) -> isize;
}

#[link(name = "dwmapi")]
unsafe extern "system" {
  fn DwmGetWindowAttribute(hwnd: isize, attribute: u32, value: *mut Rect, size: u32) -> i32;
}

#[link(name = "kernel32")]
unsafe extern "system" {
  fn SetLastError(code: u32);
}

impl Contract {
  fn visible_bounds(&self) -> Option<Rect> {
    let mut rect = Rect::default();
    let result = unsafe {
      DwmGetWindowAttribute(
        self.hwnd,
        DWMWA_EXTENDED_FRAME_BOUNDS,
        &mut rect,
        size_of::<Rect>() as u32,
      )
    };
    (result >= 0 && rect.right > rect.left && rect.bottom > rect.top).then_some(rect)
  }

  pub(super) fn hit(&self, point: Point) -> Result<Option<isize>, Failure> {
    if root_at(point) != self.hwnd {
      return Ok(None);
    }
    self.target_hit(point).map(Some)
  }

  fn target_hit(&self, point: Point) -> Result<isize, Failure> {
    let mut hit = 0;
    let packed = (((point.y as u32 & COORDINATE_MASK) << COORDINATE_BITS)
      | (point.x as u32 & COORDINATE_MASK)) as i32 as isize;
    let delivered = unsafe {
      SetLastError(0);
      SendMessageTimeoutW(
        self.hwnd,
        WM_NCHITTEST,
        0,
        packed,
        SMTO_ABORTIFHUNG,
        HIT_TEST_TIMEOUT_MS,
        &mut hit,
      )
    };
    if delivered == 0 {
      let error = io::Error::last_os_error();
      return Err(if error.raw_os_error() == Some(0) {
        Failure::state(HIT_TEST_MESSAGE_FAILURE)
      } else {
        Failure::os(HIT_TEST_MESSAGE_FAILURE, error)
      });
    }
    Ok(hit as isize)
  }

  pub(super) fn find_anchor(
    &self,
    rect: Rect,
    history: &mut Vec<HitEvidence>,
    stage: &'static str,
  ) -> Result<Point, Failure> {
    let mut evidence = HitEvidence::default();
    let result = self.anchor(rect, &mut evidence);
    history.push(evidence);
    result?.ok_or_else(|| Failure::state(stage))
  }

  fn anchor(&self, rect: Rect, evidence: &mut HitEvidence) -> Result<Option<Point>, Failure> {
    let visible = self.visible_bounds();
    let dpi = unsafe { GetDpiForWindow(self.hwnd) };
    let (frame_x, frame_y) = if dpi == 0 {
      (0, 0)
    } else {
      let padding = unsafe { GetSystemMetricsForDpi(SM_CXPADDEDBORDER, dpi) }.max(0);
      (
        unsafe { GetSystemMetricsForDpi(SM_CXSIZEFRAME, dpi) }.max(0) + padding,
        unsafe { GetSystemMetricsForDpi(SM_CYSIZEFRAME, dpi) }.max(0) + padding,
      )
    };
    let horizontal = self.edge.horizontal;
    let vertical = self.edge.vertical;
    let (inset_x, inset_y) = visible.map_or((0, 0), |visible| {
      (
        (visible.left - rect.left).max(rect.right - visible.right).max(0),
        (visible.top - rect.top).max(rect.bottom - visible.bottom).max(0),
      )
    });
    let x_scan = self
      .scan
      .max(frame_x + inset_x)
      .min((rect.right - rect.left - 1).max(0) / 2);
    let y_scan = self
      .scan
      .max(frame_y + inset_y)
      .min((rect.bottom - rect.top - 1).max(0) / 2);
    evidence.bounds = Some(rect);
    evidence.visible = visible;
    evidence.dpi = dpi;
    evidence.scan = (x_scan, y_scan);
    evidence.foreground = self.foreground();
    evidence.target_window = self.hwnd;
    evidence.foreground_window = unsafe { GetForegroundWindow() };

    let x_depth = if horizontal == 0 { 0 } else { x_scan };
    let y_depth = if vertical == 0 { 0 } else { y_scan };
    let xs = axis_anchors(rect.left, rect.right, horizontal);
    let ys = axis_anchors(rect.top, rect.bottom, vertical);
    for y in ys {
      for &x in &xs {
        for dy in 0..=y_depth {
          for dx in 0..=x_depth {
            if self.stop.exists() || !self.owns_window() {
              return Err(Failure::state(HIT_TEST_INTERRUPTED));
            }
            let point = Point {
              x: x - horizontal * dx,
              y: y - vertical * dy,
            };
            evidence.attempts += 1;
            let root = root_at(point);
            if root != self.hwnd {
              evidence.other_window += 1;
              *evidence.other_windows.entry(root).or_default() += 1;
              continue;
            }
            let hit = self.target_hit(point)?;
            *evidence.codes.entry(hit).or_default() += 1;
            if hit == self.edge.hit {
              return Ok(Some(point));
            }
          }
        }
      }
    }
    Ok(None)
  }
}

fn root_at(point: Point) -> isize {
  unsafe { GetAncestor(WindowFromPoint(point), GA_ROOT) }
}

fn axis_anchors(start: i32, end: i32, direction: i32) -> Vec<i32> {
  let span = end - start;
  match direction {
    -1 => vec![start],
    1 => vec![end - 1],
    _ => vec![start + span / 2, start + span / 4, end - 1 - span / 4],
  }
}

#[derive(Default)]
pub(super) struct HitEvidence {
  bounds: Option<Rect>,
  visible: Option<Rect>,
  dpi: u32,
  scan: (i32, i32),
  foreground: bool,
  target_window: isize,
  foreground_window: isize,
  attempts: usize,
  other_window: usize,
  other_windows: BTreeMap<isize, usize>,
  codes: BTreeMap<isize, usize>,
}

impl HitEvidence {
  pub(super) fn json(&self) -> String {
    let bounds = self.bounds.map_or_else(|| "null".to_string(), bounds_json);
    let visible = self.visible.map_or_else(|| "null".to_string(), bounds_json);
    let codes = self
      .codes
      .iter()
      .map(|(code, count)| format!(r#""{code}":{count}"#))
      .collect::<Vec<_>>()
      .join(",");
    let other_windows = self
      .other_windows
      .iter()
      .map(|(handle, count)| format!(r#""{handle}":{count}"#))
      .collect::<Vec<_>>()
      .join(",");
    format!(
      r#"{{"windowBoundsPx":{bounds},"visibleBoundsPx":{visible},"dpi":{},"scanPx":[{},{}],"foreground":{},"targetWindow":"{}","foregroundWindow":"{}","attempts":{},"otherWindow":{},"otherWindows":{{{other_windows}}},"hitCodes":{{{codes}}}}}"#,
      self.dpi,
      self.scan.0,
      self.scan.1,
      self.foreground,
      self.target_window,
      self.foreground_window,
      self.attempts,
      self.other_window
    )
  }
}
