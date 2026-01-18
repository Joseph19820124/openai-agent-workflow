import crypto from "crypto";
import { config } from "./config.js";
import { runAgent } from "./agent/agent.js";
import { loadSkills, resolveSkills } from "./agent/skills.js";
import { JobStore } from "./store/jobStore.js";

const jobStore = new JobStore({ ttlMs: config.jobTtlSeconds * 1000 });
const skillMap = loadSkills(config.skillDir);

const parseRequestedSkills = (headerValue) => {
  if (!headerValue) {
    return [];
  }
  return headerValue
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);
};

const fallbackSkillsForTrigger = (trigger) => {
  if (trigger === "github") {
    return ["github-triage", "default-workflow"];
  }
  if (trigger === "slack") {
    return ["default-workflow"];
  }
  if (trigger === "cron") {
    return ["default-workflow"];
  }
  return ["default-workflow"];
};

const createJobId = (trigger, providedId) => {
  if (providedId) {
    return `${trigger}:${providedId}`;
  }
  return `${trigger}:${crypto.randomUUID()}`;
};

export const handleTrigger = async ({ trigger, payload, metadata, requestedSkills }) => {
  const jobId = createJobId(trigger, metadata?.idempotencyKey);

  const existing = jobStore.get(jobId);
  if (existing?.status === "completed") {
    return { jobId, status: existing.status, result: existing.result, cached: true };
  }
  if (existing?.status === "processing") {
    return { jobId, status: existing.status, result: null, cached: true };
  }

  jobStore.start(jobId, { trigger });

  const fallbackSkills = fallbackSkillsForTrigger(trigger);
  const { resolved, missing } = resolveSkills({
    skillMap,
    requestedSkills,
    fallbackSkills,
  });

  try {
    const result = await runAgent({
      trigger,
      payload,
      skills: resolved,
      metadata: { ...metadata, missingSkills: missing },
    });
    jobStore.complete(jobId, result);
    return { jobId, status: "completed", result, missingSkills: missing };
  } catch (error) {
    jobStore.fail(jobId, error.message);
    return { jobId, status: "failed", error: error.message };
  }
};

export const parseSkillsHeader = parseRequestedSkills;
export const listSkillNames = () => Array.from(skillMap.keys());
