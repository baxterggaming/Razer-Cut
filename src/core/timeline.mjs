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
    sourceOut: Number(clip.sourceOut ?? clip.end) || 0, timelineStart: timelineStart(clip), duration: clipDuration(clip)
  }));
  const audio = (tracks[2]?.clips || []).filter(clip => clip?.kind === 'audio').map(clip => ({
    id: clip.id, volume: Math.max(0, Math.min(2, Number(clip.volume ?? 1))),
    sourceIn: Math.max(0, Number(clip.sourceIn ?? clip.start) || 0),
    sourceOut: Number(clip.sourceOut ?? clip.end) || 0, timelineStart: timelineStart(clip)
  }));
  return { video, audio, duration: sequenceDuration(tracks) };
}
