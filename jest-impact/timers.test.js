// On Node <= 26.2.0: both tests pass.
// On Node 26.3.0: both fail —
//   1. inside the Jest sandbox, hasOwnProperty/`in` deny setTimeout exists
//   2. because @sinonjs/fake-timers trusts hasOwnProperty at install time,
//      useRealTimers() DELETES setTimeout from the sandbox instead of
//      restoring it -> "ReferenceError: setTimeout is not defined"

it('membership checks see the timer globals', () => {
  expect(Object.prototype.hasOwnProperty.call(globalThis, 'setTimeout')).toBe(true);
  expect('setTimeout' in globalThis).toBe(true);
});

it('setTimeout survives a fake-timer install/restore cycle', () => {
  jest.useFakeTimers();
  jest.useRealTimers();
  expect(typeof setTimeout).toBe('function');
});
