import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Adding Section Editor: Dr. Marwa El Anany...');

  const email = 'marwa.elanany@eng.azhar.edu.eg'; // Fallback university email
  const passwordHash = await bcrypt.hash('password123', 12);
  const clusterSlug = 'cybersecurity'; // Cybersecurity & Privacy

  // 1. Find the target cluster
  const cluster = await prisma.researchCluster.findFirst({
    where: { slug: clusterSlug }
  });

  if (!cluster) {
    console.error(`Cluster with slug "${clusterSlug}" not found!`);
    await prisma.$disconnect();
    process.exit(1);
  }

  // 2. Upsert the user record with rewritten bio
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name: 'Dr. Marwa El Anany',
      role: 'SECTION_EDITOR',
      affiliation: 'Faculty of Engineering, Al Azhar University, Egypt',
      bio: `Dr. Marwa El Anany is an expert in network systems and IoT security. She earned her Ph.D. in Systems and Computers from the Faculty of Engineering, Al Azhar University, with a specialized focus on enhancing IoT communication protocols. Prior to her doctoral studies, she received both her B.Sc. and M.Sc. in Computer Science and Engineering from Menoufia University.
      
Her research interests include Network Architecture, the Internet of Things (IoT), and Cybersecurity, where she focuses on protocol optimization and secure communication frameworks for modern distributed systems.`,
      avatarUrl: '/images/people/marwa-el-anany.png',
      emailVerified: new Date()
    },
    create: {
      name: 'Dr. Marwa El Anany',
      email,
      passwordHash,
      role: 'SECTION_EDITOR',
      affiliation: 'Faculty of Engineering, Al Azhar University, Egypt',
      bio: `Dr. Marwa El Anany is an expert in network systems and IoT security. She earned her Ph.D. in Systems and Computers from the Faculty of Engineering, Al Azhar University, with a specialized focus on enhancing IoT communication protocols. Prior to her doctoral studies, she received both her B.Sc. and M.Sc. in Computer Science and Engineering from Menoufia University.
      
Her research interests include Network Architecture, the Internet of Things (IoT), and Cybersecurity, where she focuses on protocol optimization and secure communication frameworks for modern distributed systems.`,
      avatarUrl: '/images/people/marwa-el-anany.png',
      emailVerified: new Date()
    }
  });

  // 3. Link user to section area (Cluster)
  await prisma.sectionEditorArea.upsert({
    where: { 
      userId_clusterId: {
        userId: user.id,
        clusterId: cluster.id
      }
    },
    update: {},
    create: {
      userId: user.id,
      clusterId: cluster.id
    }
  });

  console.log(`Successfully added Dr. Marwa El Anany as Section Editor for "${cluster.name}". 🚀`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
