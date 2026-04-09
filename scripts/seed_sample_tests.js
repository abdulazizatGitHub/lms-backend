import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const tests = [
    {
      code: 'CBC-001',
      name: 'Complete Blood Count (CBC)',
      type: 'Routine',
      price: 550,
      section: 'Hematology',
      sampleType: 'EDTA Blood',
      sampleQuantity: '3ml',
      unit: 'g/dL',
      maleFrom: 13.5,
      maleTo: 17.5,
      femaleFrom: 12.0,
      femaleTo: 15.5,
    },
    {
      code: 'BSF-001',
      name: 'Blood Sugar Fasting',
      type: 'Routine',
      price: 150,
      section: 'Biochemistry',
      sampleType: 'Serum',
      sampleQuantity: '2ml',
      unit: 'mg/dL',
      maleFrom: 70.0,
      maleTo: 110.0,
      femaleFrom: 70.0,
      femaleTo: 110.0,
    },
    {
      code: 'LFT-001',
      name: 'Liver Function Test (LFT)',
      type: 'Profile',
      price: 1200,
      section: 'Special Chemistry',
      sampleType: 'Serum',
      sampleQuantity: '4ml',
      unit: 'U/L',
      maleFrom: 0.0,
      maleTo: 40.0,
      femaleFrom: 0.0,
      femaleTo: 35.0,
    }
  ];

  console.log('Seeding tests...');

  for (const test of tests) {
    try {
      const createdTest = await prisma.test.upsert({
        where: { code: test.code },
        update: {},
        create: test,
      });
      console.log(`- Inserted/Existing: ${createdTest.name} (${createdTest.code})`);
    } catch (error) {
      console.error(`Error inserting ${test.code}:`, error.message);
    }
  }

  console.log('Done!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
