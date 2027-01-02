import type { Translations } from '@localess/model';
import { Command, Option } from 'commander';

import { ask } from '../../../ask';
import { CLI_COMMAND } from '../../../cli-command';
import { localessCliClient } from '../../../client';
import { chalk } from '../../../color';
import { reportError } from '../../../errors';
import { type TranslationActionResponse, TranslationFileFormat, TranslationUpdateType } from '../../../models';
import { getSession } from '../../../session';
import { pluralize } from '../../../utils';
import { verbose, VERBOSE_OPTION } from '../../../verbose';
import { flattenNested, readTranslationsFile } from '../read-translations-file';
import {
  findLongValues,
  findValueProblems,
  isTranslationKey,
  keysWithoutValue,
  MAX_REQUEST_BYTES,
  MAX_REQUEST_KEYS,
  parentKeys,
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
};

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
    what: (count, locale) => `${pluralize(count, 'translation')} in locale "${locale}"`,
  },
  [TranslationUpdateType.UPDATE_EXISTING]: {
    verb: 'update',
    symbol: '~',
    color: chalk.yellow,
    what: (count, locale) => `${pluralize(count, 'translation')} in locale "${locale}"`,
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
  .addOption(
    new Option('-f, --format <format>', 'File format').choices(Object.values(TranslationFileFormat)).default(TranslationFileFormat.FLAT)
  )
  .addOption(
    new Option('-t, --type <type>', 'Kind of change to send')
      .choices(Object.values(TranslationUpdateType))
      .default(TranslationUpdateType.ADD_MISSING)
  )
  .option('--dry-run', 'Print what would change and send nothing')
  .option('-y, --yes', 'Skip the confirmation prompt of update-existing and delete-missing-key')
  .option(...VERBOSE_OPTION)
  .action(async (locale: string, options: TranslationsPushOptions) => {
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

    const { verb, what } = PUSH_TYPE_LABELS[options.type];
    try {
      const parsed = await readTranslationsFile(options.path);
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

      // The keys read for the plan belong to no locale, so without this check add-missing would plan a locale the
      // space doesn't have, and a dry run or a push with nothing to add would succeed.
      const space = await client.getSpace();
      if (!space.locales.some(it => it.id === locale)) {
        console.error(
          `Locale "${locale}" is not in this space. Its locales: ${space.locales.map(it => it.id).join(', ')}. Add it in the app first, in Settings → Locales.`
        );
        process.exit(1);
        return;
      }

      // Keys are space-wide, so a delete reaches every locale: the default locale's file is the one to compare with, and
      // only keys with a value in it count (`pull` leaves the others out, though other locales may have them).
      if (options.type === TranslationUpdateType.DELETE_MISSING_KEY) {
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
      const values = options.type === TranslationUpdateType.ADD_MISSING ? undefined : await client.getTranslationValues(locale);
      let plan = planPush(options.type, translationValues, { keys, values });
      if (options.type === TranslationUpdateType.DELETE_MISSING_KEY && options.format === TranslationFileFormat.NESTED) {
        const parents = parentKeys(plan, translationValues);
        if (parents.length > 0) {
          const skip = new Set(parents);
          plan = plan.filter(key => !skip.has(key));
          console.log(
            chalk.dim(
              `Not deleting ${pluralize(parents.length, 'key')} that a nested file can't hold beside ${parents.length === 1 ? 'its' : 'their'} child keys: ${parents.join(', ')}`
            )
          );
        }
      }
      verbose(
        `planned ${options.type}: ${pluralize(plan.length, 'key')} to ${verb}, from ${Object.keys(translationValues).length} in the file and ${keys.length} in Localess`
      );
      if (options.type === TranslationUpdateType.DELETE_MISSING_KEY && values) {
        const kept = keysWithoutValue(translationValues, { keys, values });
        if (kept.length > 0) {
          console.log(
            chalk.dim(
              `Not deleting ${pluralize(kept.length, 'key')} with no "${locale}" value (a pulled "${locale}" file never has them; delete them in Localess if unused): ${kept.join(', ')}`
            )
          );
        }
      }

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
      if (plan.length > MAX_REQUEST_KEYS) {
        console.error(
          `The change has ${plan.length} keys; Localess takes at most ${MAX_REQUEST_KEYS} in one request. Push the file in parts (several files, one push each).`
        );
        process.exit(1);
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
          [TranslationUpdateType.UPDATE_EXISTING]: `Overwrite ${pluralize(plan.length, 'translation')} in Localess? Edits made in Localess since your last pull will be lost.`,
          [TranslationUpdateType.DELETE_MISSING_KEY]: `Delete ${pluralize(plan.length, 'translation key')} from Localess, in every locale? This can't be undone.`,
        }[options.type as Exclude<TranslationUpdateType, TranslationUpdateType.ADD_MISSING>];
        const proceed = await ask(message);
        if (!proceed) {
          if (proceed === undefined) console.error('Nothing was sent: run it in a terminal to confirm, or with --yes.');
          else console.log('Aborted.');
          process.exit(1);
          return;
        }
      } else if (options.yes) {
        verbose('confirmation: skipped by --yes');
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
      reportError('Failed to push translations to Localess', error);
      process.exit(1);
    }
  });
