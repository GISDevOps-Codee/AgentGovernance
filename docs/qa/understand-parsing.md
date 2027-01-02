# Understand Anything parsing QA

The core analyzers now share delimiter scans for fenced responses and JSON candidates. Markdown references use a forward cursor. Figma identifiers and Makefile rules retain their original formats. No account, live model, network service or migration is needed.

## Setup

Use Node 24 with the workspace dependencies installed. From the plugin's packages/core directory run `pnpm exec tsc --noEmit` and `pnpm exec vitest run`. The focused suite is src/analyzer/response-text.test.ts. Use disposable inputs and reset by restarting the test process.

## Acceptance criteria

- AC-01 Given fenced, raw or incomplete model output, when extracting a candidate, then preserve fence precedence, outer delimiters and caller fallbacks.
- AC-02 Given local links, style names or build rules, when parsing, then preserve identifiers, line numbers and exclusions.

| ID | Criterion | Priority | Preconditions and data | Numbered actions | Expected observable results | Status | Evidence or defect |
|---|---|---|---|---|---|---|---|
| QA-01 | AC-01 | P1 | Two fences and an empty fence | 1. Run fence test 2. Inspect returned text | First complete block wins, including empty content | Passed | Focused suite |
| QA-02 | AC-01 | P1 | Nested and incomplete objects and arrays | 1. Run candidate test 2. Check missing delimiter case | Nested text retained, incomplete array yields no candidate | Passed | Focused suite |
| QA-03 | AC-02 | P1 | Local image and file after skipped links | 1. Run reference test 2. Compare kinds and lines | Image on 2, file on 3, no remote or empty entry | Passed | Focused suite |
| QA-04 | AC-02 | P1 | Multi-target rule, assignment and unfinished line | 1. Run Makefile test 2. Inspect names | Only build and clean remain | Passed | Focused suite |
| QA-05 | AC-02 | P2 | Style with mixed separators | 1. Run Figma test 2. Inspect identifier parts | Color slug is sky-blue | Passed | Focused suite |

Record the tested revision and redacted failure output. Revert the batch if parser results differ unexpectedly. After merge, verify each corresponding CodeQL result on main. Passing local tests alone cannot confirm alert closure.
