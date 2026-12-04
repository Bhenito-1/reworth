import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SellerPayoutController } from './seller-payout.controller';
import { SellerPayoutService } from './seller-payout.service';
import { ACCOUNT_NAME_ENQUIRY } from './nibss-name-enquiry.provider';
import { accountNameProvider } from './account-name-provider';

@Module({
  imports: [ConfigModule],
  controllers: [SellerPayoutController],
  providers: [
    SellerPayoutService,
    {
      provide: ACCOUNT_NAME_ENQUIRY,
      useFactory: (config: ConfigService) => accountNameProvider(config),
      inject: [ConfigService],
    },
  ],
  exports: [SellerPayoutService],
})
export class PayoutsModule {}