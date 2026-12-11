/**
 * @copyright Copyright © 2018 Richard Huang <rickypc@users.noreply.github.com>
 * @description Unit tests for example.ts.
 * @file example.test.ts
 * @license AGPL-3.0-or-later
 */

// The example is a RunKit CommonJS endpoint, so it loads through require; the suggestion to convert
// it to an import is suppressed.
// biome-ignore lint/suspicious/noTsIgnore: -
// @ts-ignore
const example = require('#root/src/example');

describe('example.ts', () => {
  // Concurrent for style; single test runs like sequential.
  test.concurrent('runs the example and returns the expected string', async () => {
    const spy = jest.spyOn(console, 'log').mockImplementation(() => {});

    const result = await example();

    expect(result).toBe('Timeable Promise Examples');
    expect(spy).toHaveBeenNthCalledWith(1, '1. Chunk ->', [
      [1, 2],
      [3, 4],
    ]);
    expect(spy).toHaveBeenNthCalledWith(
      2,
      '2. Concurrent -> ran',
      'a, b, c',
      'at once -> all fulfilled',
    );
    expect(spy).toHaveBeenNthCalledWith(
      3,
      '3. Concurrents -> ran groups',
      '[a, b] + [c]',
      'at once -> all fulfilled',
    );
    expect(spy).toHaveBeenNthCalledWith(
      4,
      '4. Consecutive -> ran',
      'a -> b -> c',
      'one by one -> all fulfilled',
    );
    expect(spy).toHaveBeenNthCalledWith(
      5,
      '5. Consecutives -> ran groups',
      '[a, b] -> [c]',
      'one group at a time -> all fulfilled',
    );
    expect(spy).toHaveBeenNthCalledWith(
      6,
      '6. Parallel -> ran',
      'a, b, c',
      'in parallel -> all fulfilled',
    );
    expect(spy).toHaveBeenNthCalledWith(7, '7. Poll -> ticked repeatedly until stopped');
    expect(spy).toHaveBeenNthCalledWith(
      8,
      '8. Sequential -> ran',
      'a -> b -> c',
      'in series -> all fulfilled',
    );
    expect(spy).toHaveBeenNthCalledWith(9, '9. Sleep -> paused ~1ms');
    expect(spy).toHaveBeenNthCalledWith(10, '10. ToNumber -> "1" ->', 1);
    expect(spy).toHaveBeenNthCalledWith(
      11,
      '11. Settle -> finished before timeout -> return',
      true,
    );
    expect(spy).toHaveBeenNthCalledWith(
      12,
      '12. Timeout -> took too long -> rejected -> return',
      false,
    );
    expect(spy).toHaveBeenNthCalledWith(13, '13. WaitFor -> waited ~3ms until condition met');

    spy.mockRestore();
  });

  test('auto-runs when NODE_ENV is spawn', async () => {
    const { NODE_ENV } = process.env;
    process.env.NODE_ENV = 'spawn';

    const spy = jest.spyOn(console, 'log').mockImplementation(() => {});

    const spawned = await import(`#root/src/example?update=${Date.now()}`);
    const result = await spawned.default();

    expect(result).toBe('Timeable Promise Examples');

    // Two calls each: spawn + import.
    expect(spy).toHaveBeenCalledTimes(26);

    spy.mockRestore();
    process.env.NODE_ENV = NODE_ENV;
  });
});
