export const sampleClaims = () => ({
  sub: 'test-subject',
  role: 'reader',
  iat: 1_700_000_000,
  exp: 1_700_000_120,
});

export const sampleSecret = () => new Uint8Array(32).fill(0x45);
