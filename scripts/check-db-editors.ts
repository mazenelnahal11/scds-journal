import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Listing all Section Editors and Admin users...');
  const users = await prisma.user.findMany({
    where: { role: { in: ['SECTION_EDITOR', 'ADMIN', 'EDITOR_IN_CHIEF'] } },
    select: { id: true, name: true, email: true, role: true }
  });

  console.log('--- Current High-Level Users ---');
  users.forEach(u => {
    console.log(`- ${u.name} (${u.email}) [Role: ${u.role}]`);
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
