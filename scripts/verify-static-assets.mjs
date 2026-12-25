import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '..', 'dist');

if (!fs.existsSync(distDir)) {
  console.error('ERROR: dist/ directory does not exist. Run vite build first.');
  process.exit(1);
}

const forbiddenExtensions = new Set(['.ts', '.tsx', '.map']);
const violations = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(distDir, fullPath).split(path.sep).join('/');

    if (entry.isDirectory()) {
      if (relPath.toLowerCase() === 'assets/aistudio' || relPath.toLowerCase().startsWith('assets/aistudio/')) {
        violations.push(`Forbidden directory in dist/: ${relPath}`);
      }
      walk(fullPath);
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (forbiddenExtensions.has(ext)) {
      violations.push(`Forbidden file extension in dist/: ${relPath}`);
    }
    if (relPath.toLowerCase().startsWith('assets/aistudio/')) {
      violations.push(`Forbidden legacy aistudio asset in dist/: ${relPath}`);
    }
    if (/signature/i.test(entry.name)) {
      violations.push(`Sensitive signature asset found in dist/: ${relPath}`);
    }
  }
}

walk(distDir);

const requiredLogoPath = path.join(distDir, 'branding', 'webtechnoz-logo.png');
if (!fs.existsSync(requiredLogoPath)) {
  violations.push('Missing required public logo: dist/branding/webtechnoz-logo.png');
}

if (violations.length > 0) {
  console.error('Static asset verification failed:');
  for (const violation of violations) {
    console.error(`  - ${violation}`);
  }
  process.exit(1);
}

console.log('Static asset verification passed: dist/ contains only expected public assets.');
