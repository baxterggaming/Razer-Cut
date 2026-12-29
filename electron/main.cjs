const { app, BrowserWindow, ipcMain, dialog, protocol, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { createMediaResponse } = require('./media-stream.cjs');
const { MAX_PROJECT_BYTES, validateProjectData } = require('./project.cjs');
const { createUpdateState } = require('./update-state.cjs');
const { fetchAssetWithRetry } = require('./asset-download.cjs');
const updateState = createUpdateState();
function sendUpdateStatus(next) {
  const state = updateState.set(next);
  if (win && !win.isDestroyed()) win.webContents.send('updates:status', state);
  return state;
}
function getFfmpegPath() {
  const binary = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const resourceRoot = app.isPackaged ? path.join(process.resourcesPath, 'resources') : path.join(__dirname, '..', 'resources');
  const bundled = path.join(resourceRoot, 'ffmpeg', process.platform + '-' + process.arch, binary);
  if (fs.existsSync(bundled)) return bundled;
  if (!app.isPackaged) {
    const developmentBinary = require('ffmpeg-static');
    if (developmentBinary && fs.existsSync(developmentBinary)) return developmentBinary;
  }
  throw new Error('The FFmpeg binary for ' + process.platform + ' ' + process.arch + ' is missing.');
}
autoUpdater.allowPrerelease = true;
let win;
let activeExportChild = null;
let exportCancelRequested = false;
const mediaFiles = new Map();
const previewFiles = new Map();
protocol.registerSchemesAsPrivileged([{ scheme: 'rcmedia', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);
function createWindow() {
  win = new BrowserWindow({ width:1500,height:940,minWidth:1050,minHeight:680,backgroundColor:'#090b10',frame:process.platform==='darwin',titleBarStyle:process.platform==='darwin'?'hiddenInset':'hidden',titleBarOverlay:process.platform==='win32'?{color:'#10131b',symbolColor:'#dce3f1',height:38}:false,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true} });
  if(process.env.VITE_DEV_SERVER_URL) win.loadURL(process.env.VITE_DEV_SERVER_URL); else win.loadFile(path.join(__dirname,'../dist/index.html'));
  win.webContents.setWindowOpenHandler(({url})=>{shell.openExternal(url);return {action:'deny'};});
  win.webContents.once('did-finish-load', () => {
    sendUpdateStatus(updateState.get());
    if(app.isPackaged) autoUpdater.checkForUpdates().catch(error => sendUpdateStatus({status:'error',message:error?.message||'Update check failed'}));
  });
}
function detectAudio(file) {
  return new Promise(resolve => {
    const child = spawn(getFfmpegPath(), ['-hide_banner', '-i', file], { windowsHide: true });
    let output = '';
    child.stderr.on('data', chunk => { output += chunk.toString(); if (output.length > 24000) output = output.slice(-24000); });
    child.on('error', () => resolve(false));
    child.on('close', () => resolve(/\bAudio:/i.test(output)));
  });
}
function probeMediaDuration(file) {
  return new Promise((resolve, reject) => {
    const child = spawn(getFfmpegPath(), ['-hide_banner', '-i', file], { windowsHide: true });
    let output = '';
    child.stderr.on('data', chunk => { output += chunk.toString(); if (output.length > 24000) output = output.slice(-24000); });
    child.on('error', reject);
    child.on('close', () => {
      const match = output.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/i);
      if (match) {
        const duration = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
        if (Number.isFinite(duration) && duration > 0) return resolve({ duration, estimated: false });
      }
      // Some valid containers/codecs report Duration: N/A through FFmpeg's input banner.
      // Keep import usable and clearly mark the timeline duration as an estimate.
      resolve({ duration: 60, estimated: true });
    });
  });
}
function runFfmpeg(args, onSpawn = null) {
  return new Promise((resolve,reject)=>{
    const ffmpegPath=getFfmpegPath();
    if(!ffmpegPath)return reject(new Error('FFmpeg binary was not found.'));
    const child=spawn(ffmpegPath,args,{windowsHide:true});if(onSpawn)onSpawn(child);let stderr='';
    child.stderr.on('data',chunk=>{stderr+=chunk.toString();if(stderr.length>12000)stderr=stderr.slice(-12000);});
    child.on('error',reject);child.on('close',code=>code===0?resolve():reject(new Error(stderr.slice(-1800)||'FFmpeg export failed.')));
  });
}
app.whenReady().then(()=>{
  protocol.handle('rcmedia',request=>{const id=new URL(request.url).hostname;const file=previewFiles.get(id)||mediaFiles.get(id);return createMediaResponse(request,file);});
  async function prepareVideoPreview(id,file){
    const stat=await fs.promises.stat(file);
    const key=require('node:crypto').createHash('sha256').update(file+'|'+stat.size+'|'+stat.mtimeMs).digest('hex');
    const cacheDir=path.join(app.getPath('userData'),'preview-cache');
    await fs.promises.mkdir(cacheDir,{recursive:true});
    const output=path.join(cacheDir,key+'.mp4');
    if(!fs.existsSync(output)||fs.statSync(output).size===0){
      try{
        await runFfmpeg(['-hide_banner','-loglevel','error','-i',file,'-map','0:v:0','-map','0:a?','-vf',"scale='trunc(min(960,iw)/2)*2':-2",'-c:v','libx264','-preset','ultrafast','-crf','25','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart','-sn','-dn','-y',output]);
      }catch(error){
        await fs.promises.rm(output,{force:true});
        throw new Error('Could not prepare a playable video preview: '+(error?.message||'FFmpeg conversion failed.'));
      }
    }
    previewFiles.set(id,output);
    return output;
  }
  ipcMain.handle('media:metadata', async (_, id, kind) => {
    if (typeof id !== 'string' || !id) throw new Error('Invalid media reference.');
    const file = mediaFiles.get(id);
    if (!file || !fs.existsSync(file)) throw new Error('Media source is unavailable. Please re-import it.');
    if (kind === 'image') return { duration: 5 };
    return await probeMediaDuration(kind === 'video' ? (previewFiles.get(id) || file) : file);
  });
  ipcMain.handle('media:relink',async(_,id,kind)=>{
    if(typeof id!=='string'||!id)throw new Error('Invalid media reference.');
    const filters=kind==='image'?[{name:'Images',extensions:['png','jpg','jpeg','webp','gif','bmp']}]:kind==='audio'?[{name:'Audio',extensions:['mp3','wav','m4a','aac','flac','ogg']}]:[{name:'Videos',extensions:['mp4','mov','mkv','webm','m4v','avi']}];
    const result=await dialog.showOpenDialog(win,{title:'Relink missing media',properties:['openFile'],filters});
    if(result.canceled||!result.filePaths[0])return {canceled:true};
    const file=result.filePaths[0];mediaFiles.set(id,file);previewFiles.delete(id);
    if(kind==='video')await prepareVideoPreview(id,file);
    return {canceled:false,path:file,filePath:file,name:path.basename(file),size:fs.statSync(file).size,url:'rcmedia://'+id+'/source'};
  });
  ipcMain.handle('media:pick',async(_,kind)=>{
    const filters=kind==='image'?[{name:'Images',extensions:['png','jpg','jpeg','webp','gif','bmp']}]:kind==='audio'?[{name:'Audio',extensions:['mp3','wav','m4a','aac','flac','ogg']}]:[{name:'Videos',extensions:['mp4','mov','mkv','webm','m4v','avi']}];
    const result=await dialog.showOpenDialog(win,{properties:['openFile','multiSelections'],filters});if(result.canceled)return [];
    const selected=[];
    for(const file of result.filePaths){
      const id=require('node:crypto').randomUUID();
      mediaFiles.set(id,file);
      if(kind==='video')await prepareVideoPreview(id,file);
      selected.push({id,name:path.basename(file),path:file,url:'rcmedia://'+id+'/source',kind,size:fs.statSync(file).size});
    }
    return selected;
  });
  ipcMain.on('export:cancel', () => { exportCancelRequested = true; if (activeExportChild && !activeExportChild.killed) activeExportChild.kill('SIGTERM'); });
  ipcMain.handle('export:mp4', async (event, clips, audioClips = [], overlayClips = [], exportOptions = {}) => {
    if (!Array.isArray(clips) || !clips.length) throw new Error('Add video clips to the timeline before exporting.');
    exportCancelRequested = false;
    const runExportFfmpeg = args => { if (exportCancelRequested) return Promise.reject(new Error('Export cancelled.')); return runFfmpeg(args, child => { activeExportChild = child; }); };
    const outputHeight = exportOptions.resolution === '720p' ? 720 : 1080;
    const aspectRatio = ['9:16', '1:1'].includes(exportOptions.aspectRatio) ? exportOptions.aspectRatio : '16:9';
    const dimensions = aspectRatio === '9:16' ? { width: outputHeight, height: Math.round(outputHeight * 16 / 9 / 2) * 2 } : aspectRatio === '1:1' ? { width: outputHeight, height: outputHeight } : { width: Math.round(outputHeight * 16 / 9 / 2) * 2, height: outputHeight };
    const frameFit = aspectRatio === '16:9' ? 'scale=' + dimensions.width + ':' + dimensions.height + ':force_original_aspect_ratio=decrease,pad=' + dimensions.width + ':' + dimensions.height + ':(ow-iw)/2:(oh-ih)/2' : 'scale=' + dimensions.width + ':' + dimensions.height + ':force_original_aspect_ratio=increase,crop=' + dimensions.width + ':' + dimensions.height;
    const crf = exportOptions.quality === 'draft' ? 26 : exportOptions.quality === 'high' ? 17 : 20;
    const frameRate = ['24','30','60'].includes(String(exportOptions.frameRate)) ? Number(exportOptions.frameRate) : 30;
    const selected = clips.map(clip => {
      const file = mediaFiles.get(clip.id);
      if (!file || !fs.existsSync(file)) throw new Error('A timeline clip is missing its source. Re-import it and try again.');
      const color = clip.color || {};
      const start = Math.max(0, Number(clip.start) || 0);
      const end = Math.max(0, Number(clip.end) || 0);
      if (end <= start) throw new Error('A video clip has an invalid source range.');
      const sourceDuration = end - start;
      const speed = Math.max(0.5, Math.min(2, Number(clip.speed) || 1));
      const duration = sourceDuration / speed;
      const fadeIn = Math.max(0, Math.min(duration, Number(clip.fadeIn) || 0));
      const fadeOut = Math.max(0, Math.min(duration, Number(clip.fadeOut) || 0));
      return { file, start, end, sourceDuration, duration, speed, rotation: [0, 90, 180, 270].includes(Number(clip.rotation)) ? Number(clip.rotation) : 0, cropZoom: Math.max(1, Math.min(2.5, Number(clip.cropZoom) || 1)), flipH: !!clip.flipH, flipV: !!clip.flipV, sourceAudioVolume: Math.max(0, Math.min(1, Number(clip.sourceAudioVolume ?? 1))), fadeIn, fadeOut, timelineStart: Math.max(0, Number(clip.timelineStart) || 0), brightness: Math.max(-1, Math.min(1, Number(color.brightness) || 0)), contrast: Math.max(0, Math.min(2, Number(color.contrast ?? 1))), saturation: Math.max(0, Math.min(3, Number(color.saturation ?? 1))) };
    }).sort((a, b) => a.timelineStart - b.timelineStart);
    const audio = audioClips.map(item => {
      const file = mediaFiles.get(item.id);
      if (!file || !fs.existsSync(file)) throw new Error('An audio track source is missing. Re-import it and try again.');
      const raw = Number(item.volume);
      const start = Math.max(0, Number(item.start) || 0); const end = Math.max(0, Number(item.end) || 0); const duration = Math.max(0, end - start); const fadeIn = Math.max(0, Math.min(duration, Number(item.fadeIn) || 0)); const fadeOut = Math.max(0, Math.min(duration, Number(item.fadeOut) || 0)); const speed = Math.max(0.5, Math.min(2, Number(item.speed) || 1)); const pan = Math.max(-1, Math.min(1, Number(item.pan) || 0)); const bass = Math.max(-12, Math.min(12, Number(item.bass) || 0)); const treble = Math.max(-12, Math.min(12, Number(item.treble) || 0)); return { file, volume: item.muted ? 0 : Math.max(0, Math.min(2, Number.isFinite(raw) ? raw : 1)), start, end, duration, fadeIn, fadeOut, speed, pan, bass, treble, offsetMs: Math.max(0, Math.round(Number(item.offsetMs) || 0)) };
    });
    const save = await dialog.showSaveDialog(win, { title: 'Export Razer Cut video', defaultPath: path.join(app.getPath('videos'), 'Razer-Cut-Export.mp4'), filters: [{ name: 'MP4 Video', extensions: ['mp4'] }] });
    if (save.canceled || !save.filePath) return { canceled: true };
    const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'razer-cut-export-'));
    try {
      const overlays = [];
      for (const item of overlayClips) {
        const duration = Math.max(0, Number(item.duration) || 0);
        if (duration <= 0) continue;
        if (item.kind === 'caption') {
          const text = String(item.text || '').trim().slice(0, 180);
          if (!text) continue;
          const escapeXml = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
          const words = text.split(/\s+/);
          const lines = [];
          let line = '';
          for (const word of words) {
            const candidate = line ? line + ' ' + word : word;
            if (candidate.length > 42 && line) { lines.push(line); line = word; } else line = candidate;
          }
          if (line) lines.push(line);
          const shown = lines.slice(0, 3);
          const fontSize = Math.max(24, Math.min(180, Number(item.fontSize) || 54));
          const color = /^#[0-9a-fA-F]{6}$/.test(item.color || '') ? item.color : '#ffffff';
          const backgroundColor = /^#[0-9a-fA-F]{6}$/.test(item.backgroundColor || '') ? item.backgroundColor : '#080b12';
          const backgroundOpacity = Math.max(0, Math.min(1, Number(item.backgroundOpacity ?? 0.48)));
          const fontChoices = { Arial: 'Arial, sans-serif', Impact: 'Impact, sans-serif', Georgia: 'Georgia, serif', 'Trebuchet MS': 'Trebuchet MS, sans-serif', Verdana: 'Verdana, sans-serif' };
          const fontFamily = fontChoices[item.fontFamily] || fontChoices.Arial;
          const align = ['left','center','right'].includes(item.align) ? item.align : 'center';
          const anchor = align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle';
          const x = align === 'left' ? dimensions.width * 0.09 : align === 'right' ? dimensions.width * 0.91 : dimensions.width / 2;
          const positionY = Math.max(8, Math.min(90, Number(item.positionY) || 82)) / 100;
          const outline = Math.max(0, Math.min(12, Number(item.outline) || 0));
          const lineHeight = fontSize * 1.15;
          const baseY = dimensions.height * positionY - ((shown.length - 1) * lineHeight) / 2;
          const textSvg = shown.map((value, index) => '<text x="' + x + '" y="' + (baseY + index * lineHeight) + '" text-anchor="' + anchor + '" font-family="' + fontFamily + '" font-size="' + fontSize + '" font-weight="' + (item.bold === false ? '500' : '700') + '" fill="' + color + '" stroke="#10131b" stroke-width="' + outline + '" paint-order="stroke">' + escapeXml(value) + '</text>').join('');
          const boxWidth = dimensions.width * 0.84;
          const boxHeight = Math.max(fontSize * 1.6, shown.length * lineHeight + fontSize * 0.5);
          const boxX = align === 'left' ? dimensions.width * 0.06 : align === 'right' ? dimensions.width * 0.10 : (dimensions.width - boxWidth) / 2;
          const boxY = baseY - fontSize * 0.95;
          const svg = '<svg width="' + dimensions.width + '" height="' + dimensions.height + '" xmlns="http://www.w3.org/2000/svg"><rect x="' + boxX + '" y="' + boxY + '" width="' + boxWidth + '" height="' + boxHeight + '" rx="' + Math.max(8, fontSize * 0.25) + '" fill="' + backgroundColor + '" fill-opacity="' + backgroundOpacity + '"/>' + textSvg + '</svg>';
          const png = path.join(tempDir, 'caption-' + overlays.length + '.png');
          await require('sharp')(Buffer.from(svg)).png().toFile(png);
          overlays.push({ file: png, kind: 'image', timelineStart: Math.max(0, Number(item.timelineStart) || 0), duration, generated: true });
        } else if (['image', 'video'].includes(item.kind)) {
          const file = mediaFiles.get(item.id);
          if (!file || !fs.existsSync(file)) throw new Error('An overlay source is missing. Re-import it and try again.');
          overlays.push({ file, kind: item.kind, start: Math.max(0, Number(item.start) || 0), duration, timelineStart: Math.max(0, Number(item.timelineStart) || 0) });
        }
      }
      const parts = [];
      let timelineCursor = 0;
      for (let i = 0; i < selected.length; i++) {
        const item = selected[i];
        const gap = Math.max(0, item.timelineStart - timelineCursor);
        if (gap > 0.04) {
          const gapPart = path.join(tempDir, 'gap-' + String(i).padStart(4, '0') + '.mp4');
          const gapArgs = ['-y', '-f', 'lavfi', '-i', 'color=c=black:s=' + dimensions.width + 'x' + dimensions.height + ':r=' + frameRate + ':d=' + gap, '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000', '-shortest', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', gapPart];
          await runExportFfmpeg(gapArgs); parts.push(gapPart); timelineCursor += gap;
        }
        const part = path.join(tempDir, 'part-' + String(i).padStart(4, '0') + '.mp4');
        const args = ['-y'];
        if (item.start > 0) args.push('-ss', String(item.start));
        const hasAudio = await detectAudio(item.file);
        args.push('-i', item.file);
        if (!hasAudio) args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');
        args.push('-t', String(item.duration), '-map', '0:v:0', '-map', hasAudio ? '0:a:0?' : '1:a:0', '-vf', [...(item.speed !== 1 ? ['setpts=PTS/' + item.speed] : []), ...(item.rotation ? ['rotate=' + (item.rotation * Math.PI / 180) + ':ow=rotw(iw):oh=roth(ih):c=black'] : []), ...(item.flipH ? ['hflip'] : []), ...(item.flipV ? ['vflip'] : []), 'eq=brightness=' + item.brightness + ':contrast=' + item.contrast + ':saturation=' + item.saturation, frameFit, ...(item.cropZoom > 1 ? ['scale=' + Math.round(dimensions.width * item.cropZoom) + ':' + Math.round(dimensions.height * item.cropZoom) + ':flags=lanczos', 'crop=' + dimensions.width + ':' + dimensions.height] : []), 'fps=' + frameRate, ...(item.fadeIn > 0 ? ['fade=t=in:st=0:d=' + item.fadeIn] : []), ...(item.fadeOut > 0 ? ['fade=t=out:st=' + Math.max(0, item.duration - item.fadeOut) + ':d=' + item.fadeOut] : []), 'format=yuv420p'].join(','), '-af', (hasAudio ? 'volume=' + item.sourceAudioVolume + (item.speed !== 1 ? ',atempo=' + item.speed : '') + ',' : '') + 'aresample=48000', '-shortest', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-avoid_negative_ts', 'make_zero', part);
        event.sender.send('export:progress', { percent: Math.round(i / selected.length * 65), message: 'Preparing video clip ' + (i + 1) + ' of ' + selected.length });
        await runExportFfmpeg(args); parts.push(part); timelineCursor = Math.max(timelineCursor, item.timelineStart + item.duration);
      }
      const listFile = path.join(tempDir, 'concat.txt');
      await fs.promises.writeFile(listFile, parts.map(file => "file '" + file.replace(/'/g, "'\\''") + "'").join('\n'));
      event.sender.send('export:progress', { percent: 68, message: 'Preparing overlay and caption layers…' });
      const finalArgs = ['-y', '-f', 'concat', '-safe', '0', '-i', listFile];
      for (const item of audio) finalArgs.push('-i', item.file);
      const overlayInputIndexes = [];
      for (const item of overlays) {
        const duration = item.duration;
        if (item.kind === 'image') finalArgs.push('-loop', '1', '-t', String(duration), '-i', item.file);
        else {
          if (item.start > 0) finalArgs.push('-ss', String(item.start));
          finalArgs.push('-t', String(duration), '-i', item.file);
        }
        overlayInputIndexes.push(finalArgs.filter((_, index) => index === 0).length + 0);
      }
      const audioInputStart = 1;
      const overlayInputStart = 1 + audio.length;
      const filters = [];
      let videoLabel = '0:v';
      if (overlays.length) {
        filters.push('[0:v]setpts=PTS-STARTPTS[vbase0]');
        videoLabel = 'vbase0';
        overlays.forEach((item, index) => {
          const inputIndex = overlayInputStart + index;
          const outputLabel = 'vbase' + (index + 1);
          const overlayLabel = 'ov' + index;
          const startAt = item.timelineStart;
          const endAt = startAt + item.duration;
          const scale = Math.max(0.1, Math.min(2, Number(item.scale) || 1));
          const opacity = Math.max(0, Math.min(1, Number(item.opacity ?? 1)));
          const x = Math.max(-50, Math.min(50, Number(item.x) || 0));
          const y = Math.max(-50, Math.min(50, Number(item.y) || 0));
          const baseScale = dimensions.width + ':' + dimensions.height;
          const prep = '[' + inputIndex + ':v]setpts=PTS-STARTPTS+' + startAt + '/TB,scale=' + baseScale + ':force_original_aspect_ratio=decrease,scale=trunc(iw*' + scale + '/2)*2:trunc(ih*' + scale + '/2)*2,format=rgba,colorchannelmixer=aa=' + opacity + '[' + overlayLabel + ']';
          filters.push(prep);
          const overlayX = '(W-w)/2+W*' + (x/100);
          const overlayY = '(H-h)/2+H*' + (y/100);
          filters.push("[" + videoLabel + "][" + overlayLabel + "]overlay=" + overlayX + ":" + overlayY + ":eof_action=pass:enable='between(t," + startAt + "," + endAt + ")'[" + outputLabel + "]");
          videoLabel = outputLabel;
        });
      }
      if (audio.length) {
        filters.push('[0:a]anull[abase]');
        audio.forEach((item, index) => {
          const inputIndex = audioInputStart + index;
          const trim = 'atrim=start=' + item.start + (item.end > item.start ? ':end=' + item.end : '');
          let audioFilter = '[' + inputIndex + ':a]' + trim + ',asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume=' + item.volume; if (item.speed !== 1) audioFilter += ',atempo=' + item.speed; const leftGain = item.pan > 0 ? 1 - item.pan : 1; const rightGain = item.pan < 0 ? 1 + item.pan : 1; if (item.pan !== 0) audioFilter += ',pan=stereo|c0=' + leftGain.toFixed(3) + '*c0|c1=' + rightGain.toFixed(3) + '*c1'; if (item.bass !== 0) audioFilter += ',equalizer=f=100:t=q:w=1:g=' + item.bass; if (item.treble !== 0) audioFilter += ',equalizer=f=5000:t=q:w=1:g=' + item.treble; if (item.fadeIn > 0) audioFilter += ',afade=t=in:st=0:d=' + item.fadeIn; if (item.fadeOut > 0) audioFilter += ',afade=t=out:st=' + Math.max(0, item.duration - item.fadeOut) + ':d=' + item.fadeOut; filters.push(audioFilter + ',adelay=' + item.offsetMs + '|' + item.offsetMs + '[aud' + index + ']');
        });
        filters.push('[abase]' + audio.map((_, index) => '[aud' + index + ']').join('') + 'amix=inputs=' + (audio.length + 1) + ':duration=first:dropout_transition=2[aout]');
      }
      const finalVideoLabel = overlays.length ? '[' + videoLabel + ']' : '0:v:0';
      if (filters.length) finalArgs.push('-filter_complex', filters.join(';'));
      finalArgs.push('-map', finalVideoLabel);
      if (audio.length) finalArgs.push('-map', '[aout]');
      else finalArgs.push('-map', '0:a:0?');
      finalArgs.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', save.filePath);
      event.sender.send('export:progress', { percent: 82, message: 'Rendering final video…' });
      await runExportFfmpeg(finalArgs);
      event.sender.send('export:progress', { percent: 100, message: 'Export complete' });
      return { canceled: false, filePath: save.filePath };
    } catch (error) {
      if (exportCancelRequested) return { canceled: true };
      throw error;
    } finally {
      activeExportChild = null;
      exportCancelRequested = false;
      await fs.promises.rm(tempDir, { recursive: true, force: true });
    }
  });
  const restoreProjectMedia = async project => {
    const restore = async item => {
      const exists = item && item.path && fs.existsSync(item.path);
      if (exists) {
        mediaFiles.set(item.id, item.path);
        if(item.kind==='video')await prepareVideoPreview(item.id,item.path);
      }
      return { ...item, missing: !exists, url: exists ? 'rcmedia://' + item.id + '/source' : '' };
    };
    const videos=await Promise.all((project.videos||[]).map(restore));
    const images=await Promise.all((project.images||[]).map(restore));
    const audioFiles=await Promise.all((project.audioFiles||[]).map(restore));
    const tracks=await Promise.all((project.tracks||[]).map(async track=>({...track,clips:await Promise.all((track.clips||[]).map(restore))})));
    return { ...project, videos, images, audioFiles, tracks };
  };
  ipcMain.handle('captions:import-srt', async () => {
    const result = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'SubRip subtitles', extensions: ['srt'] }] });
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    const content = await fs.promises.readFile(result.filePaths[0], 'utf8');
    if (content.length > 2 * 1024 * 1024) throw new Error('SRT file is larger than 2 MB.');
    return { canceled: false, content, name: path.basename(result.filePaths[0]) };
  });
  ipcMain.handle('captions:export-srt', async (_, content) => {
    if (typeof content !== 'string' || content.length > 2 * 1024 * 1024) throw new Error('Invalid SRT subtitle content.');
    const result = await dialog.showSaveDialog(win, { defaultPath: 'Razer-Cut-Captions.srt', filters: [{ name: 'SubRip subtitles', extensions: ['srt'] }] });
    if (result.canceled || !result.filePath) return { canceled: true };
    await fs.promises.writeFile(result.filePath, content, 'utf8');
    return { canceled: false, filePath: result.filePath };
  });
  ipcMain.handle('project:autosave', async (_, payload) => {
    validateProjectData(payload);
    const recoveryPath = path.join(app.getPath('userData'), 'recovery.rcut');
    await fs.promises.writeFile(recoveryPath, JSON.stringify({ ...payload, savedAt: new Date().toISOString() }), 'utf8');
    return true;
  });
  ipcMain.handle('project:recover', async () => {
    const recoveryPath = path.join(app.getPath('userData'), 'recovery.rcut');
    try {
      const raw = JSON.parse(await fs.promises.readFile(recoveryPath, 'utf8'));
      try { validateProjectData(raw); } catch { return { available: false }; }
      return { available: true, project: await restoreProjectMedia(raw), savedAt: raw.savedAt || null };
    } catch { return { available: false }; }
  });
  const recentProjectsPath=path.join(app.getPath('userData'),'recent-projects.json');
  async function getRecentProjects(){
    try{
      const entries=JSON.parse(await fs.promises.readFile(recentProjectsPath,'utf8'));
      if(!Array.isArray(entries))return [];
      const existing=[];
      for(const entry of entries){
        if(typeof entry?.path==='string'&&fs.existsSync(entry.path))existing.push(entry);
      }
      return existing.slice(0,24);
    }catch{return [];}
  }
  async function rememberRecentProject(filePath){
    const entries=await getRecentProjects();
    const next=[{name:path.basename(filePath),path:filePath,savedAt:Date.now()},...entries.filter(entry=>entry.path!==filePath)].slice(0,24);
    await fs.promises.mkdir(path.dirname(recentProjectsPath),{recursive:true});
    await fs.promises.writeFile(recentProjectsPath,JSON.stringify(next,null,2),'utf8');
    return next;
  }
  ipcMain.handle('project:recent-list',()=>getRecentProjects());
  ipcMain.handle('project:save', async (_, payload, currentPath) => {
    validateProjectData(payload);
    let filePath = currentPath;
    if (!filePath) {
      const result = await dialog.showSaveDialog(win, { title: 'Save Razer Cut project', defaultPath: path.join(app.getPath('videos'), 'Untitled-Project.rcut'), filters: [{ name: 'Razer Cut Project', extensions: ['rcut'] }] });
      if (result.canceled || !result.filePath) return { canceled: true };
      filePath = result.filePath;
    }
    await fs.promises.writeFile(filePath, JSON.stringify({ ...payload, savedAt: new Date().toISOString() }, null, 2), 'utf8');
    const recentProjects=await rememberRecentProject(filePath);
    return { canceled: false, filePath, name: path.basename(filePath), recentProjects };
  });
  const loadProjectFile = async filePath => {
    const resolved = path.resolve(filePath);
    const stat = await fs.promises.stat(resolved);
    if (!stat.isFile() || stat.size > MAX_PROJECT_BYTES) throw new Error('Project file is missing, invalid, or larger than 250 MB.');
    const raw = JSON.parse(await fs.promises.readFile(resolved, 'utf8'));
    validateProjectData(raw);
    const project = await restoreProjectMedia(raw);
    const recentProjects=await rememberRecentProject(resolved);
    return { canceled: false, filePath: resolved, name: path.basename(resolved), project, recentProjects };
  };
  ipcMain.handle('project:open', async () => {
    const result = await dialog.showOpenDialog(win, { title: 'Open Razer Cut project', properties: ['openFile'], filters: [{ name: 'Razer Cut Project', extensions: ['rcut', 'json'] }] });
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    return loadProjectFile(result.filePaths[0]);
  });
  ipcMain.handle('project:open-recent', async (_, filePath) => {
    if (typeof filePath !== 'string' || !filePath.trim() || filePath.length > 4096) throw new Error('Invalid recent project path.');
    return loadProjectFile(filePath);
  });
  ipcMain.handle('ai:run', async (_, request) => {
    const target = new URL('https://razer-cut-ai.baxterg61.workers.dev');
    if (!request || typeof request !== 'object' || !Array.isArray(request.referenceMediaIds) || !Array.isArray(request.media)) throw new Error('Invalid AI edit request.');
    const ids = [...new Set(request.referenceMediaIds)].slice(0, 4);
    const mediaMap = new Map(request.media.filter(item => ['video', 'image'].includes(item.kind)).map(item => [item.id, item]));
    const selected = new Set(ids);
    const visualMedia = request.media.filter(item => ['video', 'image'].includes(item.kind));
    const timelineMediaIds = new Set((request.timeline || []).flatMap(track => (track.clips || []).map(clip => clip.mediaId)).filter(Boolean));
    const mediaToInspect = request.task === 'rough_cut'
      ? [...visualMedia.filter(item => selected.has(item.id)), ...visualMedia.filter(item => timelineMediaIds.has(item.id) && !selected.has(item.id)), ...visualMedia.filter(item => !selected.has(item.id) && !timelineMediaIds.has(item.id))].slice(0, 12)
      : [...visualMedia.filter(item => selected.has(item.id)), ...visualMedia.filter(item => timelineMediaIds.has(item.id) && !selected.has(item.id))].slice(0, 8);
    for (const id of ids) {
      const item = mediaMap.get(id);
      if (item && !mediaToInspect.some(entry => entry.id === id) && mediaToInspect.length < 12) mediaToInspect.push(item);
    }
    const form = new FormData();
    const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'razer-cut-ai-'));
    const frameBuffers = [];
    const visualSamples = [];
    const audioReferences = [];
    try {
      for (const item of mediaToInspect) {
        if (frameBuffers.length >= 72) break;
        const file = mediaFiles.get(item.id);
        if (!file || !fs.existsSync(file)) continue;
        const stat = await fs.promises.stat(file);
        if (stat.size > 500 * 1024 * 1024) continue;
        const ext = path.extname(file).toLowerCase();
        const imageExts = ['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif'];
        if (item.kind === 'image' || imageExts.includes(ext)) {
          const sharp = require('sharp');
          const base = await sharp(file, { animated: false }).rotate().resize({ width: 320, height: 320, fit: 'contain', background: '#111722', withoutEnlargement: true }).toBuffer();
          const label = Buffer.from(`<svg width="320" height="320"><rect x="0" y="286" width="320" height="34" fill="#071015" fill-opacity=".88"/><text x="12" y="309" font-family="Arial,sans-serif" font-size="14" font-weight="700" fill="#e8f4f7">${String(item.name || 'IMAGE').slice(0, 32).replace(/[&<>"]/g, '')}</text></svg>`);
          const tile = await sharp(base).composite([{ input: label }]).jpeg({ quality: 78 }).toBuffer();
          frameBuffers.push(tile);
          visualSamples.push({ mediaId: item.id, name: String(item.name || '').slice(0, 120), timestamp: null, sampleIndex: 0, sampleCount: 1 });
        } else {
          const duration = Math.max(1, Math.min(7200, Number(item.duration) || 30));
          const sampleCount = selected.has(item.id) ? 18 : timelineMediaIds.has(item.id) ? 10 : 6;
          const timestamps = Array.from({ length: sampleCount }, (_, index) => duration * (index + 1) / (sampleCount + 1));
          for (let frame = 0; frame < timestamps.length && frameBuffers.length < 72; frame++) {
            const output = path.join(tempDir, 'preview-' + frameBuffers.length + '.jpg');
            try {
              await runFfmpeg(['-hide_banner', '-loglevel', 'error', '-ss', String(timestamps[frame]), '-i', file, '-frames:v', '1', '-vf', 'scale=960:-2', '-q:v', '6', '-y', output]);
            } catch { continue; }
            if (!fs.existsSync(output)) continue;
            const sharp = require('sharp');
            const stamp = Number(timestamps[frame].toFixed(2));
            const label = Buffer.from(`<svg width="320" height="320"><rect x="0" y="286" width="320" height="34" fill="#071015" fill-opacity=".88"/><text x="12" y="309" font-family="Arial,sans-serif" font-size="14" font-weight="700" fill="#e8f4f7">${String(item.name || 'VIDEO').slice(0, 28).replace(/[&<>"]/g, '')} · ${stamp.toFixed(1)}s</text></svg>`);
            const tile = await sharp(output).resize({ width: 320, height: 320, fit: 'contain', background: '#111722', withoutEnlargement: true }).composite([{ input: label }]).jpeg({ quality: 78 }).toBuffer();
            frameBuffers.push(tile);
            visualSamples.push({ mediaId: item.id, name: String(item.name || '').slice(0, 120), timestamp: stamp, sampleIndex: frame, sampleCount: timestamps.length });
          }
        }
      }
      if (request.task === 'rough_cut' || request.allowCaptions === true) {
        let audioBytesTotal = 0;
        for (const item of mediaToInspect.filter(entry => entry.kind === 'video').slice(0, 4)) {
          const source = mediaFiles.get(item.id);
          if (!source || !fs.existsSync(source) || audioBytesTotal >= 9 * 1024 * 1024) continue;
          const output = path.join(tempDir, 'audio-' + audioReferences.length + '.mp3');
          const audioDuration = Math.min(600, Math.max(1, Number(item.duration) || 600));
          try {
            await runFfmpeg(['-hide_banner', '-loglevel', 'error', '-t', String(audioDuration), '-i', source, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k', '-f', 'mp3', '-y', output]);
            if (!fs.existsSync(output)) continue;
            const stat = await fs.promises.stat(output);
            if (!stat.size || stat.size > 4 * 1024 * 1024 || audioBytesTotal + stat.size > 9 * 1024 * 1024) continue;
            const bytes = await fs.promises.readFile(output);
            form.append('audioReferences', new Blob([bytes], { type: 'audio/mpeg' }), 'audio-' + item.id + '.mp3');
            audioBytesTotal += stat.size;
            audioReferences.push({ mediaId: item.id, name: String(item.name || '').slice(0, 120), coveredDuration: audioDuration });
          } catch { /* Videos without an audio stream can still be clipped visually. */ }
        }
      }
      if (frameBuffers.length) {
        const rows = Math.ceil(frameBuffers.length / 4);
        const sheet = await require('sharp')({ create: { width: 1280, height: rows * 320, channels: 3, background: '#111722' } })
          .composite(frameBuffers.map((input, index) => ({ input, left: (index % 4) * 320, top: Math.floor(index / 4) * 320 })))
          .jpeg({ quality: 82 }).toBuffer();
        if (sheet.length > 14 * 1024 * 1024) throw new Error('Visual reference contact sheet exceeds the 14 MB upload limit.');
        form.append('referenceFiles', new Blob([sheet], { type: 'image/jpeg' }), 'project-reference-contact-sheet.jpg');
      }
      form.append('request', JSON.stringify({ ...request, referenceMediaIds: ids, visualSamples, audioReferences, analysis: { visualSampleCount: visualSamples.length, audioAvailable: audioReferences.length > 0, audioReferenceCount: audioReferences.length, editorialStyle: String(request.editingStyle || 'general'), sampleCoverage: 'evenly distributed across each source video; each contact-sheet tile is labeled with its source name and timestamp' } }));
      let response;
      try {
        response = await fetch(target, { method: 'POST', body: form, signal: AbortSignal.timeout(120000), redirect: 'error' });
      } catch (error) {
        throw new Error('Could not reach the AI service: ' + (error?.message || 'network error'));
      }
      if (!response.ok) {
        let detail = '';
        try { detail = (await response.json()).error || ''; } catch {}
        throw new Error(detail || ('AI service returned HTTP ' + response.status + '.'));
      }
      let result;
      try { result = await response.json(); } catch { throw new Error('AI service returned an unreadable response.'); }
      if (!result || !Array.isArray(result.operations)) throw new Error('AI service response must include an operations array.');
      return result;
    } finally {
      await fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  });
  ipcMain.handle('ai:download-asset', async (_, asset) => {
    if (!asset || typeof asset.downloadUrl !== 'string') throw new Error('AI asset has no download URL.');
    let target;
    try { target = new URL(asset.downloadUrl); } catch { throw new Error('AI asset URL is invalid.'); }
    if (target.protocol !== 'https:' || target.username || target.password) throw new Error('AI assets must be delivered over HTTPS.');
    const kind = asset.kind === 'video' ? 'video' : 'image';
    const ext = path.extname(target.pathname).toLowerCase();
    const allowed = kind === 'video' ? ['.mp4', '.mov', '.webm'] : ['.png', '.jpg', '.jpeg', '.webp'];
    if (!allowed.includes(ext)) throw new Error('AI asset format is not supported.');
    const response = await fetchAssetWithRetry(target);
    const data = Buffer.from(await response.arrayBuffer());
    if (!data.length || data.length > 60 * 1024 * 1024) throw new Error('AI asset must be smaller than 60 MB.');
    const folder = path.join(app.getPath('videos'), 'Razer Cut', 'AI Assets');
    await fs.promises.mkdir(folder, { recursive: true });
    const safeName = String(asset.name || ('AI-asset' + ext)).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 100);
    const filePath = path.join(folder, safeName.toLowerCase().endsWith(ext) ? safeName : safeName + ext);
    await fs.promises.writeFile(filePath, data);
    const id = require('node:crypto').randomUUID();
    mediaFiles.set(id, filePath);
    return { id, name: path.basename(filePath), path: filePath, url: 'rcmedia://' + id + '/source', kind, size: data.length, duration: Number(asset.duration) || (kind === 'image' ? 5 : 0), aiGenerated: true, license: String(asset.license || 'License details not supplied by AI service'), attribution: String(asset.attribution || 'Creator not listed'), licenseUrl: String(asset.licenseUrl || ''), sourceUrl: String(asset.sourceUrl || '') };
  });
  ipcMain.handle('app:version',()=>app.getVersion());
  ipcMain.handle('app:open-youtube-studio',()=>shell.openExternal('https://studio.youtube.com/'));
  ipcMain.handle('app:report-bug', async (_, diagnostics = {}) => {
    const { createBugReportBody } = require('./bug-report.cjs');
    const body = createBugReportBody(diagnostics, {
      appVersion: app.getVersion(),
      platform: process.platform,
      architecture: process.arch
    });
    const url = 'https://github.com/baxterggaming/Razer-Cut/issues/new?title=' + encodeURIComponent('Razer Cut bug report') + '&body=' + encodeURIComponent(body) + '&labels=bug';
    await shell.openExternal(url);
    return true;
  });
  ipcMain.handle('app:show-exported-file', async (_, filePath) => {
    if (typeof filePath !== 'string' || !filePath.trim() || filePath.length > 4096) throw new Error('Invalid export file path.');
    const resolved = path.resolve(filePath);
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) throw new Error('The exported video could not be found.');
    shell.showItemInFolder(resolved);
    return true;
  });
  ipcMain.handle('app:get-update-state',()=>updateState.get());
  ipcMain.handle('app:check-updates',async()=>{
    if(!app.isPackaged)return {status:'dev'};
    sendUpdateStatus({status:'checking'});
    try{return await autoUpdater.checkForUpdates();}
    catch(error){sendUpdateStatus({status:'error',message:error?.message||'Update check failed'});throw error;}
  });
  ipcMain.handle('app:download-update',async()=>{
    if(!app.isPackaged)throw new Error('Updates are only available in an installed build.');
    if(updateState.get().status!=='available')throw new Error('There is no available update to download.');
    sendUpdateStatus({status:'downloading',percent:0});
    return autoUpdater.downloadUpdate();
  });
  ipcMain.handle('app:quit-and-install',()=>{sendUpdateStatus({status:'installing'});autoUpdater.quitAndInstall();return true;});
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.on('checking-for-update', () => sendUpdateStatus({status:'checking'}));
  autoUpdater.on('update-available', info => sendUpdateStatus({status:'available',version:info?.version||null}));
  autoUpdater.on('update-not-available', () => sendUpdateStatus({status:'not-available'}));
  autoUpdater.on('download-progress', progress => sendUpdateStatus({status:'download-progress',percent:Math.round(progress.percent||0)}));
  autoUpdater.on('update-downloaded', info => sendUpdateStatus({status:'downloaded',version:info?.version||null}));
  autoUpdater.on('error', error => sendUpdateStatus({status:'error',message:error?.message||'Unknown error'}));
  createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});
});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
autoUpdater.on('update-downloaded',()=>{});
