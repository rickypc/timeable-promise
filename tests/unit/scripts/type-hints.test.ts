/**
 * @copyright Copyright © 2018 Richard Huang <rickypc@users.noreply.github.com>
 * @description Unit tests for type-hints.ts.
 * @file type-hints.test.ts
 * @license AGPL-3.0-or-later
 */

import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ts from 'typescript';
import { cli, collectHints, main, reportHints } from '#root/scripts/type-hints';

const root = '/repo';
const violation = `declare const expect: (actual: unknown) => {
  rejects: { toThrow(expected?: unknown): void };
};

export async function probe(): Promise<void> {
  await expect(Promise.reject(new Error('x'))).rejects.toThrow('x');
}
`;

const log = mock((_message: string) => {});
const error = mock((_message: string) => {});
const exit = mock((_code?: number | string | null) => undefined as never);
const realLog = console.log;
const realError = console.error;
const realExit = process.exit;

afterEach(() => {
  console.log = realLog;
  console.error = realError;
  process.exit = realExit;
});

/**
 * Builds a diagnostic the language service would report.
 * @param code - The diagnostic code.
 * @returns A suggestion-category diagnostic at offset two.
 */
const finding = (code: number): ts.Diagnostic =>
  ({ category: ts.DiagnosticCategory.Suggestion, code, messageText: 'boom', start: 2 }) as never;

/**
 * Builds a language service double reporting one diagnostic per file.
 * @param diagnostics - The diagnostics to report, keyed by file.
 * @param line - The zero-based line every diagnostic maps to.
 * @returns A service double covering the requested files.
 */
const serviceWith = (diagnostics: Map<string, ts.Diagnostic[]>, line = 4) =>
  ({
    getSuggestionDiagnostics: mock((file: string) => diagnostics.get(file) ?? []),
    toLineColumnOffset: (_file: string, position: number) => ({ character: position, line }),
  }) as unknown as ts.LanguageService;

/**
 * Writes a minimal tsconfig program to a fresh temporary directory.
 * @param body - The fixture file body to type-check.
 * @returns The directory holding tsconfig.json and fixture.ts.
 */
const writeFixture = async (body: string) => {
  const dir = await mkdtemp(join(tmpdir(), 'type-hints-'));
  await Bun.write(
    join(dir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        lib: ['es2022'],
        noEmit: true,
        strict: true,
        target: 'es2022',
        types: [],
      },
      include: ['fixture.ts'],
    }),
  );
  await Bun.write(join(dir, 'fixture.ts'), body);
  return dir;
};

describe('scripts.type-hints.collectHints', () => {
  test('fails on an await-on-a-non-Promise suggestion', () => {
    const file = `${root}/tests/unit/x.test.ts`;
    const service = serviceWith(new Map([[file, [finding(80007)]]]));

    const findings = collectHints(service, [file], root);

    expect(findings).toEqual([
      { code: 80007, file: 'tests/unit/x.test.ts', line: 4, message: 'boom' },
    ]);
  });

  test('reports the async-function suggestion since only files opt out', () => {
    const file = `${root}/src/index.ts`;
    const service = serviceWith(new Map([[file, [finding(80006)]]]));

    expect(collectHints(service, [file], root)).toEqual([
      { code: 80006, file: 'src/index.ts', line: 4, message: 'boom' },
    ]);
  });

  test('ignores diagnostics outside the suggestion range', () => {
    const file = `${process.cwd()}/src/index.ts`;
    const service = serviceWith(new Map([[file, [finding(2304)]]]));

    // No explicit root: the collector strips the working directory by default.
    expect(collectHints(service, [file])).toEqual([]);
  });

  test('skips files whose suggestions are deliberate', () => {
    const file = `${root}/src/untilSettledOrTimedOut.ts`;
    const service = serviceWith(new Map([[file, [finding(80006)]]]));

    expect(collectHints(service, [file], root)).toEqual([]);
  });

  test('skips a site suppressed by a ts-ignore comment', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'type-hints-suppressed-'));
    const file = `${dir}/fixture.ts`;
    await Bun.write(file, '// @ts-ignore\nconst path = require("node:path");\n');
    const service = serviceWith(new Map([[file, [finding(80005)]]]), 1);

    expect(collectHints(service, [file])).toEqual([]);
  });

  test('falls back to line one when the service has no offsets', () => {
    const file = `${root}/src/index.ts`;
    const service = {
      getSuggestionDiagnostics: () => [finding(80007)],
    } as unknown as ts.LanguageService;

    expect(collectHints(service, [file], root)).toEqual([
      { code: 80007, file: 'src/index.ts', line: 1, message: 'boom' },
    ]);
  });
});

describe('scripts.type-hints.reportHints', () => {
  test('returns zero and logs a pass when nothing was found', () => {
    console.log = log;

    expect(reportHints([], 12)).toBe(0);
    expect(log).toHaveBeenCalledWith('type-hints: passed - 12 file(s) checked.');
  });

  test('returns one and prints each finding with its code and location', () => {
    console.error = error;

    expect(
      reportHints(
        [{ code: 80007, file: 'tests/unit/x.test.ts', line: 4, message: 'await has no effect' }],
        12,
      ),
    ).toBe(1);
    expect(error.mock.calls[0][0]).toContain('1 language-service diagnostic(s)');
    expect(error.mock.calls[1][0]).toContain('tests/unit/x.test.ts:4 TS80007 await has no effect');
  });
});

describe('scripts.type-hints.cli', () => {
  test('exits the process with the check code', async () => {
    const dir = await writeFixture('export const value: number = 1;');
    process.exit = exit;

    cli(dir);

    expect(exit).toHaveBeenCalledWith(0);
  });
});

describe('scripts.type-hints.main', () => {
  test('returns zero for a program with no suggestion diagnostics', async () => {
    const dir = await writeFixture('export const value: number = 1;');

    expect(main(dir)).toBe(0);
  });

  test('returns zero for the repository program itself', () => {
    process.exit = exit;
    // No argument: the default root is the repository, so this is the gate check itself.
    expect(main()).toBe(0);
    cli();
    expect(exit).toHaveBeenCalledWith(0);
  });

  test('returns one and reports an await-on-a-void site', async () => {
    const dir = await writeFixture(violation);
    console.error = error;

    expect(main(dir)).toBe(1);
    expect(error.mock.calls.flat().join('\n')).toContain('fixture.ts:5 TS80007');
  });

  test('fails loudly when tsconfig.json does not parse', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'type-hints-broken-'));
    await Bun.write(join(dir, 'tsconfig.json'), '{ this is not json');
    console.error = error;

    expect(main(dir)).toBe(1);
    expect(error.mock.calls.flat().join('\n')).toContain('tsconfig.json did not parse');
  });

  test('fails loudly when tsconfig.json is missing', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'type-hints-no-config-'));
    console.error = error;

    expect(main(dir)).toBe(1);
    expect(error.mock.calls.flat().join('\n')).toContain('tsconfig.json did not parse');
  });
});

describe('scripts.type-hints CLI', () => {
  const entry = `const { cli } = await import('${join(
    process.cwd(),
    'scripts/type-hints.ts',
  )}'); cli()`;

  test('exits non-zero and names the site when run as a script', async () => {
    const dir = await writeFixture(violation);

    const proc = Bun.spawn(['bun', '-e', entry], {
      cwd: dir,
      stderr: 'pipe',
      stdout: 'pipe',
    });
    const code = await proc.exited;
    const stderr = await new Response(proc.stderr).text();

    expect(code).toBe(1);
    expect(stderr).toContain('fixture.ts:5 TS80007');
  });

  test('exits zero when the program is clean', async () => {
    const dir = await writeFixture('export const value: number = 1;');

    const proc = Bun.spawn(['bun', '-e', entry], {
      cwd: dir,
      stderr: 'pipe',
      stdout: 'pipe',
    });
    const code = await proc.exited;

    expect(code).toBe(0);
  });
});
