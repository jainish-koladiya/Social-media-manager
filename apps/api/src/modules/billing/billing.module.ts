import { Module } from '@nestjs/common';

import { CreditsModule } from '../credits';
import { PlansService } from './application/plans.service';

/**
 * Plans and subscriptions. Checkout and payment webhooks (Dodo Payments,
 * Razorpay) land here in the Launch phase.
 */
@Module({
  imports: [CreditsModule],
  providers: [PlansService],
  exports: [PlansService],
})
export class BillingModule {}
