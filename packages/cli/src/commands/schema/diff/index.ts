import process from 'node:process';

import { Command } from 'commander';

import { CLI_COMMAND } from '../../../cli-command';
import { localessCliClient } from '../../../client';
import { DIFF_FAILED_EXIT_CODE, exitDiffUsageErrors, printDiffReport } from '../../../diff-report';
import { reportError } from '../../../errors';
import { toSchemaExport } from '../../../schema-lib';
import { getSession } from '../../../session';
import { pluralize } from '../../../utils';
import { verbose, VERBOSE_OPTION } from '../../../verbose';
import { diffSchemas, SCHEMA_DIFF_LABELS } from '../diff-schemas';
import { loadSchemaConfig } from '../loader';
import { findPushProblems } from '../push/check';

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
      const { drift } = printDiffReport(
        entries.map(item => ({ label: item.id, status: item.status })),
        { all: options.all, noun: 'schema', labels: SCHEMA_DIFF_LABELS }
      );
      // The same checks as `schema push`: a push Localess would refuse is shown here too.
      const problems = findPushProblems(local, remote);
      verbose(`checked whether Localess would accept a push: ${pluralize(problems.length, 'problem')}`);
      if (problems.length > 0) {
        console.error('Localess would refuse a push:');
        for (const problem of problems) console.error(`  ${problem}`);
      }
      if (drift > 0 || problems.length > 0) {
        process.exit(1);
      }
    } catch (error) {
      reportError('Failed to diff schemas', error);
      process.exit(DIFF_FAILED_EXIT_CODE);
    }
  });
