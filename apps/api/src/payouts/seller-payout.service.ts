import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { findBank } from './banks';
import { splitAccountName } from './name-match';
import type { VerifyPayoutAccountDto } from './dto/verify-payout-account.dto';
import {
  ACCOUNT_NAME_ENQUIRY,
  type AccountNameEnquiry,
} from './nibss-name-enquiry.provider';

export type PayoutAccountView = {
  bankCode: string;
  bankName: string;
  accountNumberMasked: string;
  accountName: string;
  firstName: string;
  middleName: string;
  lastName: string;
  verifiedAt: string;
  verifiedWithBank?: boolean;
};

export type ResolvePayoutResponse = {
  ok: true;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  firstName: string;
  middleName: string;
  lastName: string;
};

export type VerifyPayoutResponse = {
  ok: true;
  account: PayoutAccountView;
  warning?: string;
};

const RESOLVE_CACHE_TTL_MS = 120_000;
const RESOLVE_CACHE_MAX = 500;

function maskAccount(accountNumber: string): string {
  const digits = accountNumber.replace(/\D/g, '');
  return `····${digits.slice(-4)}`;
}

function digitsOnly(accountNumber: string): string {
  return accountNumber.replace(/\D/g, '');
}

function formatAccountName(row: {
  nibssAccountName: string;
  firstName: string;
  middleName: string;
  lastName: string;
}): string {
  return (
    row.nibssAccountName.trim() ||
    [row.firstName, row.middleName, row.lastName].filter(Boolean).join(' ')
  );
}

@Injectable()
export class SellerPayoutService {
  private readonly logger = new Logger(SellerPayoutService.name);
  private readonly resolveCache = new Map<
    string,
    { accountName: string; expiresAt: number }
  >();

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(ACCOUNT_NAME_ENQUIRY)
    private readonly bankLookup?: AccountNameEnquiry,
  ) {}

  async current(userId: string): Promise<PayoutAccountView | null> {
    const row = await this.prisma.sellerPayoutAccount.findUnique({
      where: { userId },
    });
    if (!row) return null;
    return {
      bankCode: row.bankCode,
      bankName: row.bankName,
      accountNumberMasked: maskAccount(row.accountNumber),
      accountName: formatAccountName(row),
      firstName: row.firstName,
      middleName: row.middleName,
      lastName: row.lastName,
      verifiedAt: row.verifiedAt.toISOString(),
    };
  }

  async requireVerified(userId: string): Promise<void> {
    const row = await this.prisma.sellerPayoutAccount.findUnique({
      where: { userId },
      select: { verifiedAt: true },
    });
    if (!row?.verifiedAt) {
      throw new BadRequestException(
        'Verify a bank account before publishing.',
      );
    }
  }

  private async enquireAccountName(
    bankCode: string,
    bankName: string,
    accountNumber: string,
  ): Promise<string> {
    const cacheKey = `${bankCode}:${accountNumber}`;
    const cached = this.resolveCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.accountName;
    }

    if (!this.bankLookup) {
      throw new BadRequestException(
        'Bank verification is not available right now. Please try again later.',
      );
    }

    let enquiry;
    try {
      enquiry = await this.bankLookup.enquire({
        accountNumber,
        institutionCode: bankCode,
      });
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(
        'Bank verification failed. Try again in a moment.',
      );
    }

    if (enquiry.found) {
      const accountName = enquiry.accountName.trim().replace(/\s+/g, ' ');
      if (!accountName) {
        throw new BadRequestException(
          'Could not verify this account. Check the bank and account number, then try again.',
        );
      }
      this.logger.log(
        `Paystack resolve · bank=${bankName} (${bankCode}) · account_name=${accountName}`,
      );
      if (this.resolveCache.size >= RESOLVE_CACHE_MAX) {
        this.resolveCache.clear();
      }
      this.resolveCache.set(cacheKey, {
        accountName,
        expiresAt: Date.now() + RESOLVE_CACHE_TTL_MS,
      });
      return accountName;
    }

    if (enquiry.rateLimited) {
      throw new BadRequestException(
        'Bank verification is temporarily unavailable. Please try again in a moment.',
      );
    }

    throw new BadRequestException(
      enquiry.message?.trim() ||
        'Could not verify this account. Check the bank and account number, then try again.',
    );
  }

  async resolve(dto: VerifyPayoutAccountDto): Promise<ResolvePayoutResponse> {
    const bank = findBank(dto.bankCode);
    if (!bank) {
      throw new BadRequestException('Choose a bank from the list.');
    }
    const accountNumber = digitsOnly(dto.accountNumber);
    if (accountNumber.length !== 10) {
      throw new BadRequestException('Enter a 10-digit account number.');
    }

    const accountName = await this.enquireAccountName(
      bank.code,
      bank.name,
      accountNumber,
    );
    const resolvedName = splitAccountName(accountName);

    return {
      ok: true,
      bankCode: bank.code,
      bankName: bank.name,
      accountNumber,
      accountName,
      firstName: resolvedName.firstName,
      middleName: resolvedName.middleName,
      lastName: resolvedName.lastName,
    };
  }

  async verify(
    userId: string,
    dto: VerifyPayoutAccountDto,
  ): Promise<VerifyPayoutResponse> {
    const resolved = await this.resolve(dto);

    const saved = await this.prisma.sellerPayoutAccount.upsert({
      where: { userId },
      create: {
        userId,
        bankCode: resolved.bankCode,
        bankName: resolved.bankName,
        accountNumber: resolved.accountNumber,
        firstName: resolved.firstName,
        middleName: resolved.middleName,
        lastName: resolved.lastName,
        nibssAccountName: resolved.accountName,
        verifiedAt: new Date(),
      },
      update: {
        bankCode: resolved.bankCode,
        bankName: resolved.bankName,
        accountNumber: resolved.accountNumber,
        firstName: resolved.firstName,
        middleName: resolved.middleName,
        lastName: resolved.lastName,
        nibssAccountName: resolved.accountName,
        verifiedAt: new Date(),
      },
    });

    return {
      ok: true,
      account: {
        bankCode: saved.bankCode,
        bankName: saved.bankName,
        accountNumberMasked: maskAccount(saved.accountNumber),
        accountName: formatAccountName(saved),
        firstName: saved.firstName,
        middleName: saved.middleName,
        lastName: saved.lastName,
        verifiedAt: saved.verifiedAt.toISOString(),
        verifiedWithBank: true,
      },
    };
  }
}