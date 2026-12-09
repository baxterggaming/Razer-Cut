'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');

const CONTENT_TYPES = {
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime',
  '.webm': 'video/webm', '.mkv': 'video/x-matroska',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
  '.aac': 'audio/aac', '.flac': 'audio/flac', '.ogg': 'audio/ogg',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp'
};

function createMediaResponse(request, file) {
  if (!file || !fs.existsSync(file)) return new Response('Media unavailable', { status: 404 });
  const stat = fs.statSync(file);
  const headers = {
    'Accept-Ranges': 'bytes',
    'Content-Type': CONTENT_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-cache'
  };
  if (request.method === 'HEAD') {
    headers['Content-Length'] = String(stat.size);
    return new Response(null, { status: 200, headers });
  }
  if (stat.size === 0) {
    headers['Content-Length'] = '0';
    return new Response(null, { status: 200, headers });
  }

  let start = 0;
  let end = stat.size - 1;
  let status = 200;
  const range = request.headers.get('range');
  if (range) {
    const match = range.match(/^bytes=(\\d*)-(\\d*)$/);
    if (!match || (match[1] === '' && match[2] === '')) {
      return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + stat.size } });
    }
    if (match[1] === '') {
      const suffix = Number(match[2]);
      if (!Number.isFinite(suffix) || suffix <= 0) {
        return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + stat.size } });
      }
      start = Math.max(0, stat.size - suffix);
    } else {
      start = Number(match[1]);
    }
    if (match[2] !== '' && match[1] !== '') end = Math.min(end, Number(match[2]));
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= stat.size || end < start) {
      return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + stat.size } });
    }
    status = 206;
    headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + stat.size;
  }

  headers['Content-Length'] = String(end - start + 1);
  const stream = fs.createReadStream(file, { start, end });
  return new Response(Readable.toWeb(stream), { status, headers });
}

module.exports = { createMediaResponse };
