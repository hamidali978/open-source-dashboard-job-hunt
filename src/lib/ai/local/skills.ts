/**
 * Keyword dictionary for the built-in job analyzer. Each entry is "canonical|alias|alias".
 * Matching is case-insensitive on word boundaries. Add your own industry terms freely.
 */
const RAW = `
JavaScript|javascript|js|ecmascript
TypeScript|typescript
Node.js|node.js|nodejs
React|react|react.js|reactjs
Next.js|next.js|nextjs
Angular|angular
Vue|vue|vue.js
HTML|html
CSS|css
Tailwind|tailwind
Python|python
Java|java
C#|c#|.net|dotnet
Go|golang
PHP|php
Laravel|laravel
SQL|sql
PostgreSQL|postgresql|postgres
MySQL|mysql
MongoDB|mongodb
Redis|redis
GraphQL|graphql
REST APIs|rest api|restful
Docker|docker
Kubernetes|kubernetes|k8s
AWS|aws|amazon web services
Azure|azure
GCP|gcp|google cloud
CI/CD|ci/cd|cicd
Git|git
Linux|linux
Machine learning|machine learning
Data analysis|data analysis|data analytics
Power BI|power bi|powerbi
Tableau|tableau
Excel|excel|advanced excel
ETL|etl
Jira|jira
Figma|figma
UI/UX|ui/ux|ux design|ui design
Agile|agile
Scrum|scrum
Project management|project management
PMP|pmp
PRINCE2|prince2
Stakeholder management|stakeholder management
Product management|product management
Business analysis|business analysis|business analyst
Financial modelling|financial modelling|financial modeling
Financial reporting|financial reporting
IFRS|ifrs
GAAP|gaap
Budgeting|budgeting
Forecasting|forecasting
Accounts payable|accounts payable
Accounts receivable|accounts receivable
Reconciliation|reconciliation
Audit|audit|auditing
Internal controls|internal controls
VAT|vat|value added tax
Corporate tax|corporate tax
Treasury|treasury
Risk management|risk management
Compliance|compliance
AML|aml|anti-money laundering
KYC|kyc
ACCA|acca
CPA|cpa
CFA|cfa
CIMA|cima
SAP|sap
Oracle|oracle
QuickBooks|quickbooks
Tally|tally
NetSuite|netsuite
ERP systems|erp
Sales|sales
B2B|b2b
B2C|b2c
Business development|business development
Lead generation|lead generation
Account management|account management
Key accounts|key accounts
Negotiation|negotiation
CRM|crm
Salesforce|salesforce
HubSpot|hubspot
Cold calling|cold calling
Marketing|marketing
Digital marketing|digital marketing
SEO|seo
SEM|sem
Google Ads|google ads|adwords
Social media|social media
Content marketing|content marketing|content creation
Copywriting|copywriting
Brand management|brand management
Email marketing|email marketing
Google Analytics|google analytics
Recruitment|recruitment|talent acquisition
Onboarding|onboarding
Payroll|payroll
HRIS|hris
Employee relations|employee relations
Supply chain|supply chain
Procurement|procurement
Logistics|logistics
Inventory management|inventory management
Warehouse operations|warehouse
Customer service|customer service
Customer success|customer success
Call centre|call center|contact center
Operations management|operations management
Quality assurance|quality assurance|qa
Lean / Six Sigma|lean|six sigma
Real estate|real estate
Property management|property management
RERA|rera
Hospitality|hospitality
Front office|front office
Food & beverage|food and beverage|f&b
DHA licence|dha license|dha
MOH licence|moh license|moh
Nursing|nursing
Teaching|teaching|teacher
AutoCAD|autocad
Revit|revit
MEP|mep
Civil engineering|civil engineering
Mechanical engineering|mechanical engineering
Electrical engineering|electrical engineering
HSE|hse|health and safety
Team leadership|team leadership|team management|people management
Leadership|leadership
Communication|communication skills|communication
Presentation skills|presentation skills|presentation
Problem solving|problem solving
Microsoft Office|microsoft office|ms office
Arabic|arabic
English|english
Hindi|hindi
Urdu|urdu
`;

export type SkillDef = { name: string; aliases: string[] };

export const SKILLS: SkillDef[] = RAW.split("\n")
  .map((l) => l.trim())
  .filter(Boolean)
  .map((l) => {
    const [name, ...aliases] = l.split("|");
    return { name: name!, aliases: [name!, ...aliases] };
  });

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const cache = new Map<string, RegExp>();

/** Word-boundary matcher that also handles terms like "c#", "node.js", "ci/cd". */
export function termRegex(term: string): RegExp {
  const hit = cache.get(term);
  if (hit) return hit;
  const re = new RegExp(`(?<![a-z0-9+#])${esc(term.toLowerCase())}(?![a-z0-9+#])`, "i");
  cache.set(term, re);
  return re;
}

export function hasTerm(haystack: string, term: string): boolean {
  return termRegex(term).test(haystack);
}
