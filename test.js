const assert = require('assert');
const { parseProgress, phaseEta, median, fmt, textBar } = require('./progress');

assert.strictEqual(textBar(45), '▰▰▰▰▱▱▱▱▱▱');
assert.strictEqual(textBar(0), '▱▱▱▱▱▱▱▱▱▱');
assert.strictEqual(textBar(100), '▰▰▰▰▰▰▰▰▰▰');
assert.strictEqual(textBar(150), '▰▰▰▰▰▰▰▰▰▰');

assert.deepStrictEqual(parseProgress('Writing objects:  45% (9/20), 1.20 MiB | 500.00 KiB/s'), {
  phase: 'Writing objects', pct: 45, done: 9, total: 20, rate: '500.00 KiB/s',
});
assert.deepStrictEqual(parseProgress('Resolving deltas: 100% (5/5), done.'), {
  phase: 'Resolving deltas', pct: 100, done: 5, total: 5, rate: undefined,
});
assert.strictEqual(parseProgress('remote: Counting objects:  10% (1/10)').phase, 'Counting objects');
assert.strictEqual(parseProgress('To github.com:me/repo.git'), null);
assert.strictEqual(phaseEta(10000, 25), 30000);
assert.strictEqual(phaseEta(10000, 0), null);
assert.strictEqual(median([5, 1, 3]), 3);
assert.strictEqual(median([]), null);
assert.strictEqual(fmt(65000), '1m 05s');
assert.strictEqual(fmt(4000), '4s');
console.log('ok');
