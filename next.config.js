const withMarkdoc = require('@markdoc/next.js');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Stop `next dev` from writing its agent instructions and upgrade reminders into AGENTS.md.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  pageExtensions: ['js', 'jsx', 'md'],
  // `npm run export` (or NEXT_OUTPUT=export) builds a static site into out/. Checking npm's
  // script name avoids an inline env assignment, which Windows' default npm shell can't run.
  output: process.env.npm_lifecycle_event === 'export' || process.env.NEXT_OUTPUT === 'export' ? 'export' : undefined,
  trailingSlash: false,
  images: {
    unoptimized: true,
  },
  turbopack: {},
};

module.exports = withMarkdoc({ schemaPath: './markdoc' })(nextConfig);
