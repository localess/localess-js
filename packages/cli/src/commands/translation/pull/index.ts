import { Command } from 'commander';

import { localessCliClient } from '../../../client';
import { writeFile } from '../../../file';
import { LocalessApiError, TranslationFileFormat } from '../../../models';
import { getSession } from '../../../session';
import { sortObjectKeys, toNestedTranslations } from '../../../utils';

export type TranslationsPullOptions = {
  path: string;
  format: TranslationFileFormat;
  verbose?: boolean;
};

export const translationPullCommand = new Command('pull')
  .argument('<locale>', 'Locale to pull')
  .description('Pull the translations stored in Localess for one locale (keys without a value in it are left out)')
  .requiredOption('-p, --path <path>', 'Path where the translations file will be saved')
  .option('-f, --format <format>', `File format. Possible values are : ${Object.values(TranslationFileFormat)}`, TranslationFileFormat.FLAT)
  .option('-v, --verbose', 'Print verbose debug output')
  .action(async (locale: string, options: TranslationsPullOptions) => {
    console.log('Pulling translations with arguments:', locale);
    console.log('Pulling translations with options:', options);
    if (!Object.values(TranslationFileFormat).includes(options.format)) {
      console.error('Invalid format provided. Possible values are :', Object.values(TranslationFileFormat));
      process.exit(1);
    }
    const session = await getSession();
    if (!session.isLoggedIn) {
      console.error('Not logged in');
      console.error('Please log in first using "localess login" command');
      process.exit(1);
    }
    const client = localessCliClient({
      origin: session.origin,
      spaceId: session.space,
      token: session.token,
      ...(options.verbose ? { debug: true } : {}),
    });

    console.log('Pulling translations from Localess for locale:', locale);
    try {
      // A locale the space lacks answers 400, explained by the client's error box.
      const translations = await client.getTranslationValues(locale);

      console.log('Saving translations in file:', options.path);
      if (options.format === TranslationFileFormat.FLAT) {
        await writeFile(options.path, JSON.stringify(sortObjectKeys(translations), null, 2));
      } else if (options.format === TranslationFileFormat.NESTED) {
        const { nested, dropped } = toNestedTranslations(translations);
        if (dropped.length > 0) {
          console.warn(
            `${dropped.length} key(s) are also parents of other keys and can't hold a value in the nested format; their values were left out: ${dropped.join(', ')}. Use --format flat to keep them.`
          );
        }
        await writeFile(options.path, JSON.stringify(sortObjectKeys(nested), null, 2));
      }
      console.log('Successfully saved translations from Localess');
    } catch (error) {
      if (!(error instanceof LocalessApiError)) {
        console.error('Failed to pull translations from Localess:', error);
      }
      process.exit(1);
    }
  });
