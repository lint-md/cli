# @lint-md/cli

English | [简体中文](./README.md)

[![build](https://github.com/lint-md/cli/actions/workflows/build.yml/badge.svg)](https://github.com/lint-md/cli/actions/workflows/build.yml)
[![docker](https://github.com/lint-md/cli/actions/workflows/docker.yml/badge.svg)](https://github.com/lint-md/cli/actions/workflows/docker.yml)

`@lint-md/cli` is the command-line interface for [Lint Markdown](https://github.com/lint-md/lint-md). It checks and fixes formatting issues in Chinese Markdown documents.

## Project Scope

- Target users: Chinese technical documentation, blogs, knowledge bases, and other Markdown content.
- Core capabilities: batch scanning, rule validation, automatic fixes with `--fix`, and CI failure gates.
- Runtime model: this package provides the CLI, while the rule engine is provided by `@lint-md/core`.

## Upstream And Downstream

- **Upstream dependency**: [`@lint-md/core`](https://github.com/lint-md/lint-md/tree/master/packages/core), which provides rule definitions and lint/fix capabilities.
- **This repository**: handles argument parsing, file collection, parallel execution, result summaries, and exit code control.
- **Downstream users**: documentation repositories, writing pipelines, and CI/CD workflows such as GitHub Actions that invoke `lint-md`.

## Installation

Requires Node.js 22 or newer.

```bash
npm i -D @lint-md/cli
```

Or install it globally:

```bash
npm i -g @lint-md/cli
```

## Quick Start

```bash
# Check a single file
lint-md README.md

# Check all Markdown files in a directory
lint-md "docs/**/*.md"

# Apply automatic fixes
lint-md "docs/**/*.md" --fix
```

## Docker Usage

Build the image first:

```bash
docker build -t lint-md .
```

Run a read-only check:

```bash
docker run --rm \
  -v "$PWD:/work:ro" \
  -w /work \
  lint-md "docs/**/*.md"
```

When running `--fix` against a mounted directory, pass the current user explicitly to avoid writing host files as the container user:

```bash
docker run --rm \
  -u "$(id -u):$(id -g)" \
  -v "$PWD:/work" \
  -w /work \
  lint-md "docs/**/*.md" --fix
```

The image runs as a non-root user by default. If the mounted directory has strict permissions, `--user` is the most reliable option.

## Common Options

- `-c, --config <configure-file>`: use a configuration file, defaults to `./.lintmdrc`
- `-f, --fix`: automatically fix fixable issues
- `-t, --threads <thread-count>`: set a positive worker count or `auto`; omitting this option uses `auto`
- `-s, --suppress-warnings`: ignore warnings when deciding the exit code, which helps with gradual CI adoption
- `-i, --stdin`: read Markdown content from standard input
- `--max-file-size <size>`: skip Markdown files larger than `<size>` (e.g. `5mb`, `500kb`, `1gb`), with a warning to stderr
- `-d, --dev`: enable development debug mode
- `-v, --version`: print the current version

`--stdin` always parses input as Markdown. Do not use `--stdin --fix` on MDX content. MDX autofix currently supports file-path mode only.

`--fix` supports `.mdx` files. The CLI calls Core `fixMdx()` for `.mdx` and `fixMarkdown()` for Markdown. The CLI uses the MDX Parser to separate Markdown body text from MDX code regions. Built-in rules preserve ESM, JSX attributes, and JavaScript expressions in supported cases. The fix safety of third-party rules depends on the rule implementation. To exclude MDX, set `"extensions": [".md", ".markdown"]`.

Use `--threads 1` or `--threads 2` for complex Markdown or memory-limited CI environments.
For example, `lint-md a.md` uses `auto`. Use `lint-md a.md --threads=4` to set four workers.
Use `lint-md a.md --threads=auto` to select `auto` explicitly.
The short option also accepts `lint-md -t 4 a.md` and `lint-md -t auto a.md`.
Do not put a file path immediately after `-t`.
Higher explicit concurrency can increase peak memory.

## Configuration Example (`.lintmdrc`)

```json
{
  "excludeFiles": [
    "**/node_modules/**",
    "**/.git/**",
    "**/dist/**"
  ],
  "extensions": [".md", ".markdown", ".mdx"],
  "rules": {
    "no-empty-code": true
  }
}
```

`excludeFiles` replaces the full default list. It does not merge with the defaults.
Include `**/node_modules/**` and `**/.git/**` to keep the default exclusions.
An empty array `[]` removes all default exclusions.

### Configuration Fields

| Field          | Type       | Default                                | Description                                                           |
| -------------- | ---------- | -------------------------------------- | --------------------------------------------------------------------- |
| `excludeFiles` | `string[]` | `["**/node_modules/**", "**/.git/**"]` | File glob patterns to exclude                                         |
| `extensions`   | `string[]` | `[".md", ".markdown", ".mdx"]`         | File extensions to lint                                               |
| `rules`        | `object`   | `{}`                                   | Rule configuration. See the `@lint-md/core` documentation for details |

### Core 2.3 Rules

The following rules are disabled by default.
Enable them in `./.lintmdrc` at the project root.

```json
{
  "rules": {
    "require-trailing-spaces": 2,
    "space-around-link": 2,
    "no-multiple-blank-lines": 2
  }
}
```

The CLI reads `./.lintmdrc` by default.
Use `lint-md --config <file-path>` to select another file.

For direct Core API use, configure rules in `fixMarkdown()`.

```ts
import { fixMarkdown, RULE_SEVERITY } from "@lint-md/core";

const markdown = "First line\nSecond line";
const result = fixMarkdown(markdown, {
  rules: {
    "require-trailing-spaces": RULE_SEVERITY.ERROR,
    "space-around-link": RULE_SEVERITY.ERROR,
    "no-multiple-blank-lines": RULE_SEVERITY.ERROR,
  },
});

console.log(result.fixedResult.result);
```

`RULE_SEVERITY.ERROR` equals rule level `2`.
`fixMarkdown()` always applies fixes.
Use `lintMarkdown(markdown, { rules })` for lint-only checks.

`space-around-link` handles normal, automatic, and reference links.
It does not handle standalone images.
Full-width punctuation needs no added spaces.
Other Unicode punctuation needs no added spaces.
Existing whitespace needs no added spaces.
Block boundaries need no added spaces.
Adjacent links receive only one space.

`no-multiple-blank-lines` reduces consecutive blank lines to one blank line.
It removes blank lines at the document start.
It keeps one final newline at the document end.
Lines that contain only spaces or tabs are blank lines.
Content inside code blocks remains unchanged.

### Core 2.7 Rules

These rules are disabled by default. Enable them in `.lintmdrc`.

```json
{
  "rules": {
    "space-around-inline-code": 2,
    "no-space-around-full-width-punctuation": 2
  }
}
```

`space-around-inline-code` adds spaces between inline code and body text.
`no-space-around-full-width-punctuation` removes spaces beside full-width punctuation.

```text
使用`foo`函数。你好 ， 世界 。
使用 `foo` 函数。你好，世界。
```

## Exit Codes

- `0`: no errors were found, or only warnings were found while `--suppress-warnings` is enabled
- `1`: errors were found, or warnings were found while `--suppress-warnings` is not enabled
