import { assertCreatePayloadValid } from './sensitive-change.applier'

describe('sensitive-change.applier', () => {
  it('accepts non-empty feature_flag.patch payload', () => {
    expect(() =>
      assertCreatePayloadValid('feature_flag.patch', { enabled: true }),
    ).not.toThrow()
  })

  it('rejects empty feature_flag.patch payload', () => {
    expect(() => assertCreatePayloadValid('feature_flag.patch', {})).toThrow()
  })
})
