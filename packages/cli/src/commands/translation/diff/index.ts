import { Command, Option } from 'commander';

import { CLI_COMMAND } from '../../../cli-command';
import { localessCliClient } from '../../../client';
import { DIFF_FAILED_EXIT_CODE, exitDiffUsageErrors, printDiffReport } from '../../../diff-report';
import { reportError } from '../../../errors';
import { TranslationFileFormat, zLocaleTranslationsSchema } from '../../../models';
import { getSession } from '../../../session';
import { verbose, VERBOSE_OPTION } from '../../../verbose';
import { diffTranslations } from '../diff-translations';
import { flattenNested, readTranslationsFile } from '../read-translations-file';

export type TranslationsDiffOptions = {
  path: string;
  format: TranslationFileFormat;
  all?: boolean;
};

/** Direction-neutral: the same difference means "push would add it" or "pull would remove it". */
const TRANSLATION_DIFF_LABELS = { create: 'Only in file', update: 'Different', stale: 'Only in Localess' };

export const translationDiffCommand = new Command('diff')
  .argument('<locale>', 'Locale to diff')
  .description('Compare a local translations file with the values stored in your Localess space (exit 1 on drift, 2 on failure)')
  .requiredOption('-p, --path <path>', 'Path to the translations file to compare')
  .addOption(
    new Option('-f, --format <format>', 'File format').choices(Object.values(TranslationFileFormat)).default(TranslationFileFormat.FLAT)
  )
  .option('-a, --all', 'Also print unchanged keys')
  .option(...VERBOSE_OPTION)
  .exitOverride(exitDiffUsageErrors)
  .action(async (locale: string, options: TranslationsDiffOptions) => {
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
      const parsed = await readTranslationsFile(options.path);
      const result = zLocaleTranslationsSchema.safeParse(options.format === TranslationFileFormat.NESTED ? flattenNested(parsed) : parsed);
      if (!result.success) {
        console.error(`Values must be strings: ${result.error.issues.map(issue => issue.path.join('.')).join(', ')}`);
        process.exit(DIFF_FAILED_EXIT_CODE);
        return;
      }
      const local = result.data;

      // A locale the space lacks answers 400, explained by the client's error box.
      const remote = await client.getTranslationValues(locale);
      const entries = diffTranslations(local, remote);
      verbose(`compared ${Object.keys(local).length} keys in the file with ${Object.keys(remote).length} in Localess`);
      const { drift } = printDiffReport(
        entries.map(item => ({ label: item.key, status: item.status })),
        { all: options.all, noun: 'translation', labels: TRANSLATION_DIFF_LABELS }
      );
      if (drift > 0) {
        process.exit(1);
      }
    } catch (error) {
      reportError('Failed to diff translations', error);
      process.exit(DIFF_FAILED_EXIT_CODE);
    }
  });
