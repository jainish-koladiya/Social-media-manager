import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/** Plan catalogue. Prices are starting points; see the plan doc "Plans and billing". */
const PLANS = [
  {
    code: 'free',
    name: 'Free',
    monthlyCredits: 20,
    priceUsdCents: 0,
    limits: { seats: 1, brands: 1, liveResearch: false, aiImages: false, writerModel: 'lite' },
  },
  {
    code: 'pro',
    name: 'Pro',
    monthlyCredits: 300,
    priceUsdCents: 1900,
    limits: { seats: 1, brands: 3, liveResearch: true, aiImages: true, writerModel: 'fast' },
  },
  {
    code: 'team',
    name: 'Team',
    monthlyCredits: 1000,
    priceUsdCents: 4900,
    limits: { seats: 5, brands: 10, liveResearch: true, aiImages: true, writerModel: 'fast' },
  },
] as const;

async function main(): Promise<void> {
  for (const plan of PLANS) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      create: { ...plan, limits: plan.limits },
      update: {
        name: plan.name,
        monthlyCredits: plan.monthlyCredits,
        priceUsdCents: plan.priceUsdCents,
        limits: plan.limits,
      },
    });
  }
  console.warn(`Seeded ${PLANS.length} plans.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
