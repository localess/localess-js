import { Command, Option } from 'commander';

import { CLI_COMMAND } from '../../../cli-command';
import { localessCliClient } from '../../../client';
import { reportError } from '../../../errors';
import { writeFile } from '../../../file';
import { TranslationFileFormat } from '../../../models';
import { getSession } from '../../../session';
import { pluralize, sortObjectKeys, toNestedTranslations } from '../../../utils';
import { VERBOSE_OPTION } from '../../../verbose';

export type TranslationsPullOptions = {
  path: string;
  format: TranslationFileFormat;
};

export const translationPullCommand = new Command('pull')
  .argument('<locale>', 'Locale to pull')
  .description('Pull the translations stored in Localess for one locale (keys without a value in it are left out)')
  .requiredOption('-p, --path <path>', 'Path where the translations file will be saved')
  .addOption(
    new Option('-f, --format <format>', 'File format').choices(Object.values(TranslationFileFormat)).default(TranslationFileFormat.FLAT)
  )
  .option(...VERBOSE_OPTION)
  .action(async (locale: string, options: TranslationsPullOptions) => {
    const session = await getSession();
    if (!session.isLoggedIn) {
      console.error('Not logged in');
      console.error(`Please log in first: ${CLI_COMMAND} login`);
      process.exit(1);
    }
    const client = localessCliClient({
      origin: session.origin,
      spaceId: session.space,
      token: session.token,
    });

    try {
      // A locale the space lacks answers 400, explained by the client's error box.
      const translations = await client.getTranslationValues(locale);

      let saved = Object.keys(translations).length;
      if (options.format === TranslationFileFormat.FLAT) {
        await writeFile(options.path, JSON.stringify(sortObjectKeys(translations), null, 2));
      } else if (options.format === TranslationFileFormat.NESTED) {
        const { nested, dropped } = toNestedTranslations(translations);
        saved -= dropped.length;
        if (dropped.length > 0) {
          console.warn(
            `The nested format can't hold a value for a key that is also the parent of other keys. Left out: ${dropped.join(', ')}. Use --format flat to keep them.`
          );
        }
        await writeFile(options.path, JSON.stringify(sortObjectKeys(nested), null, 2));
      }
      console.log(`Saved ${pluralize(saved, 'translation')} for "${locale}" to ${options.path}`);
    } catch (error) {
      reportError('Failed to pull translations from Localess', error);
      process.exit(1);
    }
  });
