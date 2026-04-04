import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Adding Section Editor: Dr. Amal Fouad...');

  const email = 'amal.fouad@bsu.edu.eg'; // Fallback university email
  const passwordHash = await bcrypt.hash('password123', 12);
  const clusterSlug = 'ai-ml'; // Artificial Intelligence & Machine Learning

  // 1. Find the target cluster
  const cluster = await prisma.researchCluster.findFirst({
    where: { slug: clusterSlug }
  });

  if (!cluster) {
    console.error(`Cluster with slug "${clusterSlug}" not found!`);
    await prisma.$disconnect();
    process.exit(1);
  }

  // 2. Upsert the user record
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name: 'Dr. Amal Fouad Abd El-Hadi',
      role: 'SECTION_EDITOR',
      affiliation: 'Assistant Professor, Faculty of Computers and Artificial Intelligence, Beni-Suef University, Egypt',
      bio: `Dr. Amal Fouad Abd El-Hadi is an Assistant Professor at the Faculty of Computers and Artificial Intelligence, Beni-Suef University, Egypt. She received her Ph.D. in Computer Science from Cairo University.
      
Her research interests include Machine Learning, Data Science, Emotion Detection, and Multimedia Analysis. She has experience in teaching and supervising undergraduate and postgraduate students in areas such as Computer Vision, Data Analysis, and Artificial Intelligence.
      
Dr. Amal has participated in several research projects, including developing intelligent systems and mobile applications for healthcare and service domains.`,
      avatarUrl: '/images/people/amal-fouad.png',
      emailVerified: new Date()
    },
    create: {
      name: 'Dr. Amal Fouad Abd El-Hadi',
      email,
      passwordHash,
      role: 'SECTION_EDITOR',
      affiliation: 'Assistant Professor, Faculty of Computers and Artificial Intelligence, Beni-Suef University, Egypt',
      bio: `Dr. Amal Fouad Abd El-Hadi is an Assistant Professor at the Faculty of Computers and Artificial Intelligence, Beni-Suef University, Egypt. She received her Ph.D. in Computer Science from Cairo University.
      
Her research interests include Machine Learning, Data Science, Emotion Detection, and Multimedia Analysis. She has experience in teaching and supervising undergraduate and postgraduate students in areas such as Computer Vision, Data Analysis, and Artificial Intelligence.
      
Dr. Amal has participated in several research projects, including developing intelligent systems and mobile applications for healthcare and service domains.`,
      avatarUrl: '/images/people/amal-fouad.png',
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

  console.log(`Successfully added Dr. Amal Fouad as Section Editor for "${cluster.name}". 🚀`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
