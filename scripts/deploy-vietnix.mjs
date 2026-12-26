import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LOG_FILE = resolve(ROOT_DIR, '.deploy-hook.log');
const STANDALONE_DIR = resolve(ROOT_DIR, '.next', 'standalone');
const STATIC_DIR = resolve(ROOT_DIR, '.next', 'static');
const PUBLIC_DIR = resolve(ROOT_DIR, 'public');
const BUNDLE_FILE = resolve(ROOT_DIR, '.next', 'vietnix-bundle.tar.gz');

const SSH_HOST = process.env.DEPLOY_SSH_HOST || 'vietnix-phuongviet-docs-be';
const REMOTE_DIR = process.env.DEPLOY_REMOTE_DIR || '~/docs.phuongvietit.vn';
const APP_ROOT = process.env.DEPLOY_APP_ROOT || 'docs.phuongvietit.vn';
const BACKEND_URL = process.env.DEPLOY_LARAVEL_API_URL || 'https://be-docs.phuongvietit.vn';
const TARGET_BRANCH = process.env.DEPLOY_BRANCH || 'main';
const ZERO_SHA = '0000000000000000000000000000000000000000';

function logLine(msg) {
  appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${msg}\n`, 'utf8');
}

function hasVietnixSshConfig() {
  const res = spawnSync('ssh', ['-G', SSH_HOST], { encoding: 'utf8', windowsHide: true });
  if (res.status !== 0 || !res.stdout) return false;

  let resolvedHost = '';
  const identityFiles = [];
  for (const line of res.stdout.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.startsWith('hostname ')) {
      resolvedHost = trimmed.slice('hostname '.length).trim();
    } else if (trimmed.startsWith('identityfile ')) {
      identityFiles.push(trimmed.slice('identityfile '.length).trim());
    }
  }

  // If ~/.ssh/config has no entry for SSH_HOST, ssh -G echoes the alias itself as hostname.
  if (!resolvedHost || resolvedHost === SSH_HOST) return false;

  const home = homedir();
  return identityFiles.some((p) => {
    const expanded = p.startsWith('~/') || p.startsWith('~\\') ? join(home, p.slice(2)) : p;
    return existsSync(expanded);
  });
}

function isPushingTargetBranch() {
  try {
    for (const line of readFileSync(0, 'utf8').split(/\r?\n/)) {
      const [localRef, localSha, remoteRef] = line.trim().split(/\s+/);
      if (remoteRef === `refs/heads/${TARGET_BRANCH}` && localRef !== '(delete)' && localSha && localSha !== ZERO_SHA) {
        return localSha;
      }
    }
  } catch {}
  return null;
}

function runStep(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    shell: process.platform === 'win32' && (cmd === 'npm' || cmd === 'npx'),
    ...opts,
  });
  return res.status ?? 1;
}

function buildAndPackage() {
  console.error(`[vietnix-fe] 1/3 Building Next.js standalone (LARAVEL_API_URL=${BACKEND_URL})...`);
  const buildStatus = runStep('npm', ['run', 'build'], {
    env: {
      ...process.env,
      LARAVEL_API_URL: BACKEND_URL,
      NODE_ENV: 'production',
    },
  });
  if (buildStatus !== 0) {
    logLine(`FAIL build exit=${buildStatus}`);
    return buildStatus;
  }

  if (!existsSync(join(STANDALONE_DIR, 'server.js'))) {
    console.error('[vietnix-fe] ERROR: .next/standalone/server.js not found. Ensure output: "standalone" in next.config.ts.');
    logLine('FAIL missing standalone server.js');
    return 1;
  }

  // Copy .next/static into standalone/.next/static
  const targetStatic = join(STANDALONE_DIR, '.next', 'static');
  rmSync(targetStatic, { recursive: true, force: true });
  cpSync(STATIC_DIR, targetStatic, { recursive: true });

  // Copy public/ assets except local uploads/ (media comes from Laravel BE)
  const targetPublic = join(STANDALONE_DIR, 'public');
  rmSync(targetPublic, { recursive: true, force: true });
  mkdirSync(targetPublic, { recursive: true });
  if (existsSync(PUBLIC_DIR)) {
    for (const entry of readdirSync(PUBLIC_DIR)) {
      if (entry === 'uploads') continue;
      cpSync(join(PUBLIC_DIR, entry), join(targetPublic, entry), { recursive: true });
    }
  }

  // Strip Windows-only sharp native binaries so Linux Node 22 stays clean & lean
  const sharpImgDir = join(STANDALONE_DIR, 'node_modules', '@img');
  if (existsSync(sharpImgDir)) {
    for (const entry of readdirSync(sharpImgDir)) {
      if (entry.includes('win32')) {
        rmSync(join(sharpImgDir, entry), { recursive: true, force: true });
      }
    }
  }

  console.error('[vietnix-fe] 2/3 Packaging standalone archive...');
  rmSync(BUNDLE_FILE, { force: true });
  const tarStatus = runStep('tar', ['-czf', '.next/vietnix-bundle.tar.gz', '-C', '.next/standalone', '.']);
  if (tarStatus !== 0) {
    logLine(`FAIL tar exit=${tarStatus}`);
    return tarStatus;
  }

  console.error(`[vietnix-fe] 3/3 Uploading & restarting Node.js app on ${SSH_HOST} (${REMOTE_DIR})...`);
  const remoteTmpArchive = '~/tmp-fe-bundle.tar.gz';
  const scpRes = spawnSync(
    'scp',
    ['-C', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', '-o', 'ServerAliveInterval=15', BUNDLE_FILE, `${SSH_HOST}:${remoteTmpArchive}`],
    {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    },
  );

  rmSync(BUNDLE_FILE, { force: true });

  if ((scpRes.status ?? 1) !== 0) {
    if (scpRes.stdout?.trim()) console.error(scpRes.stdout.trim());
    if (scpRes.stderr?.trim()) console.error(scpRes.stderr.trim());
    logLine(`FAIL scp exit=${scpRes.status}`);
    return scpRes.status ?? 1;
  }

  const remoteCmd = [
    `mkdir -p ${REMOTE_DIR}`,
    `cd ${REMOTE_DIR}`,
    `rm -rf .next node_modules public server.js package.json`,
    `tar -xzf ${remoteTmpArchive} -C ${REMOTE_DIR}`,
    `rm -f ${remoteTmpArchive}`,
    `mkdir -p tmp`,
    `touch tmp/restart.txt`,
    `(cloudlinux-selector restart --json --interpreter nodejs --app-root ${APP_ROOT} || true)`,
  ].join(' && ');

  const sshRes = spawnSync(
    'ssh',
    ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', '-o', 'StrictHostKeyChecking=accept-new', SSH_HOST, remoteCmd],
    {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    },
  );

  if (sshRes.stdout?.trim()) {
    console.error(sshRes.stdout.trim());
    logLine(`OUT: ${sshRes.stdout.trim()}`);
  }
  if (sshRes.stderr?.trim()) {
    console.error(sshRes.stderr.trim());
    logLine(`ERR: ${sshRes.stderr.trim()}`);
  }

  const exitCode = sshRes.status ?? 1;
  logLine(exitCode === 0 ? `SUCCESS deployed to ${SSH_HOST}:${REMOTE_DIR}` : `FAIL ssh exit=${exitCode}`);
  if (exitCode === 0) {
    console.error(`[vietnix-fe] Deployed successfully to https://docs.phuongvietit.vn/`);
  }
  return exitCode;
}

const [mode = '--now'] = process.argv.slice(2);

if (mode === '--now') {
  process.exit(buildAndPackage());
}

if (mode === '--from-pre-push') {
  if (process.env.SKIP_VIETNIX_DEPLOY === '1') {
    console.error('[vietnix-fe] SKIP_VIETNIX_DEPLOY=1 -> skipping Vietnix deploy.');
    process.exit(0);
  }
  if (!hasVietnixSshConfig()) {
    console.error(`[vietnix-fe] SSH alias "${SSH_HOST}" not configured on this machine -> skipping Vietnix deploy (GitHub/Vercel push continues normally).`);
    process.exit(0);
  }
  const sha = isPushingTargetBranch();
  if (!sha) process.exit(0);
  const code = buildAndPackage();
  process.exit(code);
}
