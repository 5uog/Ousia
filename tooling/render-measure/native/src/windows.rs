// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use std::ffi::OsString;
use std::fmt::Write as _;
use std::fs;
use std::io;
use std::mem::size_of;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::thread::sleep;
use std::time::{Duration, Instant};

const DPI_PER_MONITOR_V2: isize = -4;
const GA_ROOT: u32 = 2;
const WM_NCHITTEST: u32 = 0x0084;
const SMTO_ABORTIFHUNG: u32 = 2;
const HIT_TEST_TIMEOUT_MS: u32 = 250;
const VK_LBUTTON: i32 = 1;
const KEY_DOWN: u16 = 0x8000;
const INPUT_MOUSE: u32 = 0;
const MOUSEEVENTF_LEFTDOWN: u32 = 0x0002;
const MOUSEEVENTF_LEFTUP: u32 = 0x0004;
const COORDINATE_MASK: u32 = 0xffff;
const COORDINATE_BITS: u32 = 16;
const ARGUMENT_COUNT: usize = 14;

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Point {
  x: i32,
  y: i32,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Rect {
  left: i32,
  top: i32,
  right: i32,
  bottom: i32,
}

#[repr(C)]
#[derive(Default)]
struct MouseInput {
  dx: i32,
  dy: i32,
  mouse_data: u32,
  flags: u32,
  time: u32,
  extra_info: usize,
}

// MOUSEINPUT is the largest member of INPUT's native union on supported Windows ABIs.
#[repr(C)]
struct Input {
  kind: u32,
  mouse: MouseInput,
}

#[link(name = "user32")]
unsafe extern "system" {
  fn SetThreadDpiAwarenessContext(context: isize) -> isize;
  fn GetWindowRect(hwnd: isize, rect: *mut Rect) -> i32;
  fn GetWindowThreadProcessId(hwnd: isize, pid: *mut u32) -> u32;
  fn GetForegroundWindow() -> isize;
  fn SetForegroundWindow(hwnd: isize) -> i32;
  fn WindowFromPoint(point: Point) -> isize;
  fn GetAncestor(hwnd: isize, flags: u32) -> isize;
  fn SetCursorPos(x: i32, y: i32) -> i32;
  fn GetCursorPos(point: *mut Point) -> i32;
  fn GetAsyncKeyState(key: i32) -> i16;
  fn SendMessageTimeoutW(
    hwnd: isize,
    message: u32,
    wparam: usize,
    lparam: isize,
    flags: u32,
    timeout: u32,
    result: *mut usize,
  ) -> isize;
  fn SendInput(count: u32, input: *const Input, size: i32) -> u32;
}

#[link(name = "kernel32")]
unsafe extern "system" {
  fn QueryPerformanceCounter(value: *mut i64) -> i32;
  fn QueryPerformanceFrequency(value: *mut i64) -> i32;
}

#[derive(Clone, Copy)]
struct Edge {
  name: &'static str,
  horizontal: i32,
  vertical: i32,
  hit: usize,
}

impl Edge {
  fn parse(value: &str) -> Option<Self> {
    let (name, horizontal, vertical, hit) = match value {
      "left" => ("left", -1, 0, 10),
      "right" => ("right", 1, 0, 11),
      "top" => ("top", 0, -1, 12),
      "top-left" => ("top-left", -1, -1, 13),
      "top-right" => ("top-right", 1, -1, 14),
      "bottom" => ("bottom", 0, 1, 15),
      "bottom-left" => ("bottom-left", -1, 1, 16),
      "bottom-right" => ("bottom-right", 1, 1, 17),
      _ => return None,
    };
    Some(Self {
      name,
      horizontal,
      vertical,
      hit,
    })
  }
}

struct Contract {
  hwnd: isize,
  pid: u32,
  edge: Edge,
  ready: PathBuf,
  go: PathBuf,
  stop: PathBuf,
  output: PathBuf,
  duration: Duration,
  interval: Duration,
  amplitude: i32,
  step: i32,
  scan: i32,
  settle: Duration,
  timeout: Duration,
}

impl Contract {
  fn parse(args: &[OsString]) -> Option<Self> {
    if args.len() != ARGUMENT_COUNT {
      return None;
    }

    let value = |index: usize| args.get(index)?.to_str();
    let millis = |index| Some(Duration::from_millis(value(index)?.parse().ok()?));
    let result = Self {
      hwnd: value(0)?.parse().ok()?,
      pid: value(1)?.parse().ok()?,
      edge: Edge::parse(value(2)?)?,
      ready: PathBuf::from(&args[3]),
      go: PathBuf::from(&args[4]),
      stop: PathBuf::from(&args[5]),
      output: PathBuf::from(&args[6]),
      duration: millis(7)?,
      interval: millis(8)?,
      amplitude: value(9)?.parse().ok()?,
      step: value(10)?.parse().ok()?,
      scan: value(11)?.parse().ok()?,
      settle: millis(12)?,
      timeout: millis(13)?,
    };
    (result.hwnd != 0
      && result.pid != 0
      && !result.duration.is_zero()
      && !result.interval.is_zero()
      && result.interval.as_millis() <= u128::from(u32::MAX)
      && result.amplitude > 0
      && result.step > 0
      && result.step <= result.amplitude
      && result.scan >= 0
      && !result.timeout.is_zero())
    .then_some(result)
  }

  fn owns_window(&self) -> bool {
    let mut pid = 0;
    unsafe { GetWindowThreadProcessId(self.hwnd, &mut pid) != 0 && pid == self.pid }
  }

  fn foreground(&self) -> bool {
    self.owns_window() && unsafe { GetForegroundWindow() == self.hwnd }
  }

  fn request_activation(&self) -> Result<(), Failure> {
    if !self.owns_window() {
      return Err(Failure::state("window-ownership"));
    }
    if !self.foreground() {
      unsafe { SetForegroundWindow(self.hwnd) };
    }
    Ok(())
  }

  fn bounds(&self) -> Result<Rect, Failure> {
    let mut rect = Rect::default();
    check(
      unsafe { GetWindowRect(self.hwnd, &mut rect) != 0 },
      "window-bounds",
    )?;
    Ok(rect)
  }

  fn hit(&self, point: Point) -> bool {
    let mut hit = 0;
    let packed = (((point.y as u32 & COORDINATE_MASK) << COORDINATE_BITS)
      | (point.x as u32 & COORDINATE_MASK)) as i32 as isize;
    unsafe {
      GetAncestor(WindowFromPoint(point), GA_ROOT) == self.hwnd
        && SendMessageTimeoutW(
          self.hwnd,
          WM_NCHITTEST,
          0,
          packed,
          SMTO_ABORTIFHUNG,
          HIT_TEST_TIMEOUT_MS,
          &mut hit,
        ) != 0
        && hit == self.edge.hit
    }
  }

  fn anchor(&self, rect: Rect) -> Option<Point> {
    let horizontal = self.edge.horizontal;
    let vertical = self.edge.vertical;
    let x = match horizontal {
      -1 => rect.left,
      1 => rect.right - 1,
      _ => rect.left + (rect.right - rect.left) / 2,
    };
    let y = match vertical {
      -1 => rect.top,
      1 => rect.bottom - 1,
      _ => rect.top + (rect.bottom - rect.top) / 2,
    };
    let x_scan = if horizontal == 0 { 0 } else { self.scan };
    let y_scan = if vertical == 0 { 0 } else { self.scan };
    for dy in 0..=y_scan {
      for dx in 0..=x_scan {
        let point = Point {
          x: x - horizontal * dx,
          y: y - vertical * dy,
        };
        if self.hit(point) {
          return Some(point);
        }
      }
    }
    None
  }
}

#[derive(Debug)]
struct Failure {
  stage: &'static str,
  code: Option<i32>,
}

impl Failure {
  fn state(stage: &'static str) -> Self {
    Self { stage, code: None }
  }

  fn os(stage: &'static str, error: io::Error) -> Self {
    Self {
      stage,
      code: error.raw_os_error(),
    }
  }

  fn json(&self) -> String {
    let code = self
      .code
      .map_or_else(|| "null".to_string(), |value| value.to_string());
    format!(r#"{{"stage":"{}","win32Error":{code}}}"#, self.stage)
  }
}

fn check(success: bool, stage: &'static str) -> Result<(), Failure> {
  if success {
    Ok(())
  } else {
    Err(Failure::os(stage, io::Error::last_os_error()))
  }
}

fn qpc(frequency: bool) -> Result<i64, Failure> {
  let mut value = 0;
  let success = unsafe {
    if frequency {
      QueryPerformanceFrequency(&mut value)
    } else {
      QueryPerformanceCounter(&mut value)
    }
  };
  check(success != 0, "performance-counter")?;
  Ok(value)
}

fn bounds_json(rect: Rect) -> String {
  format!(
    r#"{{"Left":{},"Top":{},"Right":{},"Bottom":{}}}"#,
    rect.left, rect.top, rect.right, rect.bottom
  )
}

fn point_json(point: Point, edge: Edge) -> String {
  format!(r#"{{"x":{},"y":{},"hit":{}}}"#, point.x, point.y, edge.hit)
}

fn write_record(path: &Path, value: &str) -> Result<(), Failure> {
  let mut name = path.as_os_str().to_owned();
  name.push(".tmp");
  let temporary = PathBuf::from(name);
  fs::write(&temporary, value)
    .and_then(|()| fs::rename(&temporary, path))
    .map_err(|error| Failure::os("record-write", error))
}

fn button_held() -> bool {
  unsafe { GetAsyncKeyState(VK_LBUTTON) as u16 & KEY_DOWN != 0 }
}

fn move_cursor(point: Point) -> Result<(), Failure> {
  check(
    unsafe { SetCursorPos(point.x, point.y) != 0 },
    "cursor-position",
  )
}

fn button(down: bool) -> Result<(), Failure> {
  let input = Input {
    kind: INPUT_MOUSE,
    mouse: MouseInput {
      flags: if down {
        MOUSEEVENTF_LEFTDOWN
      } else {
        MOUSEEVENTF_LEFTUP
      },
      ..MouseInput::default()
    },
  };
  check(
    unsafe { SendInput(1, &input, size_of::<Input>() as i32) == 1 },
    if down { "mouse-press" } else { "mouse-release" },
  )
}

struct DragGuard {
  original: Point,
  held: bool,
  restored: bool,
}

impl DragGuard {
  fn new() -> Result<Self, Failure> {
    let mut original = Point::default();
    check(unsafe { GetCursorPos(&mut original) != 0 }, "cursor-read")?;
    Ok(Self {
      original,
      held: false,
      restored: false,
    })
  }

  fn finish(&mut self) -> Result<(), Failure> {
    if self.held {
      button(false)?;
      self.held = false;
    }
    if !self.restored {
      move_cursor(self.original)?;
      self.restored = true;
    }
    Ok(())
  }
}

impl Drop for DragGuard {
  fn drop(&mut self) {
    let _ = self.finish();
  }
}

fn drag(
  contract: &Contract,
  anchor: Point,
  guard: &mut DragGuard,
  samples: &mut String,
) -> Result<&'static str, Failure> {
  move_cursor(anchor)?;
  let mut current = Point::default();
  check(unsafe { GetCursorPos(&mut current) != 0 }, "cursor-read")?;
  if !contract.owns_window()
    || current.x != anchor.x
    || current.y != anchor.y
    || !contract.hit(current)
  {
    return Err(Failure::state("native-resize-anchor-hit-test"));
  }
  if button_held() {
    return Err(Failure::state("native-resize-anchor-button-held"));
  }
  button(true)?;
  guard.held = true;
  sleep(contract.settle);
  if !contract.foreground() {
    return Err(Failure::state("native-resize-activation-failed"));
  }

  let started = Instant::now();
  let mut offset = 0;
  let mut direction = 1;
  while started.elapsed() < contract.duration && !contract.stop.exists() {
    if !contract.foreground() {
      return Err(Failure::state("native-resize-foreground-lost"));
    }
    if !button_held() {
      return Err(Failure::state("native-resize-button-released"));
    }
    offset = (offset + direction * contract.step).clamp(-contract.amplitude, contract.amplitude);
    if offset.abs() == contract.amplitude {
      direction = -direction;
    }
    let point = Point {
      x: anchor.x + contract.edge.horizontal * offset,
      y: anchor.y + contract.edge.vertical * offset,
    };
    move_cursor(point)?;
    if !samples.is_empty() {
      samples.push(',');
    }
    let _ = write!(
      samples,
      r#"{{"qpc":"{}","x":{},"y":{},"bounds":{}}}"#,
      qpc(false)?,
      point.x,
      point.y,
      bounds_json(contract.bounds()?)
    );
    sleep(contract.interval);
  }
  Ok(if contract.stop.exists() {
    "cancelled"
  } else {
    "completed"
  })
}

fn perform(
  contract: &Contract,
  frequency: i64,
  samples: &mut String,
  anchor_record: &mut Option<Point>,
) -> Result<&'static str, Failure> {
  check(
    unsafe { SetThreadDpiAwarenessContext(DPI_PER_MONITOR_V2) != 0 },
    "dpi-context",
  )?;
  contract.request_activation()?;
  let rect = contract.bounds()?;
  let anchor = contract
    .anchor(rect)
    .ok_or_else(|| Failure::state("native-resize-hit-test"))?;
  *anchor_record = Some(anchor);
  write_record(
    &contract.ready,
    &format!(
      r#"{{"state":"ready","edge":"{}","anchor":{},"bounds":{},"qpc":"{}","frequency":"{frequency}"}}"#,
      contract.edge.name,
      point_json(anchor, contract.edge),
      bounds_json(rect),
      qpc(false)?
    ),
  )?;

  let waiting = Instant::now();
  while !contract.go.exists() {
    if contract.stop.exists() {
      return Ok("cancelled");
    }
    if waiting.elapsed() >= contract.timeout || !contract.owns_window() {
      return Err(Failure::state("native-resize-start"));
    }
    sleep(contract.interval);
  }
  if contract.stop.exists() {
    return Ok("cancelled");
  }
  contract.request_activation()?;
  if button_held() {
    return Err(Failure::state("native-resize-start-button-held"));
  }
  let anchor = contract
    .anchor(contract.bounds()?)
    .ok_or_else(|| Failure::state("native-resize-start-hit-test"))?;
  *anchor_record = Some(anchor);
  let mut guard = DragGuard::new()?;
  let outcome = drag(contract, anchor, &mut guard, samples);
  guard.finish()?;
  outcome
}

pub fn run() -> ExitCode {
  let args: Vec<_> = std::env::args_os().skip(1).collect();
  let Some(contract) = Contract::parse(&args) else {
    return ExitCode::FAILURE;
  };
  let mut samples = String::new();
  let mut anchor = None;
  let frequency = qpc(true);
  let result = match frequency.as_ref() {
    Ok(value) => perform(&contract, *value, &mut samples, &mut anchor),
    Err(error) => Err(Failure {
      stage: error.stage,
      code: error.code,
    }),
  };
  let frequency = frequency.map_or_else(|_| "null".to_string(), |value| format!(r#""{value}""#));
  let anchor = anchor.map_or_else(
    || "null".to_string(),
    |point| point_json(point, contract.edge),
  );
  let state = result.as_ref().copied().unwrap_or("failed");
  let error = result
    .as_ref()
    .err()
    .map_or_else(|| "null".to_string(), Failure::json);
  let output = format!(
    r#"{{"state":"{state}","edge":"{}","error":{error},"anchor":{anchor},"frequency":{frequency},"samples":[{samples}]}}"#,
    contract.edge.name
  );
  if let Err(failure) = write_record(&contract.output, &output) {
    eprintln!("{}", failure.json());
    return ExitCode::FAILURE;
  }
  if result.is_ok() {
    ExitCode::SUCCESS
  } else {
    ExitCode::FAILURE
  }
}
