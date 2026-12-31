import process from 'node:process';

import { Command } from 'commander';

import { CLI_COMMAND } from '../../../cli-command';
import { localessCliClient } from '../../../client';
import { DIFF_FAILED_EXIT_CODE, exitDiffUsageErrors, printDiffReport } from '../../../diff-report';
import { reportError } from '../../../errors';
import { toSchemaExport, validate } from '../../../schema-lib';
import { getSession } from '../../../session';
import { pluralize } from '../../../utils';
import { verbose, VERBOSE_OPTION } from '../../../verbose';
import { describeSchemaChange, diffSchemas, SCHEMA_DIFF_LABELS } from '../diff-schemas';
import { loadSchemaConfig } from '../loader';
import { findPushProblems } from '../push/check';
import { notInCode, printKept } from '../push/left-out';
import { deprecatedNotKept, LOSSES_UNKNOWN, lossWarning, printPushLosses } from '../push/losses';
import { hasDeprecations, printDeprecations } from './deprecations';

type DiffOptions = {
  all?: boolean;
};

export const schemaDiffCommand = new Command('diff')
  .description('Compare code-defined schemas with your Localess space (exit 1 on drift, 2 on failure)')
  .argument('<entry>', 'Path to the entry file exporting defineConfig()')
  .option('-a, --all', 'Also print unchanged schemas')
  .option(...VERBOSE_OPTION)
  .exitOverride(exitDiffUsageErrors)
  .action(async (entry: string, options: DiffOptions) => {
    const session = await getSession();
    if (!session.isLoggedIn) {
      console.error('Not logged in');
      console.error(`Please log in first: ${CLI_COMMAND} login`);
      process.exit(DIFF_FAILED_EXIT_CODE);
      return;
    }
    const client = localessCliClient({
      origin: session.origin,
      spaceId: session.space,
      token: session.token,
    });
    try {
      const config = await loadSchemaConfig(entry);
      const local = toSchemaExport(config);
      const remote = await client.getSchemas();
      const entries = diffSchemas(local, remote);
      verbose(`compared ${local.length} in code with ${remote.length} in Localess`);
      // The same checks as `schema push`: a push Localess would refuse is shown here too.
      const problems = findPushProblems(local, remote);
      verbose(`checked whether Localess would accept a push: ${pluralize(problems.length, 'problem')}`);
      const sends = entries.some(item => item.status === 'create' || item.status === 'update');
      const invalid = sends ? validate(config).issues.filter(it => it.severity === 'error') : [];
      // What it would take off the website; Localess answers only for schemas it could take. The push asks for new schemas
      // too: an older Localess, which can't answer, would drop their `deprecated`.
      const updates = entries.some(item => item.status === 'update');
      const refused = problems.length > 0 || invalid.length > 0;
      const answer = sends && !refused ? await client.getPushLosses(local) : undefined;
      const losses = answer ?? [];
      const { drift } = printDiffReport(
        entries.map(item => ({
          label: item.id,
          status: item.status,
          details: item.changes?.map(change => ({
            ...describeSchemaChange(change),
            warning: change.field === undefined && change.value === undefined ? undefined : lossWarning(losses, item.id, change),
          })),
        })),
        { all: options.all, noun: 'schema', labels: SCHEMA_DIFF_LABELS }
      );
      if (losses.length > 0) printPushLosses(losses, remote, local);
      // Localess answers only for schemas it could take, as above.
      const stale = entries.some(item => item.status === 'stale') && problems.length === 0 && validate(config).ok;
      if (stale) printKept(notInCode((await client.getLeftOut(local)) ?? [], remote));
      if (hasDeprecations(remote)) printDeprecations((await client.getDeprecations()) ?? []);
      if (problems.length > 0) {
        console.error('Localess would refuse a push:');
        for (const problem of problems) console.error(`  ${problem}`);
      }
      if (invalid.length > 0) {
        console.error('A push would stop at these validation errors:');
        for (const issue of invalid) console.error(`  ${issue.code} ${issue.path} — ${issue.message}`);
      }
      if (updates && refused) console.warn('Not checked whether the push takes content off your website: fix these first.');
      else if (sends && !refused && !answer) {
        const dropped = deprecatedNotKept(local);
        if (dropped) console.warn(dropped);
        if (updates) console.warn(LOSSES_UNKNOWN);
      }
      if (drift > 0 || problems.length > 0) {
        process.exit(1);
      }
    } catch (error) {
      reportError('Failed to diff schemas', error);
      process.exit(DIFF_FAILED_EXIT_CODE);
    }
  });
