/** @type {import('jest').Config} */
module.exports = {
  preset: '@react-native/jest-preset',
  testMatch: ['<rootDir>/test/**/*.test.ts?(x)'],
  // Sources import siblings as `./x.js` (NodeNext); map them back to the .ts/.tsx file.
  moduleNameMapper: { '^(\.{1,2}/.*)\.js$': '$1' },
  restoreMocks: true,
};
