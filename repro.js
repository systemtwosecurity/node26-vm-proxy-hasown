'use strict';
// Repro: Node v26.3.0 regression — when the object passed to vm.createContext()
// is a Proxy, membership checks (`in`, hasOwnProperty, Object.hasOwn, Reflect.has)
// return false for properties that demonstrably exist on the contextified global
// (readable, listed by getOwnPropertyNames, full own-property descriptor).
//
// Bisects to https://github.com/nodejs/node/pull/63549 (first released in v26.3.0):
// the property-definer interceptor now returns Intercepted::kYes, so properties
// live only on the sandbox Proxy — and PropertyQueryCallback resolves `has`-type
// queries via HasRealNamedProperty, which cannot see through a JSProxy.
// https://github.com/nodejs/node/blob/v26.3.0/src/node_contextify.cc#L496
//
// Usage: node repro.js   (exit 0 = consistent, exit 1 = regression present)

const vm = require('node:vm');

const sandbox = new Proxy({}, {});
const ctx = vm.createContext(sandbox);

// Define a property on the contextified global from inside the context.
// (Defining from the host side on vm.runInContext('this', ctx) reproduces too.)
vm.runInContext(
  'Object.defineProperty(this, "foo", { value: 42, writable: true, enumerable: true, configurable: true });',
  ctx,
);

const r = (code) => vm.runInContext(code, ctx);

const results = {
  'value': r('foo'),
  'getOwnPropertyDescriptor': r('JSON.stringify(Object.getOwnPropertyDescriptor(globalThis, "foo"))'),
  'getOwnPropertyNames includes': r('Object.getOwnPropertyNames(globalThis).includes("foo")'),
  'hasOwnProperty': r('Object.prototype.hasOwnProperty.call(globalThis, "foo")'),
  'Object.hasOwn': r('Object.hasOwn(globalThis, "foo")'),
  '"foo" in globalThis': r('"foo" in globalThis'),
  'Reflect.has': r('Reflect.has(globalThis, "foo")'),
};

console.log(`node ${process.version}`);
for (const [k, v] of Object.entries(results)) {
  console.log(`  ${k.padEnd(28)}: ${v}`);
}

const membershipChecks = [
  results['hasOwnProperty'],
  results['Object.hasOwn'],
  results['"foo" in globalThis'],
  results['Reflect.has'],
];

if (membershipChecks.every(Boolean)) {
  console.log('\nPASS — reflection is consistent');
} else {
  console.log('\nFAIL — property has an own descriptor and is listed by');
  console.log('getOwnPropertyNames, but membership checks deny it (regression)');
  process.exitCode = 1;
}
