import { execFileSync, spawn, spawnSync } from "child_process";
import * as path from "path";
import * as fs from "fs";
import { lintMarkdown } from "@lint-md/core";

const TSX = path.resolve(__dirname, "../node_modules/tsx/dist/cli.mjs");
const CLI = path.resolve(__dirname, "../src/lint-md.ts");
const EXAMPLE = path.resolve(__dirname, "../examples/space-around.md");

describe("--stdin --fix output", () => {
  test("stdout only contains fixed markdown, no timing info", () => {
    const input = fs.readFileSync(EXAMPLE, "utf8");

    const stdout = execFileSync(
      process.execPath,
      [TSX, CLI, "--stdin", "--fix"],
      {
        input,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      }
    );

    expect(stdout).not.toContain("Done in");
    expect(stdout).not.toContain("⌛️");
    expect(stdout.length).toBeGreaterThan(0);
  });

  test("fixed output passes lint with zero errors", () => {
    const input = fs.readFileSync(EXAMPLE, "utf8");

    const stdout = execFileSync(
      process.execPath,
      [TSX, CLI, "--stdin", "--fix"],
      {
        input,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      }
    );

    const result = lintMarkdown(stdout, { rules: {} });
    expect(result.lintResult).toHaveLength(0);
  });

  test("clean markdown → stdout equals input, no report/timing", () => {
    const clean = "# Hello\n\nThis is clean.\n";

    const stdout = execFileSync(
      process.execPath,
      [TSX, CLI, "--stdin", "--fix"],
      {
        input: clean,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      }
    );

    expect(stdout).toBe(clean);
    expect(stdout).not.toContain("Done in");
    expect(stdout).not.toContain("⌛️");
  });

  test("whitespace-only stdin in fix mode is passed through unchanged", () => {
    const input = "   \n\n";

    const stdout = execFileSync(
      process.execPath,
      [TSX, CLI, "--stdin", "--fix"],
      {
        input,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      }
    );

    expect(stdout).toBe(input);
  });

  test("--stdin --fix --dev keeps stdout pipe-safe and writes dev info to stderr", () => {
    const clean = "# Hello\n\nThis is clean.\n";

    const result = spawnSync(
      process.execPath,
      [TSX, CLI, "--stdin", "--fix", "--dev"],
      {
        input: clean,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      }
    );

    expect(result.status).toBe(0);
    expect(result.stdout).toBe(clean);
    expect(result.stdout).not.toContain("dev -- version:");
    expect(result.stderr).toContain("dev -- version:");
  });

  test("reads chunked async stdin across UTF-8 multibyte boundaries", async () => {
    const child = spawn(process.execPath, [TSX, CLI, "--stdin", "--fix"], {
      stdio: ["pipe", "pipe", "pipe"],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => stdoutChunks.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => stderrChunks.push(chunk));

    const payload = Buffer.from("中文English测试\n", "utf8");
    // Split in the middle of the first 3-byte UTF-8 character ("中")
    child.stdin.write(payload.subarray(0, 2));
    await new Promise((resolve) => setTimeout(resolve, 20));
    child.stdin.write(payload.subarray(2, 10));
    await new Promise((resolve) => setTimeout(resolve, 20));
    child.stdin.end(payload.subarray(10));

    const exitCode = await new Promise<number | null>((resolve, reject) => {
      child.on("error", reject);
      child.on("close", resolve);
    });

    expect(exitCode).toBe(0);
    expect(Buffer.concat(stderrChunks).toString("utf8")).toBe("");
    expect(Buffer.concat(stdoutChunks).toString("utf8")).toBe(
      "中文 English 测试\n"
    );
  });
});
