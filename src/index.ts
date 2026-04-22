/**
 * Fluxomind Deploy Action — entry point.
 *
 * Thin wrapper around `@fluxomind/cli` that deploys an extension from the
 * current GitHub Actions runner to a Fluxomind tenant.
 *
 * Responsibilities:
 *   1. Read inputs (token, environment, extension-path, cli-version)
 *   2. Export FLUXOMIND_MCP_AUTH_TOKEN env var for the CLI
 *   3. Invoke `npx --package @fluxomind/cli@<version> fmx deploy --env <env>`
 *   4. Parse stdout for deploymentId + version; emit as action outputs
 *   5. Fail the action if deploy exits non-zero
 *
 * @see github.com/fluxomind/fmx (CLI source)
 * @see github.com/fluxomind/deploy-action (this repo)
 */

import * as core from '@actions/core';
import { exec } from '@actions/exec';

interface DeployOutputs {
  deploymentId: string;
  version: string;
}

function parseDeployOutput(stdout: string): DeployOutputs {
  const outputs: DeployOutputs = { deploymentId: '', version: '' };

  // Match common patterns emitted by `fmx deploy`:
  //   "deploymentId: <uuid>" or "Deployment: <uuid>"
  //   "version v1.0.0" or "Deployed v1.0.0"
  const deploymentMatch = stdout.match(/deployment[\s:]*id[\s:=]+([\w-]+)/i);
  const versionMatch = stdout.match(/\bv(\d+\.\d+\.\d+(?:-[\w.]+)?)/);

  if (deploymentMatch) outputs.deploymentId = deploymentMatch[1];
  if (versionMatch) outputs.version = versionMatch[1];

  return outputs;
}

export async function run(): Promise<void> {
  try {
    const token = core.getInput('token', { required: true });
    const environment = core.getInput('environment') || 'staging';
    const extensionPath = core.getInput('extension-path') || '.';
    const cliVersion = core.getInput('cli-version') || 'latest';

    if (!['staging', 'production'].includes(environment)) {
      core.setFailed(
        `Invalid environment "${environment}". Must be "staging" or "production".`,
      );
      return;
    }

    core.info(
      `Deploying Fluxomind extension (cwd=${extensionPath}, env=${environment}, cli=@fluxomind/cli@${cliVersion})...`,
    );

    const env = {
      ...process.env,
      FLUXOMIND_MCP_AUTH_TOKEN: token,
    };

    let stdout = '';
    let stderr = '';
    const exitCode = await exec(
      'npx',
      ['--yes', '--package', `@fluxomind/cli@${cliVersion}`, 'fmx', 'deploy', '--env', environment],
      {
        cwd: extensionPath,
        env,
        ignoreReturnCode: true,
        listeners: {
          stdout: (data: Buffer) => {
            stdout += data.toString();
          },
          stderr: (data: Buffer) => {
            stderr += data.toString();
          },
        },
      },
    );

    if (exitCode !== 0) {
      core.setFailed(
        `fmx deploy exited with code ${exitCode}.\nstderr:\n${stderr}`,
      );
      return;
    }

    const outputs = parseDeployOutput(stdout);
    core.setOutput('deployment-id', outputs.deploymentId);
    core.setOutput('version', outputs.version);

    core.info(
      `Deploy OK — deploymentId=${outputs.deploymentId || '(not parsed)'} version=${outputs.version || '(not parsed)'}`,
    );
  } catch (err) {
    core.setFailed(err instanceof Error ? err.message : String(err));
  }
}

// Only invoke main() when executed directly (not imported by tests)
if (require.main === module) {
  run();
}

// Export for testing
export { parseDeployOutput };
