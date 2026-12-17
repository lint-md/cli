import { spawnSync } from "child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import * as path from "path";

const TSX = path.resolve(__dirname, "../node_modules/tsx/dist/cli.mjs");
const CLI = path.resolve(__dirname, "../src/lint-md.ts");
const INPUT = "使用`foo`函数。你好 ， 世界 。\n";
const FIXED = "使用 `foo` 函数。你好，世界。\n";
const RULES = {
  "space-around-inline-code": 2,
  "no-space-around-full-width-punctuation": 2,
};

describe("core 2.7 rules through the CLI", () => {
  let tmpDir: string;
  let configPath: string;

  const run = (args: string[], input?: string) =>
    spawnSync(process.execPath, [TSX, CLI, ...args], {
      encoding: "utf8",
      input,
    });

  beforeEach(() => {
    tmpDir = mkdtempSync(path.join(tmpdir(), "lint-md-core-2-7-"));
    configPath = path.join(tmpDir, ".lintmdrc");
    writeFileSync(configPath, JSON.stringify({ rules: RULES }), "utf8");
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  test("keeps both rules disabled by default", () => {
    const defaultConfig = path.join(tmpDir, "default.lintmdrc");
    writeFileSync(defaultConfig, JSON.stringify({ rules: {} }), "utf8");

    const result = run(["--stdin", "--fix", "--config", defaultConfig], INPUT);

    expect(result.status).toBe(0);
    expect(result.stdout).toBe(INPUT);
  });

  test("reports both rules when enabled", () => {
    const result = run(["--stdin", "--config", configPath], INPUT);

    expect(result.status).toBe(1);
    expect(result.stdout).toContain("space-around-inline-code");
    expect(result.stdout).toContain("no-space-around-full-width-punctuation");
  });

  test("fixes stdin with clean stdout and reaches a stable result", () => {
    const first = run(["--stdin", "--fix", "--config", configPath], INPUT);
    const second = run(["--stdin", "--fix", "--config", configPath], FIXED);

    expect(first.status).toBe(0);
    expect(first.stdout).toBe(FIXED);
    expect(second.status).toBe(0);
    expect(second.stdout).toBe(FIXED);
  });

  test("fixes Markdown and MDX files in two workers without changing MDX code", () => {
    const markdownA = path.join(tmpDir, "a.md");
    const markdownB = path.join(tmpDir, "b.md");
    const mdxPath = path.join(tmpDir, "c.mdx");
    const mdx = [
      'export const title = "使用`foo`函数。你好 ， 世界 。";',
      "",
      '<Widget label="使用`foo`函数。你好 ， 世界 。" />',
      "",
      '{"使用`foo`函数。你好 ， 世界 。"}',
      "",
      INPUT.trimEnd(),
      "",
    ].join("\n");
    writeFileSync(markdownA, INPUT, "utf8");
    writeFileSync(markdownB, INPUT, "utf8");
    writeFileSync(mdxPath, mdx, "utf8");

    const args = [
      path.join(tmpDir, "*.{md,mdx}"),
      "--fix",
      "--threads",
      "2",
      "--config",
      configPath,
    ];
    const first = run(args);
    const fixedMdx = mdx.replace(
      `\n${INPUT.trimEnd()}\n`,
      `\n${FIXED.trimEnd()}\n`
    );

    expect(first.status).toBe(0);
    expect(readFileSync(markdownA, "utf8")).toBe(FIXED);
    expect(readFileSync(markdownB, "utf8")).toBe(FIXED);
    expect(readFileSync(mdxPath, "utf8")).toBe(fixedMdx);

    const second = run(args);
    expect(second.status).toBe(0);
    expect(readFileSync(mdxPath, "utf8")).toBe(fixedMdx);
  });
});
