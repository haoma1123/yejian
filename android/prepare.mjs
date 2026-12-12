import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'esbuild';

const output = process.argv[2];
if (!output) throw new Error('Specify the Android assets directory.');
await mkdir(output, { recursive: true });
await cp('../demo', output, { recursive: true, filter: path => !path.endsWith('README.md') });
await cp('web', output, { recursive: true });
const vendor = join(output, 'vendor');
await mkdir(join(vendor, 'pdf'), { recursive: true });
for (const [source, dest] of [
  ['pdfjs-dist/standard_fonts', 'pdf/standard_fonts'],
  ['pdfjs-dist/cmaps', 'pdf/cmaps'],
  ['pdfjs-dist/LICENSE', 'pdf/LICENSE'],
  ['core-js/LICENSE', 'pdf/core-js.LICENSE'],
  ['fflate/umd/index.js', 'fflate.js'],
  ['fflate/LICENSE', 'fflate.LICENSE'],
  ['marked/lib/marked.umd.js', 'marked.js'],
  ['marked/LICENSE.md', 'marked.LICENSE'],
]) await cp(join('node_modules', source), join(vendor, dest), { recursive: true });
// Older Android WebViews need the same syntax and runtime shims on both sides of the worker.
for (const name of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
  const path = join(vendor, 'pdf', name);
  const { outputFiles } = await build({
    stdin: {
      contents: `import 'core-js/actual/array/at';
import 'core-js/actual/typed-array/at';
import 'core-js/actual/object/has-own';
export * from './node_modules/pdfjs-dist/legacy/build/${name}';`,
      resolveDir: process.cwd(),
    },
    bundle: true, write: false, platform: 'browser', format: 'esm', minify: true,
    target: 'chrome91', supported: { 'class-static-blocks': false },
  });
  await writeFile(path, outputFiles[0].contents);
}
const index = join(output, 'index.html');
const html = (await readFile(index, 'utf8'))
  .replace("img-src 'self' file:", "img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; font-src 'self' blob:")
  .replace('  <script src="reader.js"', `  <link rel="stylesheet" href="android.css">
  <script src="vendor/fflate.js" defer></script>
  <script src="vendor/marked.js" defer></script>
  <script src="formats.js" defer></script>
  <script src="pagination.js" defer></script>
  <script src="android.js" defer></script>
  <script src="reader.js"`);
await writeFile(index, html);
