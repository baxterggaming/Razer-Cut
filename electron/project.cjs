'use strict';

const MAX_PROJECT_BYTES = 250 * 1024 * 1024;
const MAX_TRACKS = 32;
const MAX_CLIPS = 100000;
const MAX_MEDIA_ITEMS = 100000;
const ALLOWED_KINDS = new Set(['video', 'image', 'audio', 'caption']);

function validateProjectData(project) {
  if (!project || typeof project !== 'object' || Array.isArray(project)) throw new Error('Invalid Razer Cut project data.');
  if (project.format !== 'RazerCutProject') throw new Error('This file is not a valid Razer Cut project.');
  if (!Array.isArray(project.tracks) || project.tracks.length > MAX_TRACKS) throw new Error('Project track data is invalid or exceeds the supported limit.');
  let clipCount = 0;
  for (const track of project.tracks) {
    if (!track || typeof track !== 'object' || !Array.isArray(track.clips)) throw new Error('A project track contains invalid clip data.');
    clipCount += track.clips.length;
    if (clipCount > MAX_CLIPS) throw new Error('This project contains too many timeline clips to open safely.');
    for (const clip of track.clips) {
      if (!clip || typeof clip !== 'object' || !ALLOWED_KINDS.has(clip.kind)) throw new Error('A project timeline clip has an unsupported media type.');
    }
  }
  for (const key of ['videos', 'images', 'audioFiles']) {
    if (project[key] !== undefined && (!Array.isArray(project[key]) || project[key].length > MAX_MEDIA_ITEMS)) throw new Error('Project media library data is invalid or exceeds the supported limit.');
    if (Array.isArray(project[key]) && project[key].some(item => !item || typeof item !== 'object' || typeof item.id !== 'string')) throw new Error('A project media item is missing its identifier.');
  }
  return project;
}

module.exports = { MAX_PROJECT_BYTES, validateProjectData };
