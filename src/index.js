import crypto from "crypto";
import express from "express";
import { config } from "./config.js";
import { handleTrigger, listSkillNames, parseSkillsHeader } from "./workflow.js";
import { verifyGithubSignature, verifySlackSignature } from "./utils/webhooks.js";

const app = express();

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString();
    },
  })
);

app.get("/healthz", (_req, res) => {
  res.json({ ok: true });
});

app.get("/skills", (_req, res) => {
  res.json({
    skillDir: config.skillDir,
    skills: listSkillNames(),
    hint: "Edit skills/*/skill.json to add new skills.",
  });
});

app.post("/webhooks/github", async (req, res) => {
  const signature = req.header("X-Hub-Signature-256");
  const verification = verifyGithubSignature(
    req.rawBody || "",
    signature,
    config.githubWebhookSecret
  );
  if (!verification.ok) {
    return res.status(401).json({ error: verification.reason });
  }

  const delivery = req.header("X-GitHub-Delivery") || crypto.randomUUID();
  const event = req.header("X-GitHub-Event") || "unknown";
  const skills = parseSkillsHeader(req.header("X-Agent-Skills"));

  const result = await handleTrigger({
    trigger: "github",
    payload: req.body,
    metadata: {
      event,
      delivery,
      idempotencyKey: req.header("X-Idempotency-Key") || delivery,
    },
    requestedSkills: skills,
  });

  return res.json(result);
});

app.post("/webhooks/slack", async (req, res) => {
  const timestamp = req.header("X-Slack-Request-Timestamp");
  const signature = req.header("X-Slack-Signature");
  const verification = verifySlackSignature(
    req.rawBody || "",
    timestamp,
    signature,
    config.slackSigningSecret
  );
  if (!verification.ok) {
    return res.status(401).json({ error: verification.reason });
  }

  if (req.body?.type === "url_verification") {
    return res.json({ challenge: req.body.challenge });
  }

  const skills = parseSkillsHeader(req.header("X-Agent-Skills"));
  const idempotencyKey =
    req.header("X-Idempotency-Key") || req.body?.event_id || crypto.randomUUID();

  const result = await handleTrigger({
    trigger: "slack",
    payload: req.body,
    metadata: { idempotencyKey },
    requestedSkills: skills,
  });

  return res.json(result);
});

app.post("/triggers/cron", async (req, res) => {
  const skills = parseSkillsHeader(req.header("X-Agent-Skills"));
  const idempotencyKey =
    req.header("X-Idempotency-Key") || req.body?.job_id || crypto.randomUUID();

  const result = await handleTrigger({
    trigger: "cron",
    payload: req.body,
    metadata: { idempotencyKey },
    requestedSkills: skills,
  });

  return res.json(result);
});

app.post("/simulate", async (req, res) => {
  const { trigger = "manual", payload = {} } = req.body || {};
  const skills = parseSkillsHeader(req.header("X-Agent-Skills"));
  const idempotencyKey = req.header("X-Idempotency-Key") || crypto.randomUUID();

  const result = await handleTrigger({
    trigger,
    payload,
    metadata: { idempotencyKey },
    requestedSkills: skills,
  });

  return res.json(result);
});

app.use((err, _req, res, _next) => {
  console.error("Unhandled error", err);
  res.status(500).json({ error: "Internal Server Error" });
});

app.listen(config.port, () => {
  console.log(`Agent workflow server listening on ${config.port}`);
});
