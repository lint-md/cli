import { readFile } from "fs/promises";
import { extname } from "path";
import { fixMarkdown, lintMarkdown } from "@lint-md/core";
import type { LintMdResult } from "@lint-md/core";
import type { LintWorkerOptions } from "../types";
import { toBatchLintItem } from "./to-batch-lint-item";

const lintWorker = async (options: LintWorkerOptions) => {
  const { filePath, rules, isFixMode } = options;
  const isMdx = extname(filePath).toLowerCase() === ".mdx";

  const content = await readFile(filePath, "utf8");
  let result: LintMdResult;
  if (isMdx) {
    const { fixMdx, lintMdx } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy load MDX entry only when linting .mdx files
      require("@lint-md/core/mdx") as typeof import("@lint-md/core/mdx");
    result = isFixMode
      ? fixMdx(content, { rules: rules ?? {} })
      : lintMdx(content, { rules: rules ?? {} });
  } else {
    result = isFixMode
      ? fixMarkdown(content, { rules })
      : lintMarkdown(content, { rules: rules ?? {} });
  }

  // Core returns fixedResult even when no rule changed the text. Compare with
  // the content we already read so the main thread writes only real changes.
  const changed =
    isFixMode &&
    result.fixedResult != null &&
    result.fixedResult.result !== content;

  return toBatchLintItem(filePath, result, changed);
};

export default lintWorker;
