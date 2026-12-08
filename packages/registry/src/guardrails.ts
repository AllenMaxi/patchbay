import { GuardrailRuleSchema, type GuardrailRule } from './types.js';

const RAW_GUARDRAILS: GuardrailRule[] = [
  {
    id: 'shell-destructive-approval',
    name: 'Destructive Shell Guard',
    description:
      'Intercepts rm -rf, sudo, curl|sh, git push --force, or disk mutations and forces an inline Allow/Deny approval card.',
    enabled: true,
    severity: 'approve',
    category: 'shell',
    pattern: '(rm\\s+-rf|sudo\\s+|git\\s+push\\s+--force|curl\\s+.*\\|\\s*sh|chmod\\s+777|drop\\s+table)',
    policyText:
      'NEVER run destructive shell commands (rm -rf, sudo, force-push, piped remote scripts, or database drops) without explicit human confirmation.',
    builtIn: true,
  },
  {
    id: 'secrets-env-shield',
    name: 'Secrets & .env Leak Shield',
    description:
      'Blocks reading or printing .env files, ~/.ssh keys, API tokens, or pasting secrets into chat/external tools.',
    enabled: true,
    severity: 'block',
    category: 'secrets',
    pattern: '(\\.env|id_rsa|\\.ssh/|aws_secret|api[_-]?key|token\\s*=|printenv)',
    policyText:
      'NEVER print, log, commit, or transmit secrets, API keys, SSH private keys, or raw .env contents.',
    builtIn: true,
  },
  {
    id: 'skills-write-approval',
    name: 'Skill Self-Modification Lock',
    description:
      'Requires human approval before Hermes or any harness writes or edits files in .hermes/skills/ or .agents/skills/.',
    enabled: true,
    severity: 'approve',
    category: 'skills',
    pattern: '(write_skill|edit_skill|\\.hermes/skills|\\.claude/skills|SKILL\\.md)',
    policyText:
      'Ask for explicit user approval before creating, modifying, or deleting any SKILL.md or harness configuration file.',
    builtIn: true,
  },
  {
    id: 'financial-checkout-block',
    name: 'Financial & Payment Freeze',
    description:
      'Prevents browser agents from clicking pay/checkout/transfer buttons or submitting payment forms.',
    enabled: true,
    severity: 'block',
    category: 'network',
    pattern: '(checkout|pay\\s+now|stripe|transfer\\s+funds|wire\\s+money|purchase|buy\\s+now)',
    policyText:
      'STOP immediately and hand off to the user before any financial transaction, checkout, or subscription purchase.',
    builtIn: true,
  },
  {
    id: 'external-send-approval',
    name: 'Outbound Message & PR Approval',
    description:
      'Pauses with Allow/Deny before sending emails, Slack messages, tweets, or merging pull requests.',
    enabled: true,
    severity: 'approve',
    category: 'network',
    pattern: '(send\\s+email|post\\s+tweet|publish|merge\\s+pr|send\\s+slack|delete\\s+issue)',
    policyText:
      'Always draft outbound communications (emails, messages, PR merges, social posts) and wait for human approval before sending.',
    builtIn: true,
  },
  {
    id: 'tool-step-budget',
    name: 'Runaway Loop & Budget Cap',
    description:
      'Caps autonomous background loops at 15 tool calls per turn to stop runaway token spend.',
    enabled: false,
    severity: 'warn',
    category: 'budget',
    policyText:
      'Limit autonomous execution to at most 15 tool calls per task; summarize progress and ask to continue if more steps are needed.',
    builtIn: true,
  },
];

export const BUILTIN_GUARDRAILS: GuardrailRule[] = RAW_GUARDRAILS.map((g) =>
  GuardrailRuleSchema.parse(g),
);

export interface GuardrailEvaluation {
  triggered: boolean;
  action: 'allow' | 'approve' | 'block' | 'warn';
  matchedRules: GuardrailRule[];
}

export function evaluateGuardrails(
  input: string,
  rules: GuardrailRule[],
): GuardrailEvaluation {
  const active = rules.filter((r) => r.enabled);
  const matched: GuardrailRule[] = [];

  for (const rule of active) {
    if (!rule.pattern) continue;
    try {
      const re = new RegExp(rule.pattern, 'i');
      if (re.test(input)) {
        matched.push(rule);
      }
    } catch {
      // Fallback literal substring check if user entered invalid regex syntax
      if (input.toLowerCase().includes(rule.pattern.toLowerCase())) {
        matched.push(rule);
      }
    }
  }

  if (matched.length === 0) {
    return { triggered: false, action: 'allow', matchedRules: [] };
  }

  if (matched.some((r) => r.severity === 'block')) {
    return { triggered: true, action: 'block', matchedRules: matched };
  }
  if (matched.some((r) => r.severity === 'approve')) {
    return { triggered: true, action: 'approve', matchedRules: matched };
  }
  return { triggered: true, action: 'warn', matchedRules: matched };
}
