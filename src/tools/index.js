import { config } from "../config.js";

const toJson = (value) => {
  try {
    return JSON.stringify(value);
  } catch (error) {
    return JSON.stringify({ error: "Failed to serialize tool output" });
  }
};

const ensureAllowedHost = (url) => {
  if (!config.allowedOutboundHosts.length) {
    return { allowed: true };
  }
  const host = url.hostname.toLowerCase();
  if (config.allowedOutboundHosts.includes(host)) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: `Host ${host} is not in ALLOWED_OUTBOUND_HOSTS`,
  };
};

const httpRequest = async ({ method, url, headers, body, timeout_ms }) => {
  if (!url) {
    return { ok: false, error: "Missing url" };
  }

  const parsed = new URL(url);
  const allow = ensureAllowedHost(parsed);
  if (!allow.allowed) {
    return { ok: false, error: allow.reason };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeout_ms || 8000);

  try {
    const response = await fetch(parsed.toString(), {
      method: method || "GET",
      headers,
      body: body ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      body: text.slice(0, 4000),
    };
  } catch (error) {
    return { ok: false, error: error.message };
  } finally {
    clearTimeout(timeout);
  }
};

const githubComment = async ({ owner, repo, issue_number, body }) => {
  if (!config.allowedOutboundHosts.length) {
    return { ok: false, error: "Set ALLOWED_OUTBOUND_HOSTS to enable GitHub calls" };
  }
  if (!config.allowedOutboundHosts.includes("api.github.com")) {
    return { ok: false, error: "api.github.com not allowed" };
  }
  if (!process.env.GITHUB_TOKEN) {
    return { ok: false, error: "Missing GITHUB_TOKEN" };
  }
  if (!owner || !repo || !issue_number || !body) {
    return { ok: false, error: "Missing owner, repo, issue_number, or body" };
  }

  const response = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/issues/${issue_number}/comments`,
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.GITHUB_TOKEN}`,
        "Content-Type": "application/json",
        "User-Agent": "agent-workflow-server",
      },
      body: JSON.stringify({ body }),
    }
  );

  const text = await response.text();
  return {
    ok: response.ok,
    status: response.status,
    body: text.slice(0, 2000),
  };
};

const logEvent = async ({ message, data }) => {
  console.log("tool.log_event", message || "", data || "");
  return { ok: true };
};

export const toolDefinitions = [
  {
    type: "function",
    function: {
      name: "http_request",
      description: "Make an outbound HTTP request to an allowed host.",
      parameters: {
        type: "object",
        properties: {
          method: { type: "string", description: "HTTP method" },
          url: { type: "string", description: "Request URL" },
          headers: { type: "object", description: "Request headers" },
          body: { type: "string", description: "Request body" },
          timeout_ms: { type: "number", description: "Timeout in ms" },
        },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "github_comment",
      description: "Create a GitHub issue or PR comment.",
      parameters: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          issue_number: { type: "number" },
          body: { type: "string" },
        },
        required: ["owner", "repo", "issue_number", "body"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "log_event",
      description: "Log diagnostic data to the server console.",
      parameters: {
        type: "object",
        properties: {
          message: { type: "string" },
          data: { type: "object" },
        },
      },
    },
  },
];

const toolHandlers = {
  http_request: httpRequest,
  github_comment: githubComment,
  log_event: logEvent,
};

export const runTool = async (name, args) => {
  const handler = toolHandlers[name];
  if (!handler) {
    return { ok: false, error: `Unknown tool: ${name}` };
  }
  try {
    return await handler(args || {});
  } catch (error) {
    return { ok: false, error: error.message };
  }
};

export const serializeToolOutput = (output) => toJson(output);
