import process from 'node:process';

import { confirm } from '@inquirer/prompts';
import { Command } from 'commander';

import { CLI_COMMAND } from '../../../cli-command';
import { localessCliClient } from '../../../client';
import { printDiffReport } from '../../../diff-report';
import { reportError } from '../../../errors';
import { toSchemaExport, validate } from '../../../schema-lib';
import { getSession } from '../../../session';
import { pluralize } from '../../../utils';
import { verbose, VERBOSE_OPTION } from '../../../verbose';
import { diffSchemas, printSchemaDiffMismatches, reconcileSchemaDiff, SCHEMA_DIFF_LABELS } from '../diff-schemas';
import { loadSchemaConfig } from '../loader';
import { findPushProblems } from './check';
import { deprecatedFields, printPushLosses } from './losses';

type PushOptions = {
  dryRun?: boolean;
  yes?: boolean;
  all?: boolean;
};

export const schemaPushCommand = new Command('push')
  .description('Create and update code-defined schemas in your Localess space (schemas only in Localess are kept)')
  .argument('<entry>', 'Path to the entry file exporting defineConfig()')
  .option('--dry-run', 'Print what would change and send nothing')
  .option('-y, --yes', 'Skip the confirmation prompt of a push that takes content off the website')
  .option('-a, --all', 'Also print unchanged schemas in the preview')
  .option(...VERBOSE_OPTION)
  .action(async (entry: string, options: PushOptions) => {
    const session = await getSession();
    if (!session.isLoggedIn) {
      console.error('Not logged in');
      console.error(`Please log in first: ${CLI_COMMAND} login`);
      process.exit(1);
      return;
    }
    const client = localessCliClient({
      origin: session.origin,
      spaceId: session.space,
      token: session.token,
    });
    try {
      const config = await loadSchemaConfig(entry);
      const validation = validate(config);
      verbose(`validated ${pluralize(config.schemas.length, 'schema')}: ${pluralize(validation.issues.length, 'issue')}`);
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
      const remote = await client.getSchemas();
      const entries = diffSchemas(local, remote);
      verbose(`compared ${local.length} in code with ${remote.length} in Localess`);
      printDiffReport(
        entries.map(item => ({ label: item.id, status: item.status })),
        { all: options.all, noun: 'schema', labels: SCHEMA_DIFF_LABELS }
      );
      const stale = entries.filter(item => item.status === 'stale').length;
      if (stale > 0) {
        console.warn(
          stale === 1
            ? '1 schema only in Localess is kept. Delete it in the app if you no longer need it.'
            : `${stale} schemas only in Localess are kept. Delete them in the app if you no longer need them.`
        );
      }
      // The server's checks, run here first: a refused push is found before it is sent.
      const problems = findPushProblems(local, remote);
      verbose(`checked whether Localess would accept the push: ${pluralize(problems.length, 'problem')}`);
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
      const losses = await client.getPushLosses(local);
      if (!losses) {
        const deprecated = deprecatedFields(local);
        if (deprecated.length > 0) {
          console.error(
            `Deprecated fields need Localess 5.4.0 or later: ${deprecated.join(', ')}. This Localess would drop \`deprecated\`.`
          );
          console.error('Aborting: update Localess first.');
          process.exit(1);
          return;
        }
        if (updated > 0) console.warn('This Localess can not say whether the push takes content off your website: 5.4.0 and later can.');
      } else if (losses.length > 0) {
        printPushLosses(losses, remote);
      }
      if (options.dryRun) {
        console.log(`Dry run: would create ${created}, update ${updated} schemas (${unchanged} unchanged). Nothing was sent.`);
        return;
      }
      if (losses?.length && options.yes) verbose('confirmation: skipped by --yes');
      else if (losses?.length) {
        const proceed = await confirm({ message: 'Push anyway?', default: false });
        verbose(`confirmation: ${proceed ? 'yes' : 'no'}`);
        if (!proceed) {
          console.log('Aborted.');
          process.exit(1);
          return;
        }
      }
      const response = await client.pushSchemas(local);
      console.log(response.message);
      printSchemaDiffMismatches(reconcileSchemaDiff(entries, response));
    } catch (error) {
      reportError('Failed to push schemas', error);
      process.exit(1);
    }
  });
