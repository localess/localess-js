import process from 'node:process';

import { Command, Option } from 'commander';

import { reportError } from '../../../errors';
import { validate } from '../../../schema-lib';
import { pluralize } from '../../../utils';
import { verbose, VERBOSE_OPTION } from '../../../verbose';
import { loadSchemaConfig } from '../loader';

type ValidateOptions = {
  format?: 'text' | 'json';
};

export const schemaValidateCommand = new Command('validate')
  .description('Validate schema definitions without contacting Localess (no login required)')
  .argument('<entry>', 'Path to the entry file exporting defineConfig()')
  .addOption(new Option('--format <format>', 'Output format').choices(['text', 'json']).default('text'))
  .option(...VERBOSE_OPTION)
  .action(async (entry: string, options: ValidateOptions) => {
    try {
      const config = await loadSchemaConfig(entry);
      const result = validate(config);
      verbose(`validated ${pluralize(config.schemas.length, 'schema')}: ${pluralize(result.issues.length, 'issue')}`);
      if (options.format === 'json') {
        console.log(JSON.stringify(result, null, 2));
      } else {
        for (const issue of result.issues) {
          const line = `${issue.severity.toUpperCase()} ${issue.code} ${issue.path} — ${issue.message}`;
          if (issue.severity === 'error') console.error(line);
          else console.log(line);
        }
        if (result.ok) {
          console.log(`Valid: ${pluralize(config.schemas.length, 'schema')}, ${pluralize(result.issues.length, 'issue')}`);
        } else {
          const errors = result.issues.filter(issue => issue.severity === 'error').length;
          console.error(`Validation failed: ${pluralize(errors, 'error')}`);
        }
      }
      if (!result.ok) {
        process.exit(1);
      }
    } catch (error) {
      reportError('Failed to validate schemas', error);
      process.exit(1);
    }
  });
