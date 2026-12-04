/**
 * Pure timeline math shared by the editor and its automated tests.
 * Timeline times are seconds; sourceIn/sourceOut are source-media seconds.
 */
export function clipDuration(clip) {
  const explicit = Number(clip?.duration);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  const sourceIn = Math.max(0, Number(clip?.sourceIn ?? clip?.start) || 0);
  const sourceOut = Number(clip?.sourceOut ?? clip?.end);
  if (Number.isFinite(sourceOut) && sourceOut > sourceIn) return sourceOut - sourceIn;
  return 0;
}
export function timelineStart(clip) {
  const value = Number(clip?.timelineStart ?? clip?.position);
  return Number.isFinite(value) && value >= 0 ? value : 0;
}
export function timelineEnd(clip) {
  return timelineStart(clip) + clipDuration(clip);
}
export function sequenceDuration(tracks = []) {
  let end = 0;
  for (const track of tracks) for (const clip of track?.clips || []) end = Math.max(end, timelineEnd(clip));
  return end;
}
export function sortClips(clips = []) {
  return [...clips].sort((a, b) => timelineStart(a) - timelineStart(b));
}
export function findVideoAtTime(tracks = [], time = 0) {
  return sortClips((tracks[0]?.clips || []).filter(clip => clip?.kind === 'video')).find(clip => {
    const start = timelineStart(clip);
    const duration = clipDuration(clip);
    return duration > 0 && time >= start && time < start + duration;
  }) || null;
}
export function buildExportPlan(tracks = []) {
  const video = sortClips(tracks[0]?.clips || []).filter(clip => clip?.kind === 'video').map(clip => ({
    id: clip.id, sourceIn: Math.max(0, Number(clip.sourceIn ?? clip.start) || 0),
    sourceOut: Number(clip.sourceOut ?? clip.end) || 0, timelineStart: timelineStart(clip), duration: clipDuration(clip), speed: Math.max(0.5, Math.min(2, Number(clip.speed) || 1)), rotation: [0, 90, 180, 270].includes(Number(clip.rotation)) ? Number(clip.rotation) : 0, cropZoom: Math.max(1, Math.min(2.5, Number(clip.cropZoom) || 1)), flipH: !!clip.flipH, flipV: !!clip.flipV
  }));
  const audio = tracks.filter((track, index) => index === 2 || (track?.name || '').startsWith('A')).flatMap(track => (track.clips || []).filter(clip => clip?.kind === 'audio').map(clip => ({
    id: clip.id, volume: Math.max(0, Math.min(2, Number(clip.volume ?? 1))),
    sourceIn: Math.max(0, Number(clip.sourceIn ?? clip.start) || 0),
    sourceOut: Number(clip.sourceOut ?? clip.end) || 0, timelineStart: timelineStart(clip)
  })));
  return { video, audio, duration: sequenceDuration(tracks) };
}

export function parseSRT(content, makeId = () => globalThis.crypto.randomUUID()) {
  const blocks = String(content || '').replace(/^\uFEFF/, '').replace(/\r/g, '').trim().split(/\n{2,}/);
  const toSeconds = value => {
    const match = value.trim().match(/^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/);
    if (!match) return NaN;
    return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000;
  };
  return blocks.map(block => {
    const lines = block.split('\n');
    const timingIndex = lines.findIndex(line => line.includes('-->'));
    if (timingIndex < 0) return null;
    const timing = lines[timingIndex].split('-->');
    const start = toSeconds(timing[0]);
    const end = toSeconds((timing[1] || '').trim().split(/\s+/)[0]);
    const text = lines.slice(timingIndex + 1).join('\n').trim();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || !text) return null;
    return { id: makeId(), clipId: makeId(), kind: 'caption', name: text.slice(0, 120), text, timelineStart: start, at: start, start: 0, end: end - start, duration: end - start };
  }).filter(Boolean).slice(0, 5000);
}
export function formatSRT(clips = []) {
  const stamp = value => {
    const ms = Math.max(0, Math.round(value * 1000));
    const h = Math.floor(ms / 3600000);
    const m = Math.floor(ms % 3600000 / 60000);
    const sec = Math.floor(ms % 60000 / 1000);
    const milli = ms % 1000;
    return [h, m, sec].map(n => String(n).padStart(2, '0')).join(':') + ',' + String(milli).padStart(3, '0');
  };
  return sortClips(clips).map((clip, index) => {
    const start = timelineStart(clip);
    return (index + 1) + '\n' + stamp(start) + ' --> ' + stamp(start + clipDuration(clip)) + '\n' + String(clip.text || clip.name || '').trim();
  }).join('\n\n') + (clips.length ? '\n' : '');
}

export function snapTimelineTime(position, clips = [], threshold = 0.25, ignoreClipId = null) {
  const target = Math.max(0, Number(position) || 0);
  const limit = Math.max(0, Number(threshold) || 0);
  let best = target;
  let distance = limit + Number.EPSILON;
  for (const clip of clips) {
    if (ignoreClipId && clip?.clipId === ignoreClipId) continue;
    for (const edge of [timelineStart(clip), timelineEnd(clip)]) {
      const delta = Math.abs(edge - target);
      if (delta <= limit && delta < distance) { best = edge; distance = delta; }
    }
  }
  return best;
}
export function hasTimelineOverlap(position, duration, clips = [], ignoreClipId = null) {
  const start = Math.max(0, Number(position) || 0);
  const length = Math.max(0, Number(duration) || 0);
  if (!length) return false;
  const end = start + length;
  return clips.some(clip => {
    if (ignoreClipId && clip?.clipId === ignoreClipId) return false;
    return timelineStart(clip) < end - 0.001 && timelineEnd(clip) > start + 0.001;
  });
}


/** Split a timeline clip at a sequence-time playhead position. */
export function splitClipAtTime(clip, position, makeId = () => globalThis.crypto.randomUUID()) {
  const start = timelineStart(clip);
  const duration = clipDuration(clip);
  const offset = Number(position) - start;
  if (!Number.isFinite(offset) || offset <= 0.05 || offset >= duration - 0.05) return null;
  const sourceStart = Math.max(0, Number(clip.start) || 0);
  const timedSource = ['video', 'audio'].includes(clip.kind);
  const playbackSpeed = Math.max(0.5, Math.min(2, Number(clip.speed) || 1));
  const sourceCut = sourceStart + offset * playbackSpeed;
  const left = { ...clip, clipId: makeId(), duration: offset, ...(timedSource ? { end: sourceCut } : {}) };
  const right = { ...clip, clipId: makeId(), timelineStart: Number(position), at: Number(position), duration: duration - offset, ...(timedSource ? { start: sourceCut } : {}) };
  return [left, right];
}

/** Trim either edge using a sequence-time playhead position. */
export function trimClipAtTime(clip, position, edge) {
  const start = timelineStart(clip);
  const duration = clipDuration(clip);
  const end = start + duration;
  const point = Number(position);
  if (!Number.isFinite(point) || point <= start + 0.05 || point >= end - 0.05) return null;
  const offset = point - start;
  const timedSource = ['video', 'audio'].includes(clip.kind);
  const sourceStart = Math.max(0, Number(clip.start) || 0);
  const playbackSpeed = Math.max(0.5, Math.min(2, Number(clip.speed) || 1));
  if (edge === 'start') return { ...clip, timelineStart: point, at: point, duration: duration - offset, ...(timedSource ? { start: sourceStart + offset * playbackSpeed } : {}) };
  if (edge === 'end') return { ...clip, duration: offset, ...(timedSource ? { end: sourceStart + offset * playbackSpeed } : {}) };
  return null;
}

/** Remove one clip and ripple later clips on every track left by its duration. */
export function rippleDeleteClip(tracks, trackIndex, clipId) {
  const sourceTrack = tracks[trackIndex];
  const removed = sourceTrack?.clips?.find(clip => clip.clipId === clipId);
  if (!removed) return null;
  const start = timelineStart(removed);
  const end = timelineEnd(removed);
  const duration = clipDuration(removed);
  const next = tracks.map(track => ({ ...track, clips: track.clips.filter(clip => clip.clipId !== clipId).map(clip => {
    if (timelineStart(clip) < end - 0.001) return clip;
    const position = Math.max(0, timelineStart(clip) - duration);
    return { ...clip, timelineStart: position, at: position };
  }) }));
  return { tracks: next, playhead: start, removed };
}
