/* eslint-disable */

module.exports = async function () {
  // Keep the append-only test files available for deterministic replay.
  // Hint: `globalThis` is shared between setup and teardown.
  console.log(globalThis.__TEARDOWN_MESSAGE__);
};
