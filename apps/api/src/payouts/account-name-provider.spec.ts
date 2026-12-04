import type { ConfigService } from '@nestjs/config';
import {
  accountNameProvider,
  BANK_CHECK_NOT_CONFIGURED_MESSAGE,
} from './account-name-provider';
import { MockNibssNameEnquiry } from './mock-nibss-name-enquiry';
import { PaystackAccountResolveAdapter } from './paystack-account-resolve.adapter';

function config(values: Record<string, string | undefined>): ConfigService {
  return { get: (key: string) => values[key] } as unknown as ConfigService;
}

function logger() {
  return { error: jest.fn(), log: jest.fn() };
}

describe('accountNameProvider', () => {
  it('uses Paystack when ACCOUNT_NAME_PROVIDER is paystack', () => {
    const log = logger();
    const provider = accountNameProvider(
      config({ ACCOUNT_NAME_PROVIDER: ' Paystack ', NODE_ENV: 'production' }),
      log,
    );
    expect(provider).toBeInstanceOf(PaystackAccountResolveAdapter);
    expect(log.error).not.toHaveBeenCalled();
  });

  it('uses the mock outside production', () => {
    const provider = accountNameProvider(config({ NODE_ENV: 'development' }), logger());
    expect(provider).toBeInstanceOf(MockNibssNameEnquiry);
  });

  it.each([undefined, 'mock', ''])(
    'never uses the mock in production (ACCOUNT_NAME_PROVIDER=%p)',
    async (value) => {
      const log = logger();
      const provider = accountNameProvider(
        config({ ACCOUNT_NAME_PROVIDER: value, NODE_ENV: 'production' }),
        log,
      );
      expect(provider).not.toBeInstanceOf(MockNibssNameEnquiry);
      expect(log.error).toHaveBeenCalledWith(
        expect.stringContaining('ACCOUNT_NAME_PROVIDER'),
      );
      await expect(
        provider.enquire({ accountNumber: '0123456789', institutionCode: '058' }),
      ).resolves.toEqual({ found: false, message: BANK_CHECK_NOT_CONFIGURED_MESSAGE });
    },
  );
});
