import { z } from 'zod';

export const ModuleSlotSchema = z.enum([
  'memory',
  'browser',
  'sandbox',
  'rag',
  'docs',
  'observability',
]);
export type ModuleSlot = z.infer<typeof ModuleSlotSchema>;

export const RuntimeKindSchema = z.enum(['npx', 'uvx', 'docker', 'http', 'node']);
export type RuntimeKind = z.infer<typeof RuntimeKindSchema>;

export const HarnessIdSchema = z.enum([
  'hermes',
  'claude-code',
  'cursor',
  'opencode',
  'codex',
  'gemini-cli',
  'generic',
]);
export type HarnessId = z.infer<typeof HarnessIdSchema>;

export const HermesProfileSchema = z.enum([
  'safe-local',
  'docker-auto',
  'cloud-sandbox',
  'local-ollama',
]);
export type HermesProfile = z.infer<typeof HermesProfileSchema>;

export const HermesBackendSchema = z.enum(['local', 'docker', 'modal', 'daytona', 'ssh']);
export type HermesBackend = z.infer<typeof HermesBackendSchema>;

export const EnvVarSpecSchema = z.object({
  key: z.string(),
  required: z.boolean(),
  description: z.string(),
  placeholder: z.string().optional(),
  docsUrl: z.string().optional(),
});
export type EnvVarSpec = z.infer<typeof EnvVarSpecSchema>;

export const McpServerSpecSchema = z.object({
  transport: z.enum(['stdio', 'http']),
  command: z.string().optional(),
  args: z.array(z.string()).optional(),
  url: z.string().optional(),
});
export type McpServerSpec = z.infer<typeof McpServerSpecSchema>;

export const ModuleManifestSchema = z.object({
  id: z.string(),
  name: z.string(),
  repo: z.string(),
  repoUrl: z.string().url(),
  license: z.string(),
  starsLabel: z.string(),
  starsApprox: z.number(),
  slot: ModuleSlotSchema,
  slotLabel: z.string(),
  runtime: RuntimeKindSchema,
  requiresBinary: z.array(z.string()),
  zeroApiKey: z.boolean(),
  tagline: z.string(),
  whatItDoes: z.string(),
  bestFor: z.string(),
  tradeoff: z.string(),
  mcp: McpServerSpecSchema,
  envVars: z.array(EnvVarSpecSchema),
  skillInstructions: z.array(z.string()),
  tags: z.array(z.string()),
});
export type ModuleManifest = z.infer<typeof ModuleManifestSchema>;

export const HermesSettingsSchema = z.object({
  profile: HermesProfileSchema,
  provider: z.string(),
  model: z.string(),
  backend: HermesBackendSchema,
  cwd: z.string(),
  timeout: z.number().min(30).max(1800),
  memoryCompression: z.boolean(),
  skillsWriteApproval: z.boolean(),
});
export type HermesSettings = z.infer<typeof HermesSettingsSchema>;

export const GuardrailSeveritySchema = z.enum(['block', 'approve', 'warn']);
export type GuardrailSeverity = z.infer<typeof GuardrailSeveritySchema>;

export const GuardrailRuleSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  enabled: z.boolean(),
  severity: GuardrailSeveritySchema,
  category: z.enum(['shell', 'secrets', 'network', 'budget', 'skills', 'custom']),
  pattern: z.string().optional(),
  policyText: z.string(),
  builtIn: z.boolean().optional(),
});
export type GuardrailRule = z.infer<typeof GuardrailRuleSchema>;

export const RoutineTriggerSchema = z.enum(['schedule', 'interval', 'event']);
export type RoutineTrigger = z.infer<typeof RoutineTriggerSchema>;

export const RoutineRunStateSchema = z.enum([
  'idle',
  'running',
  'cancelling',
  'finishing',
  'cancelled',
  'finished',
]);
export type RoutineRunState = z.infer<typeof RoutineRunStateSchema>;

export const RoutineJobSchema = z.object({
  id: z.string(),
  name: z.string(),
  prompt: z.string(),
  trigger: RoutineTriggerSchema,
  humanSchedule: z.string(),
  cronExpression: z.string(),
  enabled: z.boolean(),
  lastStatus: z.enum(['idle', 'ok', 'paused', 'running']).default('idle'),
  runState: RoutineRunStateSchema.default('idle'),
  lastRunLabel: z.string().optional(),
});
export type RoutineJob = z.infer<typeof RoutineJobSchema>;

export const PanicRunSnapshotSchema = z.object({
  agentId: z.string(),
  agentName: z.string(),
  routineId: z.string(),
  routineName: z.string(),
  runState: RoutineRunStateSchema,
  updatedAt: z.string(),
});
export type PanicRunSnapshot = z.infer<typeof PanicRunSnapshotSchema>;

export const PanicStateSchema = z.object({
  active: z.boolean(),
  triggeredAt: z.string().nullable(),
  disabledSchedules: z.array(
    z.object({
      agentId: z.string(),
      agentName: z.string(),
      routineId: z.string(),
      routineName: z.string(),
      cronExpression: z.string(),
      humanSchedule: z.string(),
    }),
  ),
  inFlightRuns: z.array(PanicRunSnapshotSchema),
});
export type PanicState = z.infer<typeof PanicStateSchema>;

export const AgentTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  badge: z.string(),
  author: z.string(),
  description: z.string(),
  harness: HarnessIdSchema,
  accentColor: z.string(),
  moduleIds: z.array(z.string()),
  hermesSettings: HermesSettingsSchema.optional(),
  guardrailIds: z.array(z.string()),
  customGuardrails: z.array(GuardrailRuleSchema).optional(),
  routines: z.array(RoutineJobSchema),
  systemPrompt: z.string(),
  builtIn: z.boolean().optional(),
});
export type AgentTemplate = z.infer<typeof AgentTemplateSchema>;

export const HarnessSpecSchema = z.object({
  id: HarnessIdSchema,
  name: z.string(),
  shortName: z.string(),
  badge: z.string(),
  configFormat: z.enum(['yaml', 'json', 'toml']),
  projectConfigPath: z.string(),
  globalConfigPath: z.string(),
  projectSkillsDir: z.string(),
  globalSkillsDir: z.string(),
  envFilePath: z.string(),
  summary: z.string(),
  supportsEasyMode: z.boolean(),
});
export type HarnessSpec = z.infer<typeof HarnessSpecSchema>;

export const CompatibilityIssueSchema = z.object({
  severity: z.enum(['warning', 'info', 'error']),
  code: z.string(),
  message: z.string(),
  moduleIds: z.array(z.string()),
});
export type CompatibilityIssue = z.infer<typeof CompatibilityIssueSchema>;

export const GeneratedFileSchema = z.object({
  path: z.string(),
  kind: z.enum(['config', 'env', 'skill', 'policy', 'routines']),
  content: z.string(),
  description: z.string(),
});
export type GeneratedFile = z.infer<typeof GeneratedFileSchema>;
