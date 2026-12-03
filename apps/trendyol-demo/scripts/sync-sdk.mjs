// SDK bundle'ını (tek kaynak) demo'nun public/sdk klasörüne ve paylaşılan karar sözleşmesini API'ye kopyalar.
import { cpSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const sdk = resolve(here, '../../../packages/jev-flash-sdk');
const min = resolve(sdk, 'dist/jev-flash.min.js');
if (!existsSync(min)) {
  console.error('SDK derlenmemiş: önce kök dizinde `npm run build:sdk` çalıştırın.');
  process.exit(1);
}
mkdirSync(resolve(here, '../public/sdk'), { recursive: true });
cpSync(min, resolve(here, '../public/sdk/jev-flash.min.js'));
mkdirSync(resolve(here, '../api/_lib'), { recursive: true });
cpSync(resolve(sdk, 'src/decision-contract.js'), resolve(here, '../api/_lib/decision-contract.js'));
console.log('SDK senkronlandı -> public/sdk/jev-flash.min.js, api/_lib/decision-contract.js');
