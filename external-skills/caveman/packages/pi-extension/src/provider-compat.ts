import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { AnthropicMessagesCompat, OpenAICompletionsCompat, OpenAIResponsesCompat } from "@earendil-works/pi-ai";

type SelectedModel = NonNullable<ExtensionContext["model"]>;

let cachedPromptCacheKeyModeSupport: boolean | undefined;

export function semverSupportsPromptCacheKeyMode(version: string | undefined): boolean {
  if (!version) return false;
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(version.trim());
  if (!m) return false;
  const major = Number(m[1]);
  const minor = Number(m[2]);
  return major > 1 || (major === 1 && minor >= 6);
}

// Pi 1.6.0's @earendil-works/pi-ai added OpenAICompletionsCompat.promptCacheKeyMode.
// Older Pi hosts (<1.6.0) ignore that field and drop prompt_cache_key if the
// api.openai.com Chat Completions URL is rewritten; fail closed when unknown or <1.6.0.
export function piAiSupportsPromptCacheKeyMode(): boolean {
  if (cachedPromptCacheKeyModeSupport !== undefined) return cachedPromptCacheKeyModeSupport;
  let version: string | undefined;
  try {
    const hostRequire = createRequire(import.meta.resolve("@earendil-works/pi-coding-agent"));
    const sdkManifest = hostRequire.resolve.paths("@earendil-works/pi-ai")
      ?.map((root) => join(root, "@earendil-works/pi-ai/package.json"))
      .find(existsSync);
    if (sdkManifest) {
      const parsed = JSON.parse(readFileSync(sdkManifest, "utf8")) as { version?: unknown };
      if (typeof parsed.version === "string") version = parsed.version;
    }
  } catch { /* fall through to direct peer resolution */ }
  if (!version) {
    try {
      const localRequire = createRequire(import.meta.url);
      const sdkManifest = localRequire.resolve("@earendil-works/pi-ai/package.json");
      const parsed = JSON.parse(readFileSync(sdkManifest, "utf8")) as { version?: unknown };
      if (typeof parsed.version === "string") version = parsed.version;
    } catch { /* unknown host version stays fail-closed */ }
  }
  cachedPromptCacheKeyModeSupport = semverSupportsPromptCacheKeyMode(version);
  return cachedPromptCacheKeyModeSupport;
}

// Only a parsed DNS name can select provider defaults. Keep dedicated API
// endpoints exact and allow subdomains only for provider-wide domains.
function providerHost(baseUrl: string): string {
  try {
    const url = new URL(baseUrl);
    if (url.protocol === "https:" || url.protocol === "http:") return url.hostname.toLowerCase();
  } catch { /* the endpoint gate reports invalid URLs */ }
  return "";
}

function belongsTo(host: string, domain: string): boolean {
  return host === domain || host.endsWith("." + domain);
}

// Pi's pi-ai identity layer adds attribution headers from model.provider/baseUrl
// below model.headers and optionsHeaders (dist/utils/identity.js), while
// Models.applyAuth adds OpenCode's x-opencode-session into optionsHeaders below
// resolved auth headers and above model.headers (dist/models.js). Canonical
// provider IDs keep their original branches after routing; for aliases, check
// that explicit headers make the wire result independent of URL and telemetry.
export function unpreservedAttributionHeaders(
  model: SelectedModel, resolvedHeaders: Record<string, string | null> | undefined,
  sessionId: string | undefined, telemetryEnv = process.env.PI_TELEMETRY,
): string[] {
  const host = providerHost(model.baseUrl);
  const telemetryDisabled = telemetryEnv !== undefined && !["1", "true", "yes"].includes(telemetryEnv.toLowerCase());
  const missing = new Set<string>();

  const identityHeaders: string[] = [];
  if (!telemetryDisabled) {
    if (model.provider !== "openrouter" && belongsTo(host, "openrouter.ai")) {
      identityHeaders.push("HTTP-Referer", "X-OpenRouter-Title", "X-OpenRouter-Categories");
    }
    if (model.provider !== "nvidia" && host === "integrate.api.nvidia.com") {
      identityHeaders.push("X-BILLING-INVOKE-ORIGIN");
    }
    if (!["opencode", "opencode-go"].includes(model.provider) && host === "opencode.ai") {
      identityHeaders.push("x-opencode-client");
    }
  }
  for (const name of identityHeaders) {
    // pi-ai merges identity, model, and option headers with case-sensitive
    // object spread before fetch normalization, so require exact key ownership.
    const coveredByModel = Boolean(model.headers && Object.hasOwn(model.headers, name));
    const coveredByResolved = Boolean(resolvedHeaders && Object.hasOwn(resolvedHeaders, name));
    if (!coveredByModel && !coveredByResolved) missing.add(name);
  }

  if (!["opencode", "opencode-go"].includes(model.provider) && host === "opencode.ai") {
    const coveredByResolved = Boolean(resolvedHeaders && Object.hasOwn(resolvedHeaders, "x-opencode-session"));
    const coveredByModel = sessionId !== undefined && model.headers?.["x-opencode-session"] === sessionId;
    if (!coveredByResolved && !coveredByModel) missing.add("x-opencode-session");
  }

  return [...missing].sort();
}

// Freeze only URL-dependent defaults before replacing the endpoint. Pi's
// public compat overrides take precedence over detection (nullish values do
// not override defaults). Provider/id-based behavior keeps its original input.
// Oracle: Pi 1.6.0's pi-ai 1.6.0, api/openai-completions.ts detectCompat/getCompat,
// api/openai-responses.ts detectSessionAffinityFormat and
// api/anthropic-messages.ts getAnthropicCompat. Real SDK payload tests cover
// this boundary so dependency updates cannot silently change semantics.
// 1.6.0 changes carried here: supportsDeveloperRole on OpenAI Chat is OpenAI-only
// (provider === "openai" || host === "api.openai.com"); OpenAI Chat
// exposes promptCacheKeyMode so api.openai.com routes with prompt_cache_key
// intact; Anthropic Messages enables supportsMessageThreads on api.anthropic.com.
export function compatForRoutedModel(model: SelectedModel): SelectedModel["compat"] {
  const provider = model.provider;
  const host = providerHost(model.baseUrl);
  const openRouter = provider === "openrouter" || belongsTo(host, "openrouter.ai");
  if (model.api === "openai-responses") {
    const explicit = model.compat as OpenAIResponsesCompat | undefined;
    return { ...explicit, sessionAffinityFormat: explicit?.sessionAffinityFormat ?? (openRouter ? "openrouter" : "openai") };
  }
  if (model.api === "anthropic-messages") {
    const explicit = model.compat as AnthropicMessagesCompat | undefined;
    const messageThreads = host === "api.anthropic.com";
    if (!openRouter && !messageThreads) return model.compat;
    return {
      ...explicit,
      ...(openRouter ? {
        sendSessionAffinityHeaders: explicit?.sendSessionAffinityHeaders ?? true,
        sessionAffinityFormat: explicit?.sessionAffinityFormat ?? "openrouter",
      } : {}),
      ...(messageThreads ? {
        supportsMessageThreads: explicit?.supportsMessageThreads ?? true,
      } : {}),
    };
  }
  if (model.api !== "openai-completions") return model.compat;

  const explicit = model.compat as OpenAICompletionsCompat | undefined;
  const zai = provider === "zai" || provider === "zai-coding-cn" || host === "api.z.ai" || host === "open.bigmodel.cn";
  const together = provider === "together" || host === "api.together.ai" || host === "api.together.xyz";
  const moonshot = provider === "moonshotai" || provider === "moonshotai-cn" || host === "api.moonshot.ai" || host === "api.moonshot.cn";
  const cloudflareWorkers = provider === "cloudflare-workers-ai" || host === "api.cloudflare.com";
  const cloudflareGateway = provider === "cloudflare-ai-gateway" || host === "gateway.ai.cloudflare.com";
  const nvidia = provider === "nvidia" || host === "integrate.api.nvidia.com";
  const antLing = provider === "ant-ling" || host === "api.ant-ling.com";
  const grok = provider === "xai" || host === "api.x.ai";
  const deepseek = provider === "deepseek" || belongsTo(host, "deepseek.com");
  const isOpenAIHost = host === "api.openai.com";
  const isOpenAI = provider === "openai" || isOpenAIHost;
  const nonStandard = nvidia || provider === "cerebras" || belongsTo(host, "cerebras.ai") || grok || together
    || belongsTo(host, "chutes.ai") || deepseek || zai || moonshot
    || provider === "opencode" || belongsTo(host, "opencode.ai") || cloudflareWorkers || cloudflareGateway || antLing;
  const maxTokens = belongsTo(host, "chutes.ai") || deepseek || moonshot || cloudflareGateway || together || nvidia || antLing || zai;
  return {
    ...explicit,
    supportsStore: explicit?.supportsStore ?? !nonStandard,
    supportsDeveloperRole: explicit?.supportsDeveloperRole ?? isOpenAI,
    supportsReasoningEffort: explicit?.supportsReasoningEffort ?? !(grok || zai || moonshot || together || cloudflareGateway || nvidia || antLing),
    maxTokensField: explicit?.maxTokensField ?? (maxTokens ? "max_tokens" : "max_completion_tokens"),
    requiresReasoningContentOnAssistantMessages: explicit?.requiresReasoningContentOnAssistantMessages ?? deepseek,
    thinkingFormat: explicit?.thinkingFormat ?? (deepseek ? "deepseek" : zai ? "zai" : together ? "together" : antLing ? "ant-ling" : openRouter ? "openrouter" : "openai"),
    sendSessionAffinityHeaders: explicit?.sendSessionAffinityHeaders ?? openRouter,
    sessionAffinityFormat: explicit?.sessionAffinityFormat ?? (openRouter ? "openrouter" : "openai"),
    supportsLongCacheRetention: explicit?.supportsLongCacheRetention ?? !(together || cloudflareWorkers || cloudflareGateway || nvidia || antLing),
    ...(isOpenAIHost ? { promptCacheKeyMode: explicit?.promptCacheKeyMode ?? "enabled" } : {}),
  };
}
