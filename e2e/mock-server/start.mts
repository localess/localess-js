import { parseArgs } from 'node:util';

import { startMockServer } from './server.mts';

const { values } = parseArgs({
  options: {
    port: { type: 'string', default: process.env.LOCALESS_MOCK_PORT ?? '4400' },
    host: { type: 'string', default: process.env.LOCALESS_MOCK_HOST ?? '127.0.0.1' },
  },
});

const server = await startMockServer({ port: Number(values.port), host: values.host });

console.log(`Localess mock server: ${server.origin}`);
console.log(`  LOCALESS_ORIGIN=${server.origin}`);
console.log(`  LOCALESS_SPACE_ID=${server.space.id}`);
console.log(`  LOCALESS_API_TOKEN=${server.space.publicToken}`);
console.log(`  or, for drafts too, LOCALESS_API_TOKEN=${server.space.previewToken}`);
console.log(`For @localess/cli: LOCALESS_SPACE=${server.space.id} LOCALESS_TOKEN=${server.space.managementToken}`);

const stop = async () => {
  await server.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
