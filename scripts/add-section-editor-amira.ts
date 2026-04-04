import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Adding Section Editor: Dr. Amira M. Gaber...');

  const email = 'amira.gaber@fci.cu.edu.eg'; // Fallback university email
  const passwordHash = await bcrypt.hash('password123', 12);
  const clusterSlug = 'data-science'; // Data Science & Big Data Analytics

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
      name: 'Dr. Amira M. Gaber',
      role: 'SECTION_EDITOR',
      affiliation: 'Faculty of Computers and Artificial Intelligence, Cairo University, Egypt',
      bio: `Dr. Amira M. Gaber is a researcher specializing in Information Systems and Machine Learning. She holds a Ph.D. from the Faculty of Computers and Artificial Intelligence at Cairo University and serves as a Teaching Assistant at the Higher Institute of Computer and Information.
      
Her cross-disciplinary research interests focus on the integration of Machine Learning, Social Network Analysis, and Blockchain technology to solve complex data challenges in modern information environments.`,
      avatarUrl: '/images/people/amira-gaber.png',
      emailVerified: new Date()
    },
    create: {
      name: 'Dr. Amira M. Gaber',
      email,
      passwordHash,
      role: 'SECTION_EDITOR',
      affiliation: 'Faculty of Computers and Artificial Intelligence, Cairo University, Egypt',
      bio: `Dr. Amira M. Gaber is a researcher specializing in Information Systems and Machine Learning. She holds a Ph.D. from the Faculty of Computers and Artificial Intelligence at Cairo University and serves as a Teaching Assistant at the Higher Institute of Computer and Information.
      
Her cross-disciplinary research interests focus on the integration of Machine Learning, Social Network Analysis, and Blockchain technology to solve complex data challenges in modern information environments.`,
      avatarUrl: '/images/people/amira-gaber.png',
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

  console.log(`Successfully added Dr. Amira M. Gaber as Section Editor for "${cluster.name}". 🚀`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
