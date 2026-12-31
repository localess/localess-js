import process from 'node:process';

import { Command } from 'commander';

import { ask } from '../../../ask';
import { CLI_COMMAND } from '../../../cli-command';
import { localessCliClient } from '../../../client';
import { printDiffReport } from '../../../diff-report';
import { reportError } from '../../../errors';
import { toSchemaExport, validate } from '../../../schema-lib';
import { getSession } from '../../../session';
import { pluralize } from '../../../utils';
import { verbose, VERBOSE_OPTION } from '../../../verbose';
import { describeSchemaChange, diffSchemas, printSchemaDiffMismatches, reconcileSchemaDiff, SCHEMA_DIFF_LABELS } from '../diff-schemas';
import { loadSchemaConfig } from '../loader';
import { findPushProblems } from './check';
import {
  chooseDeletions,
  DELETE_OPTION,
  DELETE_UNKNOWN,
  deletedUnasked,
  notInCode,
  printDeletions,
  printKept,
  printKeptUnknown,
  printStillThere,
} from './left-out';
import { deprecatedNotKept, LOSSES_UNKNOWN, notAccepted, printPushLosses, warnUndeprecated } from './losses';

type PushOptions = {
  dryRun?: boolean;
  acceptDataLoss?: boolean;
  deleteSchemasNotInCode?: boolean;
  all?: boolean;
};

export const schemaPushCommand = new Command('push')
  .description('Create and update code-defined schemas in your Localess space (used schemas only in Localess are always kept)')
  .argument('<entry>', 'Path to the entry file exporting defineConfig()')
  .option('--dry-run', 'Print what would change and send nothing (exit 1 when documents would lose content)')
  .option('--accept-data-loss', 'Push without asking although documents lose content, which leaves the website')
  .option(
    DELETE_OPTION,
    'Then delete the schemas that are not in your code and that nothing uses (asks first for one that is not deprecated)'
  )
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
        entries.map(item => ({ label: item.id, status: item.status, details: item.changes?.map(describeSchemaChange) })),
        { all: options.all, noun: 'schema', labels: SCHEMA_DIFF_LABELS }
      );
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
      const deletes = Boolean(options.deleteSchemasNotInCode);
      const stale = count('stale');
      const found = stale > 0 ? await client.getLeftOut(local) : [];
      if (!found && deletes) {
        console.error(DELETE_UNKNOWN);
        console.error('Aborting: update Localess first, or push without it.');
        process.exit(1);
        return;
      }
      const leftOut = notInCode(found ?? [], remote);
      if (!found) printKeptUnknown(stale);
      else if (deletes) printDeletions(leftOut);
      else printKept(leftOut);
      const deletable = deletes && leftOut.some(it => !it.used);
      if (created + updated === 0 && !deletable) {
        console.log(`No schemas to create${deletes ? ', update or delete' : ' or update'} (${unchanged} unchanged).`);
        return;
      }
      const losses = created + updated > 0 ? await client.getPushLosses(local) : [];
      if (!losses) {
        const dropped = deprecatedNotKept(local);
        if (dropped) {
          console.error(dropped);
          console.error('Aborting: update Localess first.');
          process.exit(1);
          return;
        }
        if (updated > 0) console.warn(LOSSES_UNKNOWN);
      } else if (losses.length > 0) {
        printPushLosses(losses, remote, local);
      }
      warnUndeprecated(local, remote);
      if (options.dryRun) {
        // One that is not deprecated is deleted only after a yes, which nobody gave.
        const deleted = deletes ? `, delete ${deletedUnasked(leftOut).length}` : '';
        console.log(`Dry run: would create ${created}, update ${updated}${deleted} schemas (${unchanged} unchanged). Nothing was sent.`);
        // As the push itself in a pipeline, which has nobody to ask.
        if (losses?.length && !options.acceptDataLoss) {
          console.error(notAccepted(losses));
          process.exit(1);
        }
        return;
      }
      if (losses?.length && options.acceptDataLoss) verbose('confirmation: skipped by --accept-data-loss');
      else if (losses?.length) {
        const proceed = await ask('Push anyway?');
        if (!proceed) {
          if (proceed === undefined) console.error(notAccepted(losses));
          else console.log('Aborted.');
          process.exit(1);
          return;
        }
      }
      const deleting = deletes ? await chooseDeletions(leftOut) : [];
      if (created + updated + deleting.length === 0) {
        console.log(`No schemas to create, update or delete (${unchanged} unchanged).`);
        printStillThere(leftOut);
        return;
      }
      const response = await client.pushSchemas(local, losses, deleting);
      console.log(response.message);
      if (deletes) printStillThere(leftOut, deleting, response);
      printSchemaDiffMismatches(reconcileSchemaDiff(entries, response));
    } catch (error) {
      reportError('Failed to push schemas', error);
      process.exit(1);
    }
  });
