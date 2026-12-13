import { confirm } from '@inquirer/prompts';
import chalk from 'chalk';
import { Command } from 'commander';

import { localessCliClient } from '../../../client';
import { readFile } from '../../../file';
import {
  LocalessApiError,
  type TranslationActionResponse,
  TranslationFileFormat,
  Translations,
  TranslationUpdateType,
  zTranslationUpdateTypeSchema,
} from '../../../models';
import { getSession } from '../../../session';
import {
  findLongValues,
  findValueProblems,
  flattenNested,
  isPlainObject,
  isTranslationKey,
  MAX_REQUEST_BYTES,
  planPush,
  requestBytes,
  TRANSLATION_VALUE_MAX_LENGTH,
} from './plan';

export type TranslationsPushOptions = {
  path: string;
  format: TranslationFileFormat;
  type: TranslationUpdateType;
  dryRun?: boolean;
  yes?: boolean;
  verbose?: boolean;
};

function pluralize(count: number, noun = 'translation'): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/**
 * Per-type wording. `what` names what the push acts on *including its scope*, so the preview, the
 * prompt and the summary all say whether one locale or every locale is affected.
 */
const PUSH_TYPE_LABELS: Record<
  TranslationUpdateType,
  { verb: string; symbol: string; color: (text: string) => string; what: (count: number, locale: string) => string }
> = {
  [TranslationUpdateType.ADD_MISSING]: {
    verb: 'add',
    symbol: '+',
    color: chalk.green,
    what: (count, locale) => `${pluralize(count)} in locale "${locale}"`,
  },
  [TranslationUpdateType.UPDATE_EXISTING]: {
    verb: 'update',
    symbol: '~',
    color: chalk.yellow,
    what: (count, locale) => `${pluralize(count)} in locale "${locale}"`,
  },
  [TranslationUpdateType.DELETE_MISSING_KEY]: {
    verb: 'delete',
    symbol: '-',
    color: chalk.red,
    what: count => `${pluralize(count, 'translation key')} in every locale`,
  },
};

function printKeys(ids: string[], type: TranslationUpdateType): void {
  const { symbol, color } = PUSH_TYPE_LABELS[type];
  for (const id of ids) {
    console.log(color(`  ${symbol} ${id}`));
  }
}

export const translationPushCommand = new Command('push')
  .argument('<locale>', 'Locale to push')
  .description('Compare a locale file with Localess and send one kind of change: new keys, changed values, or deleted keys')
  .requiredOption('-p, --path <path>', 'Path to the translations file to push')
  .option('-f, --format <format>', `File format. Possible values are : ${Object.values(TranslationFileFormat)}`, TranslationFileFormat.FLAT)
  .option(
    '-t, --type <type>',
    `Push type. Possible values are : ${Object.values(TranslationUpdateType)}`,
    TranslationUpdateType.ADD_MISSING
  )
  .option('--dry-run', 'Print what would change and send nothing')
  .option('-y, --yes', 'Skip the confirmation prompt of update-existing and delete-missing-key')
  .option('-v, --verbose', 'Print verbose debug output')
  .action(async (locale: string, options: TranslationsPushOptions) => {
    if (options.verbose) {
      console.log('Pushing translations with arguments:', locale);
      console.log('Pushing translations with options:', options);
    }
    if (!zTranslationUpdateTypeSchema.safeParse(options.type).success) {
      console.error('Invalid type provided. Possible values are :', Object.values(TranslationUpdateType));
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

    if (options.dryRun) {
      console.warn('Dry run mode enabled: No changes will be made.');
    }

    console.log('Reading translations file from:', options.path);
    const fileContent = await readFile(options.path);
    const parsed: unknown = JSON.parse(fileContent);
    // An array's "keys" are 0, 1, …: delete-missing-key would plan the deletion of every key in the space.
    if (!isPlainObject(parsed)) {
      console.error('The translations file must be a JSON object of key → value.');
      process.exit(1);
      return;
    }
    const flat = options.format === TranslationFileFormat.NESTED ? flattenNested(parsed) : parsed;

    // What Localess would refuse, found before any request: it stores no empty value and no non-string.
    const badValues = findValueProblems(flat);
    if (badValues.length > 0) {
      console.error(`Values must be non-empty strings: ${badValues.join(', ')}`);
      process.exit(1);
      return;
    }
    const translationValues = flat as Translations;
    const longValues = findLongValues(translationValues);
    if (longValues.length > 0) {
      console.error(`Values longer than ${TRANSLATION_VALUE_MAX_LENGTH} characters: ${longValues.join(', ')}`);
      process.exit(1);
      return;
    }
    // Every key Localess has, absent from an empty file, would be deleted in every locale.
    if (options.type === TranslationUpdateType.DELETE_MISSING_KEY && Object.keys(translationValues).length === 0) {
      console.error('The file has no keys: delete-missing-key would delete every key in the space.');
      process.exit(1);
      return;
    }

    const { verb, what } = PUSH_TYPE_LABELS[options.type];
    try {
      // Keys are space-wide: only the default locale's file holds them all; any other file lacks the keys
      // nobody has translated into it yet, and they would be deleted in every locale.
      if (options.type === TranslationUpdateType.DELETE_MISSING_KEY) {
        const space = await client.getSpace();
        const defaultLocale = space.defaultLocale?.id;
        if (!defaultLocale) {
          console.error(
            "Localess didn't send the space's default locale, so delete-missing-key can't check the file. Nothing was deleted."
          );
          process.exit(1);
          return;
        }
        if (locale !== defaultLocale) {
          console.error(
            `delete-missing-key deletes keys in every locale, so it needs the default locale's file: run it with "${defaultLocale}".`
          );
          process.exit(1);
          return;
        }
      }

      const keys = await client.getTranslationKeys();
      const values = options.type === TranslationUpdateType.UPDATE_EXISTING ? await client.getTranslationValues(locale) : undefined;
      const plan = planPush(options.type, translationValues, { keys, values });

      if (options.type === TranslationUpdateType.ADD_MISSING) {
        const invalid = plan.filter(key => !isTranslationKey(key));
        if (invalid.length > 0) {
          console.error(
            `Invalid translation keys: ${invalid.join(', ')}. A key starts with a letter, ends with a letter or digit, and uses only letters, digits, -, _ and . (at most 150).`
          );
          process.exit(1);
          return;
        }
      }

      if (plan.length === 0) {
        console.log(chalk.dim(`No translations to ${verb} for locale "${locale}".`));
        return;
      }
      const planned: Translations = Object.fromEntries(plan.map(key => [key, translationValues[key]]));
      const bytes = requestBytes(options.type === TranslationUpdateType.DELETE_MISSING_KEY ? { keys: plan } : { values: planned });
      if (bytes > MAX_REQUEST_BYTES) {
        console.error(
          `The change is ${(bytes / 1024 / 1024).toFixed(1)} MB; Localess takes at most 5 MB in one request. Push the file in parts (several files, one push each).`
        );
        process.exit(1);
        return;
      }
      if (options.dryRun) {
        console.log(`Dry run: would ${verb} ${what(plan.length, locale)}:`);
        printKeys(plan, options.type);
        return;
      }

      const needsConfirmation = options.type !== TranslationUpdateType.ADD_MISSING && !options.yes;
      if (needsConfirmation) {
        console.log(`This will ${verb} ${what(plan.length, locale)}:`);
        printKeys(plan, options.type);
        const message = {
          [TranslationUpdateType.UPDATE_EXISTING]: `Overwrite ${pluralize(plan.length)} in Localess? Edits made in Localess since your last pull will be lost.`,
          [TranslationUpdateType.DELETE_MISSING_KEY]: `Delete ${pluralize(plan.length, 'translation key')} from Localess, in every locale? This can't be undone.`,
        }[options.type as Exclude<TranslationUpdateType, TranslationUpdateType.ADD_MISSING>];
        const proceed = await confirm({ message, default: false });
        if (!proceed) {
          console.log('Aborted.');
          process.exit(1);
          return;
        }
      }

      let response: TranslationActionResponse;
      if (options.type === TranslationUpdateType.ADD_MISSING) response = await client.createTranslationKeys(locale, planned);
      else if (options.type === TranslationUpdateType.UPDATE_EXISTING) response = await client.updateTranslationValues(locale, planned);
      else response = await client.deleteTranslationKeys(plan);

      console.log(chalk.green(response.message));
      if (!needsConfirmation) printKeys(response.keys, options.type);
      if (response.skipped.length > 0) {
        console.log(chalk.dim(`Skipped (changed in Localess since the read): ${response.skipped.join(', ')}`));
      }
    } catch (error) {
      if (!(error instanceof LocalessApiError)) {
        console.error('Failed to push translations to Localess:', error);
      }
      process.exit(1);
    }
  });
