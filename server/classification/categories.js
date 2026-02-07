// Australian Individual Tax Return categories
// Based on the ATO individual tax return structure

const TAX_CATEGORIES = [
  // === INCOME ===
  {
    slug: 'income_salary',
    name: 'Salary & Wages',
    parent: 'income',
    description: 'Payment summaries, PAYG, group certificates, employment income',
    keywords: ['salary', 'wages', 'payg', 'payment summary', 'group certificate', 'employment income', 'gross payment', 'tax withheld', 'employer', 'payroll', 'payslip', 'income statement', 'stp', 'single touch payroll', 'annual earnings', 'base salary', 'overtime'],
    weight: 1.0
  },
  {
    slug: 'income_interest',
    name: 'Interest Income',
    parent: 'income',
    description: 'Bank interest, term deposit interest, bond interest',
    keywords: ['interest earned', 'interest income', 'term deposit', 'savings account', 'bank interest', 'interest rate', 'tfn amount withheld', 'interest statement', 'fixed deposit', 'at call'],
    weight: 1.0
  },
  {
    slug: 'income_dividends',
    name: 'Dividends',
    parent: 'income',
    description: 'Dividend statements, franking credits, distribution statements',
    keywords: ['dividend', 'franking credit', 'franked amount', 'unfranked', 'imputation credit', 'distribution', 'shares', 'dividend statement', 'shareholder', 'drp', 'dividend reinvestment', 'listed investment'],
    weight: 1.0
  },
  {
    slug: 'income_distributions',
    name: 'Trust & Partnership Distributions',
    parent: 'income',
    description: 'Trust distributions, partnership income, managed fund distributions',
    keywords: ['trust distribution', 'partnership income', 'managed fund', 'unit trust', 'distribution statement', 'trust income', 'beneficiary', 'partnership share', 'tax deferred', 'capital gains component', 'foreign income component'],
    weight: 1.0
  },
  {
    slug: 'income_rental',
    name: 'Rental Income',
    parent: 'income',
    description: 'Rental property income, rental statements',
    keywords: ['rental income', 'rental property', 'tenant', 'lease', 'rental statement', 'property manager', 'rental schedule', 'rent received', 'letting agent', 'investment property income'],
    weight: 1.0
  },
  {
    slug: 'income_government',
    name: 'Government Payments',
    parent: 'income',
    description: 'Centrelink payments, JobSeeker, pensions, allowances',
    keywords: ['centrelink', 'government payment', 'jobseeker', 'jobkeeper', 'pension', 'newstart', 'youth allowance', 'austudy', 'disability support', 'carer payment', 'parenting payment', 'services australia'],
    weight: 1.0
  },
  {
    slug: 'income_foreign',
    name: 'Foreign Income',
    parent: 'income',
    description: 'Foreign employment income, foreign pensions, foreign dividends',
    keywords: ['foreign income', 'foreign pension', 'foreign dividend', 'foreign tax', 'overseas income', 'foreign employment', 'foreign source', 'foreign tax offset', 'double tax agreement', 'non-resident'],
    weight: 1.0
  },
  {
    slug: 'income_business',
    name: 'Business Income',
    parent: 'income',
    description: 'Sole trader income, ABN income, freelance income',
    keywords: ['business income', 'sole trader', 'abn', 'freelance', 'contractor', 'self-employed', 'business revenue', 'invoice', 'gst collected', 'business activity statement', 'bas'],
    weight: 1.0
  },
  {
    slug: 'income_other',
    name: 'Other Income',
    parent: 'income',
    description: 'Other assessable income not covered above',
    keywords: ['other income', 'assessable income', 'commission', 'bonus', 'prize', 'award', 'compensation', 'insurance payout'],
    weight: 0.7
  },

  // === DEDUCTIONS ===
  {
    slug: 'deduction_car',
    name: 'Car Expenses',
    parent: 'deductions',
    description: 'Work-related car expenses, logbook, cents per km',
    keywords: ['car expense', 'motor vehicle', 'logbook', 'cents per kilometre', 'fuel', 'petrol', 'registration', 'car insurance', 'rego', 'odometer', 'work-related travel', 'vehicle expense', 'car lease', 'toll', 'parking work'],
    weight: 1.0
  },
  {
    slug: 'deduction_travel',
    name: 'Travel Expenses',
    parent: 'deductions',
    description: 'Work-related travel, accommodation, meals while travelling',
    keywords: ['travel expense', 'work travel', 'accommodation', 'airfare', 'flight', 'hotel', 'per diem', 'travel allowance', 'overnight', 'business trip', 'conference travel'],
    weight: 1.0
  },
  {
    slug: 'deduction_clothing',
    name: 'Clothing & Laundry',
    parent: 'deductions',
    description: 'Work uniforms, protective clothing, laundry expenses',
    keywords: ['uniform', 'protective clothing', 'laundry', 'dry cleaning', 'work clothing', 'safety boots', 'hi-vis', 'occupation specific'],
    weight: 1.0
  },
  {
    slug: 'deduction_self_education',
    name: 'Self-Education Expenses',
    parent: 'deductions',
    description: 'Course fees, textbooks, professional development',
    keywords: ['self-education', 'course fee', 'tuition', 'textbook', 'professional development', 'conference fee', 'seminar', 'workshop', 'training', 'continuing education', 'study', 'university', 'tafe'],
    weight: 1.0
  },
  {
    slug: 'deduction_home_office',
    name: 'Home Office Expenses',
    parent: 'deductions',
    description: 'Working from home expenses, internet, phone, electricity',
    keywords: ['home office', 'working from home', 'wfh', 'internet expense', 'phone expense', 'electricity', 'office furniture', 'computer', 'stationery', 'printer', 'desk', 'chair', 'monitor', 'home office hours'],
    weight: 1.0
  },
  {
    slug: 'deduction_work_related',
    name: 'Other Work-Related Expenses',
    parent: 'deductions',
    description: 'Tools, equipment, union fees, professional subscriptions',
    keywords: ['work-related', 'tools', 'equipment', 'union fee', 'professional subscription', 'membership fee', 'journal', 'trade publication', 'sun protection', 'briefcase', 'laptop bag'],
    weight: 0.9
  },
  {
    slug: 'deduction_investment',
    name: 'Investment Expenses',
    parent: 'deductions',
    description: 'Investment management fees, interest on investment loans',
    keywords: ['investment expense', 'management fee', 'financial advisor', 'investment loan', 'margin loan', 'brokerage', 'investment interest', 'portfolio management', 'investment property expense'],
    weight: 1.0
  },
  {
    slug: 'deduction_rental_property',
    name: 'Rental Property Expenses',
    parent: 'deductions',
    description: 'Rental property costs, depreciation, repairs, property management',
    keywords: ['rental expense', 'property management fee', 'depreciation schedule', 'capital works', 'rental repair', 'rental maintenance', 'landlord insurance', 'body corporate', 'strata', 'rental interest', 'investment loan interest', 'quantity surveyor', 'rental property deduction'],
    weight: 1.0
  },
  {
    slug: 'deduction_donations',
    name: 'Donations & Gifts',
    parent: 'deductions',
    description: 'Tax-deductible donations to registered charities',
    keywords: ['donation', 'gift', 'charity', 'deductible gift recipient', 'dgr', 'tax receipt', 'charitable', 'not-for-profit', 'tax-deductible donation'],
    weight: 1.0
  },
  {
    slug: 'deduction_tax_affairs',
    name: 'Cost of Managing Tax Affairs',
    parent: 'deductions',
    description: 'Tax agent fees, tax return preparation costs',
    keywords: ['tax agent', 'tax return', 'accountant fee', 'tax preparation', 'tax advice', 'tax audit', 'bookkeeping', 'bas agent', 'tax lodgement'],
    weight: 1.0
  },
  {
    slug: 'deduction_other',
    name: 'Other Deductions',
    parent: 'deductions',
    description: 'Other allowable deductions not covered above',
    keywords: ['other deduction', 'income protection', 'income protection insurance'],
    weight: 0.7
  },

  // === CAPITAL GAINS ===
  {
    slug: 'cgt_shares',
    name: 'Shares & Managed Funds',
    parent: 'capital_gains',
    description: 'Share sale statements, CGT calculations for shares',
    keywords: ['capital gain', 'capital loss', 'share sale', 'disposal', 'cgt', 'cost base', 'capital proceeds', 'share trading', 'managed fund redemption', 'etf sale', 'stock sale', 'chess statement'],
    weight: 1.0
  },
  {
    slug: 'cgt_property',
    name: 'Property',
    parent: 'capital_gains',
    description: 'Property sale contracts, settlement statements, CGT for property',
    keywords: ['property sale', 'settlement statement', 'conveyancing', 'property capital gain', 'real estate sale', 'contract of sale', 'property settlement', 'transfer duty', 'stamp duty'],
    weight: 1.0
  },
  {
    slug: 'cgt_crypto',
    name: 'Cryptocurrency',
    parent: 'capital_gains',
    description: 'Crypto trading records, exchange statements',
    keywords: ['cryptocurrency', 'crypto', 'bitcoin', 'ethereum', 'blockchain', 'digital currency', 'crypto exchange', 'binance', 'coinbase', 'crypto trade', 'token sale', 'defi'],
    weight: 1.0
  },
  {
    slug: 'cgt_other',
    name: 'Other Capital Gains',
    parent: 'capital_gains',
    description: 'Other CGT events',
    keywords: ['other capital gain', 'collectible', 'cgt event', 'personal use asset'],
    weight: 0.7
  },

  // === HEALTH & SUPER ===
  {
    slug: 'health_insurance',
    name: 'Private Health Insurance',
    parent: 'health',
    description: 'Private health insurance statements, rebate information',
    keywords: ['private health insurance', 'health insurance', 'phi', 'health fund', 'hospital cover', 'extras cover', 'medicare levy surcharge', 'health insurance rebate', 'private health insurance statement', 'medibank', 'bupa', 'hcf', 'nib'],
    weight: 1.0
  },
  {
    slug: 'super_contributions',
    name: 'Superannuation Contributions',
    parent: 'superannuation',
    description: 'Personal super contributions, co-contributions, salary sacrifice',
    keywords: ['superannuation contribution', 'super contribution', 'personal contribution', 'salary sacrifice', 'concessional', 'non-concessional', 'super co-contribution', 'section 290', 'notice of intent', 'super fund contribution'],
    weight: 1.0
  },
  {
    slug: 'super_statements',
    name: 'Superannuation Statements',
    parent: 'superannuation',
    description: 'Annual super statements, member statements',
    keywords: ['superannuation statement', 'super statement', 'member statement', 'super balance', 'super fund', 'annual report', 'super performance', 'accumulation', 'defined benefit', 'smsf'],
    weight: 1.0
  },

  // === MEDICARE & OFFSETS ===
  {
    slug: 'medicare',
    name: 'Medicare',
    parent: 'medicare',
    description: 'Medicare levy, exemptions, surcharge',
    keywords: ['medicare', 'medicare levy', 'medicare exemption', 'medicare surcharge', 'reciprocal health care'],
    weight: 1.0
  },
  {
    slug: 'tax_offsets',
    name: 'Tax Offsets',
    parent: 'offsets',
    description: 'Spouse contribution offset, SAPTO, zone offset, LITO',
    keywords: ['tax offset', 'rebate', 'spouse contribution', 'sapto', 'senior', 'zone offset', 'lito', 'low income', 'franking credit offset', 'foreign income tax offset'],
    weight: 1.0
  },

  // === UNCATEGORISED ===
  {
    slug: 'uncategorised',
    name: 'Uncategorised',
    parent: null,
    description: 'Documents that could not be automatically classified',
    keywords: [],
    weight: 0
  }
];

// Parent category definitions for the sidebar grouping
const PARENT_CATEGORIES = [
  { slug: 'income', name: 'Income', sort_order: 0 },
  { slug: 'deductions', name: 'Deductions', sort_order: 1 },
  { slug: 'capital_gains', name: 'Capital Gains', sort_order: 2 },
  { slug: 'health', name: 'Health Insurance', sort_order: 3 },
  { slug: 'superannuation', name: 'Superannuation', sort_order: 4 },
  { slug: 'medicare', name: 'Medicare', sort_order: 5 },
  { slug: 'offsets', name: 'Offsets', sort_order: 6 },
];

module.exports = { TAX_CATEGORIES, PARENT_CATEGORIES };
