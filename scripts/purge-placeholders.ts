import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const TARGET_DIRS = ['app', 'server', 'lib', 'scripts', 'prisma'];
const EXCLUDE_FILES = ['purge-placeholders.ts', 'admin-utils.ts'];

const PATTERNS = {
  HIGH_CONFIDENCE: [
    { name: 'Single-line TODO', regex: /\/\/\s*TODO:?.*$/gm, replacement: '' },
    { name: 'Single-line FIXME', regex: /\/\/\s*FIXME:?.*$/gm, replacement: '' },
    { name: 'Single-line HACK', regex: /\/\/\s*HACK:?.*$/gm, replacement: '' },
    { name: 'Debug Console Log', regex: /console\.(log|debug|info)\(.*\);?/g, replacement: '' },
  ],
  MEDIUM_CONFIDENCE: [
    { name: 'Lorem Ipsum Placeholder', regex: /lorem ipsum[^\n"']*/gi },
    { name: 'Hardcoded Localhost', regex: /http:\/\/localhost:3000/g },
  ]
};

const mode = process.argv[2] === '--execute' ? 'EXECUTE' : 'DRY_RUN';

function getFiles(dir: string, fileList: string[] = []): string[] {
  const files = fs.readdirSync(dir);
  files.forEach(file => {
    const name = path.join(dir, file);
    if (fs.statSync(name).isDirectory()) {
      if (!['node_modules', '.next', '.git'].includes(file)) {
        getFiles(name, fileList);
      }
    } else {
      if (['.ts', '.tsx', '.js', '.jsx', '.css'].includes(path.extname(name)) && !EXCLUDE_FILES.includes(file)) {
        fileList.push(name);
      }
    }
  });
  return fileList;
}

function backup() {
  console.log('--- Creating Git Lifecycle Backup ---');
  try {
    const branchName = `release/purge-backup-${Date.now()}`;
    execSync(`git checkout -b ${branchName}`);
    console.log(`Created backup branch: ${branchName}`);
  } catch {
    console.warn('Git backup failed. Ensure git is initialized and working.');
  }
}

async function main() {
  console.log(`\n🚀 Pre-Production Purge - Mode: ${mode}`);
  console.log('--------------------------------------------------');

  if (mode === 'EXECUTE') backup();

  const files = TARGET_DIRS.flatMap(dir => fs.existsSync(dir) ? getFiles(dir) : []);
  const report: { deleted: { file: string; content: string; type: string }[]; flagged: { file: string; content: string; type: string }[] } = { deleted: [], flagged: [] };

  files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');

    let fileChanged = false;

    // High Confidence Purge
    PATTERNS.HIGH_CONFIDENCE.forEach(p => {
      const matches = content.match(p.regex);
      if (matches) {
        matches.forEach(m => report.deleted.push({ file, type: p.name, content: m.trim() }));
        if (mode === 'EXECUTE') {
          content = content.replace(p.regex, p.replacement);
          fileChanged = true;
        }
      }
    });

    // Medium Confidence Flagging
    PATTERNS.MEDIUM_CONFIDENCE.forEach(p => {
      const matches = content.match(p.regex);
      if (matches) {
        matches.forEach(m => report.flagged.push({ file, type: p.name, content: m.trim() }));
      }
    });

    if (mode === 'EXECUTE' && fileChanged) {
      fs.writeFileSync(file, content, 'utf8');
    }
  });

  // Output Report
  console.log(`\n✅ Scan Complete. Summary:`);
  console.log(`- High Confidence (To Be Deleted): ${report.deleted.length}`);
  console.log(`- Medium Confidence (Review Needed): ${report.flagged.length}`);

  if (report.deleted.length > 0) {
    console.log('\n--- High Confidence Artifacts ---');
    report.deleted.slice(0, 20).forEach((d) => console.log(`[PURGE] ${d.file}: ${d.content}`));
    if (report.deleted.length > 20) console.log('... and more.');
  }

  if (report.flagged.length > 0) {
    console.log('\n--- Medium Confidence (Manual Review Required) ---');
    report.flagged.forEach((f) => console.log(`[FLAG] ${f.file}: ${f.content}`));
  }

  if (mode === 'DRY_RUN') {
    console.log('\n--- Actions Required ---');
    console.log('To apply these changes, run: npx tsx scripts/purge-placeholders.ts --execute');
  } else {
    console.log('\n--- Purge Complete ---');
    console.log('Verify build stability. Use git checkout <backup-branch> to rollback if needed.');
  }
}

main();
