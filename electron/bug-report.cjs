'use strict';

function cleanText(value, maxLength) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLength);
}

function boundedCount(value, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(max, Math.floor(number))) : 0;
}

function createBugReportBody(input = {}, environment = {}) {
  const diagnostics = {
    appVersion: cleanText(input.appVersion || environment.appVersion || 'Unknown', 32),
    platform: cleanText(environment.platform || 'Unknown', 24),
    architecture: cleanText(environment.architecture || 'Unknown', 24),
    workspace: cleanText(input.workspace || 'Unknown', 40),
    clipCount: boundedCount(input.clipCount, 100000),
    trackCount: boundedCount(input.trackCount, 1000),
    mediaCount: boundedCount(input.mediaCount, 100000)
  };
  const sections = [
    '## What happened?',
    cleanText(input.description, 1800) || 'Not provided.',
    '',
    '## Steps to reproduce',
    cleanText(input.steps, 1200) || 'Not provided.',
    '',
    '## Expected behavior',
    cleanText(input.expected, 800) || 'Not provided.',
    '',
    '## Actual behavior',
    cleanText(input.actual, 800) || 'Not provided.',
    '',
    '## Diagnostics (automatically added by Razer Cut)',
    ...Object.entries(diagnostics).map(([key, value]) => key + ': ' + value),
    '',
    'No project files, media, file paths, or private tokens are included. This report is a draft; review and submit it on GitHub.'
  ];
  return sections.join('\n');
}

module.exports = { createBugReportBody };
