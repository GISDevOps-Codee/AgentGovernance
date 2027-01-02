import { expect, it } from "vitest";
import { extractJson, fencedText, jsonCandidate } from "./response-text.js";
import { extractTokens } from "../figma/parse/tokens.js";
import { MakefileParser } from "../plugins/parsers/makefile-parser.js";
import { MarkdownParser } from "../plugins/parsers/markdown-parser.js";

it("prefers the first complete fence and preserves empty blocks", () => {
  expect(extractJson("prefix ```json\n {} \n``` suffix ```[]```")).toBe("{}");
  expect(extractJson("```  ``` {}")).toBe("");
  expect(fencedText("```json\n{}")).toBeUndefined();
  expect(extractJson("  plain  ")).toBe("plain");
});

it("keeps nested JSON and lets the caller validate the full candidate", () => {
  expect(extractJson('prefix {"a":{}} end')).toBe('{"a":{}}');
  expect(jsonCandidate("before [[1]] after", "[")).toBe("[[1]]");
  expect(jsonCandidate("}{", "{")).toBeUndefined();
  expect(jsonCandidate("[".repeat(50000), "[")).toBeUndefined();
});

it("keeps local reference kinds and line numbers after skipped input", () => {
  const parser = new MarkdownParser();
  const input = "[empty]() [remote](https://example.org)\n![icon](a.svg)\n[x](b.md)";
  expect(parser.extractReferences("a.md", input)).toEqual([
    { source: "a.md", target: "a.svg", referenceType: "image", line: 2 },
    { source: "a.md", target: "b.md", referenceType: "file", line: 3 },
  ]);
  expect(parser.extractReferences("a.md", "[".repeat(50000))).toEqual([]);
});

it("keeps multi-target rules and skips assignments and incomplete lines", () => {
  const input = "URL = https://example.org\nbuild   test: dep\nclean:\nx" + " ".repeat(50000);
  const result = new MakefileParser().analyzeFile("Makefile", input);
  expect(result.steps?.map(step => step.name)).toEqual(["build", "clean"]);
});

it("keeps stable Figma token IDs across separator runs", () => {
  const doc = { name: "doc", document: { name: "root", id: "0", type: "DOCUMENT" } };
  const styles = [{ key: "a", name: "--Sky / Blue--", style_type: "FILL" }];
  expect(extractTokens(doc, { meta: { styles } }, [], "file").nodes[0].id.split(":")).toEqual(["token", "color", "sky-blue"]);
});
