/**
 * scripts/import-projects.js
 *
 * One-time local enrichment/import script.
 * - Fetches public GitHub repository metadata (description, languages, stars, forks, updatedAt)
 *   for every project in data/projects-config.json that has a valid GitHub repo link.
 * - Optionally (only if VERCEL_TOKEN is present in .env) fetches current live production
 *   deployments from Vercel and smart-matches them with public GitHub repos.
 * - NEVER exposes or writes tokens/private fields into data/projects-config.json.
 * - NEVER overwrites user-defined overrides or manual projects.
 *
 * Usage: node scripts/import-projects.js
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const CONFIG_PATH = path.join(__dirname, '..', 'data', 'projects-config.json');
const REQUEST_TIMEOUT_MS = 10000;

function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function parseGitHubSlug(project) {
  if (project.githubRepo && /^[^/\s]+\/[^/\s]+$/.test(project.githubRepo.trim())) {
    return project.githubRepo.trim();
  }
  if (!isSafeHttpUrl(project.github)) return null;
  try {
    const parsed = new URL(project.github);
    if (!/^(www\.)?github\.com$/i.test(parsed.hostname)) return null;
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]}/${parts[1].replace(/\.git$/i, '')}`;
    }
  } catch {
    return null;
  }
  return null;
}

function classifyStackType({ languages = [], topics = [], description = '', framework = '' }) {
  const haystack = [...languages, ...topics, description, framework]
    .join(' ')
    .toLowerCase();

  if (/(tensorflow|pytorch|scikit|openai|gemini|llm|machine learning|\bai\b|\bml\b|nlp|langchain)/.test(haystack)) {
    return 'AI/ML';
  }

  const hasBackend = /(node|express|mysql|postgres|mongodb|sqlite|prisma|django|flask|fastapi|php|java|spring|go\b|rust|api|server)/.test(haystack);
  const hasFrontend = /(react|next|vue|svelte|tailwind|html|css|ejs|bootstrap|vite|typescript|javascript)/.test(haystack);

  if (hasBackend && hasFrontend) return 'Full Stack';
  if (hasBackend) return 'Backend';
  if (hasFrontend) return 'Frontend';
  return 'Other';
}

async function fetchJson(url, headers = {}) {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'cyber-portfolio-importer',
      ...headers
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`HTTP ${response.status} from ${url}: ${text.slice(0, 180)}`);
  }

  return response.json();
}

function getGitHubHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
  if (process.env.GITHUB_TOKEN && process.env.GITHUB_TOKEN.trim()) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN.trim()}`;
  }
  return headers;
}

async function enrichProjectFromGitHub(project, override = {}) {
  const slug = parseGitHubSlug(project);
  if (!slug) return { project, updated: false };

  const headers = getGitHubHeaders();
  const repo = await fetchJson(`https://api.github.com/repos/${slug}`, headers);

  // Security guard: never import private repositories
  if (repo.private) {
    console.warn(`[SKIP] ${slug} is private and will not be imported.`);
    return { project, updated: false };
  }

  let languagesList = [];
  try {
    const langMap = await fetchJson(`https://api.github.com/repos/${slug}/languages`, headers);
    languagesList = Object.keys(langMap || {});
  } catch (err) {
    if (repo.language) languagesList = [repo.language];
    console.warn(`[WARN] Could not fetch language breakdown for ${slug}: ${err.message}`);
  }

  const topics = Array.isArray(repo.topics) ? repo.topics : [];
  const mergedTech = Array.from(
    new Set([
      ...(Array.isArray(project.tech) ? project.tech : []),
      ...languagesList,
      ...topics.slice(0, 4)
    ])
  ).slice(0, 8);

  const isPlaceholderDesc =
    !project.description ||
    project.description.includes('Run scripts/import-projects.js');

  const nextDescription = override.description
    ? override.description
    : isPlaceholderDesc
      ? (repo.description || `Deployed project linked to ${repo.full_name}.`)
      : project.description;

  const stackType = override.stackType || classifyStackType({
    languages: languagesList,
    topics,
    description: nextDescription,
    framework: project.framework || ''
  });

  const nextCategory = override.category
    ? override.category
    : languagesList.length > 0
      ? languagesList.slice(0, 3).join(' / ')
      : project.category;

  const updatedProject = {
    ...project,
    github: isSafeHttpUrl(repo.html_url) ? repo.html_url : project.github,
    githubRepo: repo.full_name,
    description: nextDescription,
    category: nextCategory,
    stackType,
    tech: mergedTech,
    stars: typeof repo.stargazers_count === 'number' ? repo.stargazers_count : 0,
    forks: typeof repo.forks_count === 'number' ? repo.forks_count : 0,
    createdAt: repo.created_at || project.createdAt || null,
    updatedAt: repo.pushed_at || repo.updated_at || project.updatedAt || null
  };

  return { project: updatedProject, updated: true };
}

async function fetchLiveVercelProjects() {
  const token = process.env.VERCEL_TOKEN && process.env.VERCEL_TOKEN.trim();
  if (!token) return [];

  const teamQuery = process.env.VERCEL_TEAM_ID && process.env.VERCEL_TEAM_ID.trim()
    ? `&teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID.trim())}`
    : '';

  const data = await fetchJson(
    `https://api.vercel.com/v9/projects?limit=100${teamQuery}`,
    { Authorization: `Bearer ${token}` }
  );

  const projects = Array.isArray(data.projects) ? data.projects : [];
  const safeResults = [];

  for (const vp of projects) {
    const latestProd = (Array.isArray(vp.latestDeployments) ? vp.latestDeployments : [])
      .find(d => d.target === 'production' && d.readyState === 'READY');

    if (!latestProd) continue;

    const aliasUrl = Array.isArray(latestProd.alias) && latestProd.alias[0]
      ? `https://${latestProd.alias[0]}`
      : latestProd.url
        ? `https://${latestProd.url}`
        : '';

    if (!isSafeHttpUrl(aliasUrl)) continue;

    let githubRepo = null;
    if (vp.link && vp.link.type === 'github' && vp.link.org && vp.link.repo) {
      githubRepo = `${vp.link.org}/${vp.link.repo}`;
    }

    safeResults.push({
      id: String(vp.name || vp.id).toLowerCase(),
      name: vp.name,
      framework: vp.framework || 'Vercel Production',
      live: aliasUrl,
      githubRepo,
      github: githubRepo ? `https://github.com/${githubRepo}` : '',
      updatedAt: latestProd.createdAt ? new Date(latestProd.createdAt).toISOString() : null
    });
  }

  return safeResults;
}

async function main() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(`Missing config file at ${CONFIG_PATH}`);
  }

  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const overrides = config.overrides || {};
  const hiddenSet = new Set((config.hidden || []).map(x => String(x).toLowerCase()));
  const existingProjects = Array.isArray(config.projects) ? config.projects : [];

  // Optional Vercel discovery (only if VERCEL_TOKEN is configured locally)
  if (process.env.VERCEL_TOKEN && process.env.VERCEL_TOKEN.trim()) {
    console.log('Fetching live production deployments from Vercel...');
    const vercelLive = await fetchLiveVercelProjects();
    for (const vp of vercelLive) {
      if (hiddenSet.has(vp.id)) continue;
      const exists = existingProjects.find(
        p =>
          String(p.id || '').toLowerCase() === vp.id ||
          (vp.githubRepo && String(p.githubRepo || '').toLowerCase() === vp.githubRepo.toLowerCase())
      );
      if (!exists) {
        existingProjects.push({
          id: vp.id,
          title: `// ${vp.name.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`,
          subtitle: 'Live Vercel Deployment',
          category: vp.framework,
          stackType: 'Full Stack',
          image: '/IMG/bg1.jpg',
          description: 'Live deployed web application on Vercel. Run scripts/import-projects.js to pull the latest GitHub description, languages, and stars.',
          highlights: ['Production deployment live on Vercel'],
          tech: vp.framework ? [vp.framework] : [],
          github: vp.github,
          githubRepo: vp.githubRepo || undefined,
          live: vp.live,
          previewUrl: '',
          deploymentStatus: 'live',
          framework: vp.framework,
          stars: 0,
          forks: 0,
          updatedAt: vp.updatedAt,
          featured: true,
          visible: true,
          order: existingProjects.length + 1,
          source: vp.github ? 'vercel+github' : 'vercel'
        });
      } else {
        exists.live = vp.live;
        exists.deploymentStatus = 'live';
        if (vp.framework && !overrides[exists.id]?.framework) {
          exists.framework = vp.framework;
        }
      }
    }
  } else {
    console.log('No VERCEL_TOKEN set; enriching configured deployed projects from public GitHub API...');
  }

  // Enrich every project that has a public GitHub repo
  const enrichedProjects = [];
  for (const project of existingProjects) {
    const projectOverride = overrides[project.id] || {};
    try {
      const { project: enriched, updated } = await enrichProjectFromGitHub(project, projectOverride);
      if (updated) {
        console.log(`✅ Enriched ${enriched.id} (${enriched.githubRepo}) -> [${enriched.tech.join(', ')}]`);
      }
      enrichedProjects.push(enriched);
    } catch (err) {
      console.warn(`⚠️ Skipped GitHub enrichment for ${project.id}: ${err.message}`);
      enrichedProjects.push(project);
    }
  }

  config.meta = {
    ...(config.meta || {}),
    lastImportedAt: new Date().toISOString(),
    mode: 'curated-deployed-only'
  };
  config.projects = enrichedProjects;

  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n', 'utf8');
  console.log(`\nSaved ${enrichedProjects.length} projects to ${CONFIG_PATH}`);
}

main().catch(err => {
  console.error('❌ Import failed:', err.message);
  process.exit(1);
});
