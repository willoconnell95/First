const { v4: uuidv4 } = require('uuid');
const db = require('./db');

async function seed() {
  await db.init();

  console.log('Seeding database...');

  // Default dropdown options
  const defaultOptions = {
    stage: [
      { value: 'sourced', label: 'Sourced' },
      { value: 'screening', label: 'Screening' },
      { value: 'partner_meeting', label: 'Partner Meeting' },
      { value: 'due_diligence', label: 'Due Diligence' },
      { value: 'ic_vote', label: 'IC Vote' },
      { value: 'term_sheet', label: 'Term Sheet' },
      { value: 'closed', label: 'Closed' },
      { value: 'passed', label: 'Passed' },
    ],
    deal_stage: [
      { value: 'pre_seed', label: 'Pre-Seed' },
      { value: 'seed', label: 'Seed' },
      { value: 'series_a', label: 'Series A' },
      { value: 'series_b', label: 'Series B' },
      { value: 'series_c', label: 'Series C' },
      { value: 'series_d', label: 'Series D+' },
      { value: 'growth', label: 'Growth' },
    ],
    sector: [
      { value: 'ai', label: 'AI / Machine Learning' },
      { value: 'fintech', label: 'Fintech' },
      { value: 'healthtech', label: 'Healthcare / Biotech' },
      { value: 'saas', label: 'SaaS' },
      { value: 'climate', label: 'Climate / Clean Energy' },
      { value: 'enterprise', label: 'Enterprise Software' },
      { value: 'consumer', label: 'Consumer' },
      { value: 'marketplace', label: 'Marketplace' },
      { value: 'dev_tools', label: 'Developer Tools' },
      { value: 'logistics', label: 'Logistics / Supply Chain' },
      { value: 'edtech', label: 'EdTech' },
      { value: 'construction', label: 'Construction Tech' },
    ],
    source: [
      { value: 'inbound', label: 'Cold Inbound' },
      { value: 'referral', label: 'Referral' },
      { value: 'conference', label: 'Conference / Event' },
      { value: 'yc', label: 'YC Demo Day' },
      { value: 'coinvest', label: 'Co-investor' },
      { value: 'lp_referral', label: 'LP Referral' },
      { value: 'founder_direct', label: 'Founder Direct' },
      { value: 'online', label: 'Online / Article' },
    ],
    status: [
      { value: 'active', label: 'Active' },
      { value: 'archived', label: 'Archived' },
    ],
  };

  const insertOption = db.prepare(
    'INSERT OR IGNORE INTO dropdown_options (id, field, value, label, sort_order) VALUES (?, ?, ?, ?, ?)'
  );
  for (const [field, opts] of Object.entries(defaultOptions)) {
    opts.forEach((o, i) => {
      insertOption.run(uuidv4(), field, o.value, o.label, i);
    });
  }
  console.log('Seeded dropdown options.');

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
      sector: 'healthtech',
      stage: 'due_diligence',
      deal_stage: 'series_a',
      source: 'yc',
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
      sector: 'climate',
      stage: 'partner_meeting',
      deal_stage: 'series_a',
      source: 'lp_referral',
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
      sector: 'fintech',
      stage: 'screening',
      deal_stage: 'seed',
      source: 'inbound',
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
      sector: 'climate',
      stage: 'sourced',
      deal_stage: 'pre_seed',
      source: 'online',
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
      sector: 'healthtech',
      stage: 'ic_vote',
      deal_stage: 'series_b',
      source: 'coinvest',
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
      sector: 'dev_tools',
      stage: 'term_sheet',
      deal_stage: 'series_a',
      source: 'coinvest',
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
      sector: 'logistics',
      stage: 'closed',
      deal_stage: 'seed',
      source: 'founder_direct',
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
      sector: 'healthtech',
      stage: 'passed',
      deal_stage: 'series_a',
      source: 'inbound',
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
      sector: 'ai',
      stage: 'screening',
      deal_stage: 'seed',
      source: 'conference',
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
      sector: 'construction',
      stage: 'sourced',
      deal_stage: 'series_a',
      source: 'lp_referral',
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
    INSERT INTO deals (id, company_name, one_liner, sector, stage, deal_stage, source, website, raise_amount, valuation, owner_id, created_at, updated_at)
    VALUES (@id, @company_name, @one_liner, @sector, @stage, @deal_stage, @source, @website, @raise_amount, @valuation, @owner_id, @created_at, @updated_at)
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
        deal_stage: deal.deal_stage || null,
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
