import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_URL = 'https://raw.githubusercontent.com/Hipo/university-domains-list/master/world_universities_and_domains.json';
const OUTPUT_PATH = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/us-university-domains.json');

const response = await fetch(SOURCE_URL);
if (!response.ok) throw new Error(`University directory request failed (${response.status})`);

const source = await response.json();
const domains = source
  .filter((school) => school.country === 'United States')
  .flatMap((school) => (school.domains || [])
    .filter((domain) => typeof domain === 'string' && domain.toLowerCase().endsWith('.edu'))
    .map((domain) => ({ domain: domain.trim().toLowerCase(), name: school.name })))
  .filter(({ domain, name }) => domain && typeof name === 'string' && name.trim())
  .sort((left, right) => left.domain.localeCompare(right.domain) || left.name.localeCompare(right.name));

const uniqueDomains = [...new Map(domains.map((entry) => [entry.domain, entry])).values()];
const json = [...JSON.stringify(uniqueDomains, null, 2)].map((character) => {
  const codePoint = character.codePointAt(0);
  if (codePoint <= 0x7F) return character;
  if (codePoint <= 0xFFFF) return `\\u${codePoint.toString(16).padStart(4, '0')}`;
  const high = 0xD800 + ((codePoint - 0x10000) >> 10);
  const low = 0xDC00 + ((codePoint - 0x10000) & 0x3FF);
  return `\\u${high.toString(16)}\\u${low.toString(16)}`;
}).join('');
await writeFile(OUTPUT_PATH, `${json}\n`);
process.stdout.write(`Wrote ${uniqueDomains.length} U.S. .edu domains to ${OUTPUT_PATH}\n`);
