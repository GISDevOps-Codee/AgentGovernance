import assert from "node:assert/strict";
import test from "node:test";
import { compatForRoutedModel, unpreservedAttributionHeaders } from "../dist/testable.mjs";

function model(baseUrl, extra = {}) {
  return { api: "openai-completions", provider: "relay", baseUrl, ...extra };
}

test("provider names outside the hostname keep generic compatibility", () => {
  const defaults = compatForRoutedModel(model("https://relay.example/v1"));
  for (const domain of [
    "api.z.ai", "open.bigmodel.cn", "api.together.ai", "api.together.xyz",
    "api.moonshot.ai", "api.cloudflare.com", "gateway.ai.cloudflare.com",
    "integrate.api.nvidia.com", "api.ant-ling.com", "api.x.ai", "deepseek.com",
    "openrouter.ai", "cerebras.ai", "chutes.ai", "opencode.ai",
  ]) {
    for (const url of [
      `https://${domain}.example/v1`, `https://other${domain}/v1`,
      `https://relay.example/${domain}/v1`, `https://relay.example/?name=${domain}`,
      `https://${domain}@relay.example/v1`, `invalid ${domain}`,
    ]) {
      assert.deepEqual(compatForRoutedModel(model(url)), defaults, url);
      assert.deepEqual(unpreservedAttributionHeaders(model(url), {}, "session", "true"), [], url);
    }
  }
});

test("recognized hosts, explicit providers and overrides retain their defaults", () => {
  const compat = (url, extra) => compatForRoutedModel(model(url, extra));
  assert.equal(compat("https://API.DEEPSEEK.COM:8443/v1").thinkingFormat, "deepseek");
  assert.equal(compat("https://api.moonshot.cn/v1").maxTokensField, "max_tokens");
  assert.equal(compat("https://api.moonshot.ai/v1").maxTokensField, "max_tokens");
  assert.equal(compat("https://api.moonshot.example/v1").maxTokensField, "max_completion_tokens");
  assert.equal(compat("https://relay.example/", { provider: "nvidia" }).supportsStore, false);
  assert.equal(compat("https://api.deepseek.com", { compat: { thinkingFormat: "openai" } }).thinkingFormat, "openai");
  assert.equal(compat("https://openrouter.ai", { api: "openai-responses" }).sessionAffinityFormat, "openrouter");
  assert.equal(compat("https://relay.example/openrouter.ai", { api: "anthropic-messages" }), undefined);
  assert.ok(unpreservedAttributionHeaders(model("https://openrouter.ai"), {}, "session", "true").includes("HTTP-Referer"));
});
