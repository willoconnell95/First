const { v4: uuidv4 } = require('uuid');
const db = require('./db');

async function seed() {
  await db.init();

  console.log('Seeding database...');

  // Users
  const users = [
    { id: uuidv4(), name: 'Sarah Chen', email: 'sarah@vcfund.com', role: 'partner' },
    { id: uuidv4(), name: 'James Rivera', email: 'james@vcfund.com', role: 'principal' },
    { id: uuidv4(), name: 'Emily Park', email: 'emily@vcfund.com', role: 'associate' },
    { id: uuidv4(), name: 'Michael Torres', email: 'michael@vcfund.com', role: 'analyst' },
  ];

  const insertUser = db.prepare('INSERT OR IGNORE INTO users (id, name, email, role) VALUES (?, ?, ?, ?)');
  for (const u of users) {
    insertUser.run(u.id, u.name, u.email, u.role);
  }

  // Tags
  const tagNames = ['ai', 'b2b', 'saas', 'marketplace', 'fintech', 'healthtech', 'climate', 'deep-tech', 'consumer', 'enterprise'];
  const insertTag = db.prepare('INSERT OR IGNORE INTO tags (id, name) VALUES (?, ?)');
  const tags = tagNames.map(name => {
    const id = uuidv4();
    insertTag.run(id, name);
    return { id, name };
  });

  function getTagId(name) {
    const t = db.prepare('SELECT id FROM tags WHERE name = ?').get(name);
    return t?.id;
  }

  // Deals
  const deals = [
    {
      company_name: 'NeuralPath AI',
      one_liner: 'AI-powered drug discovery platform reducing time-to-market by 60%',
      sector: 'Healthcare / AI',
      stage: 'due_diligence',
      source: 'YC Demo Day W24',
      website: 'https://neuralpath.ai',
      raise_amount: 8000000,
      valuation: 32000000,
      owner_id: users[0].id,
      tags: ['ai', 'healthtech', 'deep-tech'],
      founders: [
        { name: 'Dr. Lisa Wang', title: 'CEO', email: 'lisa@neuralpath.ai', linkedin: 'https://linkedin.com/in/lisawang', bio: 'Former Genentech, PhD Stanford Bioengineering' },
        { name: 'Alex Kumar', title: 'CTO', email: 'alex@neuralpath.ai', linkedin: 'https://linkedin.com/in/alexkumar', bio: 'Ex-DeepMind, ML research' },
      ],
      notes: [
        { content: 'Strong technical team. IP moat around their protein folding models. Need to verify clinical trial data.', author_id: users[0].id },
        { content: 'Spoke with 3 pharma customers - all very positive. Pipeline has 4 molecules in pre-clinical.', author_id: users[1].id },
      ]
    },
    {
      company_name: 'FleetCharge',
      one_liner: 'EV fleet charging infrastructure for last-mile delivery companies',
      sector: 'Climate / Logistics',
      stage: 'partner_meeting',
      source: 'Referral from LP',
      website: 'https://fleetcharge.io',
      raise_amount: 12000000,
      valuation: 48000000,
      owner_id: users[1].id,
      tags: ['climate', 'enterprise'],
      founders: [
        { name: 'David Park', title: 'CEO', email: 'david@fleetcharge.io', bio: 'Former Tesla Supercharger team lead' },
      ],
      notes: [
        { content: 'Interesting unit economics. $0.12/kWh margin with 85% utilization in pilot.', author_id: users[1].id },
      ]
    },
    {
      company_name: 'PayStack Pro',
      one_liner: 'Embedded payroll and benefits for gig economy platforms',
      sector: 'Fintech',
      stage: 'screening',
      source: 'Cold inbound',
      website: 'https://paystackpro.com',
      raise_amount: 5000000,
      valuation: 20000000,
      owner_id: users[2].id,
      tags: ['fintech', 'b2b', 'saas'],
      founders: [
        { name: 'Maria Santos', title: 'CEO', email: 'maria@paystackpro.com', bio: 'Ex-Stripe, led merchant onboarding' },
        { name: 'Tom O\'Brien', title: 'CTO', email: 'tom@paystackpro.com', bio: 'Ex-Gusto engineering lead' },
      ],
      notes: [
        { content: 'Initial screen looks promising. $1.2M ARR, 15% MoM growth. Need deeper competitive analysis vs. Gusto/Deel.', author_id: users[2].id },
      ]
    },
    {
      company_name: 'Canopy Analytics',
      one_liner: 'Real-time carbon accounting for supply chains using satellite + IoT data',
      sector: 'Climate / SaaS',
      stage: 'sourced',
      source: 'TechCrunch article',
      raise_amount: 3000000,
      valuation: 12000000,
      owner_id: null,
      tags: ['climate', 'saas', 'enterprise'],
      founders: [
        { name: 'Rachel Green', title: 'CEO', email: 'rachel@canopyanalytics.com', bio: 'Climate scientist turned founder' },
      ],
      notes: []
    },
    {
      company_name: 'MediConnect',
      one_liner: 'Interoperability middleware connecting hospital EHR systems',
      sector: 'Healthcare / SaaS',
      stage: 'ic_vote',
      source: 'Angel co-investor',
      website: 'https://mediconnect.health',
      raise_amount: 15000000,
      valuation: 60000000,
      owner_id: users[0].id,
      tags: ['healthtech', 'enterprise', 'saas'],
      founders: [
        { name: 'Dr. John Lee', title: 'CEO', email: 'john@mediconnect.health', bio: 'Former Epic Systems architect, MD/MBA Johns Hopkins' },
      ],
      notes: [
        { content: 'IC deck prepared. 3 of 5 partners supportive. Main concern is Epic competitive response.', author_id: users[0].id },
        { content: 'Customer refs excellent. 12 hospital systems live, $4M ARR, 130% NRR.', author_id: users[1].id },
        { content: 'Legal review of IP complete - clean.', author_id: users[2].id },
      ]
    },
    {
      company_name: 'Orbiter',
      one_liner: 'No-code internal tools for operations teams',
      sector: 'SaaS / Developer Tools',
      stage: 'term_sheet',
      source: 'Sequoia co-invest',
      website: 'https://orbiter.dev',
      raise_amount: 20000000,
      valuation: 80000000,
      owner_id: users[0].id,
      tags: ['saas', 'enterprise', 'b2b'],
      founders: [
        { name: 'Kevin Zhang', title: 'CEO', email: 'kevin@orbiter.dev', bio: 'Ex-Retool PM, Stanford CS' },
        { name: 'Ana Petrova', title: 'CTO', email: 'ana@orbiter.dev', bio: 'Ex-Google, distributed systems' },
      ],
      notes: [
        { content: 'Term sheet sent. $20M Series A at $80M pre. Sequoia leading, we are taking $5M.', author_id: users[0].id },
      ]
    },
    {
      company_name: 'FreshRoute',
      one_liner: 'AI-optimized cold chain logistics for grocery delivery',
      sector: 'Logistics / AI',
      stage: 'closed',
      source: 'Founder direct',
      website: 'https://freshroute.com',
      raise_amount: 6000000,
      valuation: 24000000,
      owner_id: users[1].id,
      tags: ['ai', 'marketplace', 'consumer'],
      founders: [
        { name: 'Priya Sharma', title: 'CEO', email: 'priya@freshroute.com', bio: 'Ex-Instacart operations VP' },
      ],
      notes: [
        { content: 'Deal closed. We invested $2M. Strong seed round with good co-investors.', author_id: users[1].id },
      ]
    },
    {
      company_name: 'TalkSpace B2B',
      one_liner: 'Enterprise mental health platform with AI matching',
      sector: 'Healthcare / HR Tech',
      stage: 'passed',
      source: 'Inbound from founder',
      raise_amount: 10000000,
      valuation: 40000000,
      owner_id: users[2].id,
      tags: ['healthtech', 'enterprise', 'ai'],
      founders: [
        { name: 'Jessica Moore', title: 'CEO', email: 'jessica@talkspaceb2b.com' },
      ],
      notes: [
        { content: 'Passed. Crowded space, unclear differentiation from Lyra/Spring Health. Founder impressive but market timing concerns.', author_id: users[2].id },
      ]
    },
    {
      company_name: 'DataForge',
      one_liner: 'Synthetic data generation for ML training pipelines',
      sector: 'AI / Developer Tools',
      stage: 'screening',
      source: 'AI conference meetup',
      website: 'https://dataforge.dev',
      raise_amount: 4000000,
      valuation: 16000000,
      owner_id: users[3].id,
      tags: ['ai', 'deep-tech', 'enterprise'],
      founders: [
        { name: 'Chris Anderson', title: 'CEO', email: 'chris@dataforge.dev', bio: 'PhD MIT, synthetic data research' },
        { name: 'Wei Liu', title: 'CTO', email: 'wei@dataforge.dev', bio: 'Ex-NVIDIA, GPU computing expert' },
      ],
      notes: [
        { content: 'Initial screening. Interesting tech, need to understand TAM better. Currently $500K ARR with 5 enterprise customers.', author_id: users[3].id },
      ]
    },
    {
      company_name: 'BuildRight',
      one_liner: 'Construction project management with real-time cost tracking',
      sector: 'Construction Tech',
      stage: 'sourced',
      source: 'LP portfolio company referral',
      raise_amount: 7000000,
      valuation: 28000000,
      owner_id: null,
      tags: ['saas', 'b2b'],
      founders: [
        { name: 'Robert Kim', title: 'CEO', email: 'robert@buildright.io', bio: 'Former Procore exec, 15 years construction' },
      ],
      notes: []
    },
  ];

  const insertDeal = db.prepare(`
    INSERT INTO deals (id, company_name, one_liner, sector, stage, source, website, raise_amount, valuation, owner_id, created_at, updated_at)
    VALUES (@id, @company_name, @one_liner, @sector, @stage, @source, @website, @raise_amount, @valuation, @owner_id, @created_at, @updated_at)
  `);
  const insertFounder = db.prepare('INSERT INTO founders (id, deal_id, name, email, phone, linkedin, title, bio) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const insertNote = db.prepare('INSERT INTO notes (id, deal_id, author_id, content) VALUES (?, ?, ?, ?)');
  const insertDealTag = db.prepare('INSERT OR IGNORE INTO deal_tags (deal_id, tag_id) VALUES (?, ?)');

  const seedAll = db.transaction(() => {
    for (const deal of deals) {
      const dealId = uuidv4();
      const now = new Date().toISOString();

      insertDeal.run({
        id: dealId,
        company_name: deal.company_name,
        one_liner: deal.one_liner || null,
        sector: deal.sector || null,
        stage: deal.stage,
        source: deal.source || null,
        website: deal.website || null,
        raise_amount: deal.raise_amount || null,
        valuation: deal.valuation || null,
        owner_id: deal.owner_id || null,
        created_at: now,
        updated_at: now,
      });

      for (const tagName of (deal.tags || [])) {
        const tagId = getTagId(tagName);
        if (tagId) insertDealTag.run(dealId, tagId);
      }

      for (const f of (deal.founders || [])) {
        insertFounder.run(uuidv4(), dealId, f.name, f.email || null, f.phone || null, f.linkedin || null, f.title || null, f.bio || null);
      }

      for (const n of (deal.notes || [])) {
        insertNote.run(uuidv4(), dealId, n.author_id || null, n.content);
      }
    }
  });

  seedAll();

  console.log(`Seeded ${users.length} users, ${deals.length} deals, ${tagNames.length} tags.`);
  console.log('Done!');
}

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
