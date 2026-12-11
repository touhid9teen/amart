import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputRoot = path.join(root, ".test-build");
const helpers = ["cart-utils", "admin-proxy-url", "admin-session"];

try {
  mkdirSync(path.join(outputRoot, "lib"), { recursive: true });
  for (const name of helpers) {
    const source = readFileSync(path.join(root, "lib", `${name}.ts`), "utf8");
    const { outputText, diagnostics } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        strict: true,
      },
      reportDiagnostics: true,
    });
    const errors = diagnostics?.filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error) || [];
    if (errors.length) {
      throw new Error(ts.formatDiagnosticsWithColorAndContext(errors, {
        getCurrentDirectory: () => root,
        getCanonicalFileName: (fileName) => fileName,
        getNewLine: () => "\n",
      }));
    }
    writeFileSync(path.join(outputRoot, "lib", `${name}.mjs`), outputText);
  }

  const tests = [
    "tests/admin-proxy-url.test.mjs",
    "tests/admin-session.test.mjs",
    "tests/cart-utils.test.mjs",
  ].map((file) => path.join(root, file));
  execFileSync(process.execPath, ["--test", ...tests], { cwd: root, stdio: "inherit" });
} finally {
  rmSync(outputRoot, { recursive: true, force: true });
}
