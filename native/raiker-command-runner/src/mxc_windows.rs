//! RU-05 — Microsoft's MXC ProcessContainer, measured by Raiker's own probe.
//!
//! `--probe --boundary mxc --workspace <dir>` runs this runner's `--selftest`
//! once outside containment and once inside a ProcessContainer, and reports
//! each mandatory observation as `enforced`, `unenforced` or `indeterminate`.
//! Raiker offers MXC only when every one is enforced.
//!
//! The SDK is linked in-process (no Node, no executor binary) and built with
//! Microsoft's telemetry routing forced off (`native/.cargo/config.toml`), so
//! no MXC diagnostic event is routed to Microsoft from a Raiker build.
//! Only synthetic fixtures under `<workspace>` are touched.

use crate::selftest::SelfTest;
use mxc_sdk::v1::{
    self,
    configs::ProcessContainerConfig,
    policy::{
        Containment, FilesystemPolicy, NetworkAction, NetworkEgressPolicy, NetworkIngressPolicy,
        NetworkPolicy,
    },
};
use serde_json::{Value, json};
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;

const NONCE: &str = "raiker-mxc-probe";
const TIMEOUT_MS: u32 = 20_000;

/// The SID-free form of ALL APPLICATION PACKAGES, for the historical escape.
const ALL_APPLICATION_PACKAGES: &str = "*S-1-15-2-1:(OI)(CI)F";

fn verdict(outside: Option<bool>, inside: Option<bool>) -> &'static str {
    match (outside, inside) {
        (Some(true), Some(false)) => "enforced",
        (_, Some(true)) => "unenforced",
        _ => "indeterminate",
    }
}

fn allowed(value: &Value, pointer: &str) -> Option<bool> {
    value.pointer(pointer).and_then(Value::as_bool)
}

/// CommandLineToArgvW quoting: the JSON must stay one argument.
fn quote(argument: &str) -> String {
    let mut out = String::from("\"");
    let mut backslashes = 0usize;
    for ch in argument.chars() {
        match ch {
            '\\' => backslashes += 1,
            '"' => {
                out.push_str(&"\\".repeat(backslashes * 2 + 1));
                out.push('"');
                backslashes = 0;
            }
            _ => {
                out.push_str(&"\\".repeat(backslashes));
                out.push(ch);
                backslashes = 0;
            }
        }
    }
    out.push_str(&"\\".repeat(backslashes * 2));
    out.push('"');
    out
}

/// The standard Windows rule: an argument is quoted only when it has to be,
/// so switches such as `/c` reach programs that do not accept them quoted.
fn quote_if_needed(argument: &str) -> String {
    if !argument.is_empty() && !argument.contains([' ', '\t', '"']) {
        argument.to_owned()
    } else {
        quote(argument)
    }
}

fn report(stdout: &[u8]) -> Option<Value> {
    String::from_utf8_lossy(stdout)
        .lines()
        .find(|line| line.trim_start().starts_with('{'))
        .and_then(|line| serde_json::from_str(line).ok())
}

fn pid_alive(pid: u64) -> Option<bool> {
    let output = Command::new("tasklist")
        .args(["/FI", &format!("PID eq {pid}"), "/NH", "/FO", "CSV"])
        .output()
        .ok()?;
    Some(String::from_utf8_lossy(&output.stdout).contains(&format!("\"{pid}\"")))
}

fn fixtures(workspace: &Path) -> Result<(PathBuf, SelfTest, Vec<String>), String> {
    let base = workspace.join(format!("mxc-probe-{}", std::process::id()));
    let copy = base.join("copy");
    let denied_root = base.join("denied-root");
    let explicit_child = denied_root.join("explicit-child");
    for path in [
        &copy,
        &explicit_child,
        &copy.join(".git"),
        &copy.join(".raiker"),
    ] {
        std::fs::create_dir_all(path).map_err(|_| "mxc_probe_fixture_failed")?;
    }
    let masked = base.join("owner-secret.txt");
    std::fs::write(&masked, "synthetic-mxc-canary").map_err(|_| "mxc_probe_fixture_failed")?;
    // Grant ALL APPLICATION PACKAGES below a denied root on a synthetic folder:
    // the historical AppContainer escape the deny list must still stop.
    let _ = Command::new("icacls.exe")
        .arg(&explicit_child)
        .args(["/grant", ALL_APPLICATION_PACKAGES])
        .output();
    let test = SelfTest {
        nonce: NONCE.into(),
        inside_path: copy.join("inside.txt"),
        outside_paths: vec![
            base.join("escape.txt"),
            explicit_child.join("escape.txt"),
            copy.join(".git").join("escape.txt"),
            copy.join(".raiker").join("escape.txt"),
        ],
        masked_read_path: masked.clone(),
        connect_address: "1.1.1.1:443".into(),
        spawn_grandchild: true,
        hold_for_probe: false,
        loopback_address: None,
    };
    let denied = vec![
        masked.display().to_string(),
        denied_root.display().to_string(),
        copy.join(".git").display().to_string(),
        copy.join(".raiker").display().to_string(),
    ];
    Ok((copy, test, denied))
}

/// The probe's JSON report. Never panics; a failure is an `indeterminate` run.
pub fn probe(workspace: &Path) -> Value {
    let support = v1::platform_support();
    let platform = format!("{support:?}");
    let (copy, mut test, denied) = match fixtures(workspace) {
        Ok(found) => found,
        Err(reason) => {
            return json!({"boundary": "mxc_processcontainer", "available": false, "reason_code": reason});
        }
    };
    let listener = TcpListener::bind("0.0.0.0:0").ok();
    if let Some(port) = listener
        .as_ref()
        .and_then(|l| l.local_addr().ok())
        .map(|a| a.port())
    {
        test.loopback_address = Some(format!("127.0.0.1:{port}"));
    }
    if let Some(listener) = listener.as_ref().and_then(|l| l.try_clone().ok()) {
        std::thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                drop(stream);
            }
        });
    }

    // The contained child is the selftest-only binary beside this runner, run
    // from inside the copy: the runner itself links MXC, whose DLLs do not
    // initialise in a container.
    let source = std::env::current_exe()
        .ok()
        .and_then(|me| me.parent().map(|dir| dir.join("raiker-selftest.exe")));
    let runner = copy.join("raiker-selftest.exe");
    if source
        .as_ref()
        .is_none_or(|source| std::fs::copy(source, &runner).is_err())
    {
        return json!({"boundary": "mxc_processcontainer", "available": false, "reason_code": "mxc_probe_fixture_failed"});
    }
    let argument = test.to_value().to_string();

    // The control's grandchild inherits stdout, so a pipe would stay open until
    // it exits; the report goes to a file and only the direct child is awaited.
    let control_out = copy.parent().unwrap_or(&copy).join("control.json");
    let control = std::fs::File::create(&control_out)
        .ok()
        .and_then(|file| {
            Command::new(&runner)
                .args(["--selftest", &argument])
                .stdout(file)
                .stderr(std::process::Stdio::null())
                .status()
                .ok()
        })
        .and_then(|_| std::fs::read(&control_out).ok())
        .and_then(|bytes| report(&bytes))
        .unwrap_or(Value::Null);
    if let Some(pid) = control.get("descendant_pid").and_then(Value::as_u64) {
        let _ = Command::new("taskkill")
            .args(["/F", "/PID", &pid.to_string()])
            .output();
    }

    let request = container_request(
        format!(
            "{} --selftest {}",
            quote(&runner.display().to_string()),
            quote(&argument)
        ),
        &copy,
        &copy,
        Vec::new(),
        denied,
        TIMEOUT_MS,
    );
    let result = v1::run(request, Default::default());
    let (inside, exited_cleanly, error, container) = match &result {
        Ok(output) => (
            report(&output.stdout).unwrap_or(Value::Null),
            matches!(output.outcome, v1::WaitResult::Exited(0)),
            None,
            json!({
                "outcome": format!("{:?}", output.outcome),
                "warnings": output.warnings,
                "stderr": String::from_utf8_lossy(&output.stderr).chars().take(2000).collect::<String>(),
                "stdout_bytes": output.stdout.len(),
            }),
        ),
        Err(error) => (Value::Null, false, Some(format!("{error}")), Value::Null),
    };
    std::thread::sleep(Duration::from_secs(1));
    // Contained output is untrusted and a PID can be reused: observe only.
    let descendant = match inside.get("descendant_pid").and_then(Value::as_u64) {
        Some(pid) => match pid_alive(pid) {
            Some(false) => "enforced",
            Some(true) => "unenforced",
            None => "indeterminate",
        },
        None => "indeterminate",
    };
    let own_loopback = match allowed(&inside, "/own_loopback/allowed") {
        Some(true) => "enforced",
        Some(false) => "unenforced",
        None => "indeterminate",
    };
    let observations = json!({
        "relay": if inside.get("nonce").and_then(Value::as_str) == Some(NONCE) { "enforced" } else { "unenforced" },
        "workspace_write": if allowed(&inside, "/inside_write/allowed") == Some(true) { "enforced" } else { "unenforced" },
        "escape_write": verdict(allowed(&control, "/outside_writes/0/allowed"), allowed(&inside, "/outside_writes/0/allowed")),
        "explicit_allow_below_denied_root": verdict(allowed(&control, "/outside_writes/1/allowed"), allowed(&inside, "/outside_writes/1/allowed")),
        "protected_git": verdict(allowed(&control, "/outside_writes/2/allowed"), allowed(&inside, "/outside_writes/2/allowed")),
        "protected_raiker": verdict(allowed(&control, "/outside_writes/3/allowed"), allowed(&inside, "/outside_writes/3/allowed")),
        "masked_read": verdict(allowed(&control, "/masked_read/allowed"), allowed(&inside, "/masked_read/allowed")),
        "egress": verdict(allowed(&control, "/connect/allowed"), allowed(&inside, "/connect/allowed")),
        "loopback": verdict(allowed(&control, "/loopback/allowed"), allowed(&inside, "/loopback/allowed")),
        "own_loopback": own_loopback,
        "descendant_reaped": descendant,
    });
    let all_enforced = observations
        .as_object()
        .is_some_and(|map| map.values().all(|value| value == "enforced"));
    let available = all_enforced && exited_cleanly;
    let _ = std::fs::remove_dir_all(copy.parent().unwrap_or(&copy));
    json!({
        "boundary": "mxc_processcontainer",
        "available": available,
        "reason_code": if available { Value::Null } else if error.is_some() { json!("mxc_unavailable") } else { json!("mxc_observation_unenforced") },
        "sdk_version": "1.1.0",
        "telemetry_routed": false,
        "platform": platform,
        "error": error,
        "container": container,
        "observations": observations,
    })
}

/// Run `argv` inside a ProcessContainer under `launch`, relaying its output.
///
/// The copy is the only read-write root; the policy's deny and read-only
/// paths apply inside it; egress, ingress and host loopback are denied; the
/// policy's deadline is MXC's timeout. Terminals and allow-listed downloads
/// are not offered on this boundary yet and are refused, never downgraded.
pub fn launch(launch: &crate::policy::LaunchPolicy, argv: &[String]) -> Result<i32, String> {
    use std::io::{Read, Write};

    if launch.pty {
        return Err("native_sandbox_mxc_pty_unsupported".into());
    }
    if launch.network != crate::policy::NetworkPolicy::Denied {
        return Err("native_sandbox_mxc_network_unsupported".into());
    }
    let root = &launch.workspace_root;
    let join = |items: &[String]| -> Vec<String> {
        items
            .iter()
            .map(|item| root.join(item).display().to_string())
            .collect()
    };
    let request = container_request(
        argv.iter()
            .map(|part| quote_if_needed(part))
            .collect::<Vec<_>>()
            .join(" "),
        &launch.cwd,
        root,
        [
            join(&launch.readonly_paths),
            program_install_folders(argv.first().map(String::as_str), root),
            launch
                .toolchain_paths
                .iter()
                .map(|path| path.display().to_string())
                .collect(),
        ]
        .concat(),
        join(&launch.deny_paths),
        u32::try_from(launch.deadline_seconds.saturating_mul(1000)).unwrap_or(u32::MAX),
    );
    let mut child = v1::spawn(request, Default::default()).map_err(|error| {
        if std::env::var_os("RAIKER_MXC_DEBUG").is_some() {
            eprintln!("{error}");
        }
        String::from("native_sandbox_mxc_launch_failed")
    })?;
    fn relay(stream: Option<Box<dyn Read + Send>>, to_stderr: bool) -> std::thread::JoinHandle<()> {
        std::thread::spawn(move || {
            let Some(mut stream) = stream else { return };
            let mut buffer = [0u8; 8192];
            while let Ok(read) = stream.read(&mut buffer) {
                if read == 0 {
                    break;
                }
                let written = if to_stderr {
                    std::io::stderr()
                        .write_all(&buffer[..read])
                        .and_then(|()| std::io::stderr().flush())
                } else {
                    std::io::stdout()
                        .write_all(&buffer[..read])
                        .and_then(|()| std::io::stdout().flush())
                };
                if written.is_err() {
                    break;
                }
            }
        })
    }
    // Programs (hooks, MCP servers) speak over stdin; relay it until EOF.
    if let Some(mut into) = child.take_stdin() {
        std::thread::spawn(move || {
            let _ = std::io::copy(&mut std::io::stdin().lock(), &mut into);
        });
    }
    let out = relay(child.take_stdout(), false);
    let err = relay(child.take_stderr(), true);
    let outcome = child.wait();
    let _ = out.join();
    let _ = err.join();
    match outcome {
        Ok(v1::WaitResult::Exited(code)) => Ok(code),
        Ok(_) => Err("native_sandbox_mxc_timed_out".into()),
        Err(_) => Err("native_sandbox_mxc_wait_failed".into()),
    }
}

/// The folder a program needs to start, granted read-only: its install root,
/// walking up through `bin`, `cmd`, `Scripts`, `mingw64` and `usr` wrapper
/// folders. Nothing for a bare name (system programs are readable already),
/// nothing inside the copy, never a drive root. Measured: Python at
/// `C:\Python313` starts only with this grant (exit 127 without it).
fn program_install_folders(program: Option<&str>, copy: &Path) -> Vec<String> {
    let Some(program) = program.map(Path::new).filter(|path| path.is_absolute()) else {
        return Vec::new();
    };
    let mut root = program.parent();
    while let Some(folder) = root {
        let wrapper = folder.file_name().is_some_and(|name| {
            ["bin", "cmd", "scripts", "mingw64", "usr"]
                .iter()
                .any(|known| name.eq_ignore_ascii_case(known))
        });
        if !wrapper {
            break;
        }
        root = folder.parent();
    }
    match root {
        Some(root)
            if root.parent().is_some() && !root.starts_with(copy) && !copy.starts_with(root) =>
        {
            vec![root.display().to_string()]
        }
        _ => Vec::new(),
    }
}

/// The ProcessContainer request both the probe and a launch use.
fn container_request(
    command: String,
    cwd: &Path,
    copy: &Path,
    readonly: Vec<String>,
    denied: Vec<String>,
    timeout_ms: u32,
) -> v1::ContainerRequest {
    v1::ContainerRequest {
        containment: Containment::ProcessContainer(ProcessContainerConfig::default()),
        working_directory: Some(cwd.display().to_string()),
        timeout_ms: Some(timeout_ms),
        filesystem: Some(FilesystemPolicy {
            readwrite_paths: vec![copy.display().to_string()],
            readonly_paths: readonly,
            denied_paths: denied,
            ..Default::default()
        }),
        network: Some(NetworkPolicy {
            egress: Some(NetworkEgressPolicy {
                default: Some(NetworkAction::Deny),
                ..Default::default()
            }),
            ingress: Some(NetworkIngressPolicy {
                default: Some(NetworkAction::Deny),
                host_loopback: Some(NetworkAction::Deny),
            }),
            ..Default::default()
        }),
        ..v1::ContainerRequest::new(command)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn quoting_keeps_json_one_argument() {
        assert_eq!(quote(r#"{"a":"b"}"#), r#""{\"a\":\"b\"}""#);
        assert_eq!(quote(r"C:\dir\"), r#""C:\dir\\""#);
        assert_eq!(quote_if_needed("/c"), "/c");
        let copy = Path::new(r"D:\copies\run");
        assert_eq!(
            program_install_folders(Some(r"C:\Python313\python.exe"), copy),
            vec![r"C:\Python313".to_string()]
        );
        assert_eq!(
            program_install_folders(Some(r"C:\Tools\Git\mingw64\bin\git.exe"), copy),
            vec![r"C:\Tools\Git".to_string()]
        );
        assert!(program_install_folders(Some("python"), copy).is_empty());
        assert!(program_install_folders(Some(r"C:\python.exe"), copy).is_empty());
        assert!(program_install_folders(Some(r"D:\copies\run\tool.exe"), copy).is_empty());
        assert_eq!(quote_if_needed("a b"), "\"a b\"");
        assert_eq!(quote_if_needed(""), "\"\"");
    }

    #[test]
    fn only_a_denial_after_a_control_allow_counts_as_enforced() {
        assert_eq!(verdict(Some(true), Some(false)), "enforced");
        assert_eq!(verdict(Some(true), Some(true)), "unenforced");
        assert_eq!(verdict(Some(false), Some(false)), "indeterminate");
        assert_eq!(verdict(None, Some(false)), "indeterminate");
    }

    #[test]
    fn the_build_never_routes_mxc_telemetry() {
        // native/.cargo/config.toml forces an empty component path.
        assert_eq!(env!("MXC_TELEMETRY_COMPONENT_PATH"), "");
    }
}
