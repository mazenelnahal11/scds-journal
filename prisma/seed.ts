import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');
  await prisma.articleAuthor.deleteMany();
  await prisma.article.deleteMany();
  await prisma.submissionAuthor.deleteMany();
  await prisma.submissionEvent.deleteMany();
  await prisma.review.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.sectionEditorArea.deleteMany();
  await prisma.issue.deleteMany();
  await prisma.volume.deleteMany();
  await prisma.researchCluster.deleteMany();
  await prisma.user.deleteMany();

  // 1. Create Users (one per role)
  console.log('Creating users...');
  const passwordHash = await bcrypt.hash('password123', 12);
  
  const visitor = await prisma.user.create({
    data: { name: 'Visitor User', email: 'visitor@badyauni.edu.eg', passwordHash, role: 'VISITOR', emailVerified: new Date() }
  });
  
  const author = await prisma.user.upsert({
    where: { email: 'author@badyauni.edu.eg' },
    update: { passwordHash, role: 'AUTHOR', emailVerified: new Date() },
    create: { name: 'Dr. Alice Author', email: 'author@badyauni.edu.eg', passwordHash, role: 'AUTHOR', affiliation: 'Badya University', emailVerified: new Date() }
  });
  
  const reviewer = await prisma.user.upsert({
    where: { email: 'reviewer@badyauni.edu.eg' },
    update: { passwordHash, role: 'REVIEWER', emailVerified: new Date() },
    create: { name: 'Dr. Bob Reviewer', email: 'reviewer@badyauni.edu.eg', passwordHash, role: 'REVIEWER', affiliation: 'Global Tech Institute', emailVerified: new Date() }
  });
  
  const editor = await prisma.user.upsert({
    where: { email: 'editor@badyauni.edu.eg' },
    update: { passwordHash, role: 'SECTION_EDITOR', emailVerified: new Date() },
    create: { name: 'Prof. Carol Editor', email: 'editor@badyauni.edu.eg', passwordHash, role: 'SECTION_EDITOR', affiliation: 'Badya University', emailVerified: new Date() }
  });

  const eic = await prisma.user.upsert({
    where: { email: 'eic@badyauni.edu.eg' },
    update: { 
      name: 'Dr. Mohamed Khafagy',
      passwordHash, 
      role: 'EDITOR_IN_CHIEF', 
      emailVerified: new Date(),
      affiliation: 'Dean, School of Computing and Data Science, Badya University',
      bio: `Dr. Mohamed Khafagy – Academic Leader in Computer Science and Data Science. Dr. Khafagy is a distinguished professor, researcher, and leader in the field of computer science and Data Science. He currently serves as the Dean of the School of Computing & Data Science, Badya University.

Dr. Khafagy's research focuses on Big Data, Cloud Computing, Distributed Databases, Data Mining, and Machine Learning. His work has contributed significantly to the advancement of knowledge in these fields, with over 50,000 reads on ResearchGate and a growing list of influential publications. He has been a key player in establishing AI and robotics labs at Fayoum University.

His leadership roles include serving as Dean and Vice Dean at Fayoum University, where he initiated key reforms and projects. Internationally, Dr. Khafagy has collaborated with prestigious institutions such as TU Berlin, Nottingham University, KIT University, and King Mongkut's University.

Recognized for his contributions, Dr. Khafagy has received multiple awards, including the International Outstanding Scientist Award and the Excellence in Scientific Research Award. He holds several Oracle certifications (OCP/OCE) and continues to lead cutting-edge research in Big Data optimization and Cloud Computing.`,
      avatarUrl: '/images/people/mohamed-khafagy.png'
    },
    create: { 
      name: 'Dr. Mohamed Khafagy', 
      email: 'eic@badyauni.edu.eg', 
      passwordHash, 
      role: 'EDITOR_IN_CHIEF', 
      affiliation: 'Dean, School of Computing and Data Science, Badya University',
      emailVerified: new Date(),
      avatarUrl: '/images/people/mohamed-khafagy.png',
      bio: `Dr. Mohamed Khafagy – Academic Leader in Computer Science and Data Science. Dr. Khafagy is a distinguished professor, researcher, and leader in the field of computer science and Data Science. He currently serves as the Dean of the School of Computing & Data Science, Badya University.

Dr. Khafagy's research focuses on Big Data, Cloud Computing, Distributed Databases, Data Mining, and Machine Learning. His work has contributed significantly to the advancement of knowledge in these fields, with over 50,000 reads on ResearchGate and a growing list of influential publications. He has been a key player in establishing AI and robotics labs at Fayoum University.

His leadership roles include serving as Dean and Vice Dean at Fayoum University, where he initiated key reforms and projects. Internationally, Dr. Khafagy has collaborated with prestigious institutions such as TU Berlin, Nottingham University, KIT University, and King Mongkut's University.

Recognized for his contributions, Dr. Khafagy has received multiple awards, including the International Outstanding Scientist Award and the Excellence in Scientific Research Award. He holds several Oracle certifications (OCP/OCE) and continues to lead cutting-edge research in Big Data optimization and Cloud Computing.`
    }
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@badyauni.edu.eg' },
    update: { passwordHash, role: 'ADMIN', emailVerified: new Date() },
    create: { name: 'System Admin', email: 'admin@badyauni.edu.eg', passwordHash, role: 'ADMIN', emailVerified: new Date() }
  });

  // 2. Create Research Clusters
  console.log('Creating clusters...');
  const clusters = [
    { name: 'Artificial Intelligence & Machine Learning', slug: 'ai-ml', iconKey: 'brain' },
    { name: 'Data Science & Big Data Analytics', slug: 'data-science', iconKey: 'database' },
    { name: 'Cybersecurity & Privacy', slug: 'cybersecurity', iconKey: 'shield' },
    { name: 'Software Engineering & Systems', slug: 'software-engineering', iconKey: 'code' },
    { name: 'Human-Computer Interaction', slug: 'hci', iconKey: 'monitor' },
    { name: 'Computer Vision & Graphics', slug: 'computer-vision', iconKey: 'eye' },
    { name: 'Cloud & Edge Computing', slug: 'cloud-computing', iconKey: 'cloud' },
    { name: 'Bioinformatics & Computational Biology', slug: 'bioinformatics', iconKey: 'dna' }
  ];

  const createdClusters = [];
  for (let i = 0; i < clusters.length; i++) {
    const c = clusters[i];
    const cluster = await prisma.researchCluster.create({
      data: { ...c, sortOrder: i }
    });
    createdClusters.push(cluster);
  }

  // Assign editor to first cluster
  await prisma.sectionEditorArea.create({
    data: { userId: editor.id, clusterId: createdClusters[0].id }
  });

  // 3. Create Volumes & Issues
  console.log('Creating volumes and issues...');
  const vol1 = await prisma.volume.create({ data: { number: 1, year: 2024 } });
  const vol2 = await prisma.volume.create({ data: { number: 2, year: 2025 } });

  const issue1 = await prisma.issue.create({
    data: { volumeId: vol1.id, number: 1, title: 'Inaugural Issue', status: 'PUBLISHED', publishedAt: new Date('2024-06-01') }
  });
  const issue2 = await prisma.issue.create({
    data: { volumeId: vol2.id, number: 1, title: 'Spring 2025', status: 'PUBLISHED', publishedAt: new Date('2025-01-15') }
  });
  const issue3 = await prisma.issue.create({
    data: { volumeId: vol2.id, number: 2, title: 'Special Issue on LLMs', status: 'OPEN', deadline: new Date('2025-08-01') }
  });

  // 4. Create Articles & Submissions
  console.log('Creating articles...');
  const sampleTitles = [
    'Transformers in Vision: A New Paradigm for Image Classification',
    'Federated Learning on Edge Devices: Challenges and Opportunities',
    'Zero-Trust Architecture for Cloud-Native Applications',
    'Analyzing Large-Scale Genomic Data using Distributed Frameworks',
    'The Impact of Dark Mode on User Productivity and Eye Strain'
  ];

  for (let i = 0; i < 10; i++) {
    const cluster = createdClusters[i % createdClusters.length];
    const issue = i % 2 === 0 ? issue1 : issue2;
    const title = sampleTitles[i % sampleTitles.length] + (i >= 5 ? ` (Part ${i - 3})` : '');
    
    // First create submission
    const submission = await prisma.submission.create({
      data: {
        title,
        abstract: 'This is a sample abstract for the paper. It describes the methodology, findings, and conclusion of the research in brief detail. This would normally be 150-250 words long.',
        keywords: ['research', 'computer-science', cluster.slug],
        articleType: 'RESEARCH_ARTICLE',
        status: 'PUBLISHED',
        submittedById: author.id,
        clusterId: cluster.id,
        submittedAt: new Date(`2024-0${1 + (i % 6)}-01`),
        deskReviewedAt: new Date(`2024-0${1 + (i % 6)}-05`),
        finalDecisionAt: new Date(`2024-0${2 + (i % 6)}-01`),
        authors: {
          create: [
            { name: author.name, email: author.email, affiliation: author.affiliation, isCorresponding: true, order: 1 },
            { name: 'Dr. Co-Author', email: `coauthor${i}@test.com`, affiliation: 'Partner University', order: 2 }
          ]
        }
      }
    });

    // Then create published article linked to submission
    await prisma.article.create({
      data: {
        submissionId: submission.id,
        title: submission.title,
        abstract: submission.abstract,
        keywords: submission.keywords,
        articleType: submission.articleType,
        doi: `10.5555/scds.${issue.volumeId.substring(0,4)}.${100+i}`,
        pdfUrl: 'sample/manuscript.pdf',
        viewCount: Math.floor(Math.random() * 500),
        downloadCount: Math.floor(Math.random() * 100),
        citationCount: Math.floor(Math.random() * 20),
        clusterId: cluster.id,
        issueId: issue.id,
        publishedAt: issue.publishedAt || new Date(),
        authors: {
          create: [
            { name: author.name, email: author.email, affiliation: author.affiliation, isCorresponding: true, order: 1 },
            { name: 'Dr. Co-Author', email: `coauthor${i}@test.com`, affiliation: 'Partner University', order: 2 }
          ]
        }
      }
    });
  }

  console.log('Seeding complete! 🚀');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
