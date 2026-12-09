use crate::diagnostics::{self, AttemptLog, DiagnosticsState};
use crate::install_watchdog::{self, ProgressWatch, WatchState};
use log::{error, info, warn};
use process_wrap::std::*;
use std::collections::VecDeque;
use std::io::BufRead;
use std::path::{Path, PathBuf};
use std::process::{Command, ExitStatus, Stdio};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager};

// ── Types ──
#[derive(Default)]
pub struct InstallProcess {
    /// Process group handle: killing this kills the entire subprocess tree.
    pub child: Option<Box<dyn ChildWrapper + Send>>,
    pub intentional_stop: bool,
    /// Parsed from [TAURI:NEED_SUDO] output.
    pub needed_packages: Vec<String>,
    /// Kept after NEEDS_ELEVATION so apt output can be linked.
    pub current_attempt: Option<AttemptLog>,
}

pub type InstallState = Arc<Mutex<InstallProcess>>;

pub fn new_install_state() -> InstallState {
    Arc::new(Mutex::new(InstallProcess::default()))
}

use crate::process::trim_line_endings;

const FAILURE_CONTEXT_LINES: usize = 8;
const FAILURE_CONTEXT_LINE_BYTES: usize = 1_000;
/// Child-process text that `std` would classify as `ErrorKind::StorageFull`.
/// uv prints `std::io::Error`'s Display, `{strerror} (os error {code})`:
/// <https://github.com/rust-lang/rust/blob/master/library/core/src/io/error.rs>
///
/// The numeric codes are cfg-gated the same way `std` maps them. On Unix only
/// ENOSPC (28, "No space left on device") is `StorageFull`; 39 is ENOTEMPTY and
/// on Linux 112 is EHOSTDOWN. On Windows, 112 and 39 are `ERROR_DISK_FULL` and
/// `ERROR_HANDLE_DISK_FULL`, and 28 is not a full disk:
/// <https://github.com/rust-lang/rust/blob/master/library/std/src/sys/io/error/unix.rs>
/// <https://github.com/rust-lang/rust/blob/master/library/std/src/sys/io/error/windows.rs>
///
/// Parentheses keep "(os error 28)" from matching "(os error 280)".
fn is_disk_full_text(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    #[cfg(windows)]
    {
        lower.contains("not enough space on the disk")
            || lower.contains("(os error 112)")
            || lower.contains("(os error 39)")
    }
    #[cfg(not(windows))]
    {
        lower.contains("no space left on device") || lower.contains("(os error 28)")
    }
}

/// install.sh (`_set_disk_full_suffix`) and the installer append this to their
/// `[TAURI:ERROR_DEFAULT]` message when the studio home has under 64 MiB free.
/// It is the installers' own English text, so it is the same on every OS.
const INSTALLER_DISK_FULL_PHRASE: &str = "so the disk is full";

fn generic_failure_message(code: i32) -> String {
    format!(
        "Installation failed with exit code {}. Open the installer logs for details.",
        code
    )
}

/// Open rather than check existence: security software can block reads without removing the file.
fn unavailable_script_message(script: &Path) -> Option<String> {
    let err = std::fs::File::open(script).err()?;
    let name = script
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| script.display().to_string());
    warn!("[install] cannot open {}: {err}", script.display());
    Some(format!(
        "Installation failed: {name}, which Unsloth needs to finish setting up, is missing or \
         cannot be read. Security software may have quarantined or blocked it. Restore it from \
         quarantine or reinstall Unsloth, then try again."
    ))
}

fn failure_message(context: &InstallFailureContext, code: i32, script: &Path) -> String {
    if context.explicit_error.is_none()
        && context.default_error.is_none()
    {
        if let Some(message) = unavailable_script_message(script) {
            return message;
        }
    }
    context.message(code)
}

#[derive(Clone, Copy, PartialEq, Eq, Hash)]
enum InstallOutputStream {
    Stdout,
    Stderr,
}

struct InstallOutputLine {
    stream: InstallOutputStream,
    text: String,
}

#[derive(Default)]
struct InstallFailureContext {
    explicit_error: Option<String>,
    explicit_error_stream: Option<InstallOutputStream>,
    default_error: Option<String>,
    output_tail: VecDeque<InstallOutputLine>,
    /// The disk-full line from this stream, kept even after the 8-line tail has
    /// moved on. uv follows "No space left on device" with a dependency footer
    /// whose last line is only the package that was unpacking (`sounddevice`),
    /// and that footer is what the summary would otherwise show. Cleared with
    /// the stream so a later step does not inherit it.
    disk_full_line: Option<(InstallOutputStream, String)>,
    /// True when `explicit_error` was taken from `disk_full_line`. This is the
    /// flag the UI trusts; it does not re-read OS error numbers.
    disk_full: bool,
    /// True when `default_error` is the installer's own low-space diagnosis.
    default_disk_full: bool,
}

impl InstallFailureContext {
    fn observe_stdout(&mut self, text: &str) -> bool {
        if let Some(message) = text.strip_prefix("[TAURI:ERROR_CLEAR] ") {
            self.clear_failure(InstallOutputStream::Stdout, message);
            return true;
        }
        if text.starts_with("[TAURI:OUTPUT_CLEAR] ") {
            self.clear_stream(InstallOutputStream::Stdout);
            return true;
        }
        if let Some(message) = text.strip_prefix("[TAURI:ERROR] ") {
            let message = message.trim();
            if !message.is_empty() {
                self.explicit_error = Some(Self::bounded_line(message));
                self.explicit_error_stream = Some(InstallOutputStream::Stdout);
                self.disk_full = false;
            }
            return false;
        }
        if let Some(message) = text.strip_prefix("[TAURI:ERROR_OUTPUT] ") {
            self.capture_output_error(InstallOutputStream::Stdout, message);
            return true;
        }
        if let Some(message) = text.strip_prefix("[TAURI:ERROR_DEFAULT] ") {
            let message = message.trim();
            if !message.is_empty() {
                self.default_error = Some(Self::bounded_line(message));
                self.default_disk_full = message.contains(INSTALLER_DISK_FULL_PHRASE);
            }
            return true;
        }
        if !text.starts_with("[TAURI:") {
            self.push_output(InstallOutputStream::Stdout, text);
        }
        false
    }

    fn observe_stderr(&mut self, text: &str) -> bool {
        if let Some(message) = text.strip_prefix("[TAURI:ERROR_CLEAR] ") {
            self.clear_failure(InstallOutputStream::Stderr, message);
            return true;
        }
        if text.starts_with("[TAURI:OUTPUT_CLEAR] ") {
            self.clear_stream(InstallOutputStream::Stderr);
            return true;
        }
        if let Some(message) = text.strip_prefix("[TAURI:ERROR_OUTPUT] ") {
            self.capture_output_error(InstallOutputStream::Stderr, message);
            return true;
        }
        self.push_output(InstallOutputStream::Stderr, text);
        false
    }

    fn capture_output_error(&mut self, stream: InstallOutputStream, fallback: &str) {
        let fallback = fallback.trim();
        let from_disk = self
            .disk_full_line
            .as_ref()
            .is_some_and(|(seen, _)| *seen == stream);
        let detail = self
            .disk_full_line
            .as_ref()
            .filter(|(seen, _)| *seen == stream)
            .map(|(_, text)| text.clone())
            .or_else(|| {
                self.output_tail
                    .iter()
                    .rev()
                    .find(|line| line.stream == stream)
                    .map(|line| line.text.clone())
            });
        let detail = detail.as_deref();
        if let Some(error) = match (fallback.is_empty(), detail) {
            (_, Some(detail)) if fallback == detail => Some(detail.to_owned()),
            (false, Some(detail)) => Some(Self::bounded_line(&format!("{fallback}: {detail}"))),
            (false, None) => Some(Self::bounded_line(fallback)),
            (true, Some(detail)) => Some(detail.to_owned()),
            (true, None) => None,
        } {
            self.explicit_error = Some(error);
            self.explicit_error_stream = Some(stream);
            self.disk_full = from_disk;
        }
    }

    fn clear_failure(&mut self, stream: InstallOutputStream, _message: &str) {
        if self.explicit_error_stream == Some(stream) {
            self.explicit_error = None;
            self.explicit_error_stream = None;
            self.disk_full = false;
        }
        if stream == InstallOutputStream::Stdout {
            self.default_error = None;
            self.default_disk_full = false;
        }
        self.clear_stream(stream);
    }

    fn clear_stream(&mut self, stream: InstallOutputStream) {
        self.output_tail.retain(|line| line.stream != stream);
        if self
            .disk_full_line
            .as_ref()
            .is_some_and(|(seen, _)| *seen == stream)
        {
            self.disk_full_line = None;
        }
    }

    fn push_output(&mut self, stream: InstallOutputStream, text: &str) {
        let text = text.trim();
        if text.is_empty() {
            return;
        }
        let text = Self::bounded_line(text);
        if is_disk_full_text(&text) {
            self.disk_full_line = Some((stream, text.clone()));
        }
        self.output_tail
            .push_back(InstallOutputLine { stream, text });
        while self.output_tail.len() > FAILURE_CONTEXT_LINES {
            self.output_tail.pop_front();
        }
    }

    fn bounded_line(text: &str) -> String {
        let mut text = diagnostics::redact_for_display(text);
        let boundary =
            diagnostics::valid_utf8_boundary(&text, text.len().min(FAILURE_CONTEXT_LINE_BYTES));
        text.truncate(boundary);
        text
    }

    /// Whether the failure `message` reports is a full disk: a disk-full output line
    /// became the error, or the installer's low-space default is what gets shown.
    fn reports_disk_full(&self) -> bool {
        self.disk_full
            || (self.explicit_error.is_none()
                && self.default_error.is_some()
                && self.default_disk_full)
    }

    fn message(&self, code: i32) -> String {
        let detail = self
            .explicit_error
            .as_deref()
            .or(self.default_error.as_deref())
            .or_else(|| self.output_tail.back().map(|line| line.text.as_str()));
        let base = match detail {
            Some(detail) => format!("Installation failed: {}", detail),
            None => generic_failure_message(code),
        };
        base
    }
}

fn is_elevation_request(code: i32, packages: &[String]) -> bool {
    code == 2 && !packages.is_empty()
}

// ── Script Resolution ──
/// Dev mode: repo root script + --tauri --local. Production: bundled resource + --tauri.
fn resolve_install_script(app: &AppHandle) -> Result<(PathBuf, Vec<String>), String> {
    let mut args = vec!["--tauri".to_string()];

    if cfg!(debug_assertions) {
        let repo_root = Path::new(env!("CARGO_MANIFEST_DIR"))
            .parent() // studio/
            .and_then(|p| p.parent()) // repo root
            .ok_or("Cannot resolve repo root from CARGO_MANIFEST_DIR")?;

        let script = repo_root.join("install.sh");

        if !script.exists() {
            return Err(format!("Install script not found: {}", script.display()));
        }

        args.push("--local".to_string());
        info!("Dev mode: using repo script at {}", script.display());
        Ok((script, args))
    } else {
        let name = "install.sh";
        let script = app
            .path()
            .resolve(name, tauri::path::BaseDirectory::Resource)
            .map_err(|e| format!("Failed to resolve bundled {}: {}", name, e))?;
        info!("Production: using bundled script at {}", script.display());
        Ok((script, args))
    }
}
// ── Emit Helpers ──

#[derive(Clone, Copy)]
enum InstallEventMode {
    Full,
    Repair,
}

impl InstallEventMode {
    fn progress_event(self) -> &'static str {
        match self {
            Self::Full => "install-progress",
            Self::Repair => "repair-progress",
        }
    }

    fn emit_install_structured_events(self) -> bool {
        matches!(self, Self::Full)
    }

    fn emit_terminal_events(self) -> bool {
        matches!(self, Self::Full)
    }

    fn needs_elevation_event(self) -> &'static str {
        match self {
            Self::Full => "install-needs-elevation",
            Self::Repair => "repair-needs-elevation",
        }
    }
}

fn emit_mode_progress(app: &AppHandle, mode: InstallEventMode, message: &str) {
    info!("[install] {}", message);
    let _ = app.emit(mode.progress_event(), message);
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct InstallFailedEvent {
    message: String,
    disk_full: bool,
}

fn emit_failed(app: &AppHandle, message: &str, disk_full: bool) {
    error!("[install] FAILED: {}", message);
    let _ = app.emit(
        "install-failed",
        InstallFailedEvent {
            message: message.to_owned(),
            disk_full,
        },
    );
}

fn emit_complete(app: &AppHandle) {
    info!("[install] Installation complete");
    let _ = app.emit("install-complete", ());
}

// ── Spawn ──
/// Spawns the install script in a process group so stop_install() can kill the whole tree.
fn spawn_script(
    script: &Path,
    args: &[String],
    state: &InstallState,
    extra_env: &[(&str, &str)],
) -> Result<
    (
        Option<std::process::ChildStdout>,
        Option<std::process::ChildStderr>,
    ),
    String,
> {
    let mut install = state.lock().map_err(|e| e.to_string())?;
    if install.child.is_some() {
        return Err("Installation is already running.".to_string());
    }
    install.intentional_stop = false;
    install.needed_packages.clear();

    // Scripts need a writable cwd and always want ~/.unsloth.
    let work_dir = crate::process::install_working_dir(dirs::home_dir())?;

    #[cfg(unix)]
    let mut cmd = Command::new("bash");
    #[cfg(unix)]
    cmd.arg(script)
        .args(args)
        .current_dir(&work_dir)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    #[cfg(target_os = "linux")]
    crate::process::scrub_appimage_python_env(&mut cmd);

    // install.sh rejects inherited custom roots under --tauri, so scrub them and
    // pass only the chosen root with its flag; this hand-applied spawn sits outside
    // apply_managed_cli_context, and setup.sh reads whatever is exported even though it assigns
    // UNSLOTH_HOME.
    for name in crate::process::MANAGED_CHILD_SCRUBBED_ENV {
        cmd.env_remove(name);
    }
    if let Some(root) = crate::studio_home::chosen_root() {
        // Re-checked here, not only when chosen: files may have landed in the folder since.
        crate::studio_home::validate_root(&root)?;
        cmd.env(crate::studio_home::STUDIO_HOME_ENV, root);
        cmd.env(crate::studio_home::DESKTOP_CHOSEN_HOME_ENV, "1");
        cmd.env("UNSLOTH_ISOLATE_UV_CACHE", "1");
    }
    cmd.env(
        "UNSLOTH_DESKTOP_BACKEND_VERSION",
        crate::preflight::expected_backend_version(),
    );
    for (name, value) in extra_env {
        cmd.env(name, value);
    }

    #[cfg(unix)]
    let mut child: Box<dyn ChildWrapper + Send> = {
        let mut wrap = CommandWrap::from(cmd);
        wrap.wrap(ProcessGroup::leader());
        wrap.spawn()
            .map_err(|e| format!("Failed to spawn install script: {}", e))?
    };

    let stdout = child.stdout().take();
    let stderr = child.stderr().take();
    install.child = Some(child);
    Ok((stdout, stderr))
}

// ── Stream ──
/// Parses structured events from stdout and failure controls from both streams.
fn stream_output(
    app: &AppHandle,
    state: &InstallState,
    watch: &WatchState,
    event_mode: InstallEventMode,
    diagnostics: DiagnosticsState,
    attempt: AttemptLog,
    stdout: Option<std::process::ChildStdout>,
    stderr: Option<std::process::ChildStderr>,
) -> (
    Vec<std::thread::JoinHandle<()>>,
    Arc<Mutex<InstallFailureContext>>,
) {
    let mut threads = Vec::new();
    let failure_context = Arc::new(Mutex::new(InstallFailureContext::default()));

    if let Some(out) = stdout {
        let app_clone = app.clone();
        let state_clone = Arc::clone(state);
        let watch_clone = Arc::clone(watch);
        let diagnostics_clone = diagnostics.clone();
        let attempt_clone = attempt.clone();
        let failure_context_clone = Arc::clone(&failure_context);
        threads.push(std::thread::spawn(move || {
            let mut reader = std::io::BufReader::new(out);
            let mut buf = Vec::new();
            loop {
                buf.clear();
                match reader.read_until(b'\n', &mut buf) {
                    Ok(0) => break,
                    Ok(_) => {
                        let text = String::from_utf8_lossy(trim_line_endings(&buf)).into_owned();
                        diagnostics::append_phase_line(&attempt_clone.handle, "stdout", &text);
                        // Per-dependency lines are noise, not forwarded. install.sh sends them on stderr
                        // and the installer on stdout, so both filter.
                        if install_watchdog::note_progress(&watch_clone, &text) {
                            info!("[install][stdout] {}", text);
                            continue;
                        }
                        let is_failure_control = failure_context_clone
                            .lock()
                            .map(|mut context| context.observe_stdout(&text))
                            .unwrap_or(false);
                        if is_failure_control {
                            info!("[install][stdout] {}", text);
                            continue;
                        }
                        if let Some(packages) = text.strip_prefix("[TAURI:NEED_SUDO] ") {
                            let pkgs: Vec<String> =
                                packages.split_whitespace().map(String::from).collect();
                            if let Ok(mut install) = state_clone.lock() {
                                install.needed_packages = pkgs.clone();
                            }
                            diagnostics::record_elevation_packages(
                                &diagnostics_clone,
                                &attempt_clone,
                                &pkgs,
                            );
                        } else if let Some(step) = text.strip_prefix("[TAURI:STEP] ") {
                            diagnostics::record_step(&diagnostics_clone, &attempt_clone, step);
                            if !event_mode.emit_install_structured_events() {
                                info!("[install][stdout] {}", text);
                                let _ = app_clone.emit(event_mode.progress_event(), &text);
                                continue;
                            }
                            let _ = app_clone.emit("install-step", step);
                        } else if let Some(detail) = text.strip_prefix("[TAURI:PROGRESS] ") {
                            diagnostics::record_progress(
                                &diagnostics_clone,
                                &attempt_clone,
                                detail,
                            );
                            if !event_mode.emit_install_structured_events() {
                                info!("[install][stdout] {}", text);
                                let _ = app_clone.emit(event_mode.progress_event(), detail);
                                continue;
                            }
                            let _ = app_clone.emit("install-progress-detail", detail);
                        } else if let Some(marker) = text.strip_prefix("[TAURI:DIAG] ") {
                            diagnostics::record_diag_marker(
                                &diagnostics_clone,
                                &attempt_clone,
                                marker,
                            );
                        }
                        info!("[install][stdout] {}", text);
                        let _ = app_clone.emit(event_mode.progress_event(), &text);
                    }
                    Err(e) => {
                        warn!("[install] Error reading stdout: {}", e);
                        break;
                    }
                }
            }
        }));
    }

    if let Some(err) = stderr {
        let app_clone = app.clone();
        let attempt_clone = attempt.clone();
        let watch_clone = Arc::clone(watch);
        let failure_context_clone = Arc::clone(&failure_context);
        threads.push(std::thread::spawn(move || {
            let mut reader = std::io::BufReader::new(err);
            let mut buf = Vec::new();
            loop {
                buf.clear();
                match reader.read_until(b'\n', &mut buf) {
                    Ok(0) => break,
                    Ok(_) => {
                        let text = String::from_utf8_lossy(trim_line_endings(&buf)).into_owned();
                        diagnostics::append_phase_line(&attempt_clone.handle, "stderr", &text);
                        if install_watchdog::note_progress(&watch_clone, &text) {
                            info!("[install][stderr] {}", text);
                            continue;
                        }
                        let is_failure_control = failure_context_clone
                            .lock()
                            .map(|mut context| context.observe_stderr(&text))
                            .unwrap_or(false);
                        if is_failure_control {
                            info!("[install][stderr] {}", text);
                            continue;
                        }
                        warn!("[install][stderr] {}", text);
                        let _ = app_clone.emit(event_mode.progress_event(), &text);
                    }
                    Err(e) => {
                        warn!("[install] Error reading stderr: {}", e);
                        break;
                    }
                }
            }
        }));
    }

    (threads, failure_context)
}

// ── Wait & Finalize ──
/// Returns (exit_status, was_intentional_stop). The deadline is a backstop; see install_watchdog.
fn wait_for_exit(
    state: &InstallState,
    watch: &WatchState,
    app: &AppHandle,
    event_mode: InstallEventMode,
) -> Result<(ExitStatus, bool), String> {
    install_watchdog::wait_with_watchdog(
        watch,
        || {
            let mut install = state.lock().map_err(|e| e.to_string())?;
            let intentional = install.intentional_stop;
            match install.child.as_mut() {
                Some(child) => match child.try_wait() {
                    Ok(Some(status)) => {
                        install.child = None;
                        Ok(Some((status, intentional)))
                    }
                    Ok(None) => Ok(None),
                    Err(e) => {
                        install.child = None;
                        Err(format!("Error waiting for installer: {}", e))
                    }
                },
                None if intentional => Err("Installation stopped.".to_string()),
                None => Err("Installer process disappeared unexpectedly.".to_string()),
            }
        },
        |line| {
            info!("[install] {}", line);
            let _ = app.emit(event_mode.progress_event(), line);
        },
        || {
            let _ = stop_install(state);
        },
    )
}

// ── Public API ──
/// Returns Err("NEEDS_ELEVATION") if system packages need elevated install (Linux only).
pub fn run_install(
    app: AppHandle,
    state: InstallState,
    diagnostics: DiagnosticsState,
    skip_long_paths: bool,
    no_torch: bool,
) -> Result<(), String> {
    let env = InstallerEnv {
        upgrade_torch: false,
        skip_long_paths,
        no_torch,
    };
    run_install_with_event_mode(app, state, diagnostics, InstallEventMode::Full, None, env)
}

/// `upgrade_torch` (Settings' manual repair) lets the installer move to the newest supported
/// PyTorch; the startup auto-repair passes false and keeps it.
pub(crate) fn run_install_for_repair(
    app: AppHandle,
    state: InstallState,
    diagnostics: DiagnosticsState,
    repair_group_id: String,
    upgrade_torch: bool,
) -> Result<(), String> {
    run_install_with_event_mode(
        app,
        state,
        diagnostics,
        InstallEventMode::Repair,
        Some(repair_group_id),
        InstallerEnv {
            upgrade_torch,
            skip_long_paths: false,
            // The installers read the mode from the environment only; the manual repair is the
            // user asking for PyTorch back (its dialog says so).
            no_torch: !upgrade_torch
                && crate::studio_home::studio_root().is_some_and(|root| recorded_no_torch(&root)),
        },
    )
}

#[derive(Debug, Clone, Copy, Default)]
struct InstallerEnv {
    upgrade_torch: bool,
    skip_long_paths: bool,
    no_torch: bool,
}

/// Whether the managed venv under `root` was installed GGUF-only. Mirrors
/// install_manifest.recorded_no_torch: the manifest key wins, the marker answers only when
/// the manifest is missing (an interrupted pass) or predates the key.
fn recorded_no_torch(root: &Path) -> bool {
    let venv = root.join("unsloth_studio");
    let recorded = std::fs::read_to_string(venv.join("unsloth_install_manifest.json"))
        .ok()
        .and_then(|text| serde_json::from_str::<serde_json::Value>(&text).ok())
        .and_then(|manifest| manifest.get("no_torch").and_then(|v| v.as_bool()));
    recorded.unwrap_or_else(|| venv.join(".unsloth-no-torch").is_file())
}

/// Extra environment for the installer child. UNSLOTH_TORCH_UPGRADE=1 is install.sh's and
/// the installer's opt-out from keeping an existing install's torch release.
/// UNSLOTH_SKIP_LONG_PATHS=1: Long Paths declined on the startup screen, so the setup script skips its UAC.
fn installer_env(env: InstallerEnv) -> Vec<(&'static str, &'static str)> {
    let mut vars = Vec::new();
    if env.upgrade_torch {
        vars.push(("UNSLOTH_TORCH_UPGRADE", "1"));
    }
    if env.skip_long_paths {
        vars.push(("UNSLOTH_SKIP_LONG_PATHS", "1"));
    }
    // Always set, so an UNSLOTH_NO_TORCH inherited by the app cannot override the choice.
    vars.push(("UNSLOTH_NO_TORCH", if env.no_torch { "1" } else { "0" }));
    vars
}

fn run_install_with_event_mode(
    app: AppHandle,
    state: InstallState,
    diagnostics: DiagnosticsState,
    event_mode: InstallEventMode,
    repair_group_id: Option<String>,
    env: InstallerEnv,
) -> Result<(), String> {
    let attempt = match repair_group_id.as_deref() {
        Some(group_id) => diagnostics::begin_repair_child(&diagnostics, group_id, "install"),
        None => diagnostics::begin_install_attempt(&diagnostics),
    };
    if let Ok(mut install) = state.lock() {
        install.current_attempt = Some(attempt.clone());
    }

    emit_mode_progress(&app, event_mode, "Starting installation...");

    let (script, args) = match resolve_install_script(&app) {
        Ok(resolved) => resolved,
        Err(msg) => {
            diagnostics::finish_attempt(
                &diagnostics,
                &attempt,
                None,
                false,
                Some(format!("resolve_install_script: {msg}")),
            );
            clear_current_attempt(&state);
            return Err(msg);
        }
    };
    diagnostics::append_phase_line(
        &attempt.handle,
        "meta",
        &format!("Using script: {}", script.display()),
    );
    if let Some(msg) = unavailable_script_message(&script) {
        diagnostics::finish_attempt(&diagnostics, &attempt, None, false, Some(msg.clone()));
        clear_current_attempt(&state);
        if event_mode.emit_terminal_events() {
            emit_failed(&app, &msg, false);
        }
        return Err(msg);
    }
    emit_mode_progress(
        &app,
        event_mode,
        &format!("Using script: {}", script.display()),
    );

    let extra_env = installer_env(env);
    let (stdout, stderr) = match spawn_script(&script, &args, &state, &extra_env) {
        Ok(handles) => handles,
        Err(msg) => {
            diagnostics::finish_attempt(
                &diagnostics,
                &attempt,
                None,
                false,
                Some(format!("spawn_install_script: {msg}")),
            );
            clear_current_attempt(&state);
            return Err(msg);
        }
    };
    let watch: WatchState = Arc::new(Mutex::new(ProgressWatch::new(std::time::Instant::now())));
    let (threads, failure_context) = stream_output(
        &app,
        &state,
        &watch,
        event_mode,
        diagnostics.clone(),
        attempt.clone(),
        stdout,
        stderr,
    );

    let result = wait_for_exit(&state, &watch, &app, event_mode);
    for handle in threads {
        let _ = handle.join();
    }

    match result {
        Ok((status, _)) if status.success() => {
            diagnostics::finish_attempt(
                &diagnostics,
                &attempt,
                Some(status.to_string()),
                false,
                None,
            );
            clear_current_attempt(&state);
            if event_mode.emit_terminal_events() {
                emit_complete(&app);
            }
            Ok(())
        }
        Ok((status, intentional)) => {
            let code = status.code().unwrap_or(-1);
            let packages = state
                .lock()
                .map(|install| install.needed_packages.clone())
                .unwrap_or_default();
            if is_elevation_request(code, &packages) {
                diagnostics::record_elevation_packages(&diagnostics, &attempt, &packages);
                diagnostics::finish_attempt(
                    &diagnostics,
                    &attempt,
                    Some(status.to_string()),
                    intentional,
                    Some("needs_elevation".to_string()),
                );
                info!("[install] Needs elevation for packages: {:?}", packages);
                let _ = app.emit(event_mode.needs_elevation_event(), &packages);
                Err("NEEDS_ELEVATION".to_string())
            } else {
                let (msg, disk_full) = failure_context
                    .lock()
                    .map(|context| {
                        (
                            failure_message(&context, code, &script),
                            context.reports_disk_full(),
                        )
                    })
                    .unwrap_or_else(|_| (generic_failure_message(code), false));
                diagnostics::finish_attempt(
                    &diagnostics,
                    &attempt,
                    Some(status.to_string()),
                    intentional,
                    Some(msg.clone()),
                );
                clear_current_attempt(&state);
                if event_mode.emit_terminal_events() {
                    emit_failed(&app, &msg, disk_full);
                }
                Err(msg)
            }
        }
        Err(msg) if msg == "Installation stopped." => {
            diagnostics::finish_attempt(&diagnostics, &attempt, None, true, Some(msg.clone()));
            clear_current_attempt(&state);
            info!("[install] Installation stopped intentionally");
            Err(msg)
        }
        Err(msg) => {
            diagnostics::finish_attempt(&diagnostics, &attempt, None, false, Some(msg.clone()));
            clear_current_attempt(&state);
            if event_mode.emit_terminal_events() {
                emit_failed(&app, &msg, false);
            }
            Err(msg)
        }
    }
}

fn clear_current_attempt(state: &InstallState) {
    if let Ok(mut install) = state.lock() {
        install.current_attempt = None;
    }
}

pub fn take_pending_repair_group_for_resume(state: &InstallState) -> Option<String> {
    let mut install = state.lock().ok()?;
    let repair_group_id = install
        .current_attempt
        .as_ref()
        .and_then(|attempt| attempt.repair_group_id.clone());
    if repair_group_id.is_some() {
        install.current_attempt = None;
    }
    repair_group_id
}

pub fn record_pending_elevation_canceled(
    state: &InstallState,
    diagnostics: &DiagnosticsState,
) -> bool {
    let attempt = state
        .lock()
        .ok()
        .and_then(|mut install| install.current_attempt.take());
    let Some(attempt) = attempt else {
        return false;
    };
    diagnostics::finish_attempt(
        diagnostics,
        &attempt,
        None,
        true,
        Some("elevation_canceled".to_string()),
    );
    if let Some(repair_group_id) = attempt.repair_group_id.as_deref() {
        diagnostics::finish_repair_group(
            diagnostics,
            repair_group_id,
            "canceled",
            Some("elevation_canceled".to_string()),
        );
    }
    true
}

pub fn record_install_intentional_stop(state: &InstallState, diagnostics: &DiagnosticsState) {
    let attempt = state
        .lock()
        .ok()
        .and_then(|install| install.current_attempt.clone());
    if let Some(attempt) = attempt {
        diagnostics::finish_attempt(
            diagnostics,
            &attempt,
            None,
            true,
            Some("intentional_stop".to_string()),
        );
    }
}

/// Runs `operation` under the install lock with no installer running (spawn_script reads the root under it).
pub fn while_install_idle<T>(
    state: &InstallState,
    operation: impl FnOnce() -> Result<T, String>,
) -> Result<T, String> {
    let install = state.lock().map_err(|e| e.to_string())?;
    if install.child.is_some() {
        return Err("Installation is already running.".to_string());
    }
    operation()
}

/// True while an installer runs; quitting now would leave a broken venv.
pub fn is_install_running(state: &InstallState) -> bool {
    state
        .lock()
        .map(|install| install.child.is_some())
        .unwrap_or(false)
}

/// Unix: SIGTERM to the group, wait up to 5s, then SIGKILL. Windows: hidden taskkill /T /F.
pub fn stop_install(state: &InstallState) -> Result<(), String> {
    let mut child = {
        let mut install = match state.lock() {
            Ok(guard) => guard,
            Err(poisoned) => {
                warn!("Install state mutex poisoned, recovering for cleanup");
                poisoned.into_inner()
            }
        };
        install.intentional_stop = true;
        install.child.take()
    };

    let Some(ref mut child) = child else {
        return Ok(());
    };

    let pid = child.id();
    info!("Stopping installer process group (pid {})", pid);

    // Graceful SIGTERM first so pip/cmake can clean up temp files.
    #[cfg(unix)]
    {
        if pid > i32::MAX as u32 {
            warn!("PID {} exceeds i32 range, using direct kill", pid);
            let _ = child.kill();
            let _ = child.wait();
            return Ok(());
        }
        unsafe {
            libc::kill(-(pid as i32), libc::SIGTERM);
        }
        for _ in 0..50 {
            match child.try_wait() {
                Ok(Some(status)) => {
                    info!("Installer exited gracefully with status: {:?}", status);
                    return Ok(());
                }
                Ok(None) => std::thread::sleep(std::time::Duration::from_millis(100)),
                Err(_) => break,
            }
        }
        warn!("Installer did not exit gracefully, force killing");
    }

    #[cfg(windows)]
    {
        crate::process::force_kill_process_tree(pid, child, "Installer");
        return Ok(());
    }

    #[cfg(unix)]
    {
        let _ = child.kill();
        let _ = child.wait();
        info!("Installer process group force stopped");
        Ok(())
    }
}

/// Run by absolute path: the elevated command must not resolve `apt-get` through a PATH the user controls.
#[cfg(target_os = "linux")]
const APT_GET: &str = "/usr/bin/apt-get";

/// Install apt system packages with elevated permissions (Linux only).
/// Uses `elevated-command` crate for native auth dialog.
#[cfg(target_os = "linux")]
pub fn install_system_packages(
    packages: &[String],
    state: &InstallState,
    diagnostics: &DiagnosticsState,
) -> Result<(), String> {
    use regex::Regex;
    use std::path::Path;
    use std::process::Command as StdCommand;

    let current_attempt = state
        .lock()
        .ok()
        .and_then(|install| install.current_attempt.clone());
    let elevation_attempt = current_attempt
        .as_ref()
        .and_then(|attempt| attempt.repair_group_id.as_deref())
        .map(|group_id| diagnostics::begin_repair_child(diagnostics, group_id, "elevation"))
        .or_else(|| current_attempt.clone());
    if let Some(attempt) = elevation_attempt.as_ref() {
        diagnostics::append_phase_line(
            &attempt.handle,
            "meta",
            &format!("Starting elevated apt install for: {}", packages.join(", ")),
        );
        diagnostics::record_elevation_packages(diagnostics, attempt, packages);
    }

    // Validate package names to prevent injection via elevated command.
    let valid_pkg = Regex::new(r"^[a-zA-Z0-9][a-zA-Z0-9.+\-]*$").unwrap();
    for pkg in packages {
        if !valid_pkg.is_match(pkg) {
            let msg = format!("Invalid package name: {}", pkg);
            finish_elevation_failure(diagnostics, elevation_attempt.as_ref(), None, msg.clone());
            clear_current_attempt(state);
            return Err(msg);
        }
    }

    // install.sh reports Debian package names, so do not pass them to dnf, zypper or pacman where
    // names differ; show a support boundary instead of an elevation flow likely to fail.
    if !Path::new(APT_GET).exists() {
        let msg = "Automatic system package installation is supported on apt-based Linux distributions (Ubuntu/Debian) only. Install the missing dependencies with your package manager and retry."
            .to_string();
        finish_elevation_failure(diagnostics, elevation_attempt.as_ref(), None, msg.clone());
        clear_current_attempt(state);
        return Err(msg);
    }

    info!(
        "[install] Elevated install of apt packages: {}",
        packages.join(", ")
    );

    let mut update_cmd = StdCommand::new(APT_GET);
    update_cmd.args(["update", "-y"]);
    match elevated_command::Command::new(update_cmd).output() {
        Ok(elevated_update) => {
            if let Some(attempt) = elevation_attempt.as_ref() {
                diagnostics::append_phase_line(
                    &attempt.handle,
                    "apt-update-status",
                    &elevated_update.status.to_string(),
                );
                append_capped_output(
                    &attempt.handle,
                    "apt-update-stdout",
                    &elevated_update.stdout,
                );
                append_capped_output(
                    &attempt.handle,
                    "apt-update-stderr",
                    &elevated_update.stderr,
                );
            }
            if !elevated_update.status.success() {
                let stderr = capped_output_text(&elevated_update.stderr);
                warn!(
                    "[install] apt-get update failed before elevated install; continuing with cached package metadata: {}",
                    stderr
                );
                if let Some(attempt) = elevation_attempt.as_ref() {
                    diagnostics::append_phase_line(
                        &attempt.handle,
                        "apt-update-warning",
                        "apt-get update failed; continuing with apt-get install",
                    );
                }
            }
        }
        Err(error) => {
            warn!(
                "[install] Elevated apt update could not run before install; continuing with apt-get install: {}",
                error
            );
            if let Some(attempt) = elevation_attempt.as_ref() {
                diagnostics::append_phase_line(
                    &attempt.handle,
                    "apt-update-error",
                    &format!(
                        "apt-get update could not run; continuing with apt-get install: {error}"
                    ),
                );
            }
        }
    }

    let mut install_cmd = StdCommand::new(APT_GET);
    install_cmd.args(["install", "-y"]).args(packages);

    let elevated_install = match elevated_command::Command::new(install_cmd).output() {
        Ok(output) => output,
        Err(error) => {
            let msg = format!("Elevated install failed: {}", error);
            finish_elevation_failure(diagnostics, elevation_attempt.as_ref(), None, msg.clone());
            clear_current_attempt(state);
            return Err(msg);
        }
    };
    if let Some(attempt) = elevation_attempt.as_ref() {
        diagnostics::append_phase_line(
            &attempt.handle,
            "apt-install-status",
            &elevated_install.status.to_string(),
        );
        append_capped_output(
            &attempt.handle,
            "apt-install-stdout",
            &elevated_install.stdout,
        );
        append_capped_output(
            &attempt.handle,
            "apt-install-stderr",
            &elevated_install.stderr,
        );
    }

    if !elevated_install.status.success() {
        let stderr = capped_output_text(&elevated_install.stderr);
        finish_elevation_failure(
            diagnostics,
            elevation_attempt.as_ref(),
            Some(elevated_install.status.to_string()),
            format!("Package installation failed: {stderr}"),
        );
        clear_current_attempt(state);
        return Err(format!("Package installation failed: {}", stderr));
    }

    if let Some(attempt) = elevation_attempt.as_ref() {
        diagnostics::finish_attempt(
            diagnostics,
            attempt,
            Some(elevated_install.status.to_string()),
            false,
            None,
        );
    }
    info!("[install] Elevated apt package install succeeded");
    Ok(())
}

#[cfg(target_os = "linux")]
fn finish_elevation_failure(
    diagnostics: &DiagnosticsState,
    attempt: Option<&AttemptLog>,
    exit_status: Option<String>,
    message: String,
) {
    if let Some(attempt) = attempt {
        diagnostics::finish_attempt(
            diagnostics,
            attempt,
            exit_status,
            false,
            Some(message.clone()),
        );
        if let Some(repair_group_id) = attempt.repair_group_id.as_deref() {
            diagnostics::finish_repair_group(diagnostics, repair_group_id, "failed", Some(message));
        }
    }
}

#[cfg(target_os = "linux")]
fn append_capped_output(handle: &diagnostics::PhaseLogHandle, stream: &str, bytes: &[u8]) {
    diagnostics::append_phase_line(handle, stream, &capped_output_text(bytes));
}

#[cfg(any(target_os = "linux", test))]
fn capped_output_text(bytes: &[u8]) -> String {
    const MAX_ELEVATED_OUTPUT_BYTES: usize = 64 * 1024;
    let text = String::from_utf8_lossy(bytes);
    if text.len() <= MAX_ELEVATED_OUTPUT_BYTES {
        return text.into_owned();
    }
    let boundary = diagnostics::valid_utf8_boundary(&text, MAX_ELEVATED_OUTPUT_BYTES);
    let mut truncated = text[..boundary].to_string();
    truncated.push_str("\n[elevated output truncated after 64KiB]");
    truncated
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn elevated_output_cap_is_utf8_boundary_safe() {
        let text = "é".repeat(40_000);
        let capped = capped_output_text(text.as_bytes());
        assert!(capped.ends_with("[elevated output truncated after 64KiB]"));
        assert!(capped.is_char_boundary(capped.len()));
    }

    #[test]
    fn only_a_manual_repair_asks_the_installer_for_a_newer_torch() {
        let upgrade = InstallerEnv {
            upgrade_torch: true,
            ..Default::default()
        };
        assert_eq!(
            installer_env(upgrade),
            vec![("UNSLOTH_TORCH_UPGRADE", "1"), ("UNSLOTH_NO_TORCH", "0")]
        );
        assert_eq!(
            installer_env(InstallerEnv::default()),
            vec![("UNSLOTH_NO_TORCH", "0")]
        );
    }

    #[test]
    fn a_declined_long_paths_prompt_reaches_setup_ps1() {
        let skip = InstallerEnv {
            skip_long_paths: true,
            ..Default::default()
        };
        assert_eq!(
            installer_env(skip),
            vec![("UNSLOTH_SKIP_LONG_PATHS", "1"), ("UNSLOTH_NO_TORCH", "0")]
        );
        let both = InstallerEnv {
            upgrade_torch: true,
            skip_long_paths: true,
            ..Default::default()
        };
        assert_eq!(
            installer_env(both),
            vec![
                ("UNSLOTH_TORCH_UPGRADE", "1"),
                ("UNSLOTH_SKIP_LONG_PATHS", "1"),
                ("UNSLOTH_NO_TORCH", "0")
            ]
        );
    }

    #[test]
    fn a_chat_only_install_reaches_the_installer_as_no_torch() {
        let chat_only = InstallerEnv {
            no_torch: true,
            ..Default::default()
        };
        assert_eq!(installer_env(chat_only), vec![("UNSLOTH_NO_TORCH", "1")]);
    }

    #[test]
    fn recorded_no_torch_reads_the_marker_then_the_manifest() {
        let root = std::env::temp_dir().join(format!(
            "unsloth-recorded-no-torch-{}-{:?}",
            std::process::id(),
            std::thread::current().id()
        ));
        let venv = root.join("unsloth_studio");
        let _ = std::fs::remove_dir_all(&root);
        assert!(!recorded_no_torch(&root));
        std::fs::create_dir_all(&venv).unwrap();
        assert!(!recorded_no_torch(&root));

        let manifest = venv.join("unsloth_install_manifest.json");
        std::fs::write(&manifest, r#"{"no_torch": false}"#).unwrap();
        assert!(!recorded_no_torch(&root));
        std::fs::write(&manifest, r#"{"no_torch": true}"#).unwrap();
        assert!(recorded_no_torch(&root));
        std::fs::write(&manifest, "not json").unwrap();
        assert!(!recorded_no_torch(&root));

        std::fs::write(venv.join(".unsloth-no-torch"), "").unwrap();
        assert!(recorded_no_torch(&root));
        std::fs::write(&manifest, "{}").unwrap();
        assert!(recorded_no_torch(&root));
        std::fs::write(&manifest, r#"{"no_torch": false}"#).unwrap();
        assert!(!recorded_no_torch(&root));
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn repair_install_mode_uses_repair_elevation_event() {
        assert_eq!(
            InstallEventMode::Full.needs_elevation_event(),
            "install-needs-elevation"
        );
        assert_eq!(
            InstallEventMode::Repair.needs_elevation_event(),
            "repair-needs-elevation"
        );
        assert!(!InstallEventMode::Repair.emit_terminal_events());
        assert!(!is_elevation_request(2, &[]));
        assert!(is_elevation_request(2, &["cmake".to_string()]));
        assert!(!is_elevation_request(1, &["cmake".to_string()]));
    }

    #[test]
    fn disk_full_is_reported_instead_of_the_package_footer() {
        let cause = if cfg!(windows) {
            "There is not enough space on the disk. (os error 112)"
        } else {
            "No space left on device (os error 28)"
        };
        let mut context = InstallFailureContext::default();
        context.observe_stderr("  ╰─▶ failed to create file");
        context.observe_stderr(cause);
        // Longer than FAILURE_CONTEXT_LINES, which is what hid the cause: uv's
        // help footer ends on the package name that was being unpacked.
        for _ in 0..FAILURE_CONTEXT_LINES {
            context.observe_stderr("        depends on `unsloth-zoo` which depends on `mlx-audio`");
        }
        context.observe_stderr("        `sounddevice`");
        assert!(context.observe_stderr("[TAURI:ERROR_OUTPUT] install unsloth failed (exit code 1)"));
        assert!(context.disk_full);
        assert_eq!(
            context.message(1),
            format!("Installation failed: install unsloth failed (exit code 1): {cause}")
        );
    }

    #[test]
    fn disk_full_matches_storage_full_for_this_os_only() {
        assert_eq!(
            is_disk_full_text("No space left on device (os error 28)"),
            cfg!(not(windows))
        );
        assert_eq!(
            is_disk_full_text("There is not enough space on the disk. (os error 112)"),
            cfg!(windows)
        );
        assert_eq!(is_disk_full_text("(os error 39)"), cfg!(windows));
        // Linux 112 is EHOSTDOWN. Windows 28 is not a full disk.
        assert_eq!(
            is_disk_full_text("Host is down (os error 112)"),
            cfg!(windows)
        );
        assert!(!is_disk_full_text("enospc"));
        assert!(!is_disk_full_text("Disk quota exceeded"));
        assert!(!is_disk_full_text("os error 280"));
    }

    #[test]
    fn installer_low_space_default_reports_disk_full() {
        let mut context = InstallFailureContext::default();
        context.observe_stdout("Finishing setup");
        assert!(context.observe_stdout(
            "[TAURI:ERROR_DEFAULT] studio setup failed (exit code 1): /tmp/studio has only 12 MB free, so the disk is full, which is very likely the cause. Free some space and re-run."
        ));
        assert!(context.reports_disk_full());
        assert!(context.message(1).contains("so the disk is full"));
    }

    #[test]
    fn explicit_setup_error_wins_over_the_low_space_default() {
        let mut context = InstallFailureContext::default();
        context.observe_stdout("[TAURI:ERROR] llama.cpp setup did not produce a usable server");
        assert!(context.observe_stdout(
            "[TAURI:ERROR_DEFAULT] studio setup failed (exit code 1): /tmp/studio has only 12 MB free, so the disk is full, which is very likely the cause. Free some space and re-run."
        ));
        assert!(!context.reports_disk_full());
        assert_eq!(
            context.message(1),
            "Installation failed: llama.cpp setup did not produce a usable server"
        );
    }

    #[test]
    fn plain_setup_default_is_not_disk_full() {
        let mut context = InstallFailureContext::default();
        assert!(context.observe_stdout("[TAURI:ERROR_DEFAULT] studio setup failed (exit code 4)"));
        assert!(!context.reports_disk_full());
    }

    #[test]
    fn disk_full_does_not_survive_a_cleared_stream() {
        let mut context = InstallFailureContext::default();
        context.observe_stderr("No space left on device (os error 28)");
        assert!(context.observe_stderr("[TAURI:OUTPUT_CLEAR] install unsloth"));
        context.observe_stderr("resolver error: package not found");
        assert!(context.observe_stderr("[TAURI:ERROR_OUTPUT] install unsloth failed (exit code 1)"));
        assert!(!context.disk_full);
        assert_eq!(
            context.message(1),
            "Installation failed: install unsloth failed (exit code 1): resolver error: package not found"
        );
    }

    #[test]
    fn command_error_without_output_uses_its_fallback() {
        let mut context = InstallFailureContext::default();
        context.observe_stdout("unrelated output from an earlier step");
        assert!(context.observe_stdout("[TAURI:OUTPUT_CLEAR] create venv"));
        assert!(context.observe_stdout("[TAURI:ERROR_OUTPUT] create venv failed (exit code 2)"));
        assert_eq!(
            context.message(2),
            "Installation failed: create venv failed (exit code 2)"
        );
    }

    #[test]
    fn recovered_retry_clears_stale_installer_error() {
        let mut context = InstallFailureContext::default();
        context.observe_stderr("ERROR: transient PyTorch download failure");
        assert!(context.observe_stderr("[TAURI:ERROR_OUTPUT] install PyTorch failed (exit code 1)"));
        assert!(context.observe_stdout("[TAURI:ERROR_CLEAR] install PyTorch recovered after retry"));
        assert!(context.observe_stderr("[TAURI:ERROR_CLEAR] install PyTorch recovered after retry"));
        context.observe_stderr("ERROR: studio setup failed");
        let message = context.message(7);
        assert!(message.contains("studio setup failed"));
        assert!(!message.contains("install PyTorch"));
        assert!(!message.contains("transient PyTorch"));
    }

    #[test]
    fn recovery_clear_is_order_independent_across_streams() {
        let mut context = InstallFailureContext::default();
        assert!(context.observe_stdout("[TAURI:ERROR_CLEAR] install PyTorch recovered"));
        context.observe_stderr("ERROR: transient PyTorch download failure");
        assert!(context.observe_stderr("[TAURI:ERROR_OUTPUT] install PyTorch failed (exit code 1)"));
        assert!(context.observe_stderr("[TAURI:ERROR_CLEAR] install PyTorch recovered"));
        context.observe_stdout("[TAURI:ERROR] later setup failure");
        assert!(context.observe_stderr("[TAURI:ERROR_CLEAR] delayed recovery clear"));
        assert_eq!(
            context.message(1),
            "Installation failed: later setup failure"
        );
    }

    #[test]
    fn successful_fallback_clears_unstructured_stderr() {
        let mut context = InstallFailureContext::default();
        context.observe_stderr("bitsandbytes pre-release install failed");
        assert!(context.observe_stderr("[TAURI:ERROR_CLEAR] bitsandbytes pypi fallback recovered"));
        context.observe_stderr("mkdir: cannot create directory: Permission denied");
        assert_eq!(
            context.message(1),
            "Installation failed: mkdir: cannot create directory: Permission denied"
        );
    }

    #[test]
    fn setup_failure_uses_explicit_producer_error_before_default() {
        let mut context = InstallFailureContext::default();
        context.observe_stdout("CMake not found -- installing via winget");
        context.observe_stdout("[TAURI:ERROR] UNSLOTH_LLAMA_PR=invalid is not a valid PR number");
        assert!(context.observe_stdout("[TAURI:ERROR_DEFAULT] studio setup failed (exit code 4)"));
        assert_eq!(
            context.message(4),
            "Installation failed: UNSLOTH_LLAMA_PR=invalid is not a valid PR number"
        );
    }

    #[test]
    fn setup_failure_uses_default_without_specific_output() {
        let mut context = InstallFailureContext::default();
        context.observe_stdout("Finishing setup");
        assert!(context.observe_stdout("[TAURI:ERROR_DEFAULT] studio setup failed (exit code 4)"));
        context.observe_stderr("restored previous environment");
        assert_eq!(
            context.message(4),
            "Installation failed: studio setup failed (exit code 4)"
        );
    }

    #[test]
    fn explicit_setup_error_survives_optional_output_and_footer() {
        let mut context = InstallFailureContext::default();
        context.observe_stdout("[TAURI:ERROR] llama.cpp setup did not produce a usable server");
        context.observe_stderr("whisper.cpp source build failed (exit code 1)");
        context.observe_stdout(
            "whisper.cpp    prebuilt install failed; browser and Transformers dictation remain available",
        );
        context.observe_stderr(
            "error: staged audiocpp_server --help exited 127; this host cannot run the bundle, keeping the existing install:",
        );
        context.observe_stdout(
            "audio.cpp      prebuilt install failed; audio.cpp models are unavailable; retry setup or inspect verbose output; other audio engines remain available",
        );
        for index in 0..10 {
            context.observe_stdout(&format!("setup footer line {index}"));
        }
        assert!(context.observe_stdout("[TAURI:ERROR_DEFAULT] studio setup failed (exit code 1)"));
        assert_eq!(
            context.message(1),
            "Installation failed: llama.cpp setup did not produce a usable server"
        );
    }

    #[test]
    fn setup_default_outranks_nonfatal_failure_output() {
        let mut context = InstallFailureContext::default();
        context.observe_stdout("long paths failed to enable");
        context.observe_stderr("Triton install failed; torch.compile may not work");
        context.observe_stdout("audio.cpp      install busy; keeping existing runtime");
        assert!(context.observe_stdout("[TAURI:ERROR_DEFAULT] studio setup failed (exit code 3)"));
        assert_eq!(
            context.message(3),
            "Installation failed: studio setup failed (exit code 3)"
        );
    }

    #[test]
    fn latest_output_is_used_without_structured_context() {
        let mut context = InstallFailureContext::default();
        context.observe_stderr("first diagnostic");
        context.observe_stderr("mv: cannot move build: Permission denied");
        assert_eq!(
            context.message(1),
            "Installation failed: mv: cannot move build: Permission denied"
        );
    }

    #[test]
    fn structured_rollback_progress_does_not_replace_failure_output() {
        let mut context = InstallFailureContext::default();
        context.observe_stderr("ln: cannot create symbolic link: Permission denied");
        context.observe_stdout(
            "[TAURI:PROGRESS] restoring previous environment after failed install...",
        );
        context.observe_stdout("[TAURI:PROGRESS] restored previous environment");
        assert_eq!(
            context.message(1),
            "Installation failed: ln: cannot create symbolic link: Permission denied"
        );
    }

    #[test]
    fn installer_exit_code_is_not_duplicated() {
        let mut context = InstallFailureContext::default();
        context.observe_stdout("[TAURI:ERROR] Failed to install PyTorch (exit code 7)");
        let message = context.message(7);
        assert_eq!(
            message,
            "Installation failed: Failed to install PyTorch (exit code 7)"
        );
        assert_eq!(message.matches("exit code 7").count(), 1);
    }

    #[test]
    fn stderr_fallback_redacts_secrets() {
        let mut context = InstallFailureContext::default();
        context.observe_stderr("ERROR: download failed for https://user:pass@example.com/package");
        let message = context.message(1);
        assert!(message.contains("ERROR: download failed"));
        assert!(message.contains("https://<redacted>@example.com/package"));
        assert!(!message.contains("user:pass"));
    }

    #[test]
    fn failure_context_is_bounded_and_utf8_safe() {
        let mut context = InstallFailureContext::default();
        context.observe_stdout(&format!(
            "[TAURI:ERROR] {}https://user:secret@example.com/package",
            "é".repeat(500)
        ));
        for index in 0..20 {
            context.observe_stderr(&format!("{index}: {}", "é".repeat(1_000)));
        }
        let explicit_error = context.explicit_error.as_ref().unwrap();
        assert!(explicit_error.len() <= FAILURE_CONTEXT_LINE_BYTES);
        assert!(explicit_error.is_char_boundary(explicit_error.len()));
        assert!(!explicit_error.contains("secret"));
        assert_eq!(context.output_tail.len(), FAILURE_CONTEXT_LINES);
        assert!(context
            .output_tail
            .iter()
            .all(|line| line.text.len() <= FAILURE_CONTEXT_LINE_BYTES));
        assert!(context
            .output_tail
            .iter()
            .all(|line| line.text.is_char_boundary(line.text.len())));
    }
}
