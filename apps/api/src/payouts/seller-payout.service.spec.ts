import { BadRequestException } from '@nestjs/common';
import { validate } from 'class-validator';
import { VerifyPayoutAccountDto } from './dto/verify-payout-account.dto';
import type { AccountNameEnquiry } from './nibss-name-enquiry.provider';
import { SellerPayoutService } from './seller-payout.service';

function buildPrisma() {
  return {
    sellerPayoutAccount: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  };
}

describe('SellerPayoutService', () => {
  it('resolves account name from the bank enquiry API without saving to DB', async () => {
    const prisma = buildPrisma();
    const enquiry: AccountNameEnquiry = {
      enquire: jest.fn().mockResolvedValue({
        found: true,
        accountName: 'ADEWALE   CHINEDU  OKONKWO',
      }),
    };
    const service = new SellerPayoutService(prisma as never, enquiry);

    const result = await service.resolve({
      bankCode: '058',
      accountNumber: '0123456789',
    });

    expect(result).toEqual({
      ok: true,
      bankCode: '058',
      bankName: 'Guaranty Trust Bank',
      accountNumber: '0123456789',
      accountName: 'ADEWALE CHINEDU OKONKWO',
      firstName: 'ADEWALE',
      middleName: 'CHINEDU',
      lastName: 'OKONKWO',
    });
    expect(prisma.sellerPayoutAccount.upsert).not.toHaveBeenCalled();
  });

  it('saves verified account using the name returned by the bank API', async () => {
    const prisma = buildPrisma();
    const verifiedAt = new Date('2026-12-04T05:00:00.000Z');
    prisma.sellerPayoutAccount.upsert.mockResolvedValue({
      bankCode: '058',
      bankName: 'Guaranty Trust Bank',
      accountNumber: '0123456789',
      firstName: 'ADEWALE',
      middleName: 'CHINEDU',
      lastName: 'OKONKWO',
      nibssAccountName: 'ADEWALE CHINEDU OKONKWO',
      verifiedAt,
    });
    const enquiry: AccountNameEnquiry = {
      enquire: jest.fn().mockResolvedValue({
        found: true,
        accountName: 'ADEWALE CHINEDU OKONKWO',
      }),
    };
    const service = new SellerPayoutService(prisma as never, enquiry);

    // Resolving first populates the short cache so verifying right after avoids a duplicate bank lookup.
    await service.resolve({ bankCode: '058', accountNumber: '0123456789' });
    const result = await service.verify('user-1', {
      bankCode: '058',
      accountNumber: '0123456789',
    });

    expect(enquiry.enquire).toHaveBeenCalledTimes(1);
    expect(prisma.sellerPayoutAccount.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1' },
        create: expect.objectContaining({
          bankCode: '058',
          accountNumber: '0123456789',
          firstName: 'ADEWALE',
          middleName: 'CHINEDU',
          lastName: 'OKONKWO',
          nibssAccountName: 'ADEWALE CHINEDU OKONKWO',
        }),
      }),
    );
    expect(result).toEqual({
      ok: true,
      account: {
        bankCode: '058',
        bankName: 'Guaranty Trust Bank',
        accountNumberMasked: '····6789',
        accountName: 'ADEWALE CHINEDU OKONKWO',
        firstName: 'ADEWALE',
        middleName: 'CHINEDU',
        lastName: 'OKONKWO',
        verifiedAt: verifiedAt.toISOString(),
        verifiedWithBank: true,
      },
    });
  });

  it('rejects unknown banks, bad account numbers, rate limits, and unverified accounts', async () => {
    const prisma = buildPrisma();
    const enquiry: AccountNameEnquiry = {
      enquire: jest
        .fn()
        .mockResolvedValueOnce({ found: false, rateLimited: true })
        .mockResolvedValueOnce({ found: false, message: 'Account not found' }),
    };
    const service = new SellerPayoutService(prisma as never, enquiry);

    await expect(
      service.resolve({ bankCode: '999999', accountNumber: '0123456789' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.resolve({ bankCode: '058', accountNumber: '12345' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.resolve({ bankCode: '058', accountNumber: '0123456789' }),
    ).rejects.toThrow('Bank verification is temporarily unavailable.');

    await expect(
      service.verify('user-1', { bankCode: '058', accountNumber: '0123456789' }),
    ).rejects.toThrow('Account not found');
    expect(prisma.sellerPayoutAccount.upsert).not.toHaveBeenCalled();
  });

  it('validates VerifyPayoutAccountDto with only accountNumber and bankCode', async () => {
    const valid = Object.assign(new VerifyPayoutAccountDto(), {
      accountNumber: '0123456789',
      bankCode: '058',
    });
    expect(await validate(valid)).toHaveLength(0);

    const invalid = Object.assign(new VerifyPayoutAccountDto(), {
      accountNumber: '123',
      bankCode: 'bad',
    });
    expect(await validate(invalid)).toHaveLength(2);
  });
});
