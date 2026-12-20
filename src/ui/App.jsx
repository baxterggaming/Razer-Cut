import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Aperture, CheckCircle2, Download, FileVideo, Film, Plus, RefreshCw, Scissors, Upload, X } from 'lucide-react';
import { applyAIPlan } from '../core/ai.mjs';

const emptyTracks = () => [
  { name: 'Video', kind: 'video', clips: [] },
  { name: 'Overlay', kind: 'overlay', clips: [] },
  { name: 'Audio', kind: 'audio', clips: [] },
  { name: 'Captions', kind: 'caption', clips: [] }
];
const time = value => {
  const seconds = Math.max(0, Number(value) || 0);
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
};
const formatSize = bytes => bytes >= 1024 * 1024 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';

export default function App() {
  const [videos, setVideos] = useState([]);
  const [clips, setClips] = useState([]);
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [targetDuration, setTargetDuration] = useState(30);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState('Import up to four videos to get started.');
  const [previewIndex, setPreviewIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [version, setVersion] = useState('');
  const [updateState, setUpdateState] = useState({ status: 'idle' });
  const [updateBusy, setUpdateBusy] = useState(false);
  const previewRef = useRef(null);

  const currentClip = clips[previewIndex] || null;
  const totalDuration = useMemo(() => clips.reduce((sum, clip) => sum + clip.duration, 0), [clips]);

  useEffect(() => {
    window.razerCut?.getVersion?.().then(setVersion).catch(() => {});
    window.razerCut?.getUpdateState?.().then(state => { if (state) setUpdateState(state); }).catch(() => {});
    const unsubscribe = window.razerCut?.onUpdateStatus?.(state => {
      if (state) setUpdateState(state);
      if (state?.status === 'error') setStatus('Update error: ' + (state.message || 'Could not update Razer Cut.'));
      if (state?.status === 'downloaded') setStatus('Update downloaded. Restart Razer Cut to install it.');
    });
    return () => unsubscribe?.();
  }, []);

  async function checkForUpdates() {
    if (updateBusy) return;
    setUpdateBusy(true); setUpdateState({ status: 'checking' });
    try { await window.razerCut?.checkForUpdates?.(); }
    catch (error) { setUpdateState({ status: 'error', message: error?.message || 'Update check failed.' }); }
    finally { setUpdateBusy(false); }
  }

  async function downloadUpdate() {
    if (updateBusy) return;
    setUpdateBusy(true);
    try { await window.razerCut?.downloadUpdate?.(); }
    catch (error) { setUpdateState({ status: 'error', message: error?.message || 'Update download failed.' }); }
    finally { setUpdateBusy(false); }
  }

  async function installUpdate() {
    try { await window.razerCut?.installUpdate?.(); }
    catch (error) { setUpdateState({ status: 'error', message: error?.message || 'Could not restart to install update.' }); }
  }

  const updateLabel = updateState.status === 'checking' ? 'Checking…' :
    updateState.status === 'available' ? 'Update v' + (updateState.version || 'available') + ' · Download' :
    (updateState.status === 'downloading' || updateState.status === 'download-progress') ? 'Downloading ' + (updateState.percent ?? 0) + '%' :
    updateState.status === 'downloaded' ? 'Restart to update' :
    updateState.status === 'not-available' ? 'You’re up to date' :
    updateState.status === 'error' ? 'Update check failed' :
    updateState.status === 'installing' ? 'Installing…' : 'Check for updates';

  useEffect(() => {
    const video = previewRef.current;
    if (!video || !currentClip) return;
    const seek = () => {
      try {
        video.currentTime = currentClip.start;
        if (playing) video.play().catch(() => setPlaying(false));
      } catch {}
    };
    if (video.readyState >= 1) seek();
    else video.addEventListener('loadedmetadata', seek, { once: true });
    return () => video.removeEventListener('loadedmetadata', seek);
  }, [currentClip?.clipId]);

  useEffect(() => {
    const video = previewRef.current;
    if (!video || !currentClip) return;
    if (playing) video.play().catch(() => setPlaying(false));
    else video.pause();
  }, [playing, previewIndex]);

  async function importVideos() {
    if (busy || videos.length >= 4) return;
    try {
      setBusy(true);
      setStatus('Importing videos…');
      const selected = await window.razerCut?.pickMedia?.('video');
      if (!selected?.length) {
        setStatus('No videos selected.');
        return;
      }
      const remaining = Math.max(0, 4 - videos.length);
      const accepted = selected.slice(0, remaining);
      const prepared = await Promise.all(accepted.map(async item => {
        const element = document.createElement('video');
        element.preload = 'metadata';
        element.src = item.url;
        await new Promise((resolve, reject) => {
          element.onloadedmetadata = resolve;
          element.onerror = () => reject(new Error('Could not read ' + item.name));
        });
        const duration = Number(element.duration);
        element.removeAttribute('src');
        element.load();
        if (!Number.isFinite(duration) || duration <= 0) throw new Error('Invalid video duration: ' + item.name);
        return { ...item, duration };
      }));
      setVideos(existing => [...existing, ...prepared]);
      setClips([]);
      setPreviewIndex(0);
      setStatus(prepared.length + ' video' + (prepared.length === 1 ? '' : 's') + ' ready for clipping.');
      if (selected.length > remaining) setStatus('Only four videos can be analyzed per clipping run. The first four were added.');
    } catch (error) {
      setStatus('Import failed: ' + (error?.message || 'Unknown error.'));
    } finally {
      setBusy(false);
    }
  }

  function removeVideo(id) {
    setVideos(items => items.filter(item => item.id !== id));
    setClips([]);
    setPreviewIndex(0);
    setPlaying(false);
    setStatus('Video removed. Run AI clipping again to refresh the highlights.');
  }

  async function findClips() {
    if (!videos.length || busy) return;
    setBusy(true);
    setPlaying(false);
    setClips([]);
    setPreviewIndex(0);
    setStatus('AI is reviewing your videos and finding the strongest moments…');
    try {
      const media = videos.map(item => ({
        id: item.id,
        name: item.name,
        kind: 'video',
        duration: item.duration,
        width: Number(item.width) || 0,
        height: Number(item.height) || 0
      }));
      const result = await window.razerCut?.runAI?.({
        task: 'rough_cut',
        prompt: 'Find the strongest, most engaging moments in these videos. Create a clean highlight compilation using only source video clips. Select complete, useful moments, avoid dead time and repeated moments, and fill the requested duration as closely as the footage allows. Return only video clip selections. Do not create captions, text, overlays, transitions, effects, color changes, or audio edits.',
        aspectRatio,
        targetDurationSeconds: targetDuration,
        allowCaptions: false,
        allowOverlays: false,
        referenceMediaIds: videos.map(item => item.id),
        media,
        timeline: emptyTracks()
      });
      if (!result || !Array.isArray(result.operations)) throw new Error('The AI service did not return any clip selections.');
      const applied = applyAIPlan(emptyTracks(), videos, result, () => crypto.randomUUID(), {
        allowPrimaryVideo: true,
        allowCaptions: false,
        allowOverlays: false
      });
      const generated = applied[0].clips
        .filter(clip => Number(clip.end) > Number(clip.start))
        .sort((a, b) => Number(a.timelineStart || 0) - Number(b.timelineStart || 0))
        .map(clip => ({
          ...clip,
          clipId: clip.clipId || crypto.randomUUID(),
          sourceName: clip.name,
          duration: Number(clip.end) - Number(clip.start)
        }));
      if (!generated.length) throw new Error(result.message || 'No usable moments were found. Try another video.');
      let cursor = 0;
      const ordered = generated.map(clip => {
        const item = { ...clip, timelineStart: cursor };
        cursor += item.duration;
        return item;
      });
      setClips(ordered);
      setPreviewIndex(0);
      setStatus('Found ' + ordered.length + ' clips · ' + time(cursor) + ' total.');
    } catch (error) {
      setStatus('Clipping failed: ' + (error?.message || 'Unknown error.'));
    } finally {
      setBusy(false);
    }
  }

  function goToClip(index) {
    setPreviewIndex(index);
    setPlaying(false);
    previewRef.current?.pause();
  }

  function advanceClip() {
    if (previewIndex < clips.length - 1) {
      setPreviewIndex(index => index + 1);
      setPlaying(true);
    } else {
      setPlaying(false);
      previewRef.current?.pause();
    }
  }

  async function exportClips() {
    if (!clips.length || exporting) return;
    setExporting(true);
    setPlaying(false);
    setStatus('Preparing your highlight video…');
    try {
      const exportItems = clips.map(clip => ({
        id: clip.id,
        start: Number(clip.start),
        end: Number(clip.end),
        timelineStart: Number(clip.timelineStart) || 0,
        sourceAudioVolume: 1
      }));
      const result = await window.razerCut?.exportMp4?.(exportItems, [], [], {
        resolution: '1080p',
        quality: 'high',
        frameRate: '30',
        aspectRatio
      });
      if (result?.canceled) setStatus('Export cancelled.');
      else setStatus('Your clips were exported successfully.');
    } catch (error) {
      setStatus('Export failed: ' + (error?.message || 'Unknown error.'));
    } finally {
      setExporting(false);
    }
  }

  return (
    <main className="clipper-app">
      <header className="clipper-header">
        <div className="clipper-brand">
          <span className="clipper-logo"><Aperture size={22} /></span>
          <span><strong>RAZER CUT</strong><small>BUILT BY BLUFPS</small></span>
        </div>
        <div className="clipper-header-actions">
          <span className="clipper-tag">AI VIDEO CLIPPER</span>
          {updateState.status === 'available' ? (
            <button className="update-button update-primary" onClick={downloadUpdate} disabled={updateBusy}><Download size={14} /> {updateLabel}</button>
          ) : updateState.status === 'downloaded' ? (
            <button className="update-button update-primary" onClick={installUpdate}><CheckCircle2 size={14} /> {updateLabel}</button>
          ) : (
            <button className="update-button" onClick={checkForUpdates} disabled={updateBusy || updateState.status === 'checking' || updateState.status === 'downloading' || updateState.status === 'download-progress'}><RefreshCw size={14} className={updateState.status === 'checking' ? 'update-spinning' : ''} /> {updateLabel}</button>
          )}
        </div>
      </header>

      <section className="clipper-workspace">
        <div className="clipper-intro">
          <div className="clipper-kicker">AUTOMATIC HIGHLIGHT DETECTION</div>
          <h1>Turn long videos into clips.</h1>
          <p>Import your footage. Razer Cut finds the strongest moments and builds a highlight video.</p>
        </div>

        <section className="clipper-input card">
          <div className="section-heading">
            <div><span className="step-number">01</span><div><h2>Your videos</h2><p>{videos.length}/4 videos selected</p></div></div>
            <button className="primary-button" onClick={importVideos} disabled={busy || videos.length >= 4}>
              <Plus size={17} /> Add videos
            </button>
          </div>
          {videos.length ? (
            <div className="source-list">
              {videos.map(item => (
                <div className="source-item" key={item.id}>
                  <span className="source-icon"><FileVideo size={19} /></span>
                  <span className="source-details"><b title={item.name}>{item.name}</b><small>{time(item.duration)} · {formatSize(item.size || 0)}</small></span>
                  <button className="icon-button" onClick={() => removeVideo(item.id)} title="Remove video" aria-label={'Remove ' + item.name}><X size={17} /></button>
                </div>
              ))}
            </div>
          ) : (
            <button className="drop-placeholder" onClick={importVideos} disabled={busy}>
              <Upload size={25} />
              <b>Choose videos to clip</b>
              <span>MP4, MOV, MKV, WebM and more · Up to four videos per run</span>
            </button>
          )}
        </section>

        <section className="clipper-settings card">
          <div className="section-heading">
            <div><span className="step-number">02</span><div><h2>Clip output</h2><p>Choose the format and total highlight length</p></div></div>
          </div>
          <div className="setting-grid">
            <label>Video format
              <select value={aspectRatio} onChange={event => setAspectRatio(event.target.value)}>
                <option value="9:16">Vertical · Shorts / Reels / TikTok</option>
                <option value="16:9">Widescreen · YouTube</option>
                <option value="1:1">Square</option>
              </select>
            </label>
            <label>Highlight length
              <select value={targetDuration} onChange={event => setTargetDuration(Number(event.target.value))}>
                <option value={15}>15 seconds</option>
                <option value={30}>30 seconds</option>
                <option value={45}>45 seconds</option>
                <option value={60}>1 minute</option>
                <option value={90}>1 minute 30 seconds</option>
                <option value={120}>2 minutes</option>
                <option value={180}>3 minutes</option>
              </select>
            </label>
          </div>
          <button className="clip-button" onClick={findClips} disabled={!videos.length || busy}>
            {busy ? <><span className="loading-spinner" /> Finding the best moments…</> : <><Scissors size={18} /> Find my clips</>}
          </button>
          <p className="privacy-note">Razer Cut selects source moments only. It does not add captions, effects, transitions, or other edits.</p>
        </section>

        {clips.length > 0 && (
          <section className="clipper-results card">
            <div className="section-heading">
              <div><span className="step-number">03</span><div><h2>Your clips</h2><p>{clips.length} moments · {time(totalDuration)} combined</p></div></div>
              <button className="export-button" onClick={exportClips} disabled={exporting}>
                {exporting ? <><span className="loading-spinner" /> Exporting…</> : <><Download size={17} /> Export highlight video</>}
              </button>
            </div>
            <div className="preview-panel">
              <div className="preview-video-wrap">
                {currentClip ? (
                  <video
                    ref={previewRef}
                    key={currentClip.clipId}
                    src={currentClip.url}
                    controls={false}
                    playsInline
                    preload="auto"
                    onLoadedMetadata={event => { event.currentTarget.currentTime = currentClip.start; }}
                    onTimeUpdate={event => {
                      if (event.currentTarget.currentTime >= currentClip.end - 0.08) advanceClip();
                    }}
                  />
                ) : <div className="preview-empty"><Film size={28} /><span>Preview your selected clips</span></div>}
              </div>
              <div className="preview-controls">
                <span>CLIP {previewIndex + 1} / {clips.length}</span>
                <button onClick={() => setPlaying(value => !value)}>{playing ? 'Pause' : 'Play'}</button>
                <span>{currentClip ? time(currentClip.duration) : '00:00'}</span>
              </div>
            </div>
            <div className="clip-list">
              {clips.map((clip, index) => (
                <button className={'clip-item' + (index === previewIndex ? ' active' : '')} key={clip.clipId} onClick={() => goToClip(index)}>
                  <span className="clip-index">{String(index + 1).padStart(2, '0')}</span>
                  <span className="clip-copy"><b>{clip.sourceName}</b><small>{time(clip.start)} – {time(clip.end)} in source</small></span>
                  <span className="clip-duration">{time(clip.duration)}</span>
                </button>
              ))}
            </div>
          </section>
        )}
      </section>

      <footer className="clipper-footer">
        <span><i /> {status}</span>
        <span>RAZER CUT{version ? ' · v' + version : ''}</span>
      </footer>
    </main>
  );
}
