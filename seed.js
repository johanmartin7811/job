/* ─── Seed Script for Jobbtrackr ─── */
const { initDB, getDB } = require('./server/db');
const bcrypt = require('bcryptjs');

async function seed() {
  initDB();
  const db = getDB();

  // Create demo user: demo@jobbtrackr.se / demo1234
  const email = 'demo@jobbtrackr.se';
  const password = 'demo1234';
  const passwordHash = await bcrypt.hash(password, 10);
  
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  let userId;
  
  if (existing) {
    userId = existing.id;
    console.log('Demo user already exists, id:', userId);
  } else {
    const result = db.prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)').run(email, passwordHash);
    userId = result.lastInsertRowid;
    console.log('Created demo user, id:', userId);
  }

  // Delete old demo jobs
  db.prepare('DELETE FROM jobs WHERE user_id = ?').run(userId);
  console.log('Cleared old demo jobs');

  // Seed demo jobs
  const jobs = [
    { title: 'Frontend Developer', company: 'Spotify', location: 'Stockholm', status: 'ansokt', due_date: '2026-07-20', tags: JSON.stringify(['Ansökt']) },
    { title: 'UX Designer', company: 'Klarna', location: 'Stockholm', status: 'intresse', due_date: '2026-07-25', tags: JSON.stringify(['Intresse']) },
    { title: 'Fullstack Developer', company: 'Mojang', location: 'Stockholm', status: 'intervju-bokad', due_date: '2026-07-18', tags: JSON.stringify(['📅 Bokad']) },
    { title: 'Backend Engineer', company: 'King', location: 'Stockholm', status: 'ansokt', due_date: '2026-07-10', tags: JSON.stringify(['Ansökt']) },
    { title: 'Produktchef', company: 'IKEA', location: 'Älmhult', status: 'sparad', due_date: '2026-08-01', tags: JSON.stringify(['Sparad']) },
    { title: 'Data Scientist', company: 'Klarna', location: 'Stockholm', status: 'vantar', due_date: '2026-07-05', tags: JSON.stringify(['🕐 Väntar']) },
    { title: 'DevOps Engineer', company: 'King', location: 'Stockholm', status: 'sparad', due_date: '2026-07-30', tags: JSON.stringify(['Sparad']) },
    { title: 'Junior Developer', company: 'Klarna', location: 'Stockholm', status: 'erbjudande', due_date: '2026-07-20', tags: JSON.stringify(['🎉 Erbjudande!']) },
    { title: 'Senior Frontend', company: 'Spotify', location: 'Stockholm', status: 'anstalld', due_date: '2026-06-15', tags: JSON.stringify(['✨ Anställd!']) },
    { title: 'Marknadsförare', company: 'King', location: 'Stockholm', status: 'intervju-klar', due_date: '2026-07-17', tags: JSON.stringify(['✅ Klar']) },
    { title: 'Systemutvecklare', company: 'SAP', location: 'Göteborg', status: 'ansokt', due_date: '2026-07-22', tags: JSON.stringify(['Ansökt']) },
    { title: 'Team Lead', company: 'Klarna', location: 'Stockholm', status: 'vantar', due_date: '2026-07-08', tags: JSON.stringify(['🕐 Väntar']) },
  ];

  const stmt = db.prepare(
    'INSERT INTO jobs (user_id, title, company, location, status, due_date, applied_date, notes, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );

  for (const job of jobs) {
    stmt.run(userId, job.title, job.company, job.location, job.status, job.due_date, new Date().toISOString().split('T')[0], '', job.tags);
  }

  console.log(`Seeded ${jobs.length} demo jobs for ${email}`);
  console.log('');
  console.log('═══════════════════════════════');
  console.log('  Login credentials:');
  console.log(`  📧 ${email}`);
  console.log(`  🔑 ${password}`);
  console.log('═══════════════════════════════');
  process.exit(0);
}

seed();