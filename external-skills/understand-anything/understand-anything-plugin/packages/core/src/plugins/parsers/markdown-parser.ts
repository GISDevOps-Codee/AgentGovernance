import type { AnalyzerPlugin, StructuralAnalysis, ReferenceResolution, SectionInfo } from "../../types.js";

/**
 * Parses Markdown files to extract heading sections and local file/image references.
 * Supports ATX-style headings (# through ######) with line range computation.
 * Does not extract code blocks, front matter fields, or external URL references.
 */
export class MarkdownParser implements AnalyzerPlugin {
  name = "markdown-parser";
  languages = ["markdown"];

  analyzeFile(_filePath: string, content: string): StructuralAnalysis {
    const sections = this.extractSections(content);
    return {
      functions: [],
      classes: [],
      imports: [],
      exports: [],
      sections,
    };
  }

  extractReferences(filePath: string, content: string): ReferenceResolution[] {
    const refs: ReferenceResolution[] = [];
    let cursor = 0;
    let line = 1;
    let counted = 0;
    while (cursor < content.length) {
      const start = content.indexOf("[", cursor);
      if (start < 0) break;
      const labelEnd = content.indexOf("]", start + 1);
      if (labelEnd < 0) break;
      cursor = labelEnd + 1;
      if (content[cursor] !== "(") continue;
      const end = content.indexOf(")", cursor + 1);
      if (end < 0) break;
      const target = content.slice(cursor + 1, end);
      cursor = end + 1;
      if (!target || target.startsWith("http")) continue;
      while (counted < start) {
        if (content[counted++] === "\n") line++;
      }
      refs.push({
        source: filePath,
        target,
        referenceType: content[start - 1] === "!" ? "image" : "file",
        line,
      });
    }
    return refs;
  }

  private extractSections(content: string): SectionInfo[] {
    const sections: SectionInfo[] = [];
    const lines = content.split("\n");
    let inFence = false;
    let fenceMarker: string | null = null;
    for (let i = 0; i < lines.length; i++) {
      // Toggle fenced-code-block state. Headings inside ``` or ~~~ blocks are
      // shell-style comments, not document headings, and must be ignored.
      const fenceMatch = lines[i].match(/^(```+|~~~+)/);
      if (fenceMatch) {
        if (!inFence) {
          inFence = true;
          fenceMarker = fenceMatch[1][0];
        } else if (fenceMarker && lines[i].startsWith(fenceMarker)) {
          inFence = false;
          fenceMarker = null;
        }
        continue;
      }
      if (inFence) continue;

      const match = lines[i].match(/^(#{1,6})\s+(.+)/);
      if (match) {
        sections.push({
          name: match[2].trim(),
          level: match[1].length,
          lineRange: [i + 1, i + 1],
        });
      }
    }
    // Fix lineRange end for each section (extends to next heading or EOF)
    for (let i = 0; i < sections.length; i++) {
      const next = sections[i + 1];
      sections[i].lineRange[1] = next ? next.lineRange[0] - 1 : lines.length;
    }
    return sections;
  }
}
