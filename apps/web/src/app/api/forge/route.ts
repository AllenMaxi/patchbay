import { NextResponse } from 'next/server';
import type { HarnessId } from '@patchbay/registry';

const SAFE_GH_SEGMENT = /^[a-zA-Z0-9_.-]{1,100}$/;

function parseGitHubUrl(input: string): { owner: string; repo: string } | null {
  const cleaned = input.trim().replace(/\.git$/, '');
  const match = cleaned.match(/^https?:\/\/(?:www\.)?github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (match && SAFE_GH_SEGMENT.test(match[1]) && SAFE_GH_SEGMENT.test(match[2])) {
    return { owner: match[1], repo: match[2] };
  }
  const shorthand = cleaned.match(/^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)$/);
  if (shorthand && SAFE_GH_SEGMENT.test(shorthand[1]) && SAFE_GH_SEGMENT.test(shorthand[2])) {
    return { owner: shorthand[1], repo: shorthand[2] };
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      repoUrl: string;
      harness?: HarnessId;
    };

    const parsed = parseGitHubUrl(body.repoUrl ?? '');
    if (!parsed) {
      return NextResponse.json(
        { ok: false, error: 'Enter a valid GitHub URL (e.g., https://github.com/owner/repo) or owner/repo.' },
        { status: 400 },
      );
    }

    const { owner, repo } = parsed;
    const slug = repo.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const harness = body.harness ?? 'hermes';

    let description = `Open-source capability compiled from ${owner}/${repo}.`;
    let stars = 0;
    let language = 'TypeScript';
    let detectedRuntime: 'npx' | 'uvx' | 'docker' = 'npx';
    let command = 'npx';
    let args = ['-y', repo];
    let envVars: string[] = [];
    let fetchedLive = false;

    try {
      const [metaRes, readmeRes] = await Promise.all([
        fetch(`https://api.github.com/repos/${owner}/${repo}`, {
          headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'patchbay-studio' },
          signal: AbortSignal.timeout(5000),
        }),
        fetch(`https://raw.githubusercontent.com/${owner}/${repo}/main/README.md`, {
          signal: AbortSignal.timeout(5000),
        }),
      ]);

      if (metaRes.ok) {
        const meta = (await metaRes.json()) as {
          description?: string;
          stargazers_count?: number;
          language?: string;
        };
        fetchedLive = true;
        if (meta.description) description = meta.description;
        if (meta.stargazers_count) stars = meta.stargazers_count;
        if (meta.language) language = meta.language;
      }

      if (readmeRes.ok) {
        const readme = await readmeRes.text();
        fetchedLive = true;

        const npxMatch = readme.match(/npx\s+(?:-y\s+)?([@a-zA-Z0-9_./-]+)/);
        const uvxMatch = readme.match(/uvx\s+([@a-zA-Z0-9_./\-[\]]+)/);
        const dockerMatch = readme.match(/docker\s+run[^\n`]+?([a-z0-9_-]+\/[a-z0-9_.:-]+)/i);

        if (npxMatch) {
          detectedRuntime = 'npx';
          command = 'npx';
          args = ['-y', npxMatch[1]];
        } else if (uvxMatch || language.toLowerCase() === 'python') {
          detectedRuntime = 'uvx';
          command = 'uvx';
          args = [uvxMatch ? uvxMatch[1] : repo];
        } else if (dockerMatch) {
          detectedRuntime = 'docker';
          command = 'docker';
          args = ['run', '-i', '--rm', dockerMatch[1]];
        }

        const envMatches = readme.match(/\b[A-Z][A-Z0-9_]{2,}_(?:API_KEY|TOKEN|SECRET|URI)\b/g);
        if (envMatches) {
          envVars = Array.from(new Set(envMatches)).slice(0, 5);
        }
      }
    } catch {
      // Offline / rate-limited fallback still generates a clean draft
    }

    const skillMd = `---
name: ${slug}
description: ${description}
managed_by: patchbay-forge
source_repo: https://github.com/${owner}/${repo}
target_harness: ${harness}
---

# ${repo} (${owner}/${repo})

> ${description}

## Quick Integration
- **Detected Runtime:** \`${detectedRuntime}\`
- **Command:** \`${command} ${args.join(' ')}\`
${envVars.length > 0 ? `- **Detected Environment Keys:** ${envVars.map((k) => `\`${k}\``).join(', ')}` : '- **Environment Keys:** None detected in README (check repo docs if auth is needed).'}

## Operating Guidelines
1. Verify \`${command}\` is available in your PATH via \`patchbay doctor\`.
2. Keep any API keys inside \`.env\` (never hardcoded inside \`config.yaml\` or \`mcp.json\`).
3. Respect active Patchbay Guardrails before executing destructive or outbound actions.
`;

    const mcpSnippet =
      harness === 'hermes'
        ? `mcp_servers:\n  ${slug}:\n    command: "${command}"\n    args: ${JSON.stringify(args)}`
        : JSON.stringify(
            {
              mcpServers: {
                [slug]: { command, args },
              },
            },
            null,
            2,
          );

    return NextResponse.json({
      ok: true,
      fetchedLive,
      repo: `${owner}/${repo}`,
      slug,
      description,
      stars,
      language,
      runtime: detectedRuntime,
      command,
      args,
      envVars,
      skillMd,
      mcpSnippet,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error).message },
      { status: 500 },
    );
  }
}
