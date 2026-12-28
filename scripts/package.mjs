import { zipSync, strToU8 } from 'fflate';
import { name, options, zip, script, publish, read } from './artifacts.mjs';
publish(
  zip,
  zipSync(
    {
      [name + '.user.js']: strToU8(read(script)),
      [name + '.options.json']: strToU8(JSON.stringify(options)),
      [name + '.storage.json']: strToU8(JSON.stringify({ ts: 0, data: {} })),
    },
    { mtime: new Date(2000, 0, 1), level: 9 },
  ),
);
