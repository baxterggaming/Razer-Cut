import React, { useEffect, useState } from 'react';
import { clipDuration, findVideoAtTime, formatSRT, hasTimelineOverlap, parseSRT, sequenceDuration, snapTimelineTime, sortClips, timelineEnd, timelineStart } from '../core/timeline.mjs';
import { applyAIPlan } from '../core/ai.mjs';
import { Aperture, AudioLines, Bot, Check, ChevronDown, Clapperboard, Clock3, Command, Download, Film, FolderOpen, Gauge, Image as ImageIcon, Layers3, MonitorPlay, MoreHorizontal, MousePointer2, Play, Plus, Scissors, Settings2, Sparkles, Save, Undo2, Redo2, Upload, WandSparkles, X } from 'lucide-react';

const workspaces = ['Media','Cut / Edit','Fusion / VFX','Color','Fairlight / Audio','Deliver / Export'];
const initialTracks = [{name:'V1  •  Video',color:'#37b6e8',clips:[]},{name:'V2  •  Overlay',color:'#9b79e8',clips:[]},{name:'A1  •  Audio',color:'#53c98b',clips:[]},{name:'SUB  •  Captions',color:'#e6b85c',clips:[]}];

export default function App() {
  const [mode,setMode]=useState('Hand Edit'), [showStart,setShowStart]=useState(true), [workspace,setWorkspace]=useState('Cut / Edit');
  const [tab,setTab]=useState('Videos'), [videos,setVideos]=useState([]), [images,setImages]=useState([]), [audioFiles,setAudioFiles]=useState([]);
  const [tracks,setTracks]=useState(initialTracks), [history,setHistory]=useState([]), [future,setFuture]=useState([]), [assistant,setAssistant]=useState(false), [prompt,setPrompt]=useState('');
  const [potato,setPotato]=useState(false), [update,setUpdate]=useState('Up to date');
  const [recoveryChecked,setRecoveryChecked]=useState(false);
  const [exportResolution,setExportResolution]=useState('1080p'),[exportQuality,setExportQuality]=useState('balanced'),[exportFrameRate,setExportFrameRate]=useState('30'),[exportAspectRatio,setExportAspectRatio]=useState('16:9');
  const [aiEndpoint,setAiEndpoint]=useState(()=>localStorage.getItem('razerCut.aiEndpoint')||'');
  const [aiAccessToken,setAiAccessToken]=useState('');
  const [aiTokenLoaded,setAiTokenLoaded]=useState(false);
  const [aiReferenceUrl,setAiReferenceUrl]=useState(''),[selectedAIRefs,setSelectedAIRefs]=useState([]),[aiBusy,setAiBusy]=useState(false);
  const [aiMessages,setAiMessages]=useState([{role:'assistant',text:'I can build a rough cut from your footage and a style reference, or make direct edits from your instructions. Connect your AI service to get started.'}]);
  const [aiPassSnapshot,setAiPassSnapshot]=useState(null),[lastAIRequest,setLastAIRequest]=useState(null);
  const [captionEditor,setCaptionEditor]=useState(false),[captionText,setCaptionText]=useState(''),[editingCaptionId,setEditingCaptionId]=useState(null);
  const [selectedClip,setSelectedClip]=useState(null), [playing,setPlaying]=useState(false), [playhead,setPlayhead]=useState(0);
  const previewRef=React.useRef(null);
  const media=tab==='Videos'?videos:tab==='Images'?images:audioFiles;
  const [timelineZoom,setTimelineZoom]=useState(1);
  const timelineScale=Math.max(60,sequenceDuration(tracks))/timelineZoom;
  const activeCaption=tracks[3]?.clips?.find(c=>playhead>=timelineStart(c)&&playhead<timelineEnd(c));
  const activeOverlay=tracks[1]?.clips?.find(c=>playhead>=timelineStart(c)&&playhead<timelineEnd(c)&&['image','video'].includes(c.kind));
  const overlayVideoRef=React.useRef(null);
  const [version,setVersion]=useState('0.4.0'),[exporting,setExporting]=useState(false),[exportProgress,setExportProgress]=useState(0),[projectPath,setProjectPath]=useState(null),[projectName,setProjectName]=useState('Untitled Project');
  useEffect(()=>{window.razerCut?.getVersion?.().then(setVersion).catch(()=>{});},[]);
  useEffect(()=>{let active=true;window.razerCut?.recoverProject?.().then(result=>{if(!active||!result?.available||!result.project)return;const p=result.project;setVideos(p.videos||[]);setImages(p.images||[]);setAudioFiles(p.audioFiles||[]);setTracks(p.tracks||initialTracks);setProjectName('Recovered Project');setShowStart(false);setUpdate('Recovered unsaved work from '+(result.savedAt?new Date(result.savedAt).toLocaleString():'the last session'));}).catch(()=>{}).finally(()=>{if(active)setRecoveryChecked(true);});return()=>{active=false;};},[]);
  useEffect(()=>{if(!recoveryChecked)return;const timer=setTimeout(()=>{window.razerCut?.autosaveProject?.({format:'RazerCutProject',version:1,videos,images,audioFiles,tracks}).catch(()=>{});},1500);return()=>clearTimeout(timer);},[recoveryChecked,videos,images,audioFiles,tracks]);
  async function importSRT(){
    try{const result=await window.razerCut?.importSRT?.();if(!result||result.canceled)return;const imported=parseSRT(result.content);if(!imported.length){setUpdate('No valid subtitle cues found in that SRT file');return;}applyTracks(tracks.map((track,index)=>index===3?{...track,clips:[...track.clips,...imported].sort((a,b)=>timelineStart(a)-timelineStart(b))}:track));setUpdate('Imported '+imported.length+' captions from '+result.name);}catch(error){setUpdate('SRT import failed: '+(error?.message||'Unknown error'));}
  }
  async function exportSRT(){
    const captions=tracks[3]?.clips||[];if(!captions.length){setUpdate('Add or import captions before exporting SRT');return;}
    try{const result=await window.razerCut?.exportSRT?.(formatSRT(captions));if(result&&!result.canceled)setUpdate('SRT captions saved: '+result.filePath);}catch(error){setUpdate('SRT export failed: '+(error?.message||'Unknown error'));}
  }
  function saveCaption(){
    const text=captionText.trim();
    if(!text){setUpdate('Enter caption text first');return;}
    if(editingCaptionId){applyTracks(tracks.map((track,i)=>i===3?{...track,clips:track.clips.map(c=>c.clipId===editingCaptionId?{...c,text,name:text}:c)}:track));setUpdate('Caption updated');}
    else{const clip={id:crypto.randomUUID(),clipId:crypto.randomUUID(),kind:'caption',name:text,text,timelineStart:playhead,at:playhead,start:0,end:3,duration:3};applyTracks(tracks.map((track,i)=>i===3?{...track,clips:[...track.clips,clip].sort((a,b)=>timelineStart(a)-timelineStart(b))}:track));setUpdate('Caption added to timeline');}
    setCaptionEditor(false);setEditingCaptionId(null);setCaptionText('');
  }
  function startSequencePlayback(){
    const videos=sortClips(tracks[0]?.clips||[]).filter(c=>c.kind==='video');
    const current=findVideoAtTime(tracks,playhead);
    const next=current||videos.find(c=>timelineStart(c)>=playhead)||videos[0];
    if(!next){setUpdate('Add video clips to the timeline to play the sequence');return;}
    setSelectedClip(next);setPlayhead(Math.max(playhead,timelineStart(next)));setPlaying(true);
  }
  useEffect(()=>{
    if(!playing||selectedClip?.kind!=='video')return;
    const video=previewRef.current;
    if(!video)return;
    const sourceStart=Number(selectedClip.start)||0;
    const offset=Math.max(0,playhead-timelineStart(selectedClip));
    try{video.currentTime=sourceStart+offset;}catch{}
    video.play().catch(()=>setPlaying(false));
  },[selectedClip?.clipId,playing]);
  useEffect(()=>{
    const overlay=overlayVideoRef.current;
    if(!overlay||activeOverlay?.kind!=='video')return;
    const offset=Math.max(0,playhead-timelineStart(activeOverlay));
    const target=(Number(activeOverlay.start)||0)+offset;
    if(Math.abs(overlay.currentTime-target)>0.25){try{overlay.currentTime=target;}catch{}}
    if(playing)overlay.play().catch(()=>{});else overlay.pause();
  },[activeOverlay?.clipId,playhead,playing]);
  async function inspectMedia(item){
    if(item.kind==='image')return {...item,duration:5};
    const element=document.createElement(item.kind==='audio'?'audio':'video');
    element.preload='metadata';element.src=item.url;
    return new Promise(resolve=>{
      const finish=()=>{const duration=Number.isFinite(element.duration)?element.duration:0;resolve({...item,duration,width:element.videoWidth||0,height:element.videoHeight||0});element.removeAttribute('src');element.load();};
      element.onloadedmetadata=finish;element.onerror=()=>resolve({...item,duration:0});
    });
  }
  async function importMedia(kind){const files=await window.razerCut?.pickMedia?.(kind);if(!files?.length)return;const enriched=await Promise.all(files.map(inspectMedia));if(kind==='video')setVideos(v=>[...v,...enriched]);else if(kind==='audio')setAudioFiles(v=>[...v,...enriched]);else setImages(v=>[...v,...enriched]);}
  function applyTracks(next){setHistory(h=>[...h.slice(-49),tracks]);setFuture([]);setTracks(next);}
  function undo(){if(!history.length)return;const previous=history[history.length-1];setFuture([...future,tracks].slice(-50));setTracks(previous);setHistory(history.slice(0,-1));const selected=previous.flatMap(t=>t.clips).find(c=>c.clipId===selectedClip?.clipId);setSelectedClip(selected||null);setUpdate('Undo');}
  function redo(){if(!future.length)return;const next=future[future.length-1];setHistory([...history,tracks].slice(-50));setTracks(next);setFuture(future.slice(0,-1));const selected=next.flatMap(t=>t.clips).find(c=>c.clipId===selectedClip?.clipId);setSelectedClip(selected||null);setUpdate('Redo');}
  function addToTimeline(item,requestedStart=null,laneOverride=null){const lane=Number.isInteger(laneOverride)?laneOverride:(item.kind==='audio'?2:item.kind==='image'?1:0);const duration=Number(item.duration)||(item.kind==='image'?5:0);const position=requestedStart===null?Math.max(0,...tracks[lane].clips.map(timelineEnd)):Math.max(0,requestedStart);const clip={...item,clipId:crypto.randomUUID(),timelineStart:position,at:position,start:0,end:duration,duration,volume:1};applyTracks(tracks.map((track,i)=>i===lane?{...track,clips:[...track.clips,clip].sort((a,b)=>timelineStart(a)-timelineStart(b))}:track));setSelectedClip(clip);setPlaying(false);setPlayhead(position);}
  function handleTimelineDrop(event,targetTrack){
    event.preventDefault();
    const raw=event.dataTransfer.getData('text/plain');
    if(!raw)return;
    let payload;
    try{payload=JSON.parse(raw);}catch{return;}
    const rect=event.currentTarget.getBoundingClientRect();
    const fraction=Math.max(0,Math.min(1,(event.clientX-rect.left)/Math.max(1,rect.width)));
    const dropTime=fraction*timelineScale;
    if(payload.type==='media'){
      const kind=payload.item?.kind;
      const valid=targetTrack===0&&kind==='video'||targetTrack===1&&(kind==='image'||kind==='video')||targetTrack===2&&kind==='audio';
      if(!valid){setUpdate('Drop video on V1, images or B-roll video on V2, and audio on A1');return;}
      const snappedTime=snapTimelineTime(dropTime,tracks[targetTrack].clips);
      const duration=Number(payload.item.duration)||(kind==='image'?5:0);
      if(targetTrack===0&&hasTimelineOverlap(snappedTime,duration,tracks[0].clips)){setUpdate('That drop would overlap another V1 video clip. Move it to an empty space or use V2 for an overlay.');return;}
      addToTimeline(payload.item,snappedTime,targetTrack);
      return;
    }
    if(payload.type!=='clip')return;
    const fromTrack=Number(payload.fromTrack),clipId=payload.clipId;
    if(!Number.isInteger(fromTrack)||fromTrack<0||fromTrack>=tracks.length||!clipId)return;
    const found=tracks[fromTrack].clips.find(c=>c.clipId===clipId);
    if(!found)return;
    const moving={...found};
    const valid=targetTrack===0&&moving.kind==='video'||targetTrack===1&&(moving.kind==='image'||moving.kind==='video')||targetTrack===2&&moving.kind==='audio';
    if(!valid){setUpdate('This media type cannot be placed on that track');return;}
    const next=tracks.map(t=>({...t,clips:[...t.clips]}));
    next[fromTrack].clips=next[fromTrack].clips.filter(c=>c.clipId!==clipId);
    const snappedTime=snapTimelineTime(dropTime,next[targetTrack].clips,0.25,clipId);
    if(targetTrack===0&&hasTimelineOverlap(snappedTime,clipDuration(moving),next[0].clips,clipId)){setUpdate('That move would overlap another V1 video clip.');return;}
    moving.timelineStart=snappedTime;moving.at=snappedTime;
    next[targetTrack].clips.push(moving);
    next[targetTrack].clips.sort((a,b)=>(a.timelineStart||0)-(b.timelineStart||0));
    applyTracks(next);
    setSelectedClip(moving);
    setUpdate('Timeline clips reordered');
  }
  function updateSelectedClip(patch){if(!selectedClip)return;const updated={...selectedClip,...patch};if(selectedClip.clipId)applyTracks(tracks.map(track=>({...track,clips:track.clips.map(c=>c.clipId===selectedClip.clipId?updated:c)})));setSelectedClip(updated);}
  function removeSelectedClip(){if(!selectedClip?.clipId)return;applyTracks(tracks.map(track=>({...track,clips:track.clips.filter(c=>c.clipId!==selectedClip.clipId)})));setSelectedClip(null);setPlaying(false);setPlayhead(0);}
  function splitSelectedClip(){const v=previewRef.current;if(!selectedClip?.clipId||!v)return;const cut=v.currentTime;const start=Number(selectedClip.start)||0;const end=Number(selectedClip.end)||v.duration;if(!Number.isFinite(end)||cut<=start+.05||cut>=end-.05){setUpdate('Move the playhead inside the selected clip to split');return;}const leftDuration=cut-start;const rightDuration=end-cut;const left={...selectedClip,clipId:crypto.randomUUID(),end:cut,duration:leftDuration};const right={...selectedClip,clipId:crypto.randomUUID(),start:cut,duration:rightDuration,timelineStart:timelineStart(selectedClip)+leftDuration,at:timelineStart(selectedClip)+leftDuration};applyTracks(tracks.map(track=>({...track,clips:track.clips.flatMap(c=>c.clipId===selectedClip.clipId?[left,right]:[c])})));setSelectedClip(right);setUpdate('Clip split');}
  function trimSelectedClip(edge){const v=previewRef.current;if(!selectedClip?.clipId||!v)return;const t=v.currentTime;const start=Number(selectedClip.start)||0;const end=Number(selectedClip.end)||v.duration;if(edge==='start'&&t<end-.1)updateSelectedClip({start:t,duration:end-t});else if(edge==='end'&&t>start+.1)updateSelectedClip({end:t,duration:t-start});else setUpdate('Trim point must be inside the clip');}
  async function relinkMissingMedia(){
    const missing=[...videos,...images,...audioFiles].filter(item=>item.missing);
    if(!missing.length){setUpdate('No missing media to relink');return;}
    for(const item of missing){
      const result=await window.razerCut?.relinkMedia?.(item.id,item.kind);
      if(!result||result.canceled)return;
      const restored={...item,...result,missing:false};
      const replace=list=>list.map(entry=>entry.id===item.id?restored:entry);
      setVideos(replace);setImages(replace);setAudioFiles(replace);
      setTracks(old=>old.map(track=>({...track,clips:track.clips.map(clip=>clip.id===item.id?{...clip,...restored}:clip)})));
      setSelectedClip(old=>old?.id===item.id?{...old,...restored}:old);
    }
    setUpdate('Missing media relinked');
  }
  async function saveProject(){try{const payload={format:'RazerCutProject',version:1,videos,images,audioFiles,tracks};const result=await window.razerCut?.saveProject?.(payload,projectPath);if(result?.canceled)return;setProjectPath(result.filePath);setProjectName(result.name);setUpdate('Project saved');}catch(error){setUpdate('Save failed: '+(error?.message||'Unknown error'));}}
  async function openProject(){try{const result=await window.razerCut?.openProject?.();if(result?.canceled)return;const p=result.project||{};setVideos(p.videos||[]);setImages(p.images||[]);setAudioFiles(p.audioFiles||[]);setTracks(p.tracks||initialTracks);setHistory([]);setFuture([]);setSelectedClip(null);setProjectPath(result.filePath);setProjectName(result.name);setUpdate('Project opened');}catch(error){setUpdate('Open failed: '+(error?.message||'Invalid project file'));}}
  async function exportTimeline(){const clips=sortClips(tracks[0].clips).map(c=>({id:c.id,start:c.start||0,end:c.end||0,timelineStart:timelineStart(c),color:c.color||{},fadeIn:c.fadeIn??0,fadeOut:c.fadeOut??0}));const audio=tracks[2].clips.map(c=>({id:c.id,volume:c.volume??1,start:c.start||0,end:c.end||0,fadeIn:c.fadeIn??0,fadeOut:c.fadeOut??0,offsetMs:Math.max(0,Math.round(timelineStart(c)*1000))}));const overlays=[...tracks[1].clips.map(c=>({id:c.id,kind:c.kind,start:c.start||0,duration:clipDuration(c),timelineStart:timelineStart(c),scale:c.scale??1,opacity:c.opacity??1,x:c.x??0,y:c.y??0})),...tracks[3].clips.map(c=>({kind:'caption',text:c.text||c.name,duration:clipDuration(c),timelineStart:timelineStart(c)}))];if(!clips.length){setUpdate('Add video clips before exporting');return;}setExporting(true);setExportProgress(0);setUpdate('Preparing MP4 export…');try{const result=await window.razerCut?.exportMp4?.(clips,audio,overlays,{resolution:exportResolution,quality:exportQuality,frameRate:exportFrameRate,aspectRatio:exportAspectRatio});if(result?.canceled)setUpdate('Export cancelled');else setUpdate('Export saved: '+result.filePath);}catch(error){setUpdate('Export failed: '+(error?.message||'Unknown error'));}finally{setExporting(false);}}
  async function runAIEdit(overridePrompt=null, replay=false){
    const saved=replay?lastAIRequest:null;
    const text=String(overridePrompt??saved?.prompt??prompt).trim();
    const referenceUrl=saved?.referenceUrl??aiReferenceUrl;
    const referenceMediaIds=saved?.referenceMediaIds??selectedAIRefs;
    const task=saved?.task??(mode==='AI Edit'?'rough_cut':'assistant_command');
    if(!aiEndpoint.trim()){setUpdate('Connect an AI service URL before running AI Edit');setAiMessages(m=>[...m,{role:'assistant',text:'AI service is not connected yet. Add your secure HTTPS AI endpoint above. Razer Cut will not pretend to run AI when no service is connected.'}]);return;}
    if(!text&&!referenceUrl.trim()){setUpdate('Describe the edit or add a reference link');return;}
    if(referenceUrl.trim()){
      let ref;try{ref=new URL(referenceUrl.trim());}catch{setUpdate('Enter a valid YouTube, TikTok, or Instagram reference URL');return;}
      if(!['youtube.com','www.youtube.com','youtu.be','tiktok.com','www.tiktok.com','instagram.com','www.instagram.com'].includes(ref.hostname)){setUpdate('Reference links must be from YouTube, TikTok, or Instagram');return;}
    }
    if(referenceMediaIds.length>4){setUpdate('Choose no more than four reference files');return;}
    const allMedia=[...videos,...images,...audioFiles];
    const request={task,prompt:text,referenceUrl:referenceUrl.trim()||null,referenceMediaIds,media:allMedia.map(item=>({id:item.id,name:item.name,kind:item.kind,duration:item.duration||0,width:item.width||0,height:item.height||0})),timeline:tracks.map((track,index)=>({track:index,name:track.name,clips:track.clips.map(clip=>({clipId:clip.clipId,name:clip.name,kind:clip.kind,timelineStart:timelineStart(clip),duration:clipDuration(clip),start:clip.start||0,end:clip.end||0,color:clip.color||{}}))}))};
    if(!replay)setLastAIRequest({prompt:text,referenceUrl:aiReferenceUrl,referenceMediaIds:selectedAIRefs,task:request.task});
    setAiBusy(true);setAiMessages(m=>[...m,{role:'user',text:text||'Create an edit from my reference.'}]);setUpdate('AI is analyzing your project…');
    try{
      const result=await window.razerCut?.runAI?.(aiEndpoint.trim(),aiAccessToken,request);
      if(!result||!Array.isArray(result.operations))throw new Error('The AI service did not return an edit plan.');
      let mediaForPlan=allMedia;
      const added=[];
      const assetIdMap=new Map();
      for(const asset of (Array.isArray(result.assets)?result.assets:[])){
        const downloaded=await window.razerCut.downloadAIAsset(asset);
        const item=await inspectMedia(downloaded);
        if(item.kind==='video'&&!(item.duration>0))throw new Error('Could not read the duration of a downloaded B-roll video.');
        if(asset.assetId)assetIdMap.set(asset.assetId,item.id);
        added.push(item);
        if(item.kind==='video')setVideos(old=>[...old,item]);else setImages(old=>[...old,item]);
      }
      mediaForPlan=[...allMedia,...added];
      const operations=result.operations.map(op=>op.mediaId&&assetIdMap.has(op.mediaId)?{...op,mediaId:assetIdMap.get(op.mediaId)}:op);
      for(const asset of added){
        const original=(result.assets||[]).find(a=>assetIdMap.get(a.assetId)===asset.id);
        if(Number.isFinite(Number(original?.timelineStart)))operations.push({type:'add_clip',mediaId:asset.id,track:original.track==='video'?'video':'overlay',timelineStart:Number(original.timelineStart),sourceStart:0,sourceEnd:Number(asset.duration)||Number(original.duration)||5});
      }
      const snapshot={tracks,videos,images,audioFiles};
      const next=applyAIPlan(tracks,mediaForPlan,{operations});
      setAiPassSnapshot(snapshot);
      applyTracks(next);
      setSelectedClip(null);
      setPrompt('');
      const summary=result.message||('AI applied '+operations.length+' timeline changes.');
      const broll=Array.isArray(result.brollSuggestions)&&result.brollSuggestions.length?' B-roll ideas: '+result.brollSuggestions.slice(0,5).join('; '):'';
      setAiMessages(m=>[...m,{role:'assistant',text:summary+broll+(added.length?' Added '+added.length+' reference assets to your Media Pool.':'')}]);
      setUpdate('AI edit applied — review the timeline');
    }catch(error){
      const message=error?.message||'AI edit failed';
      setAiMessages(m=>[...m,{role:'assistant',text:'I could not apply that edit: '+message}]);
      setUpdate('AI edit failed: '+message);
    }finally{setAiBusy(false);}
  }
  function undoAIPass(){
    if(!aiPassSnapshot)return;
    setTracks(aiPassSnapshot.tracks);setVideos(aiPassSnapshot.videos);setImages(aiPassSnapshot.images);setAudioFiles(aiPassSnapshot.audioFiles);
    setSelectedClip(null);setAiPassSnapshot(null);setUpdate('Last AI pass undone');
  }
  function redoAIEdit(){if(!lastAIRequest){setUpdate('There is no AI edit to redo');return;}runAIEdit(lastAIRequest.prompt,true);}
  async function replaceSelectedAsset(){
    if(!selectedClip?.clipId||!['image','video'].includes(selectedClip.kind)){setUpdate('Select an image or video overlay on the timeline first');return;}
    const kind=selectedClip.kind;
    const files=await window.razerCut?.pickMedia?.(kind);
    if(!files?.length)return;
    const replacement=await inspectMedia(files[0]);
    const updated={...replacement,clipId:selectedClip.clipId,timelineStart:timelineStart(selectedClip),at:timelineStart(selectedClip),start:0,end:replacement.duration||5,duration:replacement.duration||5};
    if(kind==='video')setVideos(old=>[...old,replacement]);else setImages(old=>[...old,replacement]);
    applyTracks(tracks.map(track=>({...track,clips:track.clips.map(clip=>clip.clipId===selectedClip.clipId?updated:clip)})));
    setSelectedClip(updated);setUpdate('AI asset replaced with your selected media');
  }
  async function installUpdate(){try{await window.razerCut?.installUpdate?.();}catch(error){setUpdate('Update install failed: '+(error?.message||'Unknown error'));}}
  async function checkUpdates(){setUpdate('Checking…');try{await window.razerCut?.checkForUpdates?.();setUpdate('Update check started');}catch{setUpdate('Could not check');}}
  React.useEffect(()=>{localStorage.setItem('razerCut.aiEndpoint',aiEndpoint);},[aiEndpoint]);
  React.useEffect(()=>{window.razerCut?.getAIAccessToken?.().then(token=>{setAiAccessToken(token||'');setAiTokenLoaded(true);}).catch(()=>setAiTokenLoaded(true));},[]);
  React.useEffect(()=>{if(aiTokenLoaded)window.razerCut?.saveAIAccessToken?.(aiAccessToken).catch(()=>{});},[aiAccessToken,aiTokenLoaded]);
  React.useEffect(()=>window.razerCut?.onUpdateStatus?.(s=>setUpdate(s==='available'?'Update available':s==='downloaded'?'Ready to install':s)),[]);
  React.useEffect(()=>window.razerCut?.onExportProgress?.(p=>{setExportProgress(p.percent||0);setUpdate(p.message||'Exporting…');}),[]);
  React.useEffect(()=>{const onKeyDown=e=>{if(!(e.ctrlKey||e.metaKey))return;const key=e.key.toLowerCase();const target=e.target;if(target?.tagName==='INPUT'||target?.tagName==='TEXTAREA'||target?.isContentEditable)return;if(key==='s'){e.preventDefault();saveProject();return;}if(key!=='z'&&key!=='y')return;e.preventDefault();if(key==='y'||e.shiftKey)redo();else undo();};window.addEventListener('keydown',onKeyDown);return()=>window.removeEventListener('keydown',onKeyDown);},[history,future,tracks,selectedClip,videos,images,audioFiles,projectPath]);
  return <div className="app-shell">
    <header className="titlebar"><div className="brand"><div className="brand-mark"><img src="./logo.png" alt=""/></div><b>RAZER <span>CUT</span></b><small>BUILT BY BLUFPS</small></div><div className="project-name">{projectName} <ChevronDown size={13}/></div><div className="top-actions"><span className="version">v{version}</span>{exporting&&<span className="version">{exportProgress}%</span>}<button className="quiet" onClick={openProject}><FolderOpen size={14}/> Open</button><button className="quiet" onClick={saveProject}><Save size={14}/> Save</button>{update==='Ready to install'?<button className="quiet" onClick={installUpdate}><Download size={14}/> Restart to update</button>:<button className="quiet" onClick={checkUpdates}><Download size={14}/> Check for updates</button>}<button className={potato?'active':''} onClick={()=>setPotato(!potato)}><Gauge size={14}/> Potato mode</button><button className="primary" onClick={()=>{setWorkspace('Deliver / Export');exportTimeline();}} disabled={exporting}><Upload size={14}/> {exporting?'Exporting…':'Export MP4'}</button></div></header>
    <main className={potato?'workspace potato':'workspace'}>
      <aside className="media-panel"><div className="panel-heading"><div><span className="eyebrow">PROJECT</span><h3>Media Pool</h3></div><button className="icon-btn" onClick={()=>importMedia(tab==='Videos'?'video':tab==='Audio'?'audio':'image')}><Plus size={17}/></button></div>
        <div className="tabs"><button className={tab==='Videos'?'selected':''} onClick={()=>setTab('Videos')}><Film size={14}/> Videos <em>{videos.length}</em></button><button className={tab==='Images'?'selected':''} onClick={()=>setTab('Images')}><ImageIcon size={14}/> Images <em>{images.length}</em></button><button className={tab==='Audio'?'selected':''} onClick={()=>setTab('Audio')}><AudioLines size={14}/> Audio <em>{audioFiles.length}</em></button></div>
        <button className="import-button" onClick={()=>importMedia(tab==='Videos'?'video':tab==='Audio'?'audio':'image')}><Upload size={15}/> Import {tab}</button>
        <div className="media-list">{media.length===0?<div className="empty-media"><div className="empty-icon">{tab==='Videos'?<Film/>:tab==='Audio'?<AudioLines/>:<ImageIcon/>}</div><b>No {tab.toLowerCase()} yet</b><p>Import local {tab.toLowerCase()} to start building your project.</p></div>:media.map(item=><div className="media-item" title={item.aiGenerated?[item.attribution,item.licenseUrl,item.sourceUrl].filter(Boolean).join(' · '):item.name} key={item.id} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',JSON.stringify({type:'media',item}))} onClick={()=>setSelectedClip(item)} onDoubleClick={()=>addToTimeline(item)}><div className="media-thumb">{item.kind==='video'?<Film/>:item.kind==='audio'?<AudioLines/>:<ImageIcon/>}</div><div className="media-info"><b>{item.name}</b><small>{item.aiGenerated?'Commons · '+(item.license||'License info'):(item.size/1024/1024).toFixed(1)+' MB · Local file'}</small></div><button className="icon-btn" title="Add to timeline" onClick={()=>addToTimeline(item)}><Plus size={15}/></button></div>)}</div>
        <button className="relink" onClick={relinkMissingMedia} disabled={!videos.some(i=>i.missing)&&!images.some(i=>i.missing)&&!audioFiles.some(i=>i.missing)}><FolderOpen size={14}/> Relink Missing Media</button>
      </aside>
      <section className="center-panel"><div className="viewer-toolbar"><div><span className="eyebrow">SOURCE / PROGRAM</span><b>Preview Monitor</b></div><div className="viewer-controls"><span>Preview: Full</span><span>00:00:00:00</span><button className="icon-btn"><MoreHorizontal size={18}/></button></div></div>
        <div className="preview"><div className="preview-grid"></div>{selectedClip?.kind==='video'?<video key={selectedClip.clipId||selectedClip.id} ref={previewRef} className="preview-video" style={{filter:"brightness("+(1+(selectedClip.color?.brightness||0))+") contrast("+(selectedClip.color?.contrast??1)+") saturate("+(selectedClip.color?.saturation??1)+")"}} src={selectedClip.url} controls playsInline onLoadedMetadata={e=>{const v=e.currentTarget;if(selectedClip.start)v.currentTime=selectedClip.start;if(!selectedClip.end)updateSelectedClip({end:v.duration});}} onTimeUpdate={e=>{const v=e.currentTarget;const sourceStart=Number(selectedClip.start)||0;const sequenceTime=timelineStart(selectedClip)+Math.max(0,v.currentTime-sourceStart);setPlayhead(sequenceTime);const clipEnd=timelineEnd(selectedClip);if(clipEnd>timelineStart(selectedClip)&&sequenceTime>=clipEnd-.04){const next=sortClips(tracks[0]?.clips||[]).find(c=>c.kind==='video'&&timelineStart(c)>=clipEnd-.001);if(next){setSelectedClip(next);setPlayhead(timelineStart(next));setPlaying(true);}else setPlaying(false);}}} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>{const clipEnd=timelineEnd(selectedClip);const next=sortClips(tracks[0]?.clips||[]).find(c=>c.kind==='video'&&timelineStart(c)>=clipEnd-.001);if(playing&&next){setSelectedClip(next);setPlayhead(timelineStart(next));setPlaying(true);}else setPlaying(false);}}/>:selectedClip?.kind==='image'?<img className="preview-image" src={selectedClip.url} alt={selectedClip.name}/>:selectedClip?.kind==='audio'?<div className="preview-content"><div className="preview-logo"><AudioLines size={35}/></div><h2>AUDIO CLIP<br/><span>SELECTED</span></h2><p>{selectedClip.name}</p><audio className="audio-preview" src={selectedClip.url} controls onLoadedMetadata={e=>{if(!selectedClip.end)updateSelectedClip({end:e.currentTarget.duration});}}/></div>:<div className="preview-content"><div className="preview-logo"><img src="./logo.png" alt="Razer Cut"/></div><h2>YOUR NEXT CUT<br/><span>STARTS HERE.</span></h2><p>Import footage, arrange your timeline, refine the image and audio, then export your video. AI Edit is coming soon.</p><button className="primary" onClick={()=>setShowStart(true)}><Plus size={15}/> New Project</button></div>}{selectedClip?.kind==='video'&&activeOverlay?.kind==='image'&&<img className="preview-overlay" style={{left:'calc(50% + '+(Number(activeOverlay.x)||0)+'%)',top:'calc(50% + '+(Number(activeOverlay.y)||0)+'%)',width:((Number(activeOverlay.scale)||1)*100)+'%',height:((Number(activeOverlay.scale)||1)*100)+'%',transform:'translate(-50%,-50%)',opacity:Math.max(0,Math.min(1,Number(activeOverlay.opacity??1)))}} src={activeOverlay.url} alt={activeOverlay.name}/>}
         {selectedClip?.kind==='video'&&activeOverlay?.kind==='video'&&<video ref={overlayVideoRef} className="preview-overlay" style={{left:'calc(50% + '+(Number(activeOverlay.x)||0)+'%)',top:'calc(50% + '+(Number(activeOverlay.y)||0)+'%)',width:((Number(activeOverlay.scale)||1)*100)+'%',height:((Number(activeOverlay.scale)||1)*100)+'%',transform:'translate(-50%,-50%)',opacity:Math.max(0,Math.min(1,Number(activeOverlay.opacity??1)))}} src={activeOverlay.url} muted playsInline />}
         {activeCaption&&selectedClip?.kind==='video'&&<div className="caption-overlay">{activeCaption.text}</div>}<span className="preview-time">{selectedClip?.kind==='video'?'VIDEO PREVIEW':selectedClip?.kind==='audio'?'AUDIO PREVIEW':'00:00:00:00'}</span><span className="preview-quality">FULL PREVIEW</span></div>
        {workspace==='Fusion / VFX'&&<div className="color-panel transform-panel"><div><b>Overlay Transform</b><small>{['image','video'].includes(selectedClip?.kind)?selectedClip.name:'Select an image or video on V2'}</small></div><label>Scale <input type="range" min="0.1" max="2" step="0.01" value={selectedClip?.scale??1} disabled={!['image','video'].includes(selectedClip?.kind)||!tracks[1]?.clips?.some(c=>c.clipId===selectedClip?.clipId)} onChange={e=>updateSelectedClip({scale:Number(e.target.value)})}/><span>{Number(selectedClip?.scale??1).toFixed(2)}×</span></label><label>Opacity <input type="range" min="0" max="1" step="0.01" value={selectedClip?.opacity??1} disabled={!['image','video'].includes(selectedClip?.kind)||!tracks[1]?.clips?.some(c=>c.clipId===selectedClip?.clipId)} onChange={e=>updateSelectedClip({opacity:Number(e.target.value)})}/><span>{Math.round(Number(selectedClip?.opacity??1)*100)}%</span></label><label>Horizontal <input type="range" min="-50" max="50" step="1" value={selectedClip?.x??0} disabled={!['image','video'].includes(selectedClip?.kind)||!tracks[1]?.clips?.some(c=>c.clipId===selectedClip?.clipId)} onChange={e=>updateSelectedClip({x:Number(e.target.value)})}/><span>{Number(selectedClip?.x??0)}%</span></label><label>Vertical <input type="range" min="-50" max="50" step="1" value={selectedClip?.y??0} disabled={!['image','video'].includes(selectedClip?.kind)||!tracks[1]?.clips?.some(c=>c.clipId===selectedClip?.clipId)} onChange={e=>updateSelectedClip({y:Number(e.target.value)})}/><span>{Number(selectedClip?.y??0)}%</span></label><button onClick={()=>updateSelectedClip({scale:1,opacity:1,x:0,y:0})} disabled={!['image','video'].includes(selectedClip?.kind)||!tracks[1]?.clips?.some(c=>c.clipId===selectedClip?.clipId)}>Reset</button></div>}
        {workspace==='Deliver / Export'&&<div className="color-panel export-panel"><div><b>Export Settings</b><small>MP4 · H.264 video · AAC audio</small></div><label>Resolution <select value={exportResolution} onChange={e=>setExportResolution(e.target.value)}><option value="720p">720p HD</option><option value="1080p">1080p Full HD</option></select></label><label>Aspect ratio <select value={exportAspectRatio} onChange={e=>setExportAspectRatio(e.target.value)}><option value="16:9">16:9 · Widescreen</option><option value="9:16">9:16 · Vertical</option><option value="1:1">1:1 · Square</option></select></label><label>Frame rate <select value={exportFrameRate} onChange={e=>setExportFrameRate(e.target.value)}><option value="24">24 FPS · cinematic</option><option value="30">30 FPS · standard</option><option value="60">60 FPS · smooth</option></select></label><label>Quality <select value={exportQuality} onChange={e=>setExportQuality(e.target.value)}><option value="draft">Draft · smaller file</option><option value="balanced">Balanced</option><option value="high">High quality · larger file</option></select></label><button onClick={exportTimeline} disabled={exporting||!tracks[0]?.clips?.length}>{exporting?'Exporting…':'Export MP4'}</button>{exporting&&<button onClick={()=>window.razerCut?.cancelExport?.()}>Cancel Export</button>}</div>}
        {workspace==='Cut / Edit'&&selectedClip?.kind==='video'&&<div className="color-panel transform-panel"><div><b>Clip Transitions</b><small>{selectedClip.name}</small></div><label>Fade in <input type="range" min="0" max="3" step="0.05" value={selectedClip.fadeIn??0} onChange={e=>updateSelectedClip({fadeIn:Number(e.target.value)})}/><span>{Number(selectedClip.fadeIn??0).toFixed(2)}s</span></label><label>Fade out <input type="range" min="0" max="3" step="0.05" value={selectedClip.fadeOut??0} onChange={e=>updateSelectedClip({fadeOut:Number(e.target.value)})}/><span>{Number(selectedClip.fadeOut??0).toFixed(2)}s</span></label><button onClick={()=>updateSelectedClip({fadeIn:0,fadeOut:0})}>Reset</button></div>}{workspace==='Fairlight / Audio'&&<div className="color-panel transform-panel"><div><b>Audio Clip Controls</b><small>{selectedClip?.kind==='audio'?selectedClip.name:'Select an audio clip on A1'}</small></div><label>Volume <input type="range" min="0" max="2" step="0.01" value={selectedClip?.volume??1} disabled={selectedClip?.kind!=='audio'} onChange={e=>updateSelectedClip({volume:Number(e.target.value)})}/><span>{Math.round(Number(selectedClip?.volume??1)*100)}%</span></label><label>Fade in <input type="range" min="0" max="5" step="0.05" value={selectedClip?.fadeIn??0} disabled={selectedClip?.kind!=='audio'} onChange={e=>updateSelectedClip({fadeIn:Number(e.target.value)})}/><span>{Number(selectedClip?.fadeIn??0).toFixed(2)}s</span></label><label>Fade out <input type="range" min="0" max="5" step="0.05" value={selectedClip?.fadeOut??0} disabled={selectedClip?.kind!=='audio'} onChange={e=>updateSelectedClip({fadeOut:Number(e.target.value)})}/><span>{Number(selectedClip?.fadeOut??0).toFixed(2)}s</span></label><button onClick={()=>updateSelectedClip({volume:1,fadeIn:0,fadeOut:0})} disabled={selectedClip?.kind!=='audio'}>Reset</button></div>}
        {workspace==='Color'&&<div className="color-panel"><div><b>Clip Color</b><small>{selectedClip?.kind==='video'?selectedClip.name:'Select a video clip on the timeline'}</small></div><label>Brightness <input type="range" min="-0.5" max="0.5" step="0.01" value={selectedClip?.color?.brightness??0} disabled={selectedClip?.kind!=='video'} onChange={e=>updateSelectedClip({color:{...(selectedClip.color||{}),brightness:Number(e.target.value)}})}/><span>{Number(selectedClip?.color?.brightness??0).toFixed(2)}</span></label><label>Contrast <input type="range" min="0.5" max="2" step="0.01" value={selectedClip?.color?.contrast??1} disabled={selectedClip?.kind!=='video'} onChange={e=>updateSelectedClip({color:{...(selectedClip.color||{}),contrast:Number(e.target.value)}})}/><span>{Number(selectedClip?.color?.contrast??1).toFixed(2)}</span></label><label>Saturation <input type="range" min="0" max="2" step="0.01" value={selectedClip?.color?.saturation??1} disabled={selectedClip?.kind!=='video'} onChange={e=>updateSelectedClip({color:{...(selectedClip.color||{}),saturation:Number(e.target.value)}})}/><span>{Number(selectedClip?.color?.saturation??1).toFixed(2)}</span></label><button onClick={()=>updateSelectedClip({color:{brightness:0,contrast:1,saturation:1}})} disabled={selectedClip?.kind!=='video'}>Reset</button></div>}
        <div className="transport">{selectedClip?.kind==='audio'&&selectedClip?.clipId&&<label className="volume-control">Volume <input type="range" min="0" max="2" step="0.05" value={selectedClip.volume??1} onChange={e=>updateSelectedClip({volume:Number(e.target.value)})}/></label>}<button title="Undo (Ctrl+Z)" onClick={undo} disabled={!history.length}><Undo2 size={16}/></button><button title="Play / pause selected video" onClick={()=>{if(playing){previewRef.current?.pause();setPlaying(false);}else startSequencePlayback();}} disabled={!tracks[0]?.clips?.some(c=>c.kind==='video')}>{playing?<span>Ⅱ</span>:<Play size={18} fill="currentColor"/>}</button><button title="Redo (Ctrl+Y)" onClick={redo} disabled={!future.length}><Redo2 size={16}/></button><span>{selectedClip?.name||'00:00:00:00'}</span><span className="spacer"/><button><Settings2 size={16}/></button></div>
        <div className="timeline"><div className="timeline-top"><div className="timeline-title"><span className="eyebrow">TIMELINE</span><b>Sequence 01</b></div><div className="timeline-actions"><button onClick={splitSelectedClip} disabled={!selectedClip?.clipId||selectedClip?.kind!=='video'}><Scissors size={14}/> Split at playhead</button><button onClick={()=>trimSelectedClip('start')} disabled={!selectedClip?.clipId||selectedClip?.kind!=='video'}>Trim start</button><button onClick={()=>trimSelectedClip('end')} disabled={!selectedClip?.clipId||selectedClip?.kind!=='video'}>Trim end</button><button onClick={()=>{setEditingCaptionId(null);setCaptionText('');setCaptionEditor(true);}}>Add Caption</button><button onClick={importSRT}>Import SRT</button><button onClick={exportSRT} disabled={!tracks[3]?.clips?.length}>Export SRT</button><button onClick={removeSelectedClip} disabled={!selectedClip?.clipId}><X size={13}/> Remove</button><label className="timeline-zoom">Zoom <input type="range" min="0.25" max="1" step="0.05" value={timelineZoom} onChange={e=>setTimelineZoom(Number(e.target.value))}/><span>{Math.round(timelineZoom*100)}%</span></label></div></div><div className="ruler">{Array.from({length:6},(_,i)=><span key={i}>{Math.floor(timelineScale*i/5)}s</span>)}</div>{tracks.map((track,i)=><div className="track" key={track.name}><div className="track-label"><i style={{background:track.color}}/>{track.name}</div><div className="track-content" onDragOver={e=>e.preventDefault()} onDrop={e=>handleTimelineDrop(e,i)}>{track.clips.map((clip,j)=><button draggable onDragStart={e=>e.dataTransfer.setData('text/plain',JSON.stringify({type:'clip',clipId:clip.clipId,fromTrack:i}))} className={'clip '+(selectedClip?.clipId===clip.clipId?'clip-selected':'')} key={clip.clipId||clip.id+j} onClick={()=>{if(clip.kind==='caption'){setEditingCaptionId(clip.clipId);setCaptionText(clip.text||clip.name);setCaptionEditor(true);}else{setSelectedClip(clip);setPlaying(false);setPlayhead(timelineStart(clip));}}} style={{left:((timelineStart(clip)/timelineScale)*100)+'%',width:Math.max(2,(clipDuration(clip)/timelineScale)*100)+'%',background:track.color+'33',borderColor:track.color}}><span>{clip.name}</span></button>)}{track.clips.length===0&&<span className="track-placeholder">{i===0?'Drop video clips here':i===3?'Captions appear here':'Drop media here'}</span>}</div></div>)}</div>
        <nav className="workspace-nav">{workspaces.map((w,i)=><button className={workspace===w?'current':''} onClick={()=>setWorkspace(w)} key={w}>{[<Layers3/>,<Scissors/>,<WandSparkles/>,<Aperture/>,<AudioLines/>,<Download/>][i]}<span>{w}</span></button>)}</nav>
      </section>
      {false&&assistant&&<aside className="assistant-panel"><div className="assistant-head"><div className="assistant-title"><div className="ai-mark"><Sparkles size={16}/></div><div><b>Razer Cut AI</b><small>AI EDIT · CREATIVE ASSISTANT</small></div></div><button className="icon-btn" onClick={()=>setAssistant(false)}><X size={16}/></button></div><div className="assistant-body"><div className="ai-welcome"><div className="ai-orb"><Bot size={25}/></div><h3>Your creative co-pilot.</h3><p>Hosted free-tier AI: Cloudflare processes the AI request online, so the AI model itself does not run on your computer or use its CPU/GPU. Local reference previews may briefly use CPU. Daily free usage is limited; no paid fallback is enabled.</p></div><label className="ai-field-label">AI SERVICE HTTPS ENDPOINT</label><input className="ai-input" type="url" value={aiEndpoint} onChange={e=>setAiEndpoint(e.target.value)} placeholder="https://razer-cut-ai.your-account.workers.dev"/><small className="ai-note">Free Cloudflare Workers AI powers this service. No OpenAI API key or paid AI subscription is used. The app uses a separate encrypted access token.</small><label className="ai-field-label">PRIVATE RAZER CUT ACCESS TOKEN</label><input className="ai-input" type="password" autoComplete="off" value={aiAccessToken} onChange={e=>setAiAccessToken(e.target.value)} placeholder="Provided by the service administrator"/><small className="ai-note">This is the private app token configured by the adult who deploys the Worker. It is encrypted on this device.</small><label className="ai-field-label">STYLE REFERENCE LINK</label><input className="ai-input" value={aiReferenceUrl} onChange={e=>setAiReferenceUrl(e.target.value)} placeholder="YouTube / TikTok / Instagram URL"/><label className="ai-field-label">REFERENCE MEDIA FROM MEDIA POOL</label><select className="ai-input ai-multiselect" multiple value={selectedAIRefs} onChange={e=>setSelectedAIRefs(Array.from(e.target.selectedOptions).map(o=>o.value))}>{[...videos,...images].map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><small className="ai-note">AI Edit sends one contact sheet containing up to 16 sampled frames/images to your configured service. The reference URL is context only; import local media for visual analysis.</small><div className="ai-chat-history">{aiMessages.slice(-6).map((message,i)=><div className={message.role==='user'?'ai-message user':'ai-message'} key={i}>{message.text}</div>)}</div></div><div className="assistant-compose"><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder={mode==='AI Edit'?'Describe your edit, pacing, transitions, captions and style…':'Tell the AI what to change on your timeline…'}/><div className="compose-bottom"><span className="ai-note">{aiBusy?'Analyzing project…':'One still frame and project data are sent to Cloudflare AI. Free daily limits apply.'}</span><button className="send" onClick={()=>runAIEdit()} disabled={aiBusy}><Sparkles size={15}/>{aiBusy?'Working…':mode==='AI Edit'?'AI Edit':'Send'}</button></div></div></aside>}
    </main>
    
    {captionEditor&&<div className="modal-backdrop"><div className="caption-modal"><button className="modal-close" onClick={()=>{setCaptionEditor(false);setEditingCaptionId(null);}}><X size={18}/></button><span className="eyebrow">CAPTION TRACK</span><h2>{editingCaptionId?'Edit caption':'Add caption'}</h2><textarea value={captionText} onChange={e=>setCaptionText(e.target.value)} placeholder="Type your caption…" autoFocus/><div className="caption-modal-actions"><button onClick={()=>{setCaptionEditor(false);setEditingCaptionId(null);}}>Cancel</button><button className="primary" onClick={saveCaption}>Save caption</button></div></div></div>}{showStart&&<div className="modal-backdrop"><div className="start-modal"><button className="modal-close" onClick={()=>setShowStart(false)}><X size={18}/></button><div className="modal-brand"><img className="modal-logo" src="./logo.png" alt="Razer Cut"/></div><small className="eyebrow">BUILT BY BLUFPS</small><h1>Make something<br/><span>worth watching.</span></h1><p>Start with your footage and build your edit manually. AI Edit is coming soon.</p><div className="mode-options"><button className="mode-card" disabled><div className="mode-icon"><Sparkles/></div><b>AI Edit · Coming Soon</b><span>AI-powered rough cuts, style matching and editing assistance are being researched and built separately.</span></button><button className={mode==='Hand Edit'?'mode-card chosen':'mode-card'} onClick={()=>setMode('Hand Edit')}><div className="mode-icon"><Scissors/></div><b>Hand Edit</b><span>Build your cut manually with a full creative workspace.</span>{mode==='Hand Edit'&&<Check className="mode-check" size={17}/>}</button></div><button className="start-import" onClick={async()=>{await importMedia('video');setShowStart(false);}}><FolderOpen size={16}/> Select local media</button><button className="continue" onClick={()=>setShowStart(false)}>Create project <span>→</span></button><div className="modal-foot">Your original media stays on your computer. AI features are temporarily paused while the core editor is completed.</div></div></div>}
    <footer className="statusbar"><span><i/> All changes saved locally</span><span>Razer Cut <b>·</b> Built by BluFPS</span><span>{update}</span></footer>
  </div>;
}