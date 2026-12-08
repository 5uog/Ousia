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

use crate::config::{
  ACTIVATION_FAILURE, ACTIVATION_INTERRUPTED, ANCHOR_BUTTON_HELD, ANCHOR_HIT_TEST_FAILURE,
  ARGUMENT_COUNT, DPI_PER_MONITOR_V2, EDGE_HITS, HIT_TEST_FAILURE, INPUT_MOUSE, KEY_DOWN,
  MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP, RECORD_TEMP_SUFFIX, START_HIT_TEST_FAILURE, VK_LBUTTON,
};

mod hit_test;
use hit_test::HitEvidence;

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
  fn SetCursorPos(x: i32, y: i32) -> i32;
  fn GetCursorPos(point: *mut Point) -> i32;
  fn GetAsyncKeyState(key: i32) -> i16;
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
  hit: isize,
}

impl Edge {
  fn parse(value: &str) -> Option<Self> {
    let (name, horizontal, vertical, hit) = EDGE_HITS
      .iter()
      .copied()
      .find(|(name, _, _, _)| *name == value)?;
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
      sleep(self.settle);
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
  name.push(RECORD_TEMP_SUFFIX);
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

fn position_anchor(contract: &Contract, anchor: Point) -> Result<(), Failure> {
  move_cursor(anchor)?;
  let mut current = Point::default();
  check(unsafe { GetCursorPos(&mut current) != 0 }, "cursor-read")?;
  if !contract.owns_window()
    || current.x != anchor.x
    || current.y != anchor.y
    || contract.hit(current)? != Some(contract.edge.hit)
  {
    return Err(Failure::state(ANCHOR_HIT_TEST_FAILURE));
  }
  if button_held() {
    return Err(Failure::state(ANCHOR_BUTTON_HELD));
  }
  Ok(())
}

fn activate_at(contract: &Contract, anchor: Point) -> Result<(), Failure> {
  let mut guard = DragGuard::new()?;
  position_anchor(contract, anchor)?;
  if contract.stop.exists() {
    return Err(Failure::state(ACTIVATION_INTERRUPTED));
  }

  // A verified non-client click requests normal Windows input activation without moving the window.
  button(true)?;
  guard.held = true;
  sleep(contract.settle);
  button(false)?;
  guard.held = false;
  sleep(contract.settle);
  guard.finish()?;
  if !contract.foreground() {
    return Err(Failure::state(ACTIVATION_FAILURE));
  }
  Ok(())
}

fn drag(
  contract: &Contract,
  anchor: Point,
  guard: &mut DragGuard,
  samples: &mut String,
) -> Result<&'static str, Failure> {
  position_anchor(contract, anchor)?;
  if !contract.foreground() {
    return Err(Failure::state(ACTIVATION_FAILURE));
  }
  button(true)?;
  guard.held = true;
  sleep(contract.settle);
  if !contract.foreground() {
    return Err(Failure::state(ACTIVATION_FAILURE));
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
  hit_evidence: &mut Vec<HitEvidence>,
) -> Result<&'static str, Failure> {
  check(
    unsafe { SetThreadDpiAwarenessContext(DPI_PER_MONITOR_V2) != 0 },
    "dpi-context",
  )?;
  contract.request_activation()?;
  let mut rect = contract.bounds()?;
  let mut anchor = contract.find_anchor(rect, hit_evidence, HIT_TEST_FAILURE)?;
  if !contract.foreground() {
    activate_at(contract, anchor)?;
    rect = contract.bounds()?;
    anchor = contract.find_anchor(rect, hit_evidence, HIT_TEST_FAILURE)?;
  }
  if !contract.foreground() {
    return Err(Failure::state(ACTIVATION_FAILURE));
  }
  *anchor_record = Some(anchor);
  write_record(
    &contract.ready,
    &format!(
      r#"{{"state":"ready","edge":"{}","anchor":{},"bounds":{},"qpc":"{}","frequency":"{frequency}","foreground":true}}"#,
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
  let anchor = contract.find_anchor(contract.bounds()?, hit_evidence, START_HIT_TEST_FAILURE)?;
  if !contract.foreground() {
    return Err(Failure::state(ACTIVATION_FAILURE));
  }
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
  let mut hit_evidence = Vec::new();
  let frequency = qpc(true);
  let result = match frequency.as_ref() {
    Ok(value) => perform(
      &contract,
      *value,
      &mut samples,
      &mut anchor,
      &mut hit_evidence,
    ),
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
  let hit_evidence = hit_evidence
    .iter()
    .map(HitEvidence::json)
    .collect::<Vec<_>>()
    .join(",");
  let output = format!(
    r#"{{"state":"{state}","edge":"{}","error":{error},"anchor":{anchor},"frequency":{frequency},"samples":[{samples}],"hitEvidence":[{hit_evidence}]}}"#,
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
