export const recoveryCodeSet = {
  username: 'test-owner',
  codes: Array.from({ length: 8 }, (_, index) => Array(4).fill(String(index + 1).repeat(8)).join('-')),
};
