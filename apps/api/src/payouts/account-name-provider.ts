import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type {
  AccountNameEnquiry,
  NameEnquiryResult,
} from './nibss-name-enquiry.provider';
import { MockNibssNameEnquiry } from './mock-nibss-name-enquiry';
import { PaystackAccountResolveAdapter } from './paystack-account-resolve.adapter';

export const BANK_CHECK_NOT_CONFIGURED_MESSAGE =
  'Bank verification is not available right now. Please try again later.';

/**
 * Used in production when ACCOUNT_NAME_PROVIDER is not "paystack".
 * The mock only knows one test account, so in production it would reject
 * every real account with a vague error. This fails with a clear message
 * instead, and the startup log says what to fix.
 */
class UnconfiguredAccountNameEnquiry implements AccountNameEnquiry {
  async enquire(): Promise<NameEnquiryResult> {
    return { found: false, message: BANK_CHECK_NOT_CONFIGURED_MESSAGE };
  }
}

export function accountNameProvider(
  config: ConfigService,
  logger: Pick<Logger, 'error' | 'log'> = new Logger('PayoutsModule'),
): AccountNameEnquiry {
  const raw = config.get<string>('ACCOUNT_NAME_PROVIDER');
  const mode = (raw ?? 'mock').trim().toLowerCase();
  const production = config.get<string>('NODE_ENV') === 'production';

  if (mode === 'paystack') {
    logger.log('Bank account checks use Paystack');
    return new PaystackAccountResolveAdapter(config);
  }
  if (production) {
    logger.error(
      `ACCOUNT_NAME_PROVIDER is ${raw === undefined ? 'not set' : `"${raw}"`} in production. ` +
        'Bank account checks will fail until it is set to "paystack" with a live PAYSTACK_SECRET_KEY.',
    );
    return new UnconfiguredAccountNameEnquiry();
  }
  logger.log('Bank account checks use the mock (only GTBank 0123456789 resolves)');
  return new MockNibssNameEnquiry();
}
