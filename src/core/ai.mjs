import { splitClipAtTime, trimClipAtTime } from './timeline.mjs';

const TRACK_INDEX = { video: 0, overlay: 1, audio: 2, captions: 3 };

export function validateAIPlan(plan, mediaItems = [], permissions = { allowPrimaryVideo: true, allowCaptions: false, allowOverlays: false }) {
  if (!plan || typeof plan !== 'object' || !Array.isArray(plan.operations)) {
    throw new Error('The AI service returned an invalid edit plan.');
  }
  const mediaIds = new Set(mediaItems.map(item => item.id));
  const allowed = new Set(['add_clip', 'caption', 'move_clip', 'color', 'remove_clip', 'fade', 'trim_clip', 'split_clip']);
  for (const op of plan.operations) {
    if (!op || !allowed.has(op.type)) throw new Error('The AI plan contains an unsupported edit operation.');
    if (op.type === 'caption' && permissions.allowCaptions !== true) throw new Error('The AI requested captions or text that you did not ask for.');
    if (op.type === 'add_clip' && op.track === 'overlay' && permissions.allowOverlays !== true) throw new Error('The AI requested a visual overlay that you did not ask for.');
    if (op.type === 'add_clip' && op.track === 'video' && permissions.allowPrimaryVideo !== true) throw new Error('The AI cannot add new primary clips during an assistant edit.');
    if (op.type === 'add_clip') {
      if (!mediaIds.has(op.mediaId)) throw new Error('The AI plan references media that is not in your Media Pool.');
      if (!Object.hasOwn(TRACK_INDEX, op.track) || op.track === 'captions') throw new Error('The AI plan selected an invalid track.');
      const sourceMedia = mediaItems.find(item => item.id === op.mediaId);
      if (sourceMedia?.kind === 'audio' && op.track !== 'audio') throw new Error('Audio media must be placed on the audio track.');
      if (sourceMedia?.kind === 'image' && op.track !== 'overlay') throw new Error('Image media must be placed on the overlay track.');
      if (sourceMedia?.kind === 'video' && !['video', 'overlay'].includes(op.track)) throw new Error('Video media must be placed on a video or overlay track.');
      if (!Number.isFinite(Number(op.timelineStart)) || Number(op.timelineStart) < 0) throw new Error('The AI plan contains an invalid clip position.');
      if (!Number.isFinite(Number(op.sourceStart ?? 0)) || Number(op.sourceStart ?? 0) < 0) throw new Error('The AI plan contains an invalid source start.');
      if (!Number.isFinite(Number(op.sourceEnd)) || Number(op.sourceEnd) <= Number(op.sourceStart ?? 0)) throw new Error('The AI plan contains an invalid clip duration.');
      if (Number(sourceMedia?.duration) > 0 && Number(op.sourceEnd) > Number(sourceMedia.duration)) throw new Error('The AI plan extends beyond the source media duration.');
    }
    if (['trim_clip', 'split_clip'].includes(op.type) && (typeof op.clipId !== 'string' || !Number.isFinite(Number(op.timelineTime)) || Number(op.timelineTime) < 0 || (op.type === 'trim_clip' && !['start', 'end'].includes(op.edge)))) {
      throw new Error('The AI plan contains an invalid trim or split operation.');
    }
    if (op.type === 'fade' && (typeof op.clipId !== 'string' || !Number.isFinite(Number(op.fadeIn ?? 0)) || !Number.isFinite(Number(op.fadeOut ?? 0)) || Number(op.fadeIn ?? 0) < 0 || Number(op.fadeOut ?? 0) < 0 || Number(op.fadeIn ?? 0) > 10 || Number(op.fadeOut ?? 0) > 10)) {
      throw new Error('The AI plan contains invalid fade transition durations.');
    }
    if (op.type === 'caption' && (!String(op.text || '').trim() || !Number.isFinite(Number(op.timelineStart)) || Number(op.timelineStart) < 0 || !Number.isFinite(Number(op.duration)) || Number(op.duration) <= 0)) {
      throw new Error('The AI plan contains an invalid caption.');
    }
    if (['move_clip', 'color', 'remove_clip'].includes(op.type) && typeof op.clipId !== 'string') {
      throw new Error('The AI plan references an invalid timeline clip.');
    }
    if (op.type === 'move_clip' && (!Number.isFinite(Number(op.timelineStart)) || Number(op.timelineStart) < 0)) {
      throw new Error('The AI plan contains an invalid clip position.');
    }
    if (op.type === 'color') {
      for (const key of ['brightness', 'contrast', 'saturation']) {
        if (op[key] !== undefined && op[key] !== null && !Number.isFinite(Number(op[key]))) throw new Error('The AI plan contains an invalid color adjustment.');
      }
    }
  }
  return plan;
}

export function applyAIPlan(currentTracks, mediaItems, plan, makeId = () => crypto.randomUUID(), permissions = { allowPrimaryVideo: true, allowCaptions: false, allowOverlays: false }) {
  validateAIPlan(plan, mediaItems, permissions);
  const next = currentTracks.map(track => ({ ...track, clips: [...track.clips] }));
  const mediaById = new Map(mediaItems.map(item => [item.id, item]));
  for (const op of plan.operations) {
    if (op.type === 'add_clip') {
      const item = mediaById.get(op.mediaId);
      const lane = TRACK_INDEX[op.track];
      const sourceStart = Number(op.sourceStart ?? 0);
      const sourceEnd = Number(op.sourceEnd);
      const clip = {
        ...item,
        clipId: makeId(),
        timelineStart: Number(op.timelineStart),
        at: Number(op.timelineStart),
        start: sourceStart,
        end: sourceEnd,
        duration: sourceEnd - sourceStart,
        volume: 1,
        ...(op.track === 'overlay' ? { scale: Math.max(0.1, Math.min(2, Number(op.scale) || 1)), opacity: Math.max(0, Math.min(1, Number(op.opacity ?? 1))), x: Math.max(-50, Math.min(50, Number(op.x) || 0)), y: Math.max(-50, Math.min(50, Number(op.y) || 0)) } : {})
      };
      next[lane].clips.push(clip);
      next[lane].clips.sort((a, b) => Number(a.timelineStart || 0) - Number(b.timelineStart || 0));
    } else if (op.type === 'caption') {
      const clip = {
        id: makeId(), clipId: makeId(), kind: 'caption',
        name: String(op.text).trim(), text: String(op.text).trim(),
        timelineStart: Number(op.timelineStart), at: Number(op.timelineStart),
        start: 0, end: Number(op.duration), duration: Number(op.duration),
        fontSize: Math.max(24, Math.min(96, Number(op.fontSize) || 54)),
        color: /^#[0-9a-fA-F]{6}$/.test(op.color || '') ? op.color : '#ffffff',
        backgroundColor: /^#[0-9a-fA-F]{6}$/.test(op.backgroundColor || '') ? op.backgroundColor : '#080b12',
        backgroundOpacity: Math.max(0, Math.min(1, Number(op.backgroundOpacity ?? 0.48))),
        fontFamily: ['Arial','Impact','Georgia','Trebuchet MS','Verdana'].includes(op.fontFamily) ? op.fontFamily : 'Arial',
        bold: op.bold !== false, align: ['left','center','right'].includes(op.align) ? op.align : 'center',
        positionY: Math.max(8, Math.min(90, Number(op.positionY) || 82)),
        outline: Math.max(0, Math.min(12, Number(op.outline) || 4))
      };
      next[TRACK_INDEX.captions].clips.push(clip);
      next[TRACK_INDEX.captions].clips.sort((a, b) => Number(a.timelineStart || 0) - Number(b.timelineStart || 0));
    } else {
      let found = false;
      for (const track of next) {
        const index = track.clips.findIndex(clip => clip.clipId === op.clipId);
        if (index < 0) continue;
        found = true;
        if (op.type === 'remove_clip') track.clips.splice(index, 1);
        if (op.type === 'move_clip') {
          track.clips[index] = { ...track.clips[index], timelineStart: Number(op.timelineStart), at: Number(op.timelineStart) };
          track.clips.sort((a, b) => Number(a.timelineStart || 0) - Number(b.timelineStart || 0));
        }
        if (op.type === 'trim_clip') {
          const updated = trimClipAtTime(track.clips[index], Number(op.timelineTime), op.edge);
          if (!updated) throw new Error('The AI trim point must be inside the selected clip.');
          track.clips[index] = updated;
        }
        if (op.type === 'split_clip') {
          const parts = splitClipAtTime(track.clips[index], Number(op.timelineTime), makeId);
          if (!parts) throw new Error('The AI split point must be inside the selected clip.');
          track.clips.splice(index, 1, ...parts);
          track.clips.sort((a, b) => Number(a.timelineStart || 0) - Number(b.timelineStart || 0));
        }
        if (op.type === 'fade') {
          const clip = track.clips[index];
          track.clips[index] = { ...clip, fadeIn: Math.max(0, Math.min(10, Number(op.fadeIn) || 0)), fadeOut: Math.max(0, Math.min(10, Number(op.fadeOut) || 0)) };
        }
        if (op.type === 'color') {
          const clip = track.clips[index];
          track.clips[index] = { ...clip, color: { ...(clip.color || {}), ...Object.fromEntries(['brightness', 'contrast', 'saturation'].filter(key => op[key] !== undefined && op[key] !== null).map(key => [key, Number(op[key])])) } };
        }
        break;
      }
      if (!found) throw new Error('The AI plan references a clip that is no longer on the timeline.');
    }
  }
  const primaryVideo = [...(next[TRACK_INDEX.video]?.clips || [])].sort((a, b) => Number(a.timelineStart ?? a.at ?? 0) - Number(b.timelineStart ?? b.at ?? 0));
  for (let index = 1; index < primaryVideo.length; index++) {
    const previous = primaryVideo[index - 1];
    const previousEnd = Number(previous.timelineStart ?? previous.at ?? 0) + Number(previous.duration || Math.max(0, Number(previous.end) - Number(previous.start || 0)));
    const currentStart = Number(primaryVideo[index].timelineStart ?? primaryVideo[index].at ?? 0);
    if (currentStart < previousEnd - 0.001) throw new Error('The AI plan overlaps primary video clips. Place B-roll on the overlay track instead.');
  }
  return next;
}
