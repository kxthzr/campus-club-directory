// Loads the sample clubs in data/sample-clubs.json into DynamoDB.
// Safe to run more than once: clubs whose name already exists are skipped.
//
// Usage (on the EC2 instance, from the project folder):
//   npm run seed

const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const db = require('../src/db');
const { validateClub } = require('../src/validate');
const { TABLE_NAME, AWS_REGION } = require('../src/config');

async function main() {
  const file = path.join(__dirname, '..', 'data', 'sample-clubs.json');
  const samples = JSON.parse(fs.readFileSync(file, 'utf8'));

  console.log(`Seeding table "${TABLE_NAME}" in ${AWS_REGION}...`);
  const existing = new Set((await db.listClubs()).map((c) => c.name.toLowerCase()));

  let added = 0;
  for (const sample of samples) {
    const { valid, errors, club } = validateClub(sample);
    if (!valid) {
      console.warn(`  skipped "${sample.name}" (invalid):`, errors);
      continue;
    }
    if (existing.has(club.name.toLowerCase())) {
      console.log(`  skipped "${club.name}" (already exists)`);
      continue;
    }
    await db.createClub({
      clubId: crypto.randomUUID(),
      ...club,
      createdAt: new Date().toISOString()
    });
    console.log(`  added   "${club.name}"`);
    added++;
  }
  console.log(`Done. ${added} club(s) added.`);
}

main().catch((err) => {
  console.error('Seeding failed:', err.name, '-', err.message);
  process.exit(1);
});
