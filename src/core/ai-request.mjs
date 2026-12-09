export function getAIEditOptions({ mode = 'Hand Edit', workspace = 'Edit', exportAspectRatio = '16:9', text = '', hasTimelineVideo = false, saved = null } = {}) {
  const prompt = String(text || '').trim();
  const shortsMode = workspace === 'Shorts' || exportAspectRatio === '9:16' || /\b(shorts?|vertical|9:16)\b/i.test(prompt);
  const buildIntent = /\b(create|make|build|generate|turn|convert|rebuild|cut|edit|shorten|condense|highlight)\b[\s\S]{0,70}\b(video|footage|gameplay|recording|shorts?|montage|highlights?|clip|vertical|9:16)\b|\b(video|footage|gameplay|recording|shorts?|montage|highlights?|clip|vertical|9:16)\b[\s\S]{0,70}\b(create|make|build|generate|turn|convert|rebuild|cut|edit|shorten|condense|highlight)\b/i.test(prompt);
  const task = saved?.task ?? ((!hasTimelineVideo && (mode === 'AI Edit' || buildIntent)) || (shortsMode && buildIntent) ? 'rough_cut' : 'assistant_command');
  const aspectRatio = saved?.aspectRatio ?? (shortsMode ? '9:16' : exportAspectRatio);
  const durationMatch = prompt.match(/\b(\d{1,3})\s*(seconds?|secs?|s|minutes?|mins?|m)\b/i);
  const requestedDuration = durationMatch ? Number(durationMatch[1]) * (/^(m|min|mins|minute|minutes)$/i.test(durationMatch[2]) ? 60 : 1) : null;
  const targetDurationSeconds = requestedDuration ? Math.max(10, Math.min(180, requestedDuration)) : (aspectRatio === '9:16' ? 45 : null);
  return { task, aspectRatio, targetDurationSeconds };
}
