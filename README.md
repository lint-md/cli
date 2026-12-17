# @lint-md/cli

[English](./README.en-US.md) | 简体中文

[![build](https://github.com/lint-md/cli/actions/workflows/build.yml/badge.svg)](https://github.com/lint-md/cli/actions/workflows/build.yml)
[![docker](https://github.com/lint-md/cli/actions/workflows/docker.yml/badge.svg)](https://github.com/lint-md/cli/actions/workflows/docker.yml)

`@lint-md/cli` 是 [Lint Markdown](https://github.com/lint-md/lint-md) 的命令行工具，用于检查和修复中文 Markdown 文档中的格式问题。

## 项目定位

- 面向对象：中文技术文档、博客、知识库等 Markdown 内容。
- 核心能力：批量扫描、规则校验、自动修复（`--fix`）、CI 失败拦截。
- 运行方式：本包提供 CLI；规则引擎由 `@lint-md/core` 提供。

## 上下游关系

- **上游（依赖）**：[`@lint-md/core`](https://github.com/lint-md/lint-md/tree/master/packages/core)（规则定义与 lint/fix 能力）。
- **当前仓库职责**：参数解析、文件收集、并行执行、结果汇总与退出码控制。
- **下游（使用方）**：文档仓库、写作流水线、CI/CD（如 GitHub Actions）中调用 `lint-md`。

## 安装

需要 Node.js 22 或更高版本。

```bash
npm i -D @lint-md/cli
```

或全局安装：

```bash
npm i -g @lint-md/cli
```

## 快速开始

```bash
# 检查单个文件
lint-md README.md

# 检查目录内所有 Markdown 文件
lint-md "docs/**/*.md"

# 自动修复
lint-md "docs/**/*.md" --fix
```

## Docker 使用

先构建镜像：

```bash
docker build -t lint-md .
```

只读检查场景：

```bash
docker run --rm \
  -v "$PWD:/work:ro" \
  -w /work \
  lint-md "docs/**/*.md"
```

对挂载目录执行 `--fix` 时，建议显式传入当前用户，避免把宿主文件写成容器内用户的属主：

```bash
docker run --rm \
  -u "$(id -u):$(id -g)" \
  -v "$PWD:/work" \
  -w /work \
  lint-md "docs/**/*.md" --fix
```

镜像默认使用非 root 用户运行；如果挂载目录权限较严格，`--user` 是最稳妥的用法。

## 常用参数

- `-c, --config <configure-file>`：指定配置文件（默认 `./.lintmdrc`）
- `-f, --fix`：自动修复可修复问题
- `-t, --threads <thread-count>`：设置并发线程数；传入正整数或 `auto`。省略此选项时默认使用 `auto`
- `-s, --suppress-warnings`：忽略 warning 对退出码的影响（便于 CI 渐进接入）
- `-i, --stdin`：从标准输入读取 Markdown 内容
- `--max-file-size <size>`：跳过超过指定大小的 Markdown 文件（如 `5mb`、`500kb`、`1gb`），并向 stderr 输出警告
- `-d, --dev`：开发调试模式
- `-v, --version`：查看版本

`--stdin` 始终按 Markdown 解析。请勿通过 `--stdin --fix` 修复 MDX 内容；MDX 自动修复目前仅支持文件路径模式。

`--fix` 支持 `.mdx` 文件。CLI 对 `.mdx` 调用 Core 的 `fixMdx()`，对普通 Markdown 调用 `fixMarkdown()`。CLI 使用 MDX Parser 区分 Markdown 正文与 MDX 代码区域。内置规则在已支持的场景下保留 ESM、JSX 属性和 JavaScript 表达式；第三方规则的修复安全性取决于规则自身实现。如需排除 MDX，请在配置中设置 `"extensions": [".md", ".markdown"]`。

未指定 `--threads` 时，程序等同于使用 `--threads auto`。`auto` 根据过滤后最大文件的大小设置 worker 上限：

例如：`lint-md a.md` 使用默认 `auto`。`lint-md a.md --threads=4` 使用 4 个线程。`lint-md a.md --threads=auto` 显式使用 `auto`。
短选项也接受 `lint-md -t 4 a.md` 和 `lint-md -t auto a.md`。不要将文件路径紧跟在 `-t` 后面。

| 过滤后最大文件大小 | worker 上限 |
| --- | ---: |
| 小于 `1 MiB` | 4 |
| 大于或等于 `1 MiB`，且小于 `5 MiB` | 2 |
| 大于或等于 `5 MiB` | 1 |

在 `auto` 模式下，实际 worker 数不会超过 CPU 并行度、文件数量和上述文件大小上限。显式传入 `--threads N` 会覆盖自动限制，但仍不会超过文件数量。

复杂 Markdown 或低内存 CI 环境建议使用 `--threads 1` 或 `--threads 2`。
显式提高并发可能增加峰值内存。

## 配置示例（`.lintmdrc`）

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

`excludeFiles` 是完整替换列表。它不会与默认值合并。
如需保留默认排除项，请在列表中写出 `**/node_modules/**` 和 `**/.git/**`。
设置为空数组 `[]` 会取消所有默认排除项。

### 配置项说明

| 字段           | 类型       | 默认值                                 | 说明                                |
| -------------- | ---------- | -------------------------------------- | ----------------------------------- |
| `excludeFiles` | `string[]` | `["**/node_modules/**", "**/.git/**"]` | 排除的文件 glob 模式                |
| `extensions`   | `string[]` | `[".md", ".markdown", ".mdx"]`         | 要 lint 的文件扩展名                |
| `rules`        | `object`   | `{}`                                   | 规则配置，详见 `@lint-md/core` 文档 |

### Core 2.3 新规则

以下规则默认关闭。请在项目根目录的 `./.lintmdrc` 中启用它们。

```json
{
  "rules": {
    "require-trailing-spaces": 2,
    "space-around-link": 2,
    "no-multiple-blank-lines": 2
  }
}
```

CLI 默认读取 `./.lintmdrc`。
也可以使用 `lint-md --config <文件路径>` 指定配置文件。

直接使用 Core API 时，请在 `fixMarkdown()` 的 `rules` 中配置规则。

```ts
import { fixMarkdown, RULE_SEVERITY } from "@lint-md/core";

const markdown = "第一行\n第二行";
const result = fixMarkdown(markdown, {
  rules: {
    "require-trailing-spaces": RULE_SEVERITY.ERROR,
    "space-around-link": RULE_SEVERITY.ERROR,
    "no-multiple-blank-lines": RULE_SEVERITY.ERROR,
  },
});

console.log(result.fixedResult.result);
```

`RULE_SEVERITY.ERROR` 等同于规则级别 `2`。
`fixMarkdown()` 始终执行自动修复。
只检查时，请使用 `lintMarkdown(markdown, { rules })`。

`space-around-link` 处理普通链接、自动链接和引用链接。
它不处理独立图片。
全角标点、其他 Unicode 标点、已有空白和块边界不需要空格。
连续链接之间只添加一个空格。

`no-multiple-blank-lines` 将连续空白行修复为一个空白行。
它删除文档开头的空白行。
它保留文档末尾的一个换行。
空格和 Tab 组成的行也算空白行。
代码块内部内容不受影响。

### Core 2.7 新规则

以下规则默认关闭。请在 `.lintmdrc` 中启用它们。

```json
{
  "rules": {
    "space-around-inline-code": 2,
    "no-space-around-full-width-punctuation": 2
  }
}
```

`space-around-inline-code` 在行内代码与正文之间添加空格。
`no-space-around-full-width-punctuation` 删除全角标点两侧的空格。
例如，以下文本会修复为第二行：

```text
使用`foo`函数。你好 ， 世界 。
使用 `foo` 函数。你好，世界。
```

## 退出码约定

- `0`：无错误（或仅 warning 且启用了 `--suppress-warnings`）
- `1`：存在错误，或存在 warning 且未启用 `--suppress-warnings`
