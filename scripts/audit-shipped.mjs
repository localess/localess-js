#!/usr/bin/env node
/**
 * Fails on a known vulnerability, high or critical, in what the published packages bring into a user's app.
 *
 * Usage:
 *   node scripts/audit-shipped.mjs
 *
 * `npm audit --omit=dev` can't answer this here: it also reports the frameworks users install themselves (`astro`, `nuxt`),
 * with everything they depend on, and the playgrounds. So this resolves the packages' own `dependencies` in an empty
 * project, to the versions a user gets today rather than the locked ones, and audits that. It installs nothing.
 *
 * An audit service that doesn't answer fails nothing. Needs no build.
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FAILING = ['high', 'critical'];

/** Each published package with the dependencies it installs from outside this repository; one without any is left out. */
export function shippedDependencies(root) {
  const base = join(root, 'packages');
  const manifests = readdirSync(base).map(dir => JSON.parse(readFileSync(join(base, dir, 'package.json'), 'utf-8')));
  const own = new Set(manifests.map(manifest => manifest.name));
  return manifests
    .filter(manifest => !manifest.private)
    .map(manifest => {
      const all = Object.entries({ ...manifest.dependencies, ...manifest.optionalDependencies });
      return { name: manifest.name, dependencies: Object.fromEntries(all.filter(([name]) => !own.has(name))) };
    })
    .filter(({ dependencies }) => Object.keys(dependencies).length > 0);
}

/**
 * What `npm audit --json` found: `failing` for high and critical, `others` for the rest, a line for each package.
 * `undefined` when the answer is no audit report, as when the service can't be reached.
 */
export function readAudit(report) {
  if (!report?.vulnerabilities) return undefined;
  const found = Object.values(report.vulnerabilities).map(({ name, severity, range, via }) => {
    const reasons = via.map(reason => (typeof reason === 'string' ? `through ${reason}` : `${reason.title} (${reason.url})`));
    return { severity, line: `${severity}: ${name} ${range}: ${reasons.join('; ')}` };
  });
  return {
    failing: found.filter(({ severity }) => FAILING.includes(severity)).map(({ line }) => line),
    others: found.filter(({ severity }) => !FAILING.includes(severity)).map(({ line }) => line),
  };
}

/** A project with a workspace for each package, so two packages may ask for different versions of the same dependency. */
function writeProject(dir, packages) {
  const write = (path, manifest) =>
    writeFileSync(join(path, 'package.json'), JSON.stringify({ version: '1.0.0', private: true, ...manifest }));
  write(dir, { name: 'audit-shipped', workspaces: ['packages/*'] });
  packages.forEach(({ name, dependencies }) => {
    const folder = name.replace(/^@.*\//, '');
    const path = join(dir, 'packages', folder);
    mkdirSync(path, { recursive: true });
    write(path, { name: folder, dependencies });
  });
}

function main() {
  const packages = shippedDependencies(ROOT);
  const dir = mkdtempSync(join(tmpdir(), 'audit-shipped-'));
  const npm = (...args) => spawnSync('npm', args, { cwd: dir, encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 });
  try {
    writeProject(dir, packages);
    const resolved = npm('install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund');
    if (resolved.status !== 0) {
      console.error(`npm could not resolve the packages' dependencies:\n${resolved.stderr}`);
      return 1;
    }
    let report;
    try {
      report = JSON.parse(npm('audit', '--json').stdout);
    } catch {
      report = undefined;
    }
    const audit = readAudit(report);
    if (!audit) {
      console.log(`::warning::npm's audit service gave no answer: the shipped packages were not checked. ${report?.message ?? ''}`);
      return 0;
    }
    audit.others.forEach(line => console.log(line));
    audit.failing.forEach(line => console.error(line));
    const checked = `${packages.length} packages with dependencies of their own`;
    if (audit.failing.length > 0) {
      console.error(`\nHigh or critical vulnerabilities in what users install, in ${checked}.`);
      return 1;
    }
    console.log(`No high or critical vulnerability in what users install (${checked}).`);
    return 0;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main());
