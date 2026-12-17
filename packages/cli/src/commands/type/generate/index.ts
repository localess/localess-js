import { join } from 'node:path';
import process from 'node:process';

import { Command } from 'commander';

import { localessCliClient } from '../../../client';
import { reportError } from '../../../errors';
import { DEFAULT_CONFIG_DIR, writeFile } from '../../../file';
import { getSession } from '../../../session';
import { pluralize } from '../../../utils';
import { VERBOSE_OPTION } from '../../../verbose';
import { generateTypes } from './generator';

const TYPES_PATH = join(DEFAULT_CONFIG_DIR, 'localess.d.ts');

type TypesOptions = {
  path: string;
  prefix?: string;
};

export const typeGenerateCommand = new Command('generate')
  .description('Generate types for your schemas')
  .option('-p, --path <path>', 'File to write the generated types to', TYPES_PATH)
  .option('--prefix <prefix>', 'Prefix to prepend to all generated type names')
  .option(...VERBOSE_OPTION)
  .action(async (options: TypesOptions) => {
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
    });

    try {
      const specification = await client.getSchemas();
      const content = generateTypes(specification, options.prefix);
      await writeFile(options.path, content);
      console.log(`Types for ${pluralize(specification.length, 'schema')} written to ${options.path}`);
    } catch (error) {
      reportError('Failed to generate types', error);
      process.exit(1);
    }
  });
