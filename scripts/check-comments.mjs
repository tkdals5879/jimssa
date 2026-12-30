import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";

const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { encoding: "utf8" })
  .split("\n")
  .filter((file) => file && existsSync(file));

const found = [];

function lineOf(text, index) {
  return text.slice(0, index).split("\n").length;
}

function checkScript(file, text) {
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const seen = new Set();
  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.JsxText) return;
    const ranges = [
      ...(ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []),
      ...(ts.getTrailingCommentRanges(text, node.getEnd()) ?? []),
    ];
    const parentIsJsx =
      node.parent && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent));
    if (!parentIsJsx) {
      for (const range of ranges) {
        if (!seen.has(range.pos)) {
          seen.add(range.pos);
          found.push(`${file}:${lineOf(text, range.pos)}`);
        }
      }
    }
    node.getChildren(source).forEach(visit);
  };
  visit(source);
}

function checkPattern(file, text, pattern) {
  for (const match of text.matchAll(pattern)) {
    found.push(`${file}:${lineOf(text, match.index)}`);
  }
}

for (const file of files) {
  const text = readFileSync(file, "utf8");
  if (/\.(ts|tsx|mts|mjs|js|jsx)$/.test(file)) checkScript(file, text);
  if (/\.css$/.test(file)) checkPattern(file, text, /\/\*/g);
  if (/\.sql$/.test(file)) checkPattern(file, text, /--|\/\*/g);
  if (/\.(ya?ml|toml)$/.test(file)) checkPattern(file, text, /^\s*#/gm);
}

if (found.length > 0) {
  console.error(`주석이 남아 있어요:\n${found.join("\n")}`);
  process.exit(1);
}
