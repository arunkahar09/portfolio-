// server.js - Futuristic Portfolio Backend with Email Notifications
const express = require('express');
const cors = require('cors');
const path = require('path');
const nodemailer = require('nodemailer');
const { loadProjectsStore } = require('./services/projectStore');
const { buildAssistantData } = require('./services/assistantFlows');
require('dotenv').config();

// Attempt to load database configuration safely
let db = null;
try {
  db = require('./database');
} catch (err) {
  console.warn('Database module not loaded, running in standalone mode:', err.message);
}

const app = express();
const port = process.env.PORT || 3000;

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Set EJS as Templating View Engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Security Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Middleware
const allowedOrigin = process.env.CORS_ORIGIN || false;
app.use(cors(allowedOrigin ? { origin: allowedOrigin } : { origin: false }));
app.use(express.json({ limit: '50kb' }));
app.use(express.urlencoded({ extended: true, limit: '50kb' }));

// Serve Static Assets (public, IMG, and dist)
app.use(express.static(path.join(__dirname, 'public')));
app.use('/IMG', express.static(path.join(__dirname, 'IMG')));
app.use('/dist', express.static(path.join(__dirname, 'dist')));

// Security Helpers
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const contactRateLimitMap = new Map();
function isContactRateLimited(ip) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxRequests = 5;
  const entry = contactRateLimitMap.get(ip);

  if (!entry || now > entry.resetAt) {
    contactRateLimitMap.set(ip, { count: 1, resetAt: now + windowMs });
    return false;
  }

  entry.count += 1;
  if (contactRateLimitMap.size > 500) {
    for (const [key, val] of contactRateLimitMap.entries()) {
      if (now > val.resetAt) contactRateLimitMap.delete(key);
    }
  }
  return entry.count > maxRequests;
}

// Email Transporter Helper (Nodemailer)
function getEmailTransporter() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS.trim()
    }
  });
}

// Portfolio Data Store
const portfolioData = {
  profile: {
    name: 'Arun Kahar',
    roleHeadline: 'Full-Stack Software Developer',
    targetRoles: 'Open to 2027 Full-Stack, AI Engineer & Software Developer roles',
    location: 'Bhopal, India',
    phone: '+91-8827259227',
    email: 'arunkahar09@gmail.com',
    github: 'https://github.com/arunkahar09',
    linkedin: 'https://www.linkedin.com/in/arunkahar09-bhopal',
    avatar: '/IMG/ME.jpg',
    resumeLink: '/IMG/Resume (1) clg.pdf',
    summary: 'I build and deploy web apps with React, Node.js, Express, PostgreSQL, and Docker. I use AI tools to speed up development, then read, test, and fix the code myself before putting it live.',
    heroProject: {
      name: 'VideoDropper',
      badge: 'Flagship Live Product',
      tagline: 'Paste a public Instagram Reel, Facebook video, TikTok, X, or Snapchat Spotlight link and download video or audio in multiple quality tiers.',
      liveUrl: 'https://videodropper-ak.vercel.app',
      githubUrl: 'https://github.com/arunkahar09/Media_Fetch',
      stack: ['React + Vite (Vercel)', 'Node.js + Express (Render)', 'Docker', 'yt-dlp + ffmpeg', 'Deno', 'Prisma / PostgreSQL']
    }
  },

  caseStudy: {
    id: 'videodropper',
    eyebrow: 'Featured Case Study',
    title: 'VideoDropper — Multi-Platform Media Downloader',
    subtitle: 'Full-stack React + Express media extraction pipeline deployed across Vercel and Render (Docker).',
    liveUrl: 'https://videodropper-ak.vercel.app',
    githubUrl: 'https://github.com/arunkahar09/Media_Fetch',
    blocks: [
      {
        step: '01',
        heading: 'Problem',
        summary: 'Downloading public videos from Instagram Reels, Facebook, TikTok, X, or Snapchat Spotlight usually pushes users through ad-heavy wrapper sites, broken links, or single low-quality streams with no audio separation.'
      },
      {
        step: '02',
        heading: 'What I Built & How',
        summary: 'Architected a split frontend/backend product to keep heavy media tooling isolated from static UI hosting:',
        points: [
          'Split deployment: React + Vite frontend hosted on Vercel calling a Node.js + Express API on Render.',
          'Custom Docker image bundling yt-dlp, ffmpeg, and a Deno JS runtime for reliable extraction and stream merging.',
          'Modular per-platform providers so URL parsing and extraction logic stay isolated per platform.',
          'Real-dimension quality tiers (actual video resolutions and audio formats) + profile Load More pagination to fetch creator posts incrementally.',
          'Prisma + PostgreSQL persistence, sanitized public error responses, and technical SEO (meta tags, sitemap.xml, robots.txt).'
        ]
      },
      {
        step: '03',
        heading: 'What Broke & How I Fixed It',
        summary: 'Production behavior surfaced real infrastructure and platform constraints that required explicit engineering fixes:',
        points: [
          'Missing binary/JS runtime parity in cloud builds → Built a reproducible Docker image with yt-dlp, ffmpeg, and Deno pinned together.',
          'Oversized profile payloads & noisy upstream tracebacks → Added Load More cursor pagination and mapped raw extractor errors to clean public error messages.',
          'Known limit (honest engineering trade-off): YouTube aggressively bot-blocks shared cloud server IPs. Rather than masking failures, the fix path is authenticated session cookies, an isolated egress proxy, or client-assisted handoff.'
        ]
      },
      {
        step: '04',
        heading: 'Result',
        summary: 'A live, maintainable production web app supporting 5 social platforms with selectable quality tiers, progressive profile browsing, clean failure handling, and full search-engine indexing readiness.'
      }
    ]
  },

  experience: {
    eyebrow: 'Experience',
    roleTitle: 'AI-Assisted Full-Stack Product Builder — Independent Projects',
    scopeBadge: 'Independent Projects · Self-Directed',
    summary: 'Building and shipping live full-stack web applications independently by treating AI coding agents as fast implementation partners under strict engineering review.',
    pillars: [
      {
        title: 'Directing AI Agents',
        description: 'Scoped tasks with explicit architectural boundaries—splitting React + Vite (Vercel) from Dockerized Node.js + Express (Render), defining per-platform provider interfaces, and specifying PostgreSQL/Prisma schemas.'
      },
      {
        title: 'Reviewing & Testing Output',
        description: 'Audited AI-generated code line by line for security, edge cases, and runtime parity—bundling yt-dlp, ffmpeg, and Deno in Docker, adding Load More pagination, and verifying endpoints with live probes.'
      },
      {
        title: 'Shipping Live Products',
        description: 'Took VideoDropper and web apps from local builds to live production URLs with clean public error handling, SEO (meta, sitemap, robots.txt), and honest documentation of cloud IP limits.'
      }
    ],
    highlights: [
      'Shipped VideoDropper across Vercel + Render (Docker) with multi-platform media extraction, real-dimension quality tiers, and profile Load More pagination.',
      'Enforced production quality gates on AI-assisted code: input validation, HTML escaping, IP rate limiting, and sanitized error responses so internal stack traces never leak.',
      'Delivered finished live deployments (VideoDropper, MCQ Web, Career Collection, and this Express/EJS portfolio) with working source repositories.'
    ],
    preparatoryTopics: [
      'Problem Solving',
      'Programming Foundations',
      'Cloud Fundamentals',
      'Database Concepts',
      'Testing Concepts',
      'DevOps Concepts',
      'AI Concepts',
      'Communication Skills'
    ]
  },

  skillGroups: [
    {
      title: 'Frontend',
      subtitle: 'Building responsive, accessible interfaces',
      items: ['React', 'Vite', 'JavaScript (ES6+)', 'EJS', 'HTML5', 'CSS3', 'Tailwind CSS']
    },
    {
      title: 'Backend',
      subtitle: 'APIs, data modeling, and runtime logic',
      items: ['Node.js', 'Express.js', 'REST APIs', 'Prisma', 'PostgreSQL', 'SQLite', 'MySQL', 'Redis', 'C++']
    },
    {
      title: 'Tools & Deployment',
      subtitle: 'Shipping, containers, and production ops',
      items: ['Docker', 'Git', 'GitHub', 'Vercel', 'Render', 'yt-dlp & ffmpeg', 'VS Code']
    },
    {
      title: 'AI-Assisted Workflow',
      subtitle: 'I use AI to build faster, then read, test, and fix the output myself',
      highlight: true,
      items: [
        'Scaffold boilerplate & API routes quickly, then audit edge cases and security manually',
        'Debug container, CORS, and extraction failures by verifying logs line by line',
        'Write cleaner error handling, input validation, and tests before shipping to production'
      ]
    }
  ],

  highlights: [
    { label: 'TCS CodeVita S13', value: 'AIR 2034 ' },
    { label: 'CodeChef Starters 220', value: 'Global Rank 237 · Max 1477' },
    { label: 'DSA Practice', value: '500+ Problems (C++ / LeetCode & CodeChef)' },
    { label: 'Microsoft Certified', value: 'Azure Fundamentals (AZ-900)' }
  ],

  projects: []
};

// Dynamic SEO Routes
app.get('/robots.txt', (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${baseUrl}/</loc>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`
  );
});

// Main EJS Route
app.get('/', (req, res) => {
  const projectStore = loadProjectsStore(portfolioData.projects);
  const canonicalUrl = `${req.protocol}://${req.get('host')}${req.originalUrl.split('?')[0]}`;
  const assistantData = buildAssistantData({
    profile: portfolioData.profile,
    caseStudy: portfolioData.caseStudy,
    experience: portfolioData.experience,
    skillGroups: portfolioData.skillGroups,
    highlights: portfolioData.highlights,
    projects: projectStore.allProjects
  });
  res.render('index', {
    title: `${portfolioData.profile.name} — Full-Stack Developer`,
    canonicalUrl,
    profile: portfolioData.profile,
    caseStudy: portfolioData.caseStudy,
    experience: portfolioData.experience,
    skillGroups: portfolioData.skillGroups,
    highlights: portfolioData.highlights,
    projects: projectStore.allProjects,
    featuredProjects: projectStore.featuredProjects,
    liveProjects: projectStore.liveProjects,
    projectMeta: projectStore.meta,
    assistantData
  });
});

// Read-Only Public Projects API (Sanitized)
app.get('/api/projects', (req, res) => {
  const projectStore = loadProjectsStore(portfolioData.projects);
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.json({
    success: true,
    meta: projectStore.meta,
    featured: projectStore.featuredProjects,
    live: projectStore.liveProjects,
    projects: projectStore.allProjects
  });
});

// API Route for Contact Form with Direct Email Notification & Database Logging
app.post('/api/contact', async (req, res) => {
  try {
    if (isContactRateLimited(req.ip)) {
      return res.status(429).json({ success: false, error: 'Too many requests. Please wait a minute before trying again.' });
    }

    const rawName = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const rawEmail = typeof req.body.email === 'string' ? req.body.email.trim() : '';
    const rawMessage = typeof req.body.message === 'string' ? req.body.message.trim() : '';

    if (!rawName || !rawEmail || !rawMessage) {
      return res.status(400).json({ success: false, error: 'All fields are mandatory for transmission.' });
    }

    if (rawName.length > 120 || rawEmail.length > 160 || rawMessage.length > 4000) {
      return res.status(400).json({ success: false, error: 'Input exceeds allowed character limit.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(rawEmail)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    }

    const name = rawName.replace(/[\r\n]+/g, ' ');
    const email = rawEmail.replace(/[\r\n]+/g, '');
    const message = rawMessage;
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeMessage = escapeHtml(message);

    const submissionTime = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    // 1. Save to Database if connected
    let savedToDb = false;
    if (db && typeof db.query === 'function') {
      try {
        const sqlQuery = "INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)";
        const [result] = await db.query(sqlQuery, [name, email, message]);
        savedToDb = true;
        console.log(`[DB] Contact message saved with ID: ${result.insertId}`);
      } catch (dbErr) {
        console.warn(`[DB WARNING] (${dbErr.message}), continuing with email dispatch.`);
      }
    }

    // 2. Send Direct Email Notification to Arun Kahar
    const transporter = getEmailTransporter();
    const receiverMail = (process.env.RECEIVER_EMAIL || process.env.EMAIL_USER || 'arunkahar09@gmail.com').trim();

    if (!transporter) {
      console.warn('[EMAIL NOTICE] EMAIL_PASS is empty in .env. Add a Gmail App Password in .env / Vercel Env Vars to deliver contact emails.');
      return res.status(503).json({
        success: false,
        savedToDb,
        error: `Email delivery is not configured yet. Please email directly at ${portfolioData.profile.email}.`
      });
    }

    const mailOptions = {
      from: `"${portfolioData.profile.name} Portfolio" <${process.env.EMAIL_USER}>`,
      to: receiverMail,
      replyTo: email,
      subject: `Portfolio Contact from ${name}`,
      text: `New contact message from your portfolio:\n\nName: ${name}\nEmail: ${email}\nTime: ${submissionTime}\n\nMessage:\n${message}\n\n(Reply directly to answer ${email})`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; color: #0f172a; padding: 24px; border-radius: 12px; border: 1px solid #e2e8f0; max-width: 600px; margin: auto;">
          <h2 style="color: #0284c7; margin: 0 0 8px 0; font-size: 20px;">
            New Portfolio Contact Message
          </h2>
          <p style="color: #475569; font-size: 13px; margin: 0 0 20px 0;">
            Someone submitted the contact form on your portfolio website.
          </p>

          <div style="background-color: #ffffff; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 16px;">
            <p style="margin: 4px 0; font-size: 14px;"><strong>Name:</strong> ${safeName}</p>
            <p style="margin: 4px 0; font-size: 14px;"><strong>Email:</strong> <a href="mailto:${safeEmail}" style="color: #0284c7; text-decoration: none;">${safeEmail}</a></p>
            <p style="margin: 4px 0; font-size: 12px; color: #64748b;"><strong>Received:</strong> ${submissionTime}</p>
          </div>

          <div style="background-color: #ffffff; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 20px;">
            <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 8px;">Message</div>
            <p style="white-space: pre-wrap; color: #1e293b; font-size: 14px; line-height: 1.6; margin: 0;">${safeMessage}</p>
          </div>

          <div style="text-align: center;">
            <a href="mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Re: Portfolio inquiry from ${name}`)}" style="background-color: #0284c7; color: #ffffff; padding: 10px 22px; text-decoration: none; font-weight: 600; border-radius: 8px; display: inline-block; font-size: 13px;">
              Reply to ${safeName}
            </a>
          </div>
        </div>
      `
    };

    try {
      await transporter.sendMail(mailOptions);
      console.log(`[EMAIL DISPATCH] Email delivered to ${receiverMail}`);
    } catch (mailErr) {
      console.error('[EMAIL DISPATCH ERROR] Could not send email:', mailErr.message);
      return res.status(502).json({
        success: false,
        savedToDb,
        error: `Could not deliver email right now. Please write directly to ${portfolioData.profile.email}.`
      });
    }

    res.status(201).json({
      success: true,
      message: `Message sent! Thank you ${name}, your message has been delivered to ${portfolioData.profile.name}.`
    });

  } catch (error) {
    console.error('Contact route error:', error.message);
    res.status(500).json({ success: false, error: 'Server transmission error occurred.' });
  }
});

// Health check endpoint
app.get('/api/status', (req, res) => {
  const projectStore = loadProjectsStore(portfolioData.projects);
  res.json({
    status: 'online',
    system: 'SYSTEMS_OPERATIONAL',
    engine: 'Node.js Express + EJS',
    portfolioOwner: portfolioData.profile.name,
    emailConfigured: Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS),
    projectsCount: projectStore.allProjects.length,
    liveProjectsCount: projectStore.liveProjects.length,
    uptime: `${Math.floor(process.uptime())}s`
  });
});

// 404 Handler
app.use((req, res) => {
  const projectStore = loadProjectsStore(portfolioData.projects);
  const canonicalUrl = `${req.protocol}://${req.get('host')}/`;
  const assistantData = buildAssistantData({
    profile: portfolioData.profile,
    caseStudy: portfolioData.caseStudy,
    experience: portfolioData.experience,
    skillGroups: portfolioData.skillGroups,
    highlights: portfolioData.highlights,
    projects: projectStore.allProjects
  });
  res.status(404).render('index', {
    title: `404 — ${portfolioData.profile.name}`,
    canonicalUrl,
    profile: portfolioData.profile,
    caseStudy: portfolioData.caseStudy,
    experience: portfolioData.experience,
    skillGroups: portfolioData.skillGroups,
    highlights: portfolioData.highlights,
    projects: projectStore.allProjects,
    featuredProjects: projectStore.featuredProjects,
    liveProjects: projectStore.liveProjects,
    projectMeta: projectStore.meta,
    assistantData
  });
});

// Start Server only when run directly, so Vercel can import the app safely
if (require.main === module) {
  app.listen(port, () => {
    console.log(`=========================================`);
    console.log(`🚀 Cyber Portfolio running at: http://localhost:${port}`);
    console.log(`⚡ Developer: ${portfolioData.profile.name} (${portfolioData.profile.email})`);
    console.log(`📧 Notification Email: ${process.env.RECEIVER_EMAIL || 'arunkahar09@gmail.com'}`);
    console.log(`=========================================`);
  });
}

module.exports = app;
