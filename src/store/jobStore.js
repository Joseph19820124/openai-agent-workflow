export class JobStore {
  constructor({ ttlMs }) {
    this.ttlMs = ttlMs;
    this.jobs = new Map();
  }

  _isExpired(job) {
    return Date.now() - job.createdAt > this.ttlMs;
  }

  _purgeIfExpired(jobId) {
    const job = this.jobs.get(jobId);
    if (job && this._isExpired(job)) {
      this.jobs.delete(jobId);
      return true;
    }
    return false;
  }

  get(jobId) {
    if (this._purgeIfExpired(jobId)) {
      return null;
    }
    return this.jobs.get(jobId) || null;
  }

  start(jobId, metadata = {}) {
    const existing = this.get(jobId);
    if (existing) {
      return existing;
    }
    const job = {
      id: jobId,
      status: "processing",
      createdAt: Date.now(),
      metadata,
      result: null,
      error: null,
      steps: new Map(),
    };
    this.jobs.set(jobId, job);
    return job;
  }

  complete(jobId, result) {
    const job = this.get(jobId) || this.start(jobId);
    job.status = "completed";
    job.result = result;
    job.error = null;
    return job;
  }

  fail(jobId, error) {
    const job = this.get(jobId) || this.start(jobId);
    job.status = "failed";
    job.error = error;
    return job;
  }

  recordStep(jobId, stepId, payload) {
    const job = this.get(jobId) || this.start(jobId);
    if (job.steps.has(stepId)) {
      return { repeated: true, result: job.steps.get(stepId) };
    }
    job.steps.set(stepId, payload);
    return { repeated: false, result: payload };
  }
}
