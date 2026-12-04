import { IsString, Matches } from 'class-validator';

export class VerifyPayoutAccountDto {
  @IsString()
  @Matches(/^\d{10}$/)
  accountNumber!: string;

  @IsString()
  @Matches(/^\d{3,10}$/)
  bankCode!: string;
}
