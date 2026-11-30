import fs from "node:fs";
import path from "node:path";
import Fastify from "fastify";
import cors from "@fastify/cors";
import { RenderJobSpecSchema } from "@figotomasyon/creative-schema";
import { enqueueRenderJob, getJobRecord } from "./job-runner";

const app = Fastify({ logger: true, bodyLimit: 50 * 1024 * 1024 });

await app.register(cors, { origin: true });

app.addHook("onRequest", async (req, reply) => {
  if (req.url === "/health") return;
  const expectedKey = (process.env.RENDER_ENGINE_API_KEY || "").trim();
  if (!expectedKey) return;
  const auth = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
  if (auth !== expectedKey) {
    return reply.code(401).send({ ok: false, error: "Unauthorized render engine token" });
  }
});

app.get("/health", async () => ({
  ok: true,
  service: "render-engine",
  version: "2.0.0",
  capabilities: ["playwright-image", "ffmpeg-mp4", "ffmpeg-webm", "outro-xfade", "zip-stream"],
  concurrency: Number(process.env.RENDER_CONCURRENCY || 4),
}));

app.post("/v1/jobs", async (req, reply) => {
  const parsed = RenderJobSpecSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.code(400).send({
      ok: false,
      error: "Invalid RenderJobSpec payload",
      details: parsed.error.flatten(),
    });
  }

  const progress = enqueueRenderJob(parsed.data);
  return reply.code(202).send({ ok: true, job: progress });
});

app.get<{ Params: { jobId: string } }>("/v1/jobs/:jobId", async (req, reply) => {
  const record = getJobRecord(req.params.jobId);
  if (!record) {
    return reply.code(404).send({ ok: false, error: "Render job not found" });
  }
  return { ok: true, job: record.progress };
});

app.get<{ Params: { jobId: string } }>("/v1/jobs/:jobId/download", async (req, reply) => {
  const record = getJobRecord(req.params.jobId);
  if (!record || !record.zipPath || !fs.existsSync(record.zipPath)) {
    return reply.code(404).send({ ok: false, error: "Render archive not ready" });
  }

  const fileName = path.basename(record.zipPath);
  reply.header("Content-Type", "application/zip");
  reply.header("Content-Disposition", `attachment; filename="${fileName}"`);
  return reply.send(fs.createReadStream(record.zipPath));
});

const port = Number(process.env.PORT || 8002);
await app.listen({ port, host: "0.0.0.0" });
