const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, '..', 'data', 'projects-config.json');

function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeImageSrc(src) {
  if (!src || typeof src !== 'string') return '/IMG/bg1.jpg';
  const trimmed = src.trim();
  if (trimmed.startsWith('/IMG/') && !trimmed.includes('..')) {
    return trimmed;
  }
  if (isSafeHttpUrl(trimmed)) {
    return trimmed;
  }
  return '/IMG/bg1.jpg';
}

function sanitizeProject(raw, override = {}, index = 0) {
  const merged = { ...raw, ...override };
  const liveUrl = isSafeHttpUrl(merged.live) ? merged.live.trim() : '';
  const previewUrl = isSafeHttpUrl(merged.previewUrl) ? merged.previewUrl.trim() : '';
  const githubUrl = isSafeHttpUrl(merged.github) ? merged.github.trim() : '';

  const status =
    merged.deploymentStatus === 'live' && liveUrl
      ? 'live'
      : merged.deploymentStatus === 'preview' && (previewUrl || liveUrl)
        ? 'preview'
        : 'unavailable';

  return {
    id: String(merged.id || `project-${index + 1}`),
    title: String(merged.title || '// PROJECT_NODE'),
    subtitle: String(merged.subtitle || ''),
    category: String(merged.category || 'Web Application'),
    stackType: String(merged.stackType || 'Full Stack'),
    image: isSafeImageSrc(merged.image),
    description: String(merged.description || ''),
    highlights: Array.isArray(merged.highlights)
      ? merged.highlights.map(h => String(h)).slice(0, 8)
      : [],
    tech: Array.isArray(merged.tech)
      ? merged.tech.map(t => String(t)).slice(0, 12)
      : [],
    github: githubUrl,
    githubRepo: merged.githubRepo ? String(merged.githubRepo) : '',
    live: liveUrl,
    previewUrl,
    deploymentStatus: status,
    framework: String(merged.framework || ''),
    stars: Number.isFinite(Number(merged.stars)) ? Number(merged.stars) : 0,
    forks: Number.isFinite(Number(merged.forks)) ? Number(merged.forks) : 0,
    updatedAt: merged.updatedAt ? String(merged.updatedAt) : null,
    featured: Boolean(merged.featured),
    visible: merged.visible !== false,
    order: Number.isFinite(Number(merged.order)) ? Number(merged.order) : index + 1
  };
}

function loadProjectsStore(fallbackProjects = []) {
  let config = null;

  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      config = JSON.parse(raw);
    }
  } catch (err) {
    console.error('[PROJECT STORE] Failed to load data/projects-config.json:', err.message);
  }

  const rawList = config && Array.isArray(config.projects)
    ? config.projects
    : fallbackProjects;

  const hiddenSet = new Set(
    (config && Array.isArray(config.hidden) ? config.hidden : []).map(id =>
      String(id).toLowerCase()
    )
  );
  const overrides = (config && config.overrides) || {};

  const allProjects = rawList
    .map((item, idx) => {
      const idKey = String(item.id || '').toLowerCase();
      return sanitizeProject(item, overrides[item.id] || overrides[idKey] || {}, idx);
    })
    .filter(p => p.visible && !hiddenSet.has(p.id.toLowerCase()))
    .sort((a, b) => a.order - b.order);

  const featuredProjects = allProjects.filter(p => p.featured);
  const liveProjects = allProjects.filter(p => p.deploymentStatus === 'live' && p.live);

  return {
    allProjects,
    featuredProjects,
    liveProjects,
    meta: {
      lastImportedAt: config && config.meta ? config.meta.lastImportedAt : null,
      mode: config && config.meta ? config.meta.mode : 'curated-deployed-only',
      totalVisible: allProjects.length,
      featuredCount: featuredProjects.length,
      liveCount: liveProjects.length
    }
  };
}

module.exports = {
  loadProjectsStore,
  isSafeHttpUrl
};
