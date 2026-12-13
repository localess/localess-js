import process from 'node:process';

import { Command } from 'commander';

import { localessCliClient } from '../../../client';
import { printDiffReport } from '../../../diff-report';
import { LocalessApiError } from '../../../models';
import { getSession } from '../../../session';
import { diffSchemas, printSchemaDiffMismatches, reconcileSchemaDiff, SCHEMA_DIFF_LABELS } from '../diff-schemas';
import { loadSchemaConfig } from '../loader';
import { toSchemaExport, validate } from '../schema-lib';
import { findPushProblems } from './check';

type PushOptions = {
  dryRun?: boolean;
  all?: boolean;
  verbose?: boolean;
};

export const schemaPushCommand = new Command('push')
  .description('Create and update code-defined schemas in your Localess space (schemas only in Localess are kept)')
  .argument('<entry>', 'Path to the entry file exporting defineConfig()')
  .option('--dry-run', 'Print what would change and send nothing')
  .option('-a, --all', 'Also print unchanged schemas in the preview')
  .option('-v, --verbose', 'Print verbose debug output')
  .action(async (entry: string, options: PushOptions) => {
    const session = await getSession();
    if (!session.isLoggedIn) {
      console.error('Not logged in');
      console.error('Please log in first using "localess login" command');
      process.exit(1);
      return;
    }
    const client = localessCliClient({
      origin: session.origin,
      spaceId: session.space,
      token: session.token,
      ...(options.verbose ? { debug: true } : {}),
    });
    try {
      const config = await loadSchemaConfig(entry);
      const validation = validate(config);
      for (const issue of validation.issues) {
        const line = `${issue.severity.toUpperCase()} ${issue.code} ${issue.path} — ${issue.message}`;
        if (issue.severity === 'error') console.error(line);
        else console.warn(line);
      }
      if (!validation.ok) {
        console.error('Aborting: fix validation errors before pushing.');
        process.exit(1);
        return;
      }
      const local = toSchemaExport(config);
      console.log('Fetching schemas from Localess...');
      const remote = await client.getSchemas();
      const entries = diffSchemas(local, remote);
      printDiffReport(
        entries.map(item => ({ label: item.id, status: item.status })),
        { all: options.all, noun: 'schema', labels: SCHEMA_DIFF_LABELS }
      );
      const stale = entries.filter(item => item.status === 'stale').map(item => item.id);
      if (stale.length > 0) {
        console.warn(`Only in Localess (kept; delete them in the app): ${stale.join(', ')}`);
      }
      // The server's checks, run here first: a refused push is found before it is sent.
      const problems = findPushProblems(local, remote);
      if (problems.length > 0) {
        for (const problem of problems) console.error(problem);
        console.error('Aborting: fix these before pushing.');
        process.exit(1);
        return;
      }
      const count = (status: string) => entries.filter(item => item.status === status).length;
      const [created, updated, unchanged] = [count('create'), count('update'), count('unchanged')];
      if (created + updated === 0) {
        console.log(`No schemas to create or update (${unchanged} unchanged).`);
        return;
      }
      if (options.dryRun) {
        console.log(`[DryRun] Would create ${created}, update ${updated} schemas (${unchanged} unchanged)`);
        return;
      }
      const response = await client.pushSchemas(local);
      console.log(response.message);
      printSchemaDiffMismatches(reconcileSchemaDiff(entries, response));
    } catch (error) {
      if (!(error instanceof LocalessApiError)) {
        console.error('Failed to push schemas:', error);
      }
      process.exit(1);
    }
  });
