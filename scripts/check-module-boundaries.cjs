'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sourceRoot = path.join(root, 'src');
const layers = new Set(['app', 'controllers', 'core', 'data', 'systems', 'ui']);
const violations = [];
const graph = new Map();

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return walk(fullPath);
    return entry.isFile() && entry.name.endsWith('.js') ? [fullPath] : [];
  });
}

function layerOf(filePath) {
  const relative = path.relative(sourceRoot, filePath).split(path.sep);
  return relative.length > 1 && layers.has(relative[0]) ? relative[0] : 'entry';
}

function resolveImport(importer, specifier) {
  if (!specifier.startsWith('.')) return null;
  let target = path.resolve(path.dirname(importer), specifier);
  if (!path.extname(target)) target += '.js';
  return target;
}

const files = walk(sourceRoot);
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  const imports = [...source.matchAll(
    /\b(?:import|export)\s+(?:[\s\S]*?\s+from\s*)?['"]([^'"]+)['"]/g
  )];
  const dependencies = [];

  for (const match of imports) {
    const target = resolveImport(file, match[1]);
    if (!target || !target.startsWith(sourceRoot)) continue;

    dependencies.push(target);
    const fromLayer = layerOf(file);
    const toLayer = layerOf(target);
    const importerName = path.relative(root, file);
    const targetName = path.relative(root, target);

    if (
      ['core', 'data', 'systems'].includes(fromLayer) &&
      ['app', 'controllers', 'ui'].includes(toLayer)
    ) {
      violations.push(
        `${importerName} (${fromLayer}) must not depend on ${targetName} (${toLayer})`
      );
    }
    if (fromLayer === 'controllers' && ['app', 'ui'].includes(toLayer)) {
      violations.push(
        `${importerName} (controllers) must not depend on ${targetName} (${toLayer})`
      );
    }
    if (
      fromLayer === 'ui' &&
      ['app', 'controllers', 'core', 'data', 'systems'].includes(toLayer)
    ) {
      violations.push(
        `${importerName} (ui) must not depend on ${targetName} (${toLayer})`
      );
    }
  }

  graph.set(file, dependencies);
}

const visiting = new Set();
const visited = new Set();

function visit(file, chain = []) {
  if (visiting.has(file)) {
    const cycleStart = chain.indexOf(file);
    const cycle = [...chain.slice(cycleStart), file]
      .map(item => path.relative(root, item));
    violations.push(`Circular dependency: ${cycle.join(' -> ')}`);
    return;
  }
  if (visited.has(file)) return;

  visiting.add(file);
  for (const dependency of graph.get(file) || []) {
    visit(dependency, [...chain, file]);
  }
  visiting.delete(file);
  visited.add(file);
}

for (const file of graph.keys()) visit(file);

if (violations.length) {
  console.error('Module dependency boundary check failed:');
  for (const violation of new Set(violations)) {
    console.error(` - ${violation}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    `Module dependency boundaries passed (${files.length} source modules checked).`
  );
}
