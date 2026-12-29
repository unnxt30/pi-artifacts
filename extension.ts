import { spawn } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { buildFile, formatReport, outputNameFor } from "./build.mjs";

type ArtifactParams = { source: string; output?: string; open?: boolean };

const SKILL_PATH = join(dirname(fileURLToPath(import.meta.url)), "skills", "artifacts", "SKILL.md");

const artifactParameters = {
  type: "object",
  properties: {
    source: {
      type: "string",
      description: "Path to the artifact source, normally <name>.src.html in the artifacts directory.",
    },
    output: {
      type: "string",
      description: "Where to write the built file. Defaults to <name>.html in the artifacts directory.",
    },
    open: {
      type: "boolean",
      description: "Open the built file in the browser. Defaults to true.",
    },
  },
  required: ["source"],
  additionalProperties: false,
} as const;

function artifactsDir(): string {
  const override = process.env.PI_ARTIFACTS_DIR?.trim();
  return override ? resolve(expandHome(override)) : join(homedir(), ".pi", "artifacts");
}

function expandHome(path: string): string {
  if (path === "~") return homedir();
  return path.startsWith("~/") ? join(homedir(), path.slice(2)) : path;
}

function openInBrowser(path: string): Promise<string | null> {
  const [command, args] =
    process.platform === "darwin" ? ["open", [path]]
    : process.platform === "win32" ? ["cmd", ["/c", "start", "", path]]
    : ["xdg-open", [path]];
  return new Promise((done) => {
    const child = spawn(command, args as string[], { detached: true, stdio: "ignore", windowsHide: true });
    // A missing opener fails fast; a working one outlives this short wait.
    const timer = setTimeout(() => done(null), 250);
    const fail = (reason: string) => {
      clearTimeout(timer);
      done(reason);
    };
    child.once("error", (error) => fail(error.message));
    child.once("exit", (code) => {
      if (code) fail(`${command} exited with code ${code}`);
    });
    child.unref();
  });
}

function listArtifacts(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /\.html?$/i.test(name) && !/\.src\.html?$/i.test(name))
    .map((name) => ({ name, mtime: statSync(join(dir, name)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime)
    .map((entry) => entry.name);
}

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "artifact",
    label: "Artifact",
    description:
      "Build an artifact source (<name>.src.html) into one self-contained HTML file. Lints the page, inlines the design kit and local CSS, JS and images, writes the result, and opens it in the browser. On lint errors nothing is written and the errors are returned.",
    promptSnippet: "Build an artifact source into one self-contained, shareable HTML page.",
    promptGuidelines: [
      `Artifacts are editorial HTML pages for reports, data stories, and technical explanations. Read the artifacts skill (${SKILL_PATH}) before writing one.`,
      `Write the source as <name>.src.html in ${artifactsDir()}, then call artifact with its path. Revise with small edits to the source and build again.`,
      "Offer an artifact when a result has several numbers, a comparison, or a mechanism that prose alone explains poorly. Ask first unless the user requested one.",
    ],
    parameters: artifactParameters,
    async execute(_toolCallId: string, params: ArtifactParams, signal: AbortSignal | undefined, _onUpdate: unknown, ctx: { cwd: string; hasUI?: boolean }) {
      signal?.throwIfAborted();
      if (typeof params.source !== "string" || !params.source.trim()) throw new Error("source is required");
      const source = resolve(ctx.cwd, expandHome(params.source.trim()));
      if (!existsSync(source)) throw new Error(`source not found: ${source}`);
      const output = params.output?.trim()
        ? resolve(ctx.cwd, expandHome(params.output.trim()))
        : join(artifactsDir(), outputNameFor(source));

      const result = buildFile(source, output);
      const report = formatReport(result);
      if (result.html === null) throw new Error(report);

      let opened = "";
      if (params.open !== false && ctx.hasUI !== false) {
        const failure = await openInBrowser(result.output);
        opened = failure ? `\nCould not open the browser: ${failure}.` : "\nOpened in the browser.";
      }
      return {
        content: [{ type: "text" as const, text: report + opened }],
        details: { path: result.output, source, warnings: result.warnings, stats: result.stats },
      };
    },
  });

  pi.registerCommand("artifacts", {
    description: "Create an artifact (/artifacts <what to show>) or open an existing one (/artifacts)",
    handler: async (args, ctx) => {
      const request = args.trim();
      const dir = artifactsDir();
      if (request) {
        const message = `Create an artifact: ${request}\n\nRead the artifacts skill first (${SKILL_PATH}). Write the source to ${dir}/<name>.src.html, then build it with the artifact tool.`;
        pi.sendUserMessage(message, ctx.isIdle() ? undefined : { deliverAs: "followUp" });
        return;
      }
      const names = listArtifacts(dir);
      if (names.length === 0) {
        ctx.ui.notify(`No artifacts in ${dir} yet. Try /artifacts <what to show>.`, "info");
        return;
      }
      if (!ctx.hasUI) {
        ctx.ui.notify(`Artifacts in ${dir}:\n${names.join("\n")}`, "info");
        return;
      }
      const choice = await ctx.ui.select("Open artifact", names);
      if (!choice) return;
      const failure = await openInBrowser(join(dir, choice));
      ctx.ui.notify(failure ? `Could not open ${choice}: ${failure}` : `Opened ${join(dir, choice)}`, failure ? "error" : "info");
    },
  });
}
