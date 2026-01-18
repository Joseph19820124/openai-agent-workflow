import dotenv from "dotenv";
import path from "path";

dotenv.config();

const numberFromEnv = (value, fallback) => {
  if (value === undefined || value === "") {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const listFromEnv = (value) =>
  (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export const config = {
  port: numberFromEnv(process.env.PORT, 3000),
  openaiApiKey: process.env.OPENAI_API_KEY || "",
  openaiModel: process.env.OPENAI_MODEL || "gpt-4.1-mini",
  githubWebhookSecret: process.env.GITHUB_WEBHOOK_SECRET || "",
  slackSigningSecret: process.env.SLACK_SIGNING_SECRET || "",
  allowedOutboundHosts: listFromEnv(process.env.ALLOWED_OUTBOUND_HOSTS),
  jobTtlSeconds: numberFromEnv(process.env.JOB_TTL_SECONDS, 3600),
  maxToolCalls: numberFromEnv(process.env.MAX_TOOL_CALLS, 6),
  skillDir: process.env.SKILL_DIR
    ? path.resolve(process.env.SKILL_DIR)
    : path.join(process.cwd(), "skills"),
};
