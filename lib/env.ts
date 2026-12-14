import { z } from "zod";

const aiProviderSchema = z.enum(["mock", "openai", "gemini", "ollama"]);

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    NEXT_PUBLIC_SUPABASE_URL: z.string().optional().default(""),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional().default(""),
    SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),
    DEV_USER_ID: z.string().min(1).default("dev-user"),
    AI_PROVIDER: aiProviderSchema.default("mock"),
    OPENAI_API_KEY: z.string().optional().default(""),
    GEMINI_API_KEY: z.string().optional().default(""),
    OLLAMA_BASE_URL: z.string().url().default("http://localhost:11434"),
    OLLAMA_MODEL: z.string().min(1).default("qwen3.5:9b"),
    WORKER_TOKEN: z.string().min(1, "WORKER_TOKEN is required"),
    CRON_SECRET: z.string().min(1, "CRON_SECRET is required"),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;

    if (env.DEV_USER_ID === "dev-user") {
      ctx.addIssue({
        code: "custom",
        path: ["DEV_USER_ID"],
        message: "DEV_USER_ID must not use the development default in production",
      });
    }

    if (env.WORKER_TOKEN === "change-me-local-worker-token") {
      ctx.addIssue({
        code: "custom",
        path: ["WORKER_TOKEN"],
        message: "WORKER_TOKEN must be replaced in production",
      });
    }

    if (env.CRON_SECRET === "change-me-cron-secret") {
      ctx.addIssue({
        code: "custom",
        path: ["CRON_SECRET"],
        message: "CRON_SECRET must be replaced in production",
      });
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");

  throw new Error(`Invalid FinanceOS environment: ${details}`);
}

export const env = parsedEnv.data;
