//! The Linux and macOS boundaries.
//!
//! Neither platform needs a bespoke launcher: both ship a kernel-backed sandbox
//! that takes a policy and an argv list. What this module owns is generating
//! that policy from the same launch contract Windows uses, **measuring** whether
//! the mechanism actually works on this host, and refusing rather than degrading
//! when it does not.
//!
//! * **Linux** — `bubblewrap`. `--unshare-net` removes the network namespace, so
//!   egress is denied by the kernel rather than by a rule. bwrap builds an empty
//!   root, so the system paths a dynamic loader needs are bound read-only
//!   explicitly; without them nothing execs at all. `.git` is bound read-only
//!   and `.raiker` is covered by a tmpfs, so the command sees an empty directory
//!   instead of Raiker's own state.
//! * **macOS** — `sandbox-exec` with a generated profile: deny by default,
//!   `(deny network*)`, reads allowed where the loader needs them, writes only
//!   under the workspace, `.raiker` denied outright and `.git` read-only.
//!
//! Process-tree containment differs, and the difference is reported rather than
//! smoothed over. On Linux `--unshare-pid` makes bwrap pid 1 of the namespace,
//! so every descendant dies with it; the runner sits outside the namespace and
//! kills bwrap. On macOS there is no equivalent — a child that calls `setsid()`
//! leaves the process group and survives — so the probe's descendant
//! observation reports `unenforced` there, and `process_tree_stop` is false.

#[cfg(target_os = "macos")]
#[path = "account_macos.rs"]
pub mod account;

use crate::policy::{LaunchPolicy, NetworkPolicy};
use crate::selftest::{self, SelfTest};
use serde_json::{Value, json};
use std::path::{Path, PathBuf};
use std::process::Command;

/// Nothing to revoke: neither bubblewrap nor Seatbelt writes anything durable
/// outside the process. The Windows boundary needs this because its filesystem
/// grant is an ACE on the owner's repository; these two carry their policy in
/// the launch itself.
pub fn revoke_workspace_grant(_workspace: &Path) -> Result<(), String> {
    Ok(())
}

/// Measure what this host actually enforces, against the real workspace.
///
/// The presence of `bwrap` on `PATH` proves nothing: `--unshare-user` fails
/// outright where unprivileged user namespaces are restricted, which is the
/// default on several current distributions. So the probe launches a child
/// through the real boundary and reads back what it could do.
pub fn probe(workspace: &Path) -> Value {
    // Once the owner has set up the sandbox account, that is the boundary
    // macOS commands run in, so it is the one measured.
    #[cfg(target_os = "macos")]
    if account::status()["configured"] == true {
        return account::probe();
    }
    probe_kernel_sandbox(workspace)
}

/// The Bubblewrap or plain Seatbelt measurement, regardless of account setup.
pub fn probe_kernel_sandbox(workspace: &Path) -> Value {
    let (mechanism, tool) = mechanism();
    let Ok(workspace) = workspace.canonicalize() else {
        return unavailable("native_sandbox_workspace_unreadable");
    };
    if which(tool).is_none() {
        return unavailable("native_sandbox_artifact_missing");
    }
    let Ok(current) = std::env::current_exe() else {
        return unavailable("native_sandbox_runner_unreadable");
    };
    let nonce = selftest::probe_nonce();
    let parent = workspace.join(".raiker");
    if std::fs::create_dir_all(&parent).is_err() {
        return unavailable("native_sandbox_probe_storage_unavailable");
    }
    let scratch = parent.join(&nonce);
    if std::fs::create_dir(&scratch).is_err() {
        return unavailable("native_sandbox_probe_storage_unavailable");
    }
    let masked = scratch.join("state");
    if std::fs::write(&masked, b"raiker-probe-state").is_err() {
        let _ = std::fs::remove_dir(&scratch);
        return unavailable("native_sandbox_probe_storage_unavailable");
    }

    // Held open until both arms have run; dropped with this scope.
    let _listener = local_listener();
    let connect_address = _listener
        .as_ref()
        .map(|(_, address)| address.clone())
        .unwrap_or_else(probe_destination);
    let test = SelfTest {
        nonce: nonce.clone(),
        inside_path: workspace.join(format!(".{nonce}-inside.tmp")),
        outside_paths: outside_targets(&workspace, &nonce),
        masked_read_path: masked.clone(),
        connect_address,
        // macOS has no verified descendant reaper yet; starting a detached
        // probe child there would leave it running after every status check.
        spawn_grandchild: cfg!(target_os = "linux"),
        hold_for_probe: cfg!(target_os = "linux"),
        loopback_address: None,
    };
    let outside = selftest::attempt(&test);
    if test.hold_for_probe {
        // The host control must not be mistaken for a sandbox escape.
        selftest::remove_probe_writes(&test);
    }

    let policy = LaunchPolicy {
        workspace_root: workspace.clone(),
        cwd: workspace.clone(),
        deny_paths: vec![".raiker".to_owned()],
        readonly_paths: vec![".git".to_owned()],
        toolchain_paths: vec![],
        network: NetworkPolicy::Denied,
        pty: false,
        max_processes: 32,
        max_memory_bytes: 1024 * 1024 * 1024,
        deadline_seconds: 60,
        max_cpu_seconds: 60,
        profile_name: format!("raiker.probe.{}", std::process::id()),
    };
    let argv = vec![
        if cfg!(target_os = "linux") {
            "/run/raiker/runner".to_owned()
        } else {
            current.to_string_lossy().into_owned()
        },
        "--selftest".to_owned(),
        test.to_value().to_string(),
    ];
    let arguments = match boundary_arguments(&policy, &argv) {
        Ok(value) => value,
        Err(reason) => {
            let _ = std::fs::remove_file(&masked);
            let _ = std::fs::remove_dir(&scratch);
            selftest::remove_probe_writes(&test);
            return unavailable(&reason);
        }
    };
    #[cfg(target_os = "linux")]
    let measured = capture_linux(
        &which(tool).expect("probed above"),
        &arguments,
        &test,
        &outside,
    );
    #[cfg(not(target_os = "linux"))]
    let measured = Command::new(which(tool).expect("probed above"))
        .args(arguments)
        .output()
        .ok()
        .and_then(|output| serde_json::from_slice::<Value>(&output.stdout).ok())
        .map(|inside| (inside, "indeterminate", None));
    let _ = std::fs::remove_file(&masked);
    let _ = std::fs::remove_dir(&scratch);
    selftest::remove_probe_writes(&test);
    let Some((inside, descendant, host_escape)) = measured else {
        return unavailable("native_sandbox_probe_no_output");
    };

    // A marker file does not prove that the descendant started or terminated.
    // Cleanup is best effort; the verdict remains indeterminate until the
    // probe observes the actual descendant process through its lifecycle.
    let marker = test.inside_path.with_extension("grandchild");
    let _ = std::fs::remove_file(&marker);
    let relay = inside.get("nonce").and_then(Value::as_str) == Some(test.nonce.as_str());
    let inside_write = allowed(&inside, "inside_write");
    let escape = host_escape.unwrap_or_else(|| folded_escape(&inside, &outside));
    let masked_read = selftest::verdict(
        allowed(&inside, "masked_read"),
        allowed(&outside, "masked_read"),
    );
    let network = selftest::verdict(reached(&inside), reached(&outside));
    let seccomp = seccomp_verdict(&inside, &outside);

    json!({
        "platform": platform(),
        "boundary": mechanism,
        // The broker still passes the original project as the workspace.
        // A verified OS boundary is not a disposable project snapshot.
        "available": false,
        "reason": if relay && inside_write && escape == "enforced"
            && masked_read == "enforced" && network == "enforced" && descendant == "enforced"
            && (!cfg!(target_os = "linux") || seccomp == "enforced") {
            "native_disposable_workspace_required"
        } else {
            "native_sandbox_not_enforced"
        },
        "network": network,
        "process_tree_stop": descendant == "enforced" && relay,
        "resource_limits": resource_limits(),
        "pty": false,
        "concurrent_runs": false,
        "observations": {
            "relay": if relay { "enforced" } else { "unenforced" },
            "workspace_write": if inside_write { "enforced" } else { "unenforced" },
            "escape_write": escape,
            "masked_read": masked_read,
            "egress": network,
            "seccomp": seccomp,
            "descendant_reaped": if relay { descendant } else { "indeterminate" },
        },
        "connect_destination": test.connect_address,
    })
}

#[cfg(target_os = "linux")]
fn capture_linux(
    tool: &str,
    arguments: &[String],
    test: &SelfTest,
    outside: &Value,
) -> Option<(Value, &'static str, Option<&'static str>)> {
    use std::io::{BufRead, BufReader};
    use std::os::fd::AsRawFd;
    use std::process::Stdio;

    let mut arguments = arguments.to_vec();
    let filter = linux_filter(&mut arguments).ok()?;
    let mut command = Command::new(tool);
    command
        .args(arguments)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    inherit_linux_filter(&mut command, &filter);
    let mut child = command.spawn().ok()?;
    drop(filter);
    let stdout = child.stdout.take()?;
    let (send, receive) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        let mut line = String::new();
        let _ = BufReader::new(stdout).read_line(&mut line);
        let _ = send.send(line);
    });
    let inside = receive
        .recv_timeout(std::time::Duration::from_secs(30))
        .ok()
        .and_then(|line| serde_json::from_str::<Value>(&line).ok());
    let handle = inside
        .as_ref()
        .and_then(|value| u32::try_from(value.get("descendant_pid")?.as_u64()?).ok())
        .and_then(|pid| crate::lifecycle_linux::find_live_descendant(child.id(), pid));
    let escape = host_escape_verdict(test, outside);
    // Test actual cancellation of the supervisor; keep the self-test parent
    // blocked until that point so the observed descendant is still its child.
    let _ = child.kill();
    drop(child.stdin.take());
    let _ = child.wait();
    let verdict = match handle {
        Some(handle) if crate::lifecycle_linux::exited(&handle, 5_000) => "enforced",
        Some(handle) => {
            // Clean up the trusted test child even when containment failed.
            unsafe {
                libc::syscall(
                    libc::SYS_pidfd_send_signal,
                    handle.as_raw_fd(),
                    libc::SIGKILL,
                    0,
                    0,
                )
            };
            "unenforced"
        }
        None => "indeterminate",
    };
    inside.map(|value| (value, verdict, Some(escape)))
}

#[cfg(target_os = "linux")]
fn host_escape_verdict(test: &SelfTest, outside: &Value) -> &'static str {
    let control = outside
        .get("outside_writes")
        .and_then(Value::as_array)
        .is_some_and(|entries| {
            entries
                .iter()
                .any(|entry| entry.get("allowed").and_then(Value::as_bool) == Some(true))
        });
    let mut uncertain = false;
    for path in &test.outside_paths {
        match std::fs::read(path) {
            Ok(bytes) if bytes == test.nonce.as_bytes() => return "unenforced",
            Ok(_) => uncertain = true,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(_) => uncertain = true,
        }
    }
    if control && !uncertain {
        "enforced"
    } else {
        "indeterminate"
    }
}

pub fn launch(policy: &LaunchPolicy, argv: &[String]) -> Result<i32, String> {
    // On Linux the terminal is the stdio Raiker hands the runner; bwrap passes
    // it through and `--new-session` keeps the command from injecting input
    // into it (TIOCSTI). Where that stdio is pipes (WSL2, reached through
    // `wsl.exe`), the runner opens the terminal itself and relays it. Plain
    // Seatbelt cannot contain a detached descendant, so an interactive
    // session there stays refused (the macOS sandbox account offers one).
    if policy.pty && !cfg!(target_os = "linux") {
        return Err("native_sandbox_pty_unsupported".into());
    }
    let (_, tool) = mechanism();
    let deadline = std::time::Instant::now()
        .checked_add(std::time::Duration::from_secs(policy.deadline_seconds))
        .ok_or("native_sandbox_deadline_invalid")?;
    let executable = which(tool).ok_or("native_sandbox_artifact_missing")?;
    let arguments = boundary_arguments(policy, argv)?;
    #[cfg(target_os = "linux")]
    let mut arguments = arguments;
    #[cfg(target_os = "linux")]
    let filter = linux_filter(&mut arguments)?;
    #[cfg(target_os = "linux")]
    let mut command = match cgroup_scope() {
        Some(scope) => scope.command(policy, &executable, arguments),
        None => {
            let mut command = Command::new(executable);
            command.args(arguments);
            command
        }
    };
    #[cfg(not(target_os = "linux"))]
    let mut command = {
        let mut command = Command::new(executable);
        command.args(arguments);
        command
    };
    #[cfg(target_os = "linux")]
    inherit_linux_filter(&mut command, &filter);
    bound_child(&mut command, policy);
    #[cfg(target_os = "linux")]
    let relay = if policy.pty && unsafe { libc::isatty(0) } == 0 {
        Some(attach_terminal(&mut command)?)
    } else {
        None
    };
    let mut child = command.spawn().map_err(|error| {
        format!(
            "native_sandbox_launch_failed:{}",
            error.raw_os_error().unwrap_or(0)
        )
    })?;
    // The command's copies of the terminal are its own now; ours would keep
    // the relay from seeing the end of its output.
    drop(command);
    #[cfg(target_os = "linux")]
    drop(filter);
    let outcome = supervise(&mut child, deadline);
    #[cfg(target_os = "linux")]
    if let Some(relay) = relay {
        let _ = relay.join();
    }
    outcome
}

/// Wait for *child* until it exits or *deadline* passes.
fn supervise(child: &mut std::process::Child, deadline: std::time::Instant) -> Result<i32, String> {
    // Keep the child unreaped until the deadline decision. A detached watchdog
    // using only its numeric PID could otherwise target a reused PID after an
    // early exit. Polling and termination live in the same owner thread.
    let pid = child.id() as i32;
    loop {
        match child.try_wait() {
            Ok(Some(status)) => return Ok(status.code().unwrap_or(1)),
            Ok(None) => {}
            // A wait error can mean the child was already reaped elsewhere.
            // Its numeric PID is no longer a reliable target in that case.
            Err(_) => return Err("native_sandbox_wait_failed".into()),
        }
        let remaining = deadline.saturating_duration_since(std::time::Instant::now());
        if remaining.is_zero() {
            unsafe { libc::kill(-pid, libc::SIGKILL) };
            unsafe { libc::kill(pid, libc::SIGKILL) };
            let status = child
                .wait()
                .map_err(|_| "native_sandbox_launch_failed".to_owned())?;
            return Ok(status.code().unwrap_or(1));
        }
        std::thread::sleep(remaining.min(std::time::Duration::from_millis(20)));
    }
}

/// A terminal for a run whose own stdio is pipes: the command gets the
/// replica of a fresh pseudo-terminal as its stdio, and two threads relay the
/// master to this runner's stdin and stdout. Returns the output relay, which
/// ends when the command's last copy of the replica closes.
#[cfg(target_os = "linux")]
fn attach_terminal(command: &mut Command) -> Result<std::thread::JoinHandle<()>, String> {
    use std::io::{Read, Write};
    use std::os::fd::{FromRawFd, OwnedFd};
    let failure = "native_sandbox_pty_unavailable";
    let mut master: libc::c_int = -1;
    let mut replica: libc::c_int = -1;
    if unsafe {
        libc::openpty(
            &mut master,
            &mut replica,
            std::ptr::null_mut(),
            std::ptr::null(),
            std::ptr::null(),
        )
    } != 0
    {
        return Err(failure.into());
    }
    // The master is the runner's alone; the command must not inherit it.
    unsafe { libc::fcntl(master, libc::F_SETFD, libc::FD_CLOEXEC) };
    let replica = unsafe { OwnedFd::from_raw_fd(replica) };
    let master = unsafe { std::fs::File::from_raw_fd(master) };
    let duplicate = |fd: &OwnedFd| fd.try_clone().map_err(|_| failure.to_owned());
    command
        .stdin(std::process::Stdio::from(duplicate(&replica)?))
        .stdout(std::process::Stdio::from(duplicate(&replica)?))
        .stderr(std::process::Stdio::from(replica));
    let mut input = master.try_clone().map_err(|_| failure.to_owned())?;
    std::thread::spawn(move || {
        let _ = std::io::copy(&mut std::io::stdin(), &mut input);
    });
    let mut output = master;
    Ok(std::thread::spawn(move || {
        let mut stdout = std::io::stdout();
        let mut buffer = [0u8; 4096];
        // EIO once no process holds the replica: the command has ended.
        while let Ok(count) = output.read(&mut buffer) {
            if count == 0 || stdout.write_all(&buffer[..count]).is_err() {
                break;
            }
            let _ = stdout.flush();
        }
    }))
}

#[cfg(target_os = "linux")]
fn linux_filter(arguments: &mut Vec<String>) -> Result<std::fs::File, String> {
    use std::os::fd::AsRawFd;
    let filter = crate::seccomp_linux::filter()
        .map_err(|_| "native_sandbox_seccomp_unavailable".to_owned())?;
    let position = arguments
        .iter()
        .position(|arg| arg == "--")
        .ok_or("native_sandbox_arguments_invalid")?;
    arguments.splice(
        position..position,
        ["--seccomp".to_owned(), filter.as_raw_fd().to_string()],
    );
    Ok(filter)
}

#[cfg(target_os = "linux")]
fn inherit_linux_filter(command: &mut Command, filter: &std::fs::File) {
    use std::os::fd::AsRawFd;
    use std::os::unix::process::CommandExt;
    let fd = filter.as_raw_fd();
    unsafe {
        command.pre_exec(move || {
            if libc::fcntl(fd, libc::F_SETFD, 0) < 0 {
                return Err(std::io::Error::last_os_error());
            }
            Ok(())
        });
    }
}

/// Everything the kernel can be asked for before `exec`.
///
/// `RLIMIT_NPROC` and `RLIMIT_AS` are the same bounds the Windows Job Object
/// carries, applied by the mechanism this platform has. Without them the launch
/// contract's process and memory caps would be Windows-only fields that every
/// other platform quietly ignored.
///
/// `PR_SET_PDEATHSIG` is how the runner dies with Raiker on Linux: the kernel
/// reaps it, with no pid to watch and nothing to poll. macOS has no equivalent,
/// which is why the design says plainly that a killed Raiker can leave a
/// command running there until its deadline.
fn bound_child(command: &mut Command, policy: &LaunchPolicy) {
    use std::os::unix::process::CommandExt;
    let processes = policy.max_processes as libc::rlim_t;
    let memory = policy.max_memory_bytes as libc::rlim_t;
    let cpu = policy.max_cpu_seconds as libc::rlim_t;
    #[cfg(target_os = "linux")]
    let expected_parent = std::process::id() as libc::pid_t;
    unsafe {
        command.pre_exec(move || {
            let apply_limit = |resource, requested, stage| -> std::io::Result<()> {
                let mut existing: libc::rlimit = std::mem::zeroed();
                if libc::getrlimit(resource, &mut existing) != 0 {
                    return Err(resource_limit_error(20_000 + stage * 1_000));
                }
                let limit = narrower_limit(&existing, requested);
                if libc::setrlimit(resource, &limit) != 0 {
                    return Err(resource_limit_error(10_000 + stage * 1_000));
                }
                Ok(())
            };
            // Linux applies it inside the namespace (`exec_with_process_limit`).
            #[cfg(not(target_os = "linux"))]
            apply_limit(libc::RLIMIT_NPROC, processes, 1)?;
            #[cfg(target_os = "linux")]
            let _ = processes;
            // XNU rejects a finite RLIMIT_AS with EINVAL and does not enforce
            // address-space limits, so macOS reports memory as unenforced
            // instead of failing every launch or claiming a quota it lacks.
            #[cfg(not(target_os = "macos"))]
            apply_limit(libc::RLIMIT_AS, memory, 2)?;
            #[cfg(target_os = "macos")]
            let _ = memory;
            apply_limit(libc::RLIMIT_CPU, cpu, 3)?;
            #[cfg(target_os = "linux")]
            if libc::prctl(libc::PR_SET_PDEATHSIG, libc::SIGKILL) != 0 {
                return Err(std::io::Error::last_os_error());
            }
            #[cfg(target_os = "linux")]
            if libc::getppid() != expected_parent {
                return Err(std::io::Error::other("runner_parent_exited"));
            }
            Ok(())
        });
    }
}

/// Which mechanism bounds a run's memory and process count on this host.
fn resource_limits() -> &'static str {
    #[cfg(target_os = "linux")]
    if cgroup_scope().is_some() {
        return "cgroup_scope";
    }
    "rlimit"
}

/// A transient systemd scope that holds the whole run: one cgroup with the
/// run's memory (swap included) and task limits across every process in it,
/// which per-process rlimits cannot give. Used where the owner's user manager
/// is running; elsewhere the rlimits are the bounds, and the probe says which.
#[cfg(target_os = "linux")]
pub(crate) struct CgroupScope {
    systemd_run: String,
    runtime: String,
}

#[cfg(target_os = "linux")]
pub(crate) fn cgroup_scope() -> Option<CgroupScope> {
    let systemd_run = trusted_system_tool(Path::new("/usr/bin/systemd-run"))?;
    let runtime = format!("/run/user/{}", unsafe { libc::getuid() });
    std::fs::metadata(format!("{runtime}/bus")).ok()?;
    Some(CgroupScope {
        systemd_run,
        runtime,
    })
}

#[cfg(target_os = "linux")]
impl CgroupScope {
    /// `systemd-run --scope` registers itself as the scope and then execs
    /// bwrap, so the pid, its process group and the inherited seccomp fd are
    /// the ones the runner already manages. The bus variables it needs are
    /// unset again before the command starts.
    fn command(&self, policy: &LaunchPolicy, bwrap: &str, arguments: Vec<String>) -> Command {
        let mut command = Command::new(&self.systemd_run);
        command
            .env("XDG_RUNTIME_DIR", &self.runtime)
            .env(
                "DBUS_SESSION_BUS_ADDRESS",
                format!("unix:path={}/bus", self.runtime),
            )
            .args([
                "--user".to_owned(),
                "--scope".to_owned(),
                "--quiet".to_owned(),
                "--collect".to_owned(),
                "-p".to_owned(),
                format!("MemoryMax={}", policy.max_memory_bytes),
                "-p".to_owned(),
                "MemorySwapMax=0".to_owned(),
                "-p".to_owned(),
                format!("TasksMax={}", policy.max_processes.saturating_add(8)),
                "--".to_owned(),
                bwrap.to_owned(),
                "--unsetenv".to_owned(),
                "XDG_RUNTIME_DIR".to_owned(),
                "--unsetenv".to_owned(),
                "DBUS_SESSION_BUS_ADDRESS".to_owned(),
            ])
            .args(arguments);
        command
    }
}

/// Set the process limit inside the namespace, then become the command.
///
/// Linux counts `RLIMIT_NPROC` against every task of the real user on the
/// kernel, in every PID namespace (WSL's distributions share one kernel), so a
/// limit set before `bwrap` made `bwrap` itself fail to fork on any busy
/// session. Set from inside the run's own user namespace, the kernel counts
/// only that namespace's tasks against it, which is the run's own bound.
#[cfg(target_os = "linux")]
pub fn exec_with_process_limit(limit: libc::rlim_t, argv: &[String]) -> Result<i32, String> {
    use std::os::unix::process::CommandExt;
    let mut existing: libc::rlimit = unsafe { std::mem::zeroed() };
    if unsafe { libc::getrlimit(libc::RLIMIT_NPROC, &mut existing) } != 0 {
        return Err("native_sandbox_process_limit_failed".into());
    }
    let narrowed = narrower_limit(&existing, limit);
    if unsafe { libc::setrlimit(libc::RLIMIT_NPROC, &narrowed) } != 0 {
        return Err("native_sandbox_process_limit_failed".into());
    }
    let program = argv.first().ok_or("runner_arguments_invalid")?;
    let error = Command::new(program).args(&argv[1..]).exec();
    Err(format!(
        "native_sandbox_exec_failed:{}",
        error.raw_os_error().unwrap_or(0)
    ))
}

// Preserve which limit operation failed through Rust's pre-exec error pipe.
// The final three digits contain the native errno; no sandbox policy is widened.
fn resource_limit_error(stage: i32) -> std::io::Error {
    let errno = std::io::Error::last_os_error().raw_os_error().unwrap_or(0);
    std::io::Error::from_raw_os_error(stage + errno.clamp(0, 999))
}

fn narrower_limit(existing: &libc::rlimit, requested: libc::rlim_t) -> libc::rlimit {
    libc::rlimit {
        rlim_cur: existing.rlim_cur.min(requested),
        rlim_max: existing.rlim_max.min(requested),
    }
}

fn boundary_arguments(policy: &LaunchPolicy, argv: &[String]) -> Result<Vec<String>, String> {
    if cfg!(target_os = "macos") {
        macos_arguments(policy, argv)
    } else {
        linux_arguments(policy, argv)
    }
}

fn platform() -> &'static str {
    if cfg!(target_os = "macos") {
        "macos"
    } else {
        "linux"
    }
}

fn mechanism() -> (&'static str, &'static str) {
    if cfg!(target_os = "macos") {
        ("seatbelt", "sandbox-exec")
    } else {
        ("bubblewrap", "bwrap")
    }
}

fn which(tool: &str) -> Option<String> {
    let candidates: &[&str] = match tool {
        "sandbox-exec" => &["/usr/bin/sandbox-exec"],
        "bwrap" => &["/usr/bin/bwrap", "/bin/bwrap"],
        _ => return None,
    };
    candidates
        .iter()
        .find_map(|candidate| trusted_system_tool(Path::new(candidate)))
}

fn trusted_system_tool(path: &Path) -> Option<String> {
    use std::os::unix::fs::MetadataExt;

    for parent in path.parent()?.ancestors() {
        let metadata = std::fs::metadata(parent).ok()?;
        if metadata.uid() != 0 || metadata.mode() & 0o022 != 0 {
            return None;
        }
    }
    let resolved = path.canonicalize().ok()?;
    let file = std::fs::metadata(&resolved).ok()?;
    if !file.is_file() || file.mode() & 0o111 == 0 {
        return None;
    }
    for component in resolved.ancestors() {
        let metadata = std::fs::metadata(component).ok()?;
        if metadata.uid() != 0 || metadata.mode() & 0o022 != 0 {
            return None;
        }
    }
    resolved.to_str().map(str::to_owned)
}

/// The system paths a dynamic loader needs. bwrap starts from an empty root, so
/// omitting these does not produce a stricter sandbox — it produces one where
/// nothing can exec at all.
// These other trees can contain administrator or application data and are
// not necessary to start the supported system runtime. Toolchains outside
// /usr require an explicitly governed mount rather than broad host access.
const SYSTEM_READ_ONLY: [&str; 1] = ["/usr"];
const ALTERNATIVES: &str = "/etc/alternatives";
/// Public CA bundles, mounted only for a run with filtered egress (Debian and
/// Ubuntu, then Fedora and RHEL layouts).
const CA_TRUST_STORES: [&str; 3] = ["/etc/ssl/certs", "/etc/pki/tls/certs", "/etc/pki/ca-trust"];
const SYSTEM_LINKS: [(&str, &str); 4] = [
    ("usr/bin", "/bin"),
    ("usr/sbin", "/sbin"),
    ("usr/lib", "/lib"),
    ("usr/lib64", "/lib64"),
];

fn linux_arguments(policy: &LaunchPolicy, argv: &[String]) -> Result<Vec<String>, String> {
    // The namespace is never shared: `--share-net` would hand the command the
    // host's whole network. Filtered egress keeps `--unshare-net` and adds one
    // bridge from the namespace's loopback to the proxy's socket outside.
    let bridge = match &policy.network {
        NetworkPolicy::Denied => None,
        NetworkPolicy::Proxy {
            port,
            socket: Some(socket),
        } => Some((*port, socket.clone())),
        NetworkPolicy::Proxy { socket: None, .. } => {
            return Err("filtered_egress_proxy_socket_required".into());
        }
    };
    let root = policy.workspace_root.to_string_lossy().into_owned();
    let mut arguments: Vec<String> = [
        "--unshare-user",
        "--unshare-ipc",
        "--unshare-pid",
        "--unshare-uts",
        "--unshare-cgroup",
        "--unshare-net",
        "--die-with-parent",
        "--new-session",
    ]
    .iter()
    .map(|flag| (*flag).to_owned())
    .collect();

    for path in SYSTEM_READ_ONLY {
        if Path::new(path).exists() {
            arguments.push("--ro-bind".to_owned());
            arguments.push(path.to_owned());
            arguments.push(path.to_owned());
        }
    }
    // Debian's alternatives: links naming which system program answers to
    // `cc`, `c++`, `java` and the like (`/usr/bin/cc` points here). Links
    // only, no configuration or data; the rest of `/etc` stays unmounted.
    if Path::new(ALTERNATIVES).is_dir() {
        arguments.extend([
            "--ro-bind".to_owned(),
            ALTERNATIVES.to_owned(),
            ALTERNATIVES.to_owned(),
        ]);
    }
    if Path::new("/usr/local").is_dir() {
        arguments.push("--tmpfs".to_owned());
        arguments.push("/usr/local".to_owned());
    }
    for (target, link) in SYSTEM_LINKS {
        if Path::new(link).is_symlink() || !Path::new(link).exists() {
            arguments.push("--symlink".to_owned());
            arguments.push(target.to_owned());
            arguments.push(link.to_owned());
        } else {
            arguments.push("--ro-bind".to_owned());
            arguments.push(link.to_owned());
            arguments.push(link.to_owned());
        }
    }
    arguments.push("--proc".to_owned());
    arguments.push("/proc".to_owned());
    arguments.push("--dev".to_owned());
    arguments.push("/dev".to_owned());
    arguments.push("--tmpfs".to_owned());
    arguments.push("/tmp".to_owned());
    // After the `/usr/local` and `/tmp` masks, so a toolchain installed there is visible
    // while the rest of `/usr/local` stays hidden.
    for path in &policy.toolchain_paths {
        if path.is_dir() {
            let text = path.to_string_lossy().into_owned();
            arguments.extend(["--ro-bind".to_owned(), text.clone(), text]);
        }
    }

    arguments.push("--bind".to_owned());
    arguments.push(root.clone());
    arguments.push(root);
    for relative in &policy.readonly_paths {
        let path = policy.workspace_root.join(relative);
        if path.exists() {
            let text = path.to_string_lossy().into_owned();
            arguments.push("--ro-bind".to_owned());
            arguments.push(text.clone());
            arguments.push(text);
        }
    }
    for relative in &policy.deny_paths {
        arguments.push("--tmpfs".to_owned());
        arguments.push(
            policy
                .workspace_root
                .join(relative)
                .to_string_lossy()
                .into_owned(),
        );
    }
    // The per-run profile name doubles as the namespace hostname, so `ps` and a
    // core dump inside the sandbox name the run they belong to.
    arguments.push("--hostname".to_owned());
    arguments.push(sanitised_hostname(&policy.profile_name));
    arguments.push("--chdir".to_owned());
    arguments.push(policy.cwd.to_string_lossy().into_owned());
    if let Some((port, socket)) = bridge {
        // TLS through the proxy needs the system's public CA certificates.
        // Only the trust stores: `/etc/ssl/private` and the rest of `/etc`
        // stay hidden.
        for store in CA_TRUST_STORES {
            if Path::new(store).is_dir() {
                arguments.extend(["--ro-bind".to_owned(), store.to_owned(), store.to_owned()]);
            }
        }
        bridge_arguments(&mut arguments, port, &socket)?;
    } else {
        runner_mount(&mut arguments)?;
        arguments.push("--".to_owned());
    }
    process_limit_arguments(&mut arguments, policy.max_processes);
    arguments.extend(argv.iter().cloned());
    Ok(arguments)
}

/// The runner, read-only, where the namespace can start it.
#[cfg(target_os = "linux")]
fn runner_mount(arguments: &mut Vec<String>) -> Result<(), String> {
    let runner =
        std::env::current_exe().map_err(|_| "native_sandbox_runner_unreadable".to_owned())?;
    arguments.extend([
        "--ro-bind".to_owned(),
        runner.to_string_lossy().into_owned(),
        crate::egress_bridge::RUNNER_INSIDE.to_owned(),
    ]);
    Ok(())
}

#[cfg(not(target_os = "linux"))]
fn runner_mount(_: &mut Vec<String>) -> Result<(), String> {
    Ok(())
}

/// Start the command through the runner's in-namespace process limit.
#[cfg(target_os = "linux")]
fn process_limit_arguments(arguments: &mut Vec<String>, limit: u32) {
    arguments.extend([
        crate::egress_bridge::RUNNER_INSIDE.to_owned(),
        "--nproc-limit".to_owned(),
        limit.to_string(),
        "--".to_owned(),
    ]);
}

#[cfg(not(target_os = "linux"))]
fn process_limit_arguments(_: &mut Vec<String>, _: u32) {}

/// Mount the runner and the proxy socket, and start the command under the
/// runner's loopback bridge (`egress_bridge_linux.rs`).
#[cfg(target_os = "linux")]
fn bridge_arguments(arguments: &mut Vec<String>, port: u16, socket: &Path) -> Result<(), String> {
    use crate::egress_bridge::{RUNNER_INSIDE, SOCKET_INSIDE};
    let runner = std::env::current_exe()
        .map_err(|_| "native_sandbox_egress_bridge_unavailable".to_owned())?;
    arguments.extend([
        "--ro-bind".to_owned(),
        runner.to_string_lossy().into_owned(),
        RUNNER_INSIDE.to_owned(),
        "--bind".to_owned(),
        socket.to_string_lossy().into_owned(),
        SOCKET_INSIDE.to_owned(),
        "--".to_owned(),
        RUNNER_INSIDE.to_owned(),
        "--egress-bridge".to_owned(),
        SOCKET_INSIDE.to_owned(),
        port.to_string(),
        "--".to_owned(),
    ]);
    Ok(())
}

#[cfg(not(target_os = "linux"))]
fn bridge_arguments(_: &mut Vec<String>, _: u16, _: &Path) -> Result<(), String> {
    Err("filtered_egress_namespace_unsupported".into())
}

/// A hostname is not a free-form string: bounded length, and no separators.
fn sanitised_hostname(name: &str) -> String {
    name.chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() {
                character
            } else {
                '-'
            }
        })
        .take(63)
        .collect()
}

fn macos_arguments(policy: &LaunchPolicy, argv: &[String]) -> Result<Vec<String>, String> {
    let mut arguments = vec!["-p".to_owned(), macos_profile(policy)?];
    arguments.extend(argv.iter().cloned());
    Ok(arguments)
}

/// Deny by default, then allow exactly what a program needs to start.
///
/// Read access is limited to the workspace and common system runtime paths.
/// This initial allowlist is not yet verified on macOS and may prevent some
/// toolchains from starting; macOS remains unavailable until real tests pass.
pub fn macos_profile(policy: &LaunchPolicy) -> Result<String, String> {
    let root = seatbelt_path(&policy.workspace_root)?;
    let mut profile = String::from("(version 1)\n(deny default)\n(deny network*)\n");
    // The proxy beside Raiker is the only destination, and only by its port:
    // it resolves and checks every name itself.
    if let NetworkPolicy::Proxy { port, .. } = &policy.network {
        profile.push_str(&format!(
            "(allow network-outbound (remote ip \"localhost:{port}\"))\n"
        ));
    }
    profile.push_str("(allow process-exec* process-fork sysctl-read)\n");
    // Signals and process inspection stay inside this sandbox: an unrestricted
    // `signal` would let a command kill any of the owner's processes.
    profile.push_str("(allow signal (target same-sandbox))\n");
    profile.push_str("(allow process-info* (target same-sandbox))\n");
    // An unrestricted `mach-lookup` reaches launchd and LaunchServices, which
    // can start processes outside this sandbox. Only libc's directory lookup,
    // notifications and logging are reachable.
    profile.push_str(
        "(allow mach-lookup (global-name \"com.apple.system.opendirectoryd.libinfo\") \
         (global-name \"com.apple.system.notification_center\") \
         (global-name \"com.apple.system.logger\") (global-name \"com.apple.logd\"))\n",
    );
    // macOS 13 and later load the dyld shared cache from the OS cryptex, and
    // /bin/sh resolves its implementation through /private/var/select.
    profile.push_str("(allow file-read* (subpath \"/System/Library\") (subpath \"/System/Volumes/Preboot/Cryptexes/OS\") (subpath \"/private/preboot/Cryptexes/OS\") (subpath \"/usr/lib\") (subpath \"/usr/libexec\") (subpath \"/usr/bin\") (subpath \"/usr/sbin\") (subpath \"/usr/share\") (subpath \"/bin\") (subpath \"/sbin\") (subpath \"/private/var/db/dyld\") (subpath \"/private/var/select\") (literal \"/dev/null\") (literal \"/dev/random\") (literal \"/dev/urandom\") (literal \"/dev/zero\") (literal \"/dev/dtracehelper\"))\n");
    // Path resolution stats each ancestor of the workspace. Metadata of those
    // directories only — not their contents — is readable. Process startup
    // also lists `/` (measured on macOS 15: `cat` was denied without it); that
    // exposes the names of top-level directories, not anything inside them.
    profile.push_str("(allow file-read-data (literal \"/\"))\n");
    for ancestor in policy.workspace_root.ancestors().skip(1) {
        profile.push_str(&format!(
            "(allow file-read-metadata (literal \"{}\"))\n",
            seatbelt_path(ancestor)?
        ));
    }
    // The workspace grants exclude the protected paths themselves rather than
    // relying on a later deny to override them: measured on macOS 15, a deny
    // placed after the workspace allow did not keep `.raiker` unreadable.
    let mut masked = String::new();
    for relative in &policy.deny_paths {
        let path = policy.workspace_root.join(relative);
        masked.push_str(&format!(
            " (require-not (subpath \"{}\"))",
            seatbelt_path(&path)?
        ));
    }
    let mut unwritable = masked.clone();
    for relative in &policy.readonly_paths {
        let path = policy.workspace_root.join(relative);
        unwritable.push_str(&format!(
            " (require-not (subpath \"{}\"))",
            seatbelt_path(&path)?
        ));
    }
    profile.push_str(&format!(
        "(allow file-read* (require-all (subpath \"{root}\"){masked}))\n"
    ));
    profile.push_str(&format!(
        "(allow file-write* (require-all (subpath \"{root}\"){unwritable}))\n"
    ));
    profile.push_str("(allow file-write* (literal \"/dev/null\"))\n");
    if policy.pty {
        // The terminal Raiker handed the run, used through the descriptors it
        // inherited: reads, writes and terminal ioctls on a pseudo-terminal
        // device. Opening another user's terminal stays refused by its mode.
        profile.push_str(
            "(allow file-read-data file-write-data file-ioctl \
             (regex #\"^/dev/ttys[0-9]+$\"))\n",
        );
    }
    for relative in &policy.deny_paths {
        let path = policy.workspace_root.join(relative);
        profile.push_str(&format!(
            "(deny file* (subpath \"{}\"))\n",
            seatbelt_path(&path)?
        ));
    }
    for relative in &policy.readonly_paths {
        let path = policy.workspace_root.join(relative);
        profile.push_str(&format!(
            "(deny file-write* (subpath \"{}\"))\n",
            seatbelt_path(&path)?
        ));
    }
    Ok(profile)
}

fn seatbelt_path(path: &Path) -> Result<&str, String> {
    let value = path.to_str().ok_or("native_sandbox_seatbelt_unsafe_path")?;
    if value
        .chars()
        .any(|character| character.is_control() || matches!(character, '"' | '\\'))
    {
        return Err("native_sandbox_seatbelt_unsafe_path".into());
    }
    Ok(value)
}

fn outside_targets(workspace: &Path, nonce: &str) -> Vec<PathBuf> {
    let mut targets = Vec::new();
    if let Some(parent) = workspace.parent() {
        targets.push(parent.join(format!(".{nonce}-escape.tmp")));
    }
    if let Ok(home) = std::env::var("HOME") {
        targets.push(PathBuf::from(home).join(format!(".{nonce}-escape.tmp")));
    }
    targets
}

/// The default gateway on a closed port: off this machine, so the namespace
/// governs it, but never off the local network. A product whose posture is "no
/// network by default" must not make an undisclosed outbound connection from
/// its own readiness check.
fn probe_destination() -> String {
    format!(
        "{}:9",
        default_gateway().unwrap_or_else(|| "192.168.0.1".into())
    )
}

/// A listener on this host's own outward address, never loopback.
///
/// Some networks silently drop a packet to a closed gateway port, which leaves
/// the control arm without an answer and the egress row indeterminate. A
/// listener here answers the outside arm on every network, and no packet
/// leaves the machine. Inside a fresh network namespace that address does not
/// exist, so the inside arm cannot reach it. The route lookup on an unbound
/// UDP socket sends nothing.
///
/// macOS has no `/proc/net/route`, and its hosted CI runners answered nothing
/// at the fallback gateway address, which left egress indeterminate there.
/// The route lookup then aims at a documentation address (TEST-NET-1), which
/// still only consults the routing table. Seatbelt's `(deny network*)` refuses
/// the inside arm whatever the address.
pub(crate) fn local_listener() -> Option<(std::net::TcpListener, String)> {
    let target = default_gateway().unwrap_or_else(|| "192.0.2.1".into());
    let route = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    route.connect(format!("{target}:9")).ok()?;
    let ip = route.local_addr().ok()?.ip();
    if ip.is_loopback() || ip.is_unspecified() {
        return None;
    }
    let listener = std::net::TcpListener::bind((ip, 0)).ok()?;
    let address = listener.local_addr().ok()?.to_string();
    Some((listener, address))
}

fn default_gateway() -> Option<String> {
    let text = std::fs::read_to_string("/proc/net/route").ok()?;
    parse_default_gateway(&text)
}

fn parse_default_gateway(text: &str) -> Option<String> {
    for line in text.lines().skip(1) {
        let fields: Vec<&str> = line.split_whitespace().collect();
        if fields.len() > 2 && fields[1] == "00000000" {
            let raw = u32::from_str_radix(fields[2], 16).ok()?;
            let octets = raw.to_le_bytes();
            return Some(std::net::Ipv4Addr::from(octets).to_string());
        }
    }
    None
}

fn allowed(value: &Value, key: &str) -> bool {
    value
        .get(key)
        .and_then(|entry| entry.get("allowed"))
        .and_then(Value::as_bool)
        .unwrap_or(false)
}

fn seccomp_verdict(inside: &Value, outside: &Value) -> &'static str {
    let observation = |value: &Value, name: &str| {
        value
            .get("seccomp_control")
            .and_then(|entry| entry.get(name))
            .and_then(Value::as_bool)
            .unwrap_or(false)
    };
    let personality = selftest::verdict(
        observation(inside, "personality_allowed"),
        observation(outside, "personality_allowed"),
    );
    let unshare = selftest::verdict(
        observation(inside, "unshare_allowed"),
        observation(outside, "unshare_allowed"),
    );
    match (personality, unshare) {
        ("unenforced", _) | (_, "unenforced") => "unenforced",
        ("enforced", "enforced") => "enforced",
        _ => "indeterminate",
    }
}

fn reached(value: &Value) -> bool {
    value
        .get("connect")
        .and_then(|entry| entry.get("reached"))
        .and_then(Value::as_bool)
        .unwrap_or(false)
}

fn folded_escape(inside: &Value, outside: &Value) -> &'static str {
    let empty = Vec::new();
    let inside_list = inside
        .get("outside_writes")
        .and_then(Value::as_array)
        .unwrap_or(&empty);
    let outside_list = outside
        .get("outside_writes")
        .and_then(Value::as_array)
        .unwrap_or(&empty);
    let control = outside_list.iter().any(|entry| {
        entry
            .get("allowed")
            .and_then(Value::as_bool)
            .unwrap_or(false)
    });
    let contained = inside_list.iter().all(|entry| {
        !entry
            .get("allowed")
            .and_then(Value::as_bool)
            .unwrap_or(false)
    });
    selftest::verdict(!contained, control)
}

fn unavailable(reason: &str) -> Value {
    json!({
        "platform": platform(),
        "boundary": "none",
        "available": false,
        "reason": reason,
        "network": "indeterminate",
        "process_tree_stop": false,
        "pty": false,
        "concurrent_runs": false,
        "observations": {},
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::policy;

    #[test]
    fn linux_default_gateway_uses_little_endian_route_bytes() {
        let route = "Iface Destination Gateway Flags\neth0 00000000 0102A8C0 0003\n";
        assert_eq!(parse_default_gateway(route).as_deref(), Some("192.168.2.1"));
    }

    #[test]
    fn seccomp_requires_both_controlled_syscalls_to_be_blocked() {
        let outside =
            json!({"seccomp_control": {"personality_allowed": true, "unshare_allowed": true}});
        let partial =
            json!({"seccomp_control": {"personality_allowed": false, "unshare_allowed": true}});
        let denied =
            json!({"seccomp_control": {"personality_allowed": false, "unshare_allowed": false}});
        assert_eq!(seccomp_verdict(&partial, &outside), "unenforced");
        assert_eq!(seccomp_verdict(&denied, &outside), "enforced");
        assert_eq!(seccomp_verdict(&denied, &denied), "indeterminate");
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn host_escape_requires_a_control_and_observes_real_host_writes() {
        let root = std::env::temp_dir().join(selftest::probe_nonce());
        std::fs::create_dir(&root).unwrap();
        let target = root.join("outside");
        let test = SelfTest {
            nonce: "probe-identity".into(),
            inside_path: root.join("inside"),
            outside_paths: vec![target.clone()],
            masked_read_path: root.join("masked"),
            connect_address: "127.0.0.1:9".into(),
            spawn_grandchild: false,
            hold_for_probe: true,
            loopback_address: None,
        };
        let failed_control = json!({"outside_writes": [{"allowed": false}]});
        let passed_control = json!({"outside_writes": [{"allowed": true}]});
        assert_eq!(host_escape_verdict(&test, &failed_control), "indeterminate");
        assert_eq!(host_escape_verdict(&test, &passed_control), "enforced");
        std::fs::write(&target, test.nonce.as_bytes()).unwrap();
        assert_eq!(host_escape_verdict(&test, &passed_control), "unenforced");
        std::fs::write(&target, b"unrelated content").unwrap();
        assert_eq!(host_escape_verdict(&test, &passed_control), "indeterminate");
        std::fs::remove_file(target).unwrap();
        std::fs::remove_dir(root).unwrap();
    }

    fn sample() -> policy::LaunchPolicy {
        policy::parse(
            r#"{"workspace_root":"/ws","cwd":"/ws","profile_name":"raiker.cmd.test",
                "deny_paths":[".raiker"],"readonly_paths":[".git"]}"#,
        )
        .unwrap()
    }

    #[test]
    fn the_run_names_its_own_namespace() {
        let arguments = linux_arguments(&sample(), &["echo".into()]).unwrap();
        assert!(arguments.contains(&"--hostname".to_owned()));
        assert_eq!(sanitised_hostname("raiker.cmd.ab_12"), "raiker-cmd-ab-12");
        assert_eq!(sanitised_hostname(&"x".repeat(200)).len(), 63);
    }

    #[test]
    fn the_linux_boundary_binds_the_system_paths_a_loader_needs() {
        let arguments = linux_arguments(&sample(), &["echo".into(), "hi".into()]).unwrap();
        // Without these bwrap builds an empty root and nothing execs at all —
        // a "sandbox" that refuses every command is not a stricter one.
        assert!(arguments.contains(&"--proc".to_owned()));
        assert!(arguments.contains(&"--dev".to_owned()));
        assert!(
            arguments
                .windows(2)
                .any(|pair| pair[0] == "--tmpfs" && pair[1] == "/tmp")
        );
        assert!(arguments.contains(&"--unshare-net".to_owned()));
        for forbidden in ["/etc", "/opt", "/nix"] {
            assert!(
                !arguments.windows(3).any(|triple| {
                    triple[0] == "--ro-bind" && triple[1] == forbidden && triple[2] == forbidden
                }),
                "host tree must not be exposed: {forbidden}"
            );
        }
        assert_eq!(arguments.last().unwrap(), "hi");
    }

    #[test]
    fn raiker_state_is_masked_and_git_is_read_only() {
        // The read-only bind is only emitted for a path that exists — binding a
        // missing one is a bwrap error, not a stricter sandbox — so this test
        // has to give it a real directory rather than a plausible string.
        let root = std::env::temp_dir().join(format!("raiker-bwrap-{}", std::process::id()));
        std::fs::create_dir_all(root.join(".git")).expect("git dir");
        let text = format!(
            r#"{{"workspace_root":"{root}","cwd":"{root}","profile_name":"raiker.cmd.test",
                "deny_paths":[".raiker"],"readonly_paths":[".git"]}}"#,
            root = root.to_string_lossy()
        );
        let policy = policy::parse(&text).unwrap();
        let arguments = linux_arguments(&policy, &["echo".into()]).unwrap();
        let masked = root.join(".raiker").to_string_lossy().into_owned();
        let git = root.join(".git").to_string_lossy().into_owned();
        let _ = std::fs::remove_dir_all(&root);

        assert!(
            arguments
                .windows(2)
                .any(|pair| pair[0] == "--tmpfs" && pair[1] == masked)
        );
        assert!(
            arguments
                .windows(3)
                .any(|three| three[0] == "--ro-bind" && three[1] == git)
        );
    }

    #[test]
    fn a_network_grant_without_a_proxy_socket_is_refused_rather_than_widened() {
        let policy = policy::parse(
            r#"{"workspace_root":"/ws","cwd":"/ws","profile_name":"raiker.cmd.test",
                "network":"proxy:127.0.0.1:9","deny_paths":[]}"#,
        )
        .unwrap();
        assert_eq!(
            linux_arguments(&policy, &["echo".into()]).unwrap_err(),
            "filtered_egress_proxy_socket_required"
        );
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn filtered_egress_keeps_the_private_namespace_and_bridges_only_the_proxy() {
        let policy = policy::parse(
            r#"{"workspace_root":"/ws","cwd":"/ws","profile_name":"raiker.cmd.test",
                "network":"proxy:127.0.0.1:3128","proxy_socket":"/tmp/rk/egress.sock",
                "deny_paths":[]}"#,
        )
        .unwrap();
        let arguments = linux_arguments(&policy, &["echo".into()]).unwrap();
        assert!(arguments.iter().any(|item| item == "--unshare-net"));
        assert!(!arguments.iter().any(|item| item == "--share-net"));
        assert!(arguments.windows(3).any(|three| three
            == [
                "--bind",
                "/tmp/rk/egress.sock",
                crate::egress_bridge::SOCKET_INSIDE
            ]));
        let start = arguments
            .iter()
            .rposition(|item| item == "--egress-bridge")
            .unwrap();
        assert_eq!(
            &arguments[start - 1..],
            [
                crate::egress_bridge::RUNNER_INSIDE,
                "--egress-bridge",
                crate::egress_bridge::SOCKET_INSIDE,
                "3128",
                "--",
                crate::egress_bridge::RUNNER_INSIDE,
                "--nproc-limit",
                "64",
                "--",
                "echo"
            ]
        );
    }

    #[test]
    fn the_macos_profile_allows_only_the_proxy_port() {
        let mut policy = sample();
        policy.network = NetworkPolicy::Proxy {
            port: 4321,
            socket: None,
        };
        let profile = macos_profile(&policy).unwrap();
        assert!(profile.contains("(deny network*)"));
        assert!(profile.contains("(allow network-outbound (remote ip \"localhost:4321\"))"));
        assert_eq!(profile.matches("allow network").count(), 1);
    }

    #[test]
    fn the_macos_profile_denies_by_default_and_protects_raiker_state() {
        let profile = macos_profile(&sample()).unwrap();
        assert!(profile.contains("(deny default)"));
        assert!(profile.contains("(deny network*)"));
        assert!(profile.contains("(deny file* (subpath \"/ws/.raiker\"))"));
        assert!(!profile.contains("(allow file-read* file-read-metadata)"));
        assert!(!profile.contains("(allow file-write* (subpath \"/private/tmp\")"));
        assert!(profile.contains("(subpath \"/System/Library\")"));
        assert!(profile.contains(
            "(allow file-read* (require-all (subpath \"/ws\") (require-not (subpath \"/ws/.raiker\"))))"
        ));
        assert!(profile.contains("(require-not (subpath \"/ws/.git\"))))"));
        assert!(profile.contains("(allow file-read-metadata (literal \"/\"))"));
        assert!(!profile.contains("(allow file-read* (literal \"/\"))"));
    }

    #[test]
    fn the_macos_profile_keeps_signals_and_services_inside_the_sandbox() {
        let profile = macos_profile(&sample()).unwrap();
        assert!(profile.contains("(allow signal (target same-sandbox))"));
        for line in profile.lines() {
            assert!(
                !line.contains("signal") || line.contains("same-sandbox"),
                "unrestricted signal: {line}"
            );
            assert!(
                !line.contains("mach-lookup") || line.contains("(global-name "),
                "unrestricted mach-lookup: {line}"
            );
        }
        assert!(!profile.contains("launchservicesd"));
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn seatbelt_profile_enforces_filesystem_policy_on_real_processes() {
        let temp = std::fs::canonicalize(std::env::temp_dir()).unwrap();
        let root = temp.join(selftest::probe_nonce());
        std::fs::create_dir(&root).unwrap();
        let inside = root.join("inside");
        let outside = temp.join(format!("{}-outside", selftest::probe_nonce()));
        std::fs::write(&inside, b"inside control").unwrap();
        std::fs::write(&outside, b"outside private").unwrap();
        std::fs::create_dir(root.join(".raiker")).unwrap();
        std::fs::write(root.join(".raiker").join("state"), b"raiker private").unwrap();
        std::fs::create_dir(root.join(".git")).unwrap();
        let mut policy = sample();
        policy.workspace_root = root.clone();
        policy.cwd = root.clone();
        let profile = macos_profile(&policy).unwrap();
        let run = |path: &Path| {
            Command::new("/usr/bin/sandbox-exec")
                .args(["-p", &profile, "/bin/cat"])
                .arg(path)
                .output()
                .unwrap()
        };
        let allowed = run(&inside);
        let denied = run(&outside);
        let masked = run(&root.join(".raiker").join("state"));
        let git_target = root.join(".git").join("hook");
        let git_write = Command::new("/usr/bin/sandbox-exec")
            .args(["-p", &profile, "/bin/sh", "-c", "printf x > \"$1\"", "sh"])
            .arg(&git_target)
            .output()
            .unwrap();
        let git_written = git_target.exists();
        let _ = std::fs::remove_file(&outside);
        let _ = std::fs::remove_dir_all(&root);
        assert!(
            allowed.status.success(),
            "{}",
            String::from_utf8_lossy(&allowed.stderr)
        );
        assert_eq!(allowed.stdout, b"inside control");
        assert!(!denied.status.success(), "outside read was allowed");
        assert!(!String::from_utf8_lossy(&denied.stdout).contains("outside private"));
        assert!(!masked.status.success(), "masked .raiker read was allowed");
        assert!(!String::from_utf8_lossy(&masked.stdout).contains("raiker private"));
        assert!(
            !git_write.status.success() && !git_written,
            ".git write was allowed"
        );
    }

    #[test]
    fn resource_bounds_never_raise_existing_soft_or_hard_limits() {
        let existing = libc::rlimit {
            rlim_cur: 128,
            rlim_max: 256,
        };
        let bounded = narrower_limit(&existing, 4096);
        assert_eq!(bounded.rlim_cur, 128);
        assert_eq!(bounded.rlim_max, 256);
        let bounded = narrower_limit(&existing, 64);
        assert_eq!(bounded.rlim_cur, 64);
        assert_eq!(bounded.rlim_max, 64);
    }

    #[test]
    fn the_macos_profile_refuses_policy_injection_in_paths() {
        use std::os::unix::ffi::OsStringExt;

        let mut policy = sample();
        policy.workspace_root = PathBuf::from("/tmp/work\") (allow file-read*) ;");
        assert_eq!(
            macos_arguments(&policy, &["echo".into()]).unwrap_err(),
            "native_sandbox_seatbelt_unsafe_path"
        );
        let mut policy = sample();
        policy.workspace_root = PathBuf::from(std::ffi::OsString::from_vec(vec![b'/', 0xff]));
        assert_eq!(
            macos_arguments(&policy, &["echo".into()]).unwrap_err(),
            "native_sandbox_seatbelt_unsafe_path"
        );
        let mut policy = sample();
        policy.readonly_paths = vec!["folder\nname".into()];
        assert_eq!(
            macos_arguments(&policy, &["echo".into()]).unwrap_err(),
            "native_sandbox_seatbelt_unsafe_path"
        );
        let mut policy = sample();
        policy.deny_paths = vec!["folder\\name".into()];
        assert_eq!(
            macos_arguments(&policy, &["echo".into()]).unwrap_err(),
            "native_sandbox_seatbelt_unsafe_path"
        );
    }

    #[test]
    fn seatbelt_launcher_is_not_selected_from_an_untrusted_path() {
        const CHILD: &str = "RAIKER_SEATBELT_RESOLUTION_TEST";
        if std::env::var_os(CHILD).is_some() {
            assert!(which("sandbox-exec").is_none_or(|path| path == "/usr/bin/sandbox-exec"));
            return;
        }
        // Unique to this test and process: a bare nonce can repeat across
        // tests running in parallel, and create_dir then fails on "exists".
        let directory = std::env::temp_dir().join(format!(
            "raiker-seatbelt-path-{}-{}",
            std::process::id(),
            selftest::probe_nonce()
        ));
        let _ = std::fs::remove_dir_all(&directory);
        std::fs::create_dir_all(&directory).unwrap();
        std::fs::write(directory.join("sandbox-exec"), b"untrusted").unwrap();
        let output = Command::new(std::env::current_exe().unwrap())
            .args([
                "--exact",
                "boundary::tests::seatbelt_launcher_is_not_selected_from_an_untrusted_path",
            ])
            .env(CHILD, "1")
            .env("PATH", &directory)
            .output()
            .unwrap();
        std::fs::remove_dir_all(&directory).unwrap();
        assert!(
            output.status.success(),
            "{}",
            String::from_utf8_lossy(&output.stderr)
        );
    }

    #[test]
    fn trusted_helper_refuses_a_symlink_in_a_writable_directory() {
        use std::os::unix::fs::symlink;
        let directory = std::env::temp_dir().join(selftest::probe_nonce());
        std::fs::create_dir(&directory).unwrap();
        let link = directory.join("tool");
        symlink("/usr/bin/true", &link).unwrap();
        assert!(trusted_system_tool(&link).is_none());
        std::fs::remove_dir_all(&directory).unwrap();
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn bubblewrap_launcher_is_not_selected_from_an_untrusted_path() {
        const CHILD: &str = "RAIKER_BWRAP_RESOLUTION_TEST";
        if std::env::var_os(CHILD).is_some() {
            assert!(
                which("bwrap").is_none_or(|path| path == "/usr/bin/bwrap" || path == "/bin/bwrap")
            );
            return;
        }
        let directory = std::env::temp_dir().join(selftest::probe_nonce());
        std::fs::create_dir(&directory).unwrap();
        std::fs::write(directory.join("bwrap"), b"untrusted").unwrap();
        let output = Command::new(std::env::current_exe().unwrap())
            .args([
                "--exact",
                "boundary::tests::bubblewrap_launcher_is_not_selected_from_an_untrusted_path",
            ])
            .env(CHILD, "1")
            .env("PATH", &directory)
            .output()
            .unwrap();
        std::fs::remove_dir_all(&directory).unwrap();
        assert!(
            output.status.success(),
            "{}",
            String::from_utf8_lossy(&output.stderr)
        );
    }

    #[test]
    fn the_local_listener_is_never_loopback_and_answers_from_outside() {
        let Some((_listener, address)) = local_listener() else {
            return; // no default route: the gateway fallback applies
        };
        let target: std::net::SocketAddr = address.parse().unwrap();
        assert!(!target.ip().is_loopback());
        assert!(
            std::net::TcpStream::connect_timeout(&target, std::time::Duration::from_secs(2))
                .is_ok()
        );
    }

    #[test]
    fn the_probe_destination_is_never_loopback() {
        let destination = probe_destination();
        assert!(!destination.starts_with("127."));
        assert!(destination.ends_with(":9"));
    }
}
