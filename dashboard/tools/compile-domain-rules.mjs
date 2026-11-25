import { readFileSync, writeFileSync } from 'node:fs';
import { domainToASCII } from 'node:url';
const s = readFileSync(process.argv[2], 'utf8');
const rules = s.split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('//')).map(rule => {
  const prefix = rule.startsWith('!') ? '!' : rule.startsWith('*.') ? '*.' : '';
  const ascii = domainToASCII(rule.slice(prefix.length));
  if (!ascii) throw Error('Invalid public suffix rule: '+rule);
  return prefix + ascii;
});
const version = s.split(/\r?\n/).find(line => line.startsWith('// VERSION:')) ?? '';
const commit = s.split(/\r?\n/).find(line => line.startsWith('// COMMIT:')) ?? '';
const header = '// Public Suffix List rules (ICANN and PRIVATE sections).\n' +
  '// Source: https://publicsuffix.org/list/public_suffix_list.dat\n' +
  '// This Source Code Form is subject to the Mozilla Public License, v. 2.0.\n' +
  '// License: https://mozilla.org/MPL/2.0/\n' + version + '\n' + commit + '\n';
writeFileSync('public/domain-rules.js', header + 'export const suffixRules = ' + JSON.stringify(rules.join('\n')) + ';\n');
console.log('Public suffix rules:', rules.length);
