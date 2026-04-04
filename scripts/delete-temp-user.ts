import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const email = 'editor@badyauni.edu.eg' // Prof. Carol Editor
  
  // Delete associated section board assignments first
  await prisma.sectionEditorArea.deleteMany({
    where: { user: { email } }
  })
  
  // Delete associated verification tokens
  await prisma.verificationToken.deleteMany({
    where: { identifier: email }
  })
  
  try {
    const result = await prisma.user.delete({
      where: { email }
    })
    console.log(`Successfully deleted user: ${result.email}`)
  } catch (err) {
    console.log(`User ${email} still exists or deletion failed. Check for other relations.`)
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
