/* eslint-disable */
var __TEARDOWN_MESSAGE__: string;

module.exports = async function () {
  // The application uses local append-only files; no external service is required.
  console.log('\nSetting up...\n');

  // Hint: Use `globalThis` to pass variables to global teardown.
  globalThis.__TEARDOWN_MESSAGE__ = '\nTearing down...\n';
};
