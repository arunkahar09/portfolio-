function buildAssistantData({ profile, caseStudy, experience, skillGroups, highlights, projects }) {
  const liveProjectsList = (projects || [])
    .filter(p => p.deploymentStatus === 'live' && p.live)
    .map(p => `${p.title} (${p.category})`);

  const frontendSkills = (skillGroups.find(g => g.title === 'Frontend') || {}).items || [];
  const backendSkills = (skillGroups.find(g => g.title === 'Backend') || {}).items || [];
  const toolSkills = (skillGroups.find(g => g.title === 'Tools & Deployment') || {}).items || [];
  const trainingTopics = experience.preparatoryTopics || [];

  const questions = [
    {
      id: 'about-roles',
      label: 'What can Arun build & what roles is he targeting?',
      answer: `${profile.name} is a ${profile.roleHeadline} (${profile.targetRoles}). ${profile.summary}`,
      bullets: [
        `Builds responsive UIs with ${frontendSkills.slice(0, 5).join(', ')}`,
        `Builds REST APIs & databases with ${backendSkills.slice(0, 6).join(', ')}`,
        `Ships containerized backends & static frontends using ${toolSkills.slice(0, 5).join(', ')}`
      ],
      links: [
        { label: 'View Resume PDF', url: profile.resumeLink, external: true },
        { label: 'Jump to Projects', url: '#projects', external: false }
      ],
      followUps: ['videodropper', 'ai-workflow', 'contact']
    },
    {
      id: 'videodropper',
      label: 'Tell me about VideoDropper (architecture & fixes)',
      answer: `${caseStudy.title}: ${profile.heroProject.tagline}`,
      bullets: [
        'Split deployment: React + Vite frontend on Vercel + Dockerized Node.js/Express backend on Render.',
        'Custom Docker setup bundling yt-dlp, ffmpeg, and Deno JS runtime with modular per-platform providers.',
        'Profile Load More pagination, real-dimension quality tiers, Prisma/PostgreSQL, sanitized public error handling, and SEO (meta, sitemap, robots.txt).',
        'Honest limit: YouTube bot-blocks shared cloud server IPs (fix path: authenticated cookies, isolated egress proxy, or client-assisted fallback).'
      ],
      links: [
        { label: 'Open VideoDropper', url: caseStudy.liveUrl, external: true },
        { label: 'GitHub Repo', url: caseStudy.githubUrl, external: true },
        { label: 'Read Case Study', url: '#case-study', external: false }
      ],
      followUps: ['other-projects', 'skills-training', 'contact']
    },
    {
      id: 'other-projects',
      label: 'What live projects has he shipped?',
      answer: `Currently showcasing ${liveProjectsList.length} finished live deployments with working URLs and GitHub source repositories:`,
      bullets: liveProjectsList,
      links: [
        { label: 'Browse Live Projects', url: '#projects', external: false },
        { label: 'GitHub Profile', url: profile.github, external: true }
      ],
      followUps: ['videodropper', 'about-roles', 'contact']
    },
    {
      id: 'ai-workflow',
      label: 'How does he use AI in development?',
      answer: `${experience.roleTitle}: ${experience.summary}`,
      bullets: experience.pillars.map(p => `${p.title}: ${p.description}`),
      links: [
        { label: 'View Experience Section', url: '#experience', external: false }
      ],
      followUps: ['videodropper', 'skills-training', 'contact']
    },
    {
      id: 'skills-training',
      label: 'What are his skills & training foundations?',
      answer: 'Skills grouped by practical project use alongside core engineering and problem-solving foundations:',
      bullets: [
        `Frontend: ${frontendSkills.join(', ')}`,
        `Backend: ${backendSkills.join(', ')}`,
        `Tools & Deployment: ${toolSkills.join(', ')}`,
        `Preparatory Training: ${trainingTopics.join(', ')}`,
        `Verified Highlights: ${highlights.map(h => `${h.label} (${h.value})`).join(' · ')}`
      ],
      links: [
        { label: 'View Skills Matrix', url: '#skills', external: false }
      ],
      followUps: ['about-roles', 'videodropper', 'contact']
    },
    {
      id: 'contact',
      label: 'How can I contact Arun or download his Resume?',
      answer: `Arun is based in ${profile.location} and open to 2027 fresher software roles. You can reach him directly or send a message using the contact form:`,
      bullets: [
        `Email: ${profile.email}`,
        `LinkedIn: ${profile.linkedin}`,
        `GitHub: ${profile.github}`
      ],
      links: [
        { label: 'Send a Message', url: '#contact', external: false },
        { label: 'Email Directly', url: `mailto:${profile.email}`, external: false },
        { label: 'Resume PDF', url: profile.resumeLink, external: true }
      ],
      followUps: ['about-roles', 'videodropper', 'other-projects']
    }
  ];

  return {
    title: `Ask about ${profile.name}`,
    subtitle: 'Select a topic below for instant verified details',
    welcome: `Hi! I'm Arun's portfolio quick assistant. Pick any question below to explore his work, stack, or contact info.`,
    questions
  };
}

module.exports = {
  buildAssistantData
};
