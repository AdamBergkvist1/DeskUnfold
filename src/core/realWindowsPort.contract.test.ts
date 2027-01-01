/// <reference types="node" />
// Runs the shared port contract against the real Rust port, on real temporary
// folders and real `.lnk` files. Windows only: elsewhere it is skipped and the
// fake port's run of the same suite is what counts.
//
// The Rust port is reached through `port-bridge`, a tiny command-line program
// in the port crate that prints each port result as JSON. The fixture uses
// tools Windows itself ships (attrib, icacls, the WScript.Shell shortcut API),
// so the real port is never checked against files it made itself.
import { execFile, execFileSync } from "node:child_process";
import { mkdtemp, mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, it, vi } from "vitest";
import type { FileAttributes, WindowsPort } from "./windowsPort";
import { describeWindowsPortContract } from "./windowsPort.contract";

const run = promisify(execFile);
// The Everyone group by its SID, which unlike the name works in any Windows language.
const EVERYONE = "*S-1-1-0";

if (process.platform === "win32") {
  // Starting PowerShell to make a shortcut can take seconds on a CI runner.
  vi.setConfig({ testTimeout: 60_000 });
  const bridge = buildBridge();

  describeWindowsPortContract("real (Rust)", async () => {
    // realpath expands 8.3 short names such as RUNNER~1, which Windows would
    // otherwise expand inside shortcut targets and make paths differ.
    const root = await realpath(await mkdtemp(join(tmpdir(), "deskunfold-port-")));
    const at = (relativePath: string) => `${root}\\${relativePath}`;
    const denied: string[] = [];

    const setAttributes = async (path: string, attributes: Partial<FileAttributes> = {}) => {
      const flags: string[] = [];
      if (attributes.hidden) flags.push("+h");
      if (attributes.system) flags.push("+s");
      if (flags.length > 0) await run("attrib", [...flags, path]);
    };

    return {
      port: bridgePort(bridge),
      fixture: {
        root,
        async makeFolder(path, attributes) {
          await mkdir(at(path), { recursive: true });
          await setAttributes(at(path), attributes);
        },
        async makeFile(path, attributes) {
          await mkdir(dirname(at(path)), { recursive: true });
          await writeFile(at(path), "");
          await setAttributes(at(path), attributes);
        },
        async makeShortcut(path, target) {
          await mkdir(dirname(at(path)), { recursive: true });
          await run(
            "powershell.exe",
            [
              "-NoProfile",
              "-NonInteractive",
              "-Command",
              "$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:LNK_PATH); $s.TargetPath = $env:LNK_TARGET; $s.Save()",
            ],
            { env: { ...process.env, LNK_PATH: at(path), LNK_TARGET: target } },
          );
        },
        async remove(path) {
          await rm(at(path), { recursive: true, force: true });
        },
        async denyAccess(path) {
          await run("icacls", [at(path), "/deny", `${EVERYONE}:(RD)`]);
          denied.push(at(path));
        },
      },
      async cleanup() {
        // Undo every deny first, or the temporary folder cannot be removed.
        try {
          for (const path of denied) await run("icacls", [path, "/remove:d", EVERYONE]);
        } finally {
          await rm(root, { recursive: true, force: true });
        }
      },
    };
  });
} else {
  describe.skip("Windows port contract: real (Rust)", () => {
    it("runs only on Windows", () => {});
  });
}

/**
 * Builds the bridge once per test run; cargo makes this quick when nothing
 * changed (CI builds it in an earlier step). Assumes cargo's default target folder.
 */
function buildBridge(): string {
  const shell = fileURLToPath(new URL("../../src-tauri/", import.meta.url));
  const manifest = join(shell, "Cargo.toml");
  execFileSync(
    "cargo",
    ["build", "--quiet", "--manifest-path", manifest, "-p", "deskunfold-port", "--bin", "port-bridge"],
    { stdio: "inherit" },
  );
  return join(shell, "target", "debug", "port-bridge.exe");
}

function bridgePort(bridge: string): WindowsPort {
  const call = async (operation: string, path: string) => {
    const { stdout } = await run(bridge, [operation, path], { encoding: "utf8" });
    return JSON.parse(stdout);
  };
  return {
    listFolder: (path) => call("list-folder", path),
    resolveShortcut: (path) => call("resolve-shortcut", path),
  };
}
