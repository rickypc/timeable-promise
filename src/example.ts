/**
 * @copyright Copyright © 2018 Richard Huang <rickypc@users.noreply.github.com>
 * @description Runkit examples.
 * @file example.ts
 * @license AGPL-3.0-or-later
 */

const {
  chunk,
  concurrent,
  concurrents,
  consecutive,
  consecutives,
  parallel,
  poll,
  sequential,
  sleep,
  toNumber,
  untilSettledOrTimedOut,
  waitFor,
  // RunKit executes this file as a CommonJS endpoint (build.ts sets runkitExampleFilename and
  // transpiles it with removeTypes), so the require stays and the suggestion is suppressed.
  // biome-ignore lint/suspicious/noTsIgnore: deliberate RunKit CommonJS require, not a hidden error.
  // @ts-ignore
} = require('timeable-promise');

module.exports = async (): Promise<string> => {
  const flat: string[] | null = ['a', 'b', 'c'];
  const nested: string[][] | null = [['a', 'b'], ['c']];

  console.log('1. Chunk ->', chunk([1, 2, 3, 4], 2));

  await concurrent(flat, async (value: number) => value);
  console.log('2. Concurrent -> ran', flat.join(', '), 'at once -> all fulfilled');

  await concurrents(nested, async (value: number) => value);
  console.log(
    '3. Concurrents -> ran groups',
    nested.map((g) => `[${g.join(', ')}]`).join(' + '),
    'at once -> all fulfilled',
  );

  await consecutive(flat, async (value: number) => value);
  console.log('4. Consecutive -> ran', flat.join(' -> '), 'one by one -> all fulfilled');

  await consecutives(nested, async (value: number) => value);
  console.log(
    '5. Consecutives -> ran groups',
    nested.map((g) => `[${g.join(', ')}]`).join(' -> '),
    'one group at a time -> all fulfilled',
  );

  await parallel(flat, async (value: number) => value);
  console.log('6. Parallel -> ran', flat.join(', '), 'in parallel -> all fulfilled');

  const timer = poll(() => {}, 2);
  // Test-only wait; real-world may not await.
  await sleep(3);
  timer.stop();
  console.log('7. Poll -> ticked repeatedly until stopped');

  await sequential(flat, async (value: number) => value);
  console.log('8. Sequential -> ran', flat.join(' -> '), 'in series -> all fulfilled');

  await sleep(1);
  console.log('9. Sleep -> paused ~1ms');

  console.log('10. ToNumber -> "1" ->', toNumber('1'));

  const settled = await untilSettledOrTimedOut(
    async (resolve: (_: boolean) => void, _reject: unknown, pending: () => boolean) => {
      const value = true;
      if (pending()) {
        resolve(value);
      }
    },
    null,
    1,
  );
  console.log('11. Settle -> finished before timeout -> return', settled);

  const timedOut = await untilSettledOrTimedOut(
    async (_resolve: (_: boolean) => void, _reject: unknown, _pending: () => boolean) => {
      // Test-only delay to simulate long processing.
      await sleep(3);
    },
    (_resolve: unknown, reject: (_: Error) => void) => reject(new Error('timeout')),
    2,
  ).catch(() => false);
  console.log('12. Timeout -> took too long -> rejected -> return', timedOut);

  let inflight: boolean | null = true;
  setTimeout(() => {
    inflight = false;
  }, 1);
  await waitFor(() => !inflight, 3, 2);
  console.log('13. WaitFor -> waited ~3ms until condition met');
  // Cleanups.
  inflight = null;

  return 'Timeable Promise Examples';
};

// Auto-run only when executed directly.
if (require.main === module || process.env.NODE_ENV === 'spawn') {
  module.exports();
}
