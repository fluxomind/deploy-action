/**
 * Tests for fluxomind/deploy-action (EVO-394 CA-14).
 *
 * Cenários:
 *   1. parseDeployOutput extrai deploymentId e version corretos
 *   2. parseDeployOutput retorna strings vazias se stdout não matcha
 *   3. run() falha se token ausente
 *   4. run() rejeita environment inválido
 */

// Mock @actions/core + @actions/exec BEFORE imports
jest.mock('@actions/core', () => ({
  getInput: jest.fn(),
  setOutput: jest.fn(),
  setFailed: jest.fn(),
  info: jest.fn(),
}));

jest.mock('@actions/exec', () => ({
  exec: jest.fn(),
}));

import * as core from '@actions/core';
import { exec } from '@actions/exec';
import { parseDeployOutput, run } from './index';

describe('parseDeployOutput', () => {
  it('extracts deploymentId and version from happy-path stdout', () => {
    const stdout = `
[fmx] Deploying extension demo
[fmx] deploymentId: 019da197-d890-7ee5-8be4-77c75665f1bd
[fmx] Deployed v1.2.3 successfully
    `;
    const { deploymentId, version } = parseDeployOutput(stdout);
    expect(deploymentId).toBe('019da197-d890-7ee5-8be4-77c75665f1bd');
    expect(version).toBe('1.2.3');
  });

  it('returns empty strings when stdout has no recognizable patterns', () => {
    const stdout = 'unexpected output format';
    const { deploymentId, version } = parseDeployOutput(stdout);
    expect(deploymentId).toBe('');
    expect(version).toBe('');
  });

  it('handles prerelease versions (alpha/beta)', () => {
    const stdout = 'Deployed v0.3.0-alpha.1';
    const { version } = parseDeployOutput(stdout);
    expect(version).toBe('0.3.0-alpha.1');
  });
});

describe('run', () => {
  const mockedCore = core as jest.Mocked<typeof core>;
  const mockedExec = exec as jest.MockedFunction<typeof exec>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fails when environment is invalid', async () => {
    mockedCore.getInput.mockImplementation((name: string) => {
      if (name === 'token') return 'fake-token';
      if (name === 'environment') return 'invalid-env';
      return '';
    });

    await run();

    expect(mockedCore.setFailed).toHaveBeenCalledWith(
      expect.stringContaining('Invalid environment'),
    );
    expect(mockedExec).not.toHaveBeenCalled();
  });

  it('invokes npx fmx deploy with correct args on happy path', async () => {
    mockedCore.getInput.mockImplementation((name: string) => {
      if (name === 'token') return 'fake-token';
      if (name === 'environment') return 'production';
      if (name === 'extension-path') return './ext';
      if (name === 'cli-version') return 'latest';
      return '';
    });

    mockedExec.mockImplementation(async (_cmd, _args, options) => {
      options?.listeners?.stdout?.(Buffer.from('deploymentId: dep-abc\nDeployed v1.0.0\n'));
      return 0;
    });

    await run();

    expect(mockedExec).toHaveBeenCalledWith(
      'npx',
      expect.arrayContaining(['--package', '@fluxomind/cli@latest', 'fmx', 'deploy', '--env', 'production']),
      expect.objectContaining({
        cwd: './ext',
        env: expect.objectContaining({ FLUXOMIND_MCP_AUTH_TOKEN: 'fake-token' }),
      }),
    );
    expect(mockedCore.setOutput).toHaveBeenCalledWith('deployment-id', 'dep-abc');
    expect(mockedCore.setOutput).toHaveBeenCalledWith('version', '1.0.0');
    expect(mockedCore.setFailed).not.toHaveBeenCalled();
  });

  it('fails when fmx deploy exits non-zero', async () => {
    mockedCore.getInput.mockImplementation((name: string) => {
      if (name === 'token') return 'fake-token';
      if (name === 'environment') return 'staging';
      return '';
    });

    mockedExec.mockImplementation(async (_cmd, _args, options) => {
      options?.listeners?.stderr?.(Buffer.from('auth failed'));
      return 1;
    });

    await run();

    expect(mockedCore.setFailed).toHaveBeenCalledWith(
      expect.stringContaining('fmx deploy exited with code 1'),
    );
  });
});
