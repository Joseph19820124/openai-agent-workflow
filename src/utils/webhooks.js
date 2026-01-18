import crypto from "crypto";

export const verifyGithubSignature = (rawBody, signature, secret) => {
  if (!secret) {
    return { ok: true, reason: "No secret configured" };
  }
  if (!signature) {
    return { ok: false, reason: "Missing signature" };
  }
  const expected = `sha256=${crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex")}`;
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(signature);
  if (expectedBuffer.length !== providedBuffer.length) {
    return { ok: false, reason: "Invalid signature" };
  }
  const isValid = crypto.timingSafeEqual(expectedBuffer, providedBuffer);
  return { ok: isValid, reason: isValid ? "" : "Invalid signature" };
};

export const verifySlackSignature = (rawBody, timestamp, signature, secret) => {
  if (!secret) {
    return { ok: true, reason: "No secret configured" };
  }
  if (!timestamp || !signature) {
    return { ok: false, reason: "Missing Slack signature" };
  }
  const versioned = `v0:${timestamp}:${rawBody}`;
  const expected = `v0=${crypto
    .createHmac("sha256", secret)
    .update(versioned)
    .digest("hex")}`;
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(signature);
  if (expectedBuffer.length !== providedBuffer.length) {
    return { ok: false, reason: "Invalid signature" };
  }
  const isValid = crypto.timingSafeEqual(expectedBuffer, providedBuffer);

  return { ok: isValid, reason: isValid ? "" : "Invalid signature" };
};
