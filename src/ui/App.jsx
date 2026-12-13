import React, { useEffect, useState } from 'react';
import WorkspacePages from './WorkspacePages.jsx';
import { clipDuration, findVideoAtTime, formatSRT, hasTimelineOverlap, parseSRT, sequenceDuration, snapTimelineTime, sortClips, timelineEnd, timelineStart, splitClipAtTime, trimClipAtTime, rippleDeleteClip } from '../core/timeline.mjs';
import { applyAIPlan } from '../core/ai.mjs';
import { getAIEditOptions } from '../core/ai-request.mjs';
import { Aperture, AudioLines, Bug, Bot, Check, ChevronDown, Clapperboard, Clock3, Command, Download, Film, FolderOpen, Gauge, Image as ImageIcon, Layers3, MonitorPlay, MoreHorizontal, MousePointer2, Play, Plus, Scissors, Settings2, Sparkles, Save, Undo2, Redo2, Upload, WandSparkles, X } from 'lucide-react';

const workspaces = ['Media','Cut','Edit','Fusion','Color','Fairlight','Deliver','Shorts'];
function formatTimecode(seconds,frameRate=30){
  const fps=Math.max(1,Math.round(Number(frameRate)||30));
  const totalFrames=Math.max(0,Math.floor((Number(seconds)||0)*fps));
  const frames=totalFrames%fps;
  const totalSeconds=Math.floor(totalFrames/fps);
  const hours=Math.floor(totalSeconds/3600);
  const minutes=Math.floor((totalSeconds%3600)/60);
  const secs=totalSeconds%60;
  return [hours,minutes,secs,frames].map(value=>String(value).padStart(2,'0')).join(':');
}
const initialTracks = [{name:'V1  •  Video',color:'#37b6e8',clips:[]},{name:'V2  •  Overlay',color:'#9b79e8',clips:[]},{name:'A1  •  Audio',color:'#53c98b',clips:[]},{name:'SUB  •  Captions',color:'#e6b85c',clips:[]}];
function UpdateDialogs({state,onDownload,onInstall,onDismiss}) { return <>
{state.status==='available'&&<div className="modal-backdrop update-backdrop" role="dialog" aria-modal="true" aria-labelledby="update-title"><div className="update-modal"><span className="eyebrow">RAZER CUT UPDATE</span><h2 id="update-title">Update available</h2><p>Razer Cut {state.version?'v'+state.version:'has a new version'} is ready. Would you like to download and install it now?</p><div className="update-actions"><button className="quiet" onClick={onDismiss}>Not now</button><button className="primary" onClick={onDownload}><Download size={15}/> Update now</button></div></div></div>}
{(state.status==='downloading'||state.status==='download-progress')&&<div className="update-toast" role="status"><b>Downloading Razer Cut update</b><span>{state.percent||0}%</span><div className="update-progress"><i style={{width:(state.percent||0)+'%'}}/></div></div>}
{state.status==='downloaded'&&<div className="modal-backdrop update-backdrop" role="dialog" aria-modal="true" aria-labelledby="update-ready-title"><div className="update-modal"><span className="eyebrow">DOWNLOAD COMPLETE</span><h2 id="update-ready-title">Ready to update</h2><p>The update is downloaded. Razer Cut will restart and install the new version.</p><div className="update-actions"><button className="primary" onClick={onInstall}><Download size={15}/> Restart and install</button></div></div></div>}
{state.status==='error'&&<div className="update-toast update-error" role="status"><b>Update could not complete</b><span>{state.message||'Check your connection and try again.'}</span><button className="quiet" onClick={onDismiss}>Dismiss</button></div>}
</>; }


export default function App() {
  const [mode,setMode]=useState('Hand Edit'), [showStart,setShowStart]=useState(false), [workspace,setWorkspace]=useState('Edit');
  const [screen,setScreen]=useState('home');
  const [showBugReport,setShowBugReport]=useState(false),[bugDescription,setBugDescription]=useState(''),[bugSteps,setBugSteps]=useState(''),[bugExpected,setBugExpected]=useState(''),[bugActual,setBugActual]=useState('');
  const [showLaunch,setShowLaunch]=useState(true);
  const [recoveredAvailable,setRecoveredAvailable]=useState(false);
  const [recentProjects,setRecentProjects]=useState(()=>{try{return JSON.parse(localStorage.getItem('razerCut.recentProjects')||'[]')}catch{return[]}});
  const [recentSearch,setRecentSearch]=useState(''),[recentSort,setRecentSort]=useState('recent');
  const visibleProjects=recentProjects.filter(p=>(p.name||'').toLowerCase().includes(recentSearch.trim().toLowerCase())).sort((a,b)=>recentSort==='name'?(a.name||'').localeCompare(b.name||''):Number(b.savedAt||0)-Number(a.savedAt||0));
  const [tab,setTab]=useState('Videos'), [videos,setVideos]=useState([]), [images,setImages]=useState([]), [audioFiles,setAudioFiles]=useState([]);
  const [mediaSearch,setMediaSearch]=useState(''),[mediaSort,setMediaSort]=useState('name'),[mediaLayout,setMediaLayout]=useState('list');
  const [tracks,setTracks]=useState(initialTracks), [history,setHistory]=useState([]), [future,setFuture]=useState([]), [assistant,setAssistant]=useState(false), [prompt,setPrompt]=useState('');
  const [potato,setPotato]=useState(false), [update,setUpdate]=useState('Up to date');
  const [updateState,setUpdateState]=useState({status:'idle'});
  const [recoveryChecked,setRecoveryChecked]=useState(false);
  const [exportResolution,setExportResolution]=useState('1080p'),[exportQuality,setExportQuality]=useState('balanced'),[exportFrameRate,setExportFrameRate]=useState('30'),[exportAspectRatio,setExportAspectRatio]=useState('16:9');
  const [aiReferenceUrl,setAiReferenceUrl]=useState(''),[selectedAIRefs,setSelectedAIRefs]=useState([]),[aiBusy,setAiBusy]=useState(false);
  const [aiMessages,setAiMessages]=useState([{role:'assistant',text:"I can build a rough cut from your footage and a style reference, or make direct edits from your instructions. Describe what you want and I'll prepare an edit plan."}]);
  const [aiPassSnapshot,setAiPassSnapshot]=useState(null),[lastAIRequest,setLastAIRequest]=useState(null);
  const [captionEditor,setCaptionEditor]=useState(false),[captionText,setCaptionText]=useState(''),[editingCaptionId,setEditingCaptionId]=useState(null),[captionSize,setCaptionSize]=useState(54),[captionColor,setCaptionColor]=useState('#ffffff'),[captionBackground,setCaptionBackground]=useState('#080b12'),[captionBackgroundOpacity,setCaptionBackgroundOpacity]=useState(0.48),[captionFontFamily,setCaptionFontFamily]=useState('Arial'),[captionBold,setCaptionBold]=useState(true),[captionAlign,setCaptionAlign]=useState('center'),[captionPosition,setCaptionPosition]=useState(82),[captionOutline,setCaptionOutline]=useState(4);
  const [selectedClip,setSelectedClip]=useState(null), [sourceClip,setSourceClip]=useState(null), [playing,setPlaying]=useState(false), [playhead,setPlayhead]=useState(0);
  const previewRef=React.useRef(null);
  const timelineScrubRef=React.useRef(null);
  const media=tab==='Videos'?videos:tab==='Images'?images:audioFiles;
  const visibleMedia=media.filter(item=>item.name.toLowerCase().includes(mediaSearch.trim().toLowerCase())).sort((x,y)=>mediaSort==='name'?x.name.localeCompare(y.name):mediaSort==='duration'?(Number(y.duration)||0)-(Number(x.duration)||0):(Number(y.size)||0)-(Number(x.size)||0));
  const [timelineZoom,setTimelineZoom]=useState(1),[snapToEdges,setSnapToEdges]=useState(true);
  const timelineScale=Math.max(1,sequenceDuration(tracks));
  const activeCaption=tracks[3]?.clips?.find(c=>playhead>=timelineStart(c)&&playhead<timelineEnd(c));
  const activeOverlay=tracks[1]?.clips?.find(c=>playhead>=timelineStart(c)&&playhead<timelineEnd(c)&&['image','video'].includes(c.kind));
  const overlayVideoRef=React.useRef(null);
  const [version,setVersion]=useState('0.11.0'),[exporting,setExporting]=useState(false),[exportProgress,setExportProgress]=useState(0),[exportedFilePath,setExportedFilePath]=useState(''),[projectPath,setProjectPath]=useState(null),[projectName,setProjectName]=useState('Untitled Project');
  useEffect(()=>{const timer=setTimeout(()=>setShowLaunch(false),1450);return()=>clearTimeout(timer);},[]);
  useEffect(()=>{window.razerCut?.getVersion?.().then(setVersion).catch(()=>{});},[]);
  useEffect(()=>{window.razerCut?.getRecentProjects?.().then(list=>{if(Array.isArray(list)){setRecentProjects(list);try{localStorage.setItem('razerCut.recentProjects',JSON.stringify(list));}catch{}}}).catch(()=>{});},[]);
  useEffect(()=>{let active=true;window.razerCut?.recoverProject?.().then(result=>{if(!active||!result?.available||!result.project)return;const p=result.project;const restoredVideos=p.videos||[],restoredImages=p.images||[],restoredAudio=p.audioFiles||[];const restoredMedia=new Map([...restoredVideos,...restoredImages,...restoredAudio].map(item=>[item.id,item]));const restoredTracks=(p.tracks||initialTracks).map(track=>({...track,clips:(track.clips||[]).map(clip=>({...restoredMedia.get(clip.id),...clip,url:clip.url||restoredMedia.get(clip.id)?.url}))}));const firstRestoredVideo=sortClips(restoredTracks[0]?.clips||[]).find(clip=>clip.kind==='video');setVideos(restoredVideos);setImages(restoredImages);setAudioFiles(restoredAudio);setTracks(restoredTracks);setSelectedClip(firstRestoredVideo||null);setPlayhead(firstRestoredVideo?(Number(firstRestoredVideo.timelineStart??firstRestoredVideo.at)||0):0);setPlaying(false);setProjectName('Recovered Project');setShowStart(false);setRecoveredAvailable(true);setUpdate('Recovered unsaved work from '+(result.savedAt?new Date(result.savedAt).toLocaleString():'the last session'));}).catch(()=>{}).finally(()=>{if(active)setRecoveryChecked(true);});return()=>{active=false;};},[]);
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
    if(editingCaptionId){applyTracks(tracks.map((track,i)=>i===3?{...track,clips:track.clips.map(c=>c.clipId===editingCaptionId?{...c,text,name:text,fontSize:captionSize,color:captionColor,backgroundColor:captionBackground,backgroundOpacity:captionBackgroundOpacity,fontFamily:captionFontFamily,bold:captionBold,align:captionAlign,positionY:captionPosition,outline:captionOutline}:c)}:track));setUpdate('Caption updated');}
    else{const clip={id:crypto.randomUUID(),clipId:crypto.randomUUID(),kind:'caption',name:text,text,fontSize:captionSize,color:captionColor,backgroundColor:captionBackground,backgroundOpacity:captionBackgroundOpacity,fontFamily:captionFontFamily,bold:captionBold,align:captionAlign,positionY:captionPosition,outline:captionOutline,timelineStart:playhead,at:playhead,start:0,end:3,duration:3};applyTracks(tracks.map((track,i)=>i===3?{...track,clips:[...track.clips,clip].sort((a,b)=>timelineStart(a)-timelineStart(b))}:track));setUpdate('Caption added to timeline');}
    setCaptionEditor(false);setEditingCaptionId(null);setCaptionText('');
  }
  function startSequencePlayback(){
    const videos=sortClips(tracks[0]?.clips||[]).filter(c=>c.kind==='video');
    const current=findVideoAtTime(tracks,playhead);
    const upcoming=videos.find(c=>timelineStart(c)>=playhead);
    const next=current||upcoming||videos[0];
    if(!next){setUpdate('Add video clips to the timeline to play the sequence');return;}
    const startTime=current?playhead:upcoming?Math.max(playhead,timelineStart(upcoming)):timelineStart(next);
    setSelectedClip(next);setPlayhead(startTime);setPlaying(true);
  }
  useEffect(()=>{
    if(!playing||selectedClip?.kind!=='video')return;
    const video=previewRef.current;
    if(!video)return;
    let started=false;
    const seekAndPlay=()=>{
      if(started||!video.isConnected||video.readyState<2)return;
      started=true;
      const sourceStart=Number(selectedClip.start)||0;
      const offset=Math.max(0,playhead-timelineStart(selectedClip));
      const speed=Math.max(0.5,Math.min(2,Number(selectedClip.speed)||1));
      try{
        video.currentTime=sourceStart+offset*speed;
        video.playbackRate=speed;
        video.volume=Math.max(0,Math.min(1,Number(selectedClip.sourceAudioVolume??1)));
      }catch{}
      video.play().catch(()=>setPlaying(false));
    };
    if(video.readyState>=2)seekAndPlay();
    else {
      video.addEventListener('loadeddata',seekAndPlay);
      video.addEventListener('canplay',seekAndPlay);
    }
    return()=>{
      video.removeEventListener('loadeddata',seekAndPlay);
      video.removeEventListener('canplay',seekAndPlay);
    };
  },[selectedClip?.clipId,playing]);
  useEffect(()=>{
    if(playing||selectedClip?.kind!=='video')return;
    const video=previewRef.current;
    if(!video||video.readyState<1)return;
    const speed=Math.max(0.5,Math.min(2,Number(selectedClip.speed)||1));
    const target=(Number(selectedClip.start)||0)+Math.max(0,playhead-timelineStart(selectedClip))*speed;
    if(Math.abs(video.currentTime-target)>0.04){
      try{video.currentTime=target;}catch{}
    }
  },[playhead,selectedClip?.clipId,playing]);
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
    return new Promise((resolve,reject)=>{
      let settled=false;
      const cleanup=()=>{element.removeAttribute('src');element.load();};
      const finish=()=>{if(settled)return;settled=true;const duration=Number.isFinite(element.duration)?element.duration:0;cleanup();if(!(duration>0)){reject(new Error('Razer Cut could not read this media duration. Try re-importing the file.'));return;}resolve({...item,duration,sourceDuration:duration,width:element.videoWidth||0,height:element.videoHeight||0});};
      const fail=()=>{if(settled)return;settled=true;cleanup();reject(new Error(item.kind==='video'?'The video preview could not be prepared. Try another video file.':'The audio file could not be read.'));};
      element.onloadedmetadata=finish;element.onerror=fail;
      window.setTimeout(()=>{if(!settled)fail();},30000);
    });
  }
  async function importMedia(kind){try{setUpdate(kind==='video'?'Preparing video previews…':'Importing media…');const files=await window.razerCut?.pickMedia?.(kind);if(!files?.length)return;const enriched=await Promise.all(files.map(inspectMedia));if(kind==='video')setVideos(v=>[...v,...enriched]);else if(kind==='audio')setAudioFiles(v=>[...v,...enriched]);else setImages(v=>[...v,...enriched]);setUpdate('Imported '+enriched.length+' '+kind+(enriched.length===1?'':' files'));}catch(error){setUpdate('Import failed: '+(error?.message||'Could not read media'));}}
  function applyTracks(next){setHistory(h=>[...h.slice(-49),tracks]);setFuture([]);setTracks(next);}
  function undo(){if(!history.length)return;const previous=history[history.length-1];setFuture([...future,tracks].slice(-50));setTracks(previous);setHistory(history.slice(0,-1));const selected=previous.flatMap(t=>t.clips).find(c=>c.clipId===selectedClip?.clipId);setSelectedClip(selected||null);setUpdate('Undo');}
  function redo(){if(!future.length)return;const next=future[future.length-1];setHistory([...history,tracks].slice(-50));setTracks(next);setFuture(future.slice(0,-1));const selected=next.flatMap(t=>t.clips).find(c=>c.clipId===selectedClip?.clipId);setSelectedClip(selected||null);setUpdate('Redo');}
  function addAudioTrack(){const number=tracks.filter(t=>(t.name||'').startsWith('A')).length+1;applyTracks([...tracks,{name:'A'+number+'  •  Audio',color:'#53c98b',clips:[]}]);setUpdate('Added audio track A'+number);}
  function addToTimeline(item,requestedStart=null,laneOverride=null){const lane=Number.isInteger(laneOverride)?laneOverride:(item.kind==='audio'?2:item.kind==='image'?1:0);const duration=Number(item.duration)||(item.kind==='image'?5:0);const position=requestedStart===null?Math.max(0,...tracks[lane].clips.map(timelineEnd)):Math.max(0,requestedStart);const clip={...item,clipId:crypto.randomUUID(),timelineStart:position,at:position,start:0,end:duration,duration,volume:1};applyTracks(tracks.map((track,i)=>i===lane?{...track,clips:[...track.clips,clip].sort((a,b)=>timelineStart(a)-timelineStart(b))}:track));setSelectedClip(clip);setPlaying(false);setPlayhead(position);}
  function seekToTime(value){
    const target=Math.max(0,Math.min(timelineScale,Number(value)||0));
    setPlayhead(target);setPlaying(false);
    const clip=findVideoAtTime(tracks,target);
    if(clip){
      setSelectedClip(clip);
      if(previewRef.current&&selectedClip?.clipId===clip.clipId){
        const speed=Math.max(0.5,Math.min(2,Number(clip.speed)||1));
        try{previewRef.current.pause();previewRef.current.currentTime=(Number(clip.start)||0)+Math.max(0,target-timelineStart(clip))*speed;}catch{}
      }
    }else setSelectedClip(null);
  }
  function seekTimeline(event){
    const rect=event.currentTarget.getBoundingClientRect();
    const fraction=Math.max(0,Math.min(1,(event.clientX-rect.left)/Math.max(1,rect.width)));
    seekToTime(fraction*timelineScale);
  }
  function beginTimelineScrub(event){
    if(event.button!==0)return;
    timelineScrubRef.current=event.pointerId;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    seekTimeline(event);
  }
  function moveTimelineScrub(event){
    if(timelineScrubRef.current!==event.pointerId)return;
    seekTimeline(event);
  }
  function endTimelineScrub(event){
    if(timelineScrubRef.current!==event.pointerId)return;
    timelineScrubRef.current=null;
    if(event.currentTarget.hasPointerCapture?.(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
  }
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
      const valid=targetTrack===0&&kind==='video'||targetTrack===1&&(kind==='image'||kind==='video')||(tracks[targetTrack]?.name||'').startsWith('A')&&kind==='audio';
      if(!valid){setUpdate('Drop video on V1, images or B-roll video on V2, and audio on any A track');return;}
      const snappedTime=snapToEdges?snapTimelineTime(dropTime,tracks[targetTrack].clips):dropTime;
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
    const valid=targetTrack===0&&moving.kind==='video'||targetTrack===1&&(moving.kind==='image'||moving.kind==='video')||(tracks[targetTrack]?.name||'').startsWith('A')&&moving.kind==='audio';
    if(!valid){setUpdate('This media type cannot be placed on that track');return;}
    const next=tracks.map(t=>({...t,clips:[...t.clips]}));
    next[fromTrack].clips=next[fromTrack].clips.filter(c=>c.clipId!==clipId);
    const snappedTime=snapToEdges?snapTimelineTime(dropTime,next[targetTrack].clips,0.25,clipId):dropTime;
    if(targetTrack===0&&hasTimelineOverlap(snappedTime,clipDuration(moving),next[0].clips,clipId)){setUpdate('That move would overlap another V1 video clip.');return;}
    moving.timelineStart=snappedTime;moving.at=snappedTime;
    next[targetTrack].clips.push(moving);
    next[targetTrack].clips.sort((a,b)=>(a.timelineStart||0)-(b.timelineStart||0));
    applyTracks(next);
    setSelectedClip(moving);
    setUpdate('Timeline clips reordered');
  }
  function updateSelectedClip(patch){if(!selectedClip)return;const updated={...selectedClip,...patch};if(selectedClip.clipId)applyTracks(tracks.map(track=>({...track,clips:track.clips.map(c=>c.clipId===selectedClip.clipId?updated:c)})));setSelectedClip(updated);}
  function duplicateSelectedClip(){if(!selectedClip?.clipId)return;const trackIndex=tracks.findIndex(track=>track.clips.some(c=>c.clipId===selectedClip.clipId));if(trackIndex<0)return;const copy={...selectedClip,clipId:crypto.randomUUID(),timelineStart:timelineEnd(selectedClip),at:timelineEnd(selectedClip)};applyTracks(tracks.map((track,index)=>index===trackIndex?{...track,clips:[...track.clips,copy].sort((a,b)=>timelineStart(a)-timelineStart(b))}:track));setSelectedClip(copy);setPlayhead(timelineStart(copy));setUpdate('Clip duplicated');}
  function jumpClip(direction){const clips=tracks.flatMap((track,trackIndex)=>(track.clips||[]).filter(c=>['video','audio','image'].includes(c.kind)).map(c=>({...c,trackIndex}))).sort((a,b)=>timelineStart(a)-timelineStart(b));if(!clips.length)return;const current=clips.findIndex(c=>c.clipId===selectedClip?.clipId);const index=current<0?(direction>0?0:clips.length-1):Math.max(0,Math.min(clips.length-1,current+direction));const target=clips[index];setSelectedClip(target);setPlayhead(timelineStart(target));setPlaying(false);}
  function removeSelectedClip(){if(!selectedClip?.clipId)return;applyTracks(tracks.map(track=>({...track,clips:track.clips.filter(c=>c.clipId!==selectedClip.clipId)})));setSelectedClip(null);setPlaying(false);setPlayhead(0);}
  function splitSelectedClip(){if(!selectedClip?.clipId)return;const pieces=splitClipAtTime(selectedClip,playhead);if(!pieces){setUpdate('Move the playhead inside the selected clip to split');return;}applyTracks(tracks.map(track=>({...track,clips:track.clips.flatMap(c=>c.clipId===selectedClip.clipId?pieces:[c])})));setSelectedClip(pieces[1]);setPlayhead(timelineStart(pieces[1]));setUpdate('Clip split at sequence playhead');}
  function trimSelectedClip(edge){if(!selectedClip?.clipId)return;const trimmed=trimClipAtTime(selectedClip,playhead,edge);if(!trimmed){setUpdate('Place the playhead inside the selected clip to trim');return;}updateSelectedClip(trimmed);setUpdate(edge==='start'?'Clip start trimmed to playhead':'Clip end trimmed to playhead');}
  function rippleDeleteSelectedClip(){if(!selectedClip?.clipId)return;const trackIndex=tracks.findIndex(track=>track.clips.some(clip=>clip.clipId===selectedClip.clipId));const result=rippleDeleteClip(tracks,trackIndex,selectedClip.clipId);if(!result)return;applyTracks(result.tracks);setSelectedClip(null);setPlayhead(result.playhead);setPlaying(false);setUpdate('Ripple delete removed the clip and closed the gap across tracks');}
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
  async function createProjectThumbnail(){
    const candidates=[...videos,...images].filter(item=>item?.url&&!item.missing);
    for(const item of candidates){
      try{
        if(item.kind==='image'){
          const image=new Image();image.src=item.url;
          await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;});
          const canvas=document.createElement('canvas');canvas.width=480;canvas.height=270;
          const context=canvas.getContext('2d');const scale=Math.max(480/image.naturalWidth,270/image.naturalHeight);
          const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
          context.drawImage(image,(480-width)/2,(270-height)/2,width,height);
          return canvas.toDataURL('image/jpeg',0.78);
        }
        if(item.kind==='video'){
          const video=document.createElement('video');video.muted=true;video.preload='auto';video.src=item.url;
          await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=reject;});
          const target=Math.min(1,Math.max(0,Number(video.duration)||0));
          if(target>0)await new Promise((resolve,reject)=>{video.onseeked=resolve;video.onerror=reject;video.currentTime=target;});
          const canvas=document.createElement('canvas');canvas.width=480;canvas.height=270;
          const context=canvas.getContext('2d');const scale=Math.max(480/video.videoWidth,270/video.videoHeight);
          const width=video.videoWidth*scale,height=video.videoHeight*scale;
          context.drawImage(video,(480-width)/2,(270-height)/2,width,height);
          video.pause();video.removeAttribute('src');video.load();
          return canvas.toDataURL('image/jpeg',0.78);
        }
      }catch{}
    }
    return '';
  }
  async function saveProject(){try{const payload={format:'RazerCutProject',version:1,videos,images,audioFiles,tracks};const result=await window.razerCut?.saveProject?.(payload,projectPath);if(result?.canceled)return;setProjectPath(result.filePath);setProjectName(result.name);const thumbnail=await createProjectThumbnail();setRecentProjects(old=>{const previous=old.find(p=>p.path===result.filePath);const next=[{name:result.name,path:result.filePath,savedAt:Date.now(),thumbnail:thumbnail||previous?.thumbnail||''},...old.filter(p=>p.path!==result.filePath)].slice(0,24);try{localStorage.setItem('razerCut.recentProjects',JSON.stringify(next));}catch{}return next;});setUpdate('Project saved');}catch(error){setUpdate('Save failed: '+(error?.message||'Unknown error'));}}
  function rememberProject(result){setRecentProjects(old=>{const next=[{name:result.name,path:result.filePath,savedAt:Date.now()},...old.filter(p=>p.path!==result.filePath)].slice(0,12);localStorage.setItem('razerCut.recentProjects',JSON.stringify(next));return next;});}
  function applyOpenedProject(result){const p=result.project||{};const openedVideos=p.videos||[],openedImages=p.images||[],openedAudio=p.audioFiles||[];const openedMedia=new Map([...openedVideos,...openedImages,...openedAudio].map(item=>[item.id,item]));const openedTracks=(p.tracks||initialTracks).map(track=>({...track,clips:(track.clips||[]).map(clip=>({...openedMedia.get(clip.id),...clip,url:clip.url||openedMedia.get(clip.id)?.url}))}));const firstOpenedVideo=sortClips(openedTracks[0]?.clips||[]).find(clip=>clip.kind==='video');setVideos(openedVideos);setImages(openedImages);setAudioFiles(openedAudio);setTracks(openedTracks);setHistory([]);setFuture([]);setSelectedClip(firstOpenedVideo||null);setPlaying(false);setPlayhead(firstOpenedVideo?(Number(firstOpenedVideo.timelineStart??firstOpenedVideo.at)||0):0);setProjectPath(result.filePath);setProjectName(result.name);rememberProject(result);setScreen('workshop');setUpdate('Project opened');}
  async function openProject(){setUpdate('Opening project and preparing video previews…');try{const result=await window.razerCut?.openProject?.();if(!result||result.canceled)return;applyOpenedProject(result);}catch(error){setUpdate('Open failed: '+(error?.message||'Invalid project file'));}}
  async function openRecentProject(filePath){setUpdate('Opening project and preparing video previews…');try{const result=await window.razerCut?.openRecentProject?.(filePath);if(!result||result.canceled)return;applyOpenedProject(result);}catch(error){setUpdate('Could not open recent project: '+(error?.message||'The project may have moved or been deleted.'));setRecentProjects(old=>old.filter(p=>p.path!==filePath));}}
  async function exportTimeline(){const clips=sortClips(tracks[0].clips).map(c=>({id:c.id,start:c.start||0,end:c.end||0,timelineStart:timelineStart(c),color:c.color||{},fadeIn:c.fadeIn??0,fadeOut:c.fadeOut??0,speed:c.speed??1,rotation:c.rotation??0,cropZoom:c.cropZoom??1,flipH:!!c.flipH,flipV:!!c.flipV,sourceAudioVolume:c.sourceAudioVolume??1}));const audio=tracks.filter(t=>(t.name||'').startsWith('A')).flatMap(t=>t.clips.map(c=>({id:c.id,volume:c.volume??1,start:c.start||0,end:c.end||0,fadeIn:c.fadeIn??0,fadeOut:c.fadeOut??0,speed:c.speed??1,pan:c.pan??0,bass:c.bass??0,treble:c.treble??0,muted:!!c.muted,offsetMs:Math.max(0,Math.round(timelineStart(c)*1000))})));const overlays=[...tracks[1].clips.map(c=>({id:c.id,kind:c.kind,start:c.start||0,duration:clipDuration(c),timelineStart:timelineStart(c),scale:c.scale??1,opacity:c.opacity??1,x:c.x??0,y:c.y??0})),...tracks[3].clips.map(c=>({kind:'caption',text:c.text||c.name,duration:clipDuration(c),timelineStart:timelineStart(c),fontSize:c.fontSize??54,color:c.color??'#ffffff',backgroundColor:c.backgroundColor??'#080b12',backgroundOpacity:c.backgroundOpacity??0.48,fontFamily:c.fontFamily??'Arial',bold:c.bold!==false,align:c.align??'center',positionY:c.positionY??82,outline:c.outline??4}))];if(!clips.length){setUpdate('Add video clips before exporting');return;}setExporting(true);setExportProgress(0);setUpdate('Preparing MP4 export…');try{const result=await window.razerCut?.exportMp4?.(clips,audio,overlays,{resolution:exportResolution,quality:exportQuality,frameRate:exportFrameRate,aspectRatio:exportAspectRatio});if(result?.canceled)setUpdate('Export cancelled');else{setExportedFilePath(result.filePath||'');setUpdate('Export saved: '+result.filePath);}}catch(error){setUpdate('Export failed: '+(error?.message||'Unknown error'));}finally{setExporting(false);}}
  async function runAIEdit(overridePrompt=null, replay=false){
    const saved=replay?lastAIRequest:null;
    const text=String(overridePrompt??saved?.prompt??prompt).trim();
    const referenceUrl=saved?.referenceUrl??aiReferenceUrl;
    const referenceMediaIds=saved?.referenceMediaIds??(selectedAIRefs.length?selectedAIRefs:(selectedClip?.id?[selectedClip.id]:[]));
    const hasTimelineVideo=tracks[0]?.clips?.some(clip=>clip.kind==='video');
    const {task,aspectRatio,targetDurationSeconds}=getAIEditOptions({mode,workspace,exportAspectRatio,text,hasTimelineVideo,saved});
    const captionTarget=/\b(captions?|subtitles?|titles?|text overlay|on[- ]screen text|lower thirds?|words on screen)\b/i;
    const overlayTarget=/\b(b-?roll|overlays?|images?|pictures?|video overlays?)\b/i;
    const actionRequest=/\b(add|include|create|insert|put|show|display|write|generate|use)\b/i.test(text);
    const allowCaptions=actionRequest&&captionTarget.test(text)&&!(/\b(no|not|don't|do not|without|remove|delete|avoid)\b.{0,30}?(captions?|subtitles?|titles?|text|lower thirds?)\b/i.test(text));
    const allowOverlays=actionRequest&&overlayTarget.test(text)&&!(/\b(no|not|don't|do not|without|remove|delete|avoid)\b.{0,30}?(b-?roll|overlays?|images?|pictures?|videos?)\b/i.test(text));
    if(!text&&!referenceUrl.trim()){setUpdate('Describe the edit or add a reference link');return;}
    if(referenceUrl.trim()){
      let ref;try{ref=new URL(referenceUrl.trim());}catch{setUpdate('Enter a valid YouTube, TikTok, or Instagram reference URL');return;}
      if(!['youtube.com','www.youtube.com','youtu.be','tiktok.com','www.tiktok.com','instagram.com','www.instagram.com'].includes(ref.hostname)){setUpdate('Reference links must be from YouTube, TikTok, or Instagram');return;}
    }
    if(referenceMediaIds.length>4){setUpdate('Choose no more than four reference files');return;}
    const allMedia=[...videos,...images,...audioFiles];
    const request={task,prompt:text,aspectRatio,targetDurationSeconds,allowCaptions,allowOverlays,referenceUrl:referenceUrl.trim()||null,referenceMediaIds,media:allMedia.map(item=>({id:item.id,name:item.name,kind:item.kind,duration:item.duration||0,width:item.width||0,height:item.height||0})),timeline:tracks.map((track,index)=>({track:index,name:track.name,clips:track.clips.map(clip=>({clipId:clip.clipId,mediaId:clip.id,name:clip.name,kind:clip.kind,timelineStart:timelineStart(clip),duration:clipDuration(clip),start:clip.start||0,end:clip.end||0,speed:clip.speed||1,fadeIn:clip.fadeIn||0,fadeOut:clip.fadeOut||0,volume:clip.volume??1,color:clip.color||{}}))}))};
    if(!replay)setLastAIRequest({prompt:text,referenceUrl:aiReferenceUrl,referenceMediaIds,task:request.task,aspectRatio:request.aspectRatio});
    setAiBusy(true);setAiMessages(m=>[...m,{role:'user',text:text||'Create an edit from my reference.'}]);setUpdate('AI is analyzing your project…');
    try{
      const result=await window.razerCut?.runAI?.(request);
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
      if(!operations.length)throw new Error(result.message||'The AI returned no timeline edits. Try asking it to cut, trim, rearrange, add a title, or apply a fade.');
      const snapshot={tracks,videos,images,audioFiles};
      const baseTracks=task==='rough_cut'?tracks.map(track=>({...track,clips:[]})):tracks;
      const next=applyAIPlan(baseTracks,mediaForPlan,{operations},undefined,{allowCaptions,allowOverlays,allowPrimaryVideo:task==='rough_cut'});
      if(task==='rough_cut'&&aspectRatio==='9:16'){setExportAspectRatio('9:16');setWorkspace('Shorts');}
      setAiPassSnapshot(snapshot);
      applyTracks(next);
      const firstVideo=sortClips(next[0]?.clips||[]).find(clip=>clip.kind==='video');
      setSelectedClip(firstVideo||null);
      setPlayhead(firstVideo?timelineStart(firstVideo):0);
      setPlaying(false);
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
  function reportBug(){setShowBugReport(true);}
  async function submitBugReport(){
    if(!bugDescription.trim()){setUpdate('Describe the problem before continuing');return;}
    const diagnostics={appVersion:version,workspace,clipCount:tracks.reduce((count,track)=>count+(track.clips?.length||0),0),trackCount:tracks.length,mediaCount:videos.length+images.length+audioFiles.length};
    const details={description:bugDescription.trim().slice(0,1800),steps:bugSteps.trim().slice(0,1200),expected:bugExpected.trim().slice(0,800),actual:bugActual.trim().slice(0,800)};
    try{await window.razerCut?.reportBug?.({...diagnostics,...details});setShowBugReport(false);setBugDescription('');setBugSteps('');setBugExpected('');setBugActual('');setUpdate('Bug report draft opened — review it and submit on GitHub');}catch(error){setUpdate('Could not open bug report: '+(error?.message||'Unknown error'));}
  }
  async function installUpdate(){try{await window.razerCut?.installUpdate?.();}catch(error){setUpdate('Update install failed: '+(error?.message||'Unknown error'));}}
  async function downloadUpdate(){try{await window.razerCut?.downloadUpdate?.();}catch(error){setUpdate('Update download failed: '+(error?.message||'Unknown error'));setUpdateState({status:'error',message:error?.message||'Download failed'});}}
  async function checkUpdates(){setUpdate('Checking for updates…');try{await window.razerCut?.checkForUpdates?.();}catch(error){setUpdate('Update check failed: '+(error?.message||'Unknown error'));}}
  React.useEffect(()=>{let active=true;const applyStatus=s=>{if(!s||typeof s!=='object')return;setUpdateState(s);if(s.status==='checking')setUpdate('Checking for updates…');else if(s.status==='not-available')setUpdate('Up to date');else if(s.status==='available')setUpdate('Update available');else if(s.status==='downloading')setUpdate('Downloading update…');else if(s.status==='download-progress')setUpdate('Downloading update: '+(s.percent||0)+'%');else if(s.status==='downloaded')setUpdate('Ready to install');else if(s.status==='error')setUpdate('Update error: '+(s.message||'Unknown error'));};const unsubscribe=window.razerCut?.onUpdateStatus?.(applyStatus);window.razerCut?.getUpdateState?.().then(state=>{if(active)applyStatus(state);}).catch(()=>{});return()=>{active=false;if(typeof unsubscribe==='function')unsubscribe();};},[]);
  React.useEffect(()=>window.razerCut?.onExportProgress?.(p=>{setExportProgress(p.percent||0);setUpdate(p.message||'Exporting…');}),[]);
  React.useEffect(()=>{const onKeyDown=e=>{const target=e.target;if(target?.tagName==='INPUT'||target?.tagName==='TEXTAREA'||target?.isContentEditable)return;const key=e.key.toLowerCase();if(!(e.ctrlKey||e.metaKey)&&key===' '){e.preventDefault();if(playing){previewRef.current?.pause();setPlaying(false);}else startSequencePlayback();return;}if(!(e.ctrlKey||e.metaKey)){if(key==='s'&&!e.shiftKey){e.preventDefault();splitSelectedClip();return;}if(key==='d'&&selectedClip?.clipId){e.preventDefault();duplicateSelectedClip();return;}if(key==='['){e.preventDefault();jumpClip(-1);return;}if(key===']'){e.preventDefault();jumpClip(1);return;}if(key==='delete'||key==='backspace'){if(selectedClip?.clipId){e.preventDefault();removeSelectedClip();}return;}if(key==='r'&&selectedClip?.clipId){e.preventDefault();rippleDeleteSelectedClip();}return;}if(key==='s'){e.preventDefault();saveProject();return;}if(key!=='z'&&key!=='y')return;e.preventDefault();if(key==='y'||e.shiftKey)redo();else undo();};window.addEventListener('keydown',onKeyDown);return()=>window.removeEventListener('keydown',onKeyDown);},[history,future,tracks,selectedClip,videos,images,audioFiles,projectPath,playing,playhead]);

  function createNewProject(){const hasWork=tracks.some(track=>track.clips?.length)||videos.length||images.length||audioFiles.length;if(screen==='workshop'&&hasWork&&!window.confirm('Start a new project? Save your current project first if you want to keep these edits.'))return;setVideos([]);setImages([]);setAudioFiles([]);setTracks(initialTracks);setHistory([]);setFuture([]);setSelectedClip(null);setPlaying(false);setPlayhead(0);setProjectPath(null);setProjectName('Untitled Project');setMode('Hand Edit');setWorkspace('Edit');setScreen('start');}
  function enterWorkshop(){setScreen('workshop');setShowStart(false);}
  if(screen==='home'||screen==='start')return <div className="app-shell home-shell"><header className="titlebar"><div className="brand"><div className="brand-mark"><img src="./logo.png" alt=""/></div><b>RAZER <span>CUT</span></b><small>BUILT BY BLUFPS</small></div><div className="top-actions"><span className="version">v{version}</span><button className="quiet" onClick={openProject}><FolderOpen size={14}/> Open Project</button></div></header><UpdateDialogs state={updateState} onDownload={downloadUpdate} onInstall={installUpdate} onDismiss={()=>setUpdateState({status:"dismissed"})}/><main className="home-page"><div className="home-intro"><span className="eyebrow">YOUR CREATIVE WORKSPACE</span><h1>Welcome to <span>Razer Cut.</span></h1><p>Your projects, edits and exports — all in one place.</p><button className="primary" onClick={createNewProject}><Plus size={17}/> New Project</button></div><section className="project-library">{recoveredAvailable&&<div className="recovery-card"><div><b>Unsaved session recovered</b><small>Your last editing session is ready to continue.</small></div><button className="primary" onClick={()=>{setRecoveredAvailable(false);setScreen('workshop');}}>Resume project</button></div>}<div className="library-heading"><div><span className="eyebrow">LIBRARY</span><h2>Recent Projects</h2></div><button className="quiet" onClick={openProject}>Browse projects</button></div>{recentProjects.length>0&&<div className="project-library-tools"><label className="project-search"><span className="sr-only">Search projects</span><input value={recentSearch} onChange={e=>setRecentSearch(e.target.value)} placeholder="Search projects…"/></label><label className="project-sort">Sort by <select value={recentSort} onChange={e=>setRecentSort(e.target.value)}><option value="recent">Recently edited</option><option value="name">Name</option></select></label></div>}{visibleProjects.length===0?<div className="library-empty"><Film size={30}/><h3>{recentProjects.length?'No matching projects':'No projects yet'}</h3><p>{recentProjects.length?'Try a different project name.':'Create your first project or open an existing .rcut file.'}</p><button className="quiet" onClick={openProject}>Open existing project</button></div>:<div className="project-grid">{visibleProjects.map((p,i)=><button className="project-card" key={p.path||i} onDoubleClick={()=>openRecentProject(p.path)} onClick={()=>{}} title="Double-click to open project"><div className="project-thumb">{p.thumbnail?<img src={p.thumbnail} alt="" loading="lazy"/>:<div className="project-thumb-empty"><Film size={34}/><span>NO PREVIEW</span></div>}<span className="project-thumb-open">OPEN PROJECT</span></div><div className="project-card-info"><b>{p.name}</b><small>Last edited {new Date(p.savedAt||Date.now()).toLocaleDateString()}</small></div></button>)}</div>}</section></main>{screen==='start'&&<div className="modal-backdrop new-project-backdrop" role="dialog" aria-modal="true" aria-labelledby="new-project-title"><div className="start-modal new-project-modal"><button className="modal-close" aria-label="Close new project dialog" onClick={()=>setScreen('home')}><X size={18}/></button><span className="eyebrow">NEW PROJECT</span><h1 id="new-project-title">How do you want <span>to create?</span></h1><p>Choose your editing workflow.</p><div className="mode-options"><button className="mode-card ai-coming-soon" onClick={()=>{setMode('AI Edit');setScreen('workshop');setAssistant(true);}}><div className="mode-icon"><Sparkles/></div><b>AI Edit</b><span>Tell Razer Cut what to change. AI can build and update your timeline.</span></button><button className="mode-card chosen" onClick={enterWorkshop}><div className="mode-icon"><Scissors/></div><b>Manual Edit</b><span>Open the full editing workshop with your Media Pool and timeline.</span><Check className="mode-check" size={17}/></button></div><button className="continue" onClick={enterWorkshop}>Open Manual Workshop →</button></div></div>}{showLaunch&&<div className="launch-overlay" role="status" aria-label="Launching Razer Cut"><div className="launch-content"><div className="launch-logo"><img src="./logo.png" alt=""/></div><div className="launch-wordmark">RAZER <span>CUT</span></div><div className="launch-caption">BUILT BY BLUFPS</div><div className="launch-progress"><i/></div></div></div>}</div>;
  if(screen==='publish')return <div className="app-shell home-shell"><header className="titlebar"><div className="brand"><b>RAZER <span>CUT</span></b></div><div className="top-actions"><button className="quiet" onClick={()=>setScreen('workshop')}>Back to Workshop</button></div></header><UpdateDialogs state={updateState} onDownload={downloadUpdate} onInstall={installUpdate} onDismiss={()=>setUpdateState({status:"dismissed"})}/><main className="publish-page"><span className="eyebrow">FINAL STEP</span><h1>Publish your <span>video.</span></h1><p>Choose your export settings, then render your video.</p><div className="publish-settings"><label>Resolution <select value={exportResolution} onChange={e=>setExportResolution(e.target.value)}><option value="720p">720p HD</option><option value="1080p">1080p Full HD</option></select></label><label>Aspect ratio <select value={exportAspectRatio} onChange={e=>setExportAspectRatio(e.target.value)}><option value="16:9">16:9 Widescreen</option><option value="9:16">9:16 Vertical · YouTube Shorts</option><option value="1:1">1:1 Square</option></select></label><label>Frame rate <select value={exportFrameRate} onChange={e=>setExportFrameRate(e.target.value)}><option value="24">24 FPS</option><option value="30">30 FPS</option><option value="60">60 FPS</option></select></label><label>Quality <select value={exportQuality} onChange={e=>setExportQuality(e.target.value)}><option value="draft">Draft</option><option value="balanced">Balanced</option><option value="high">High quality</option></select></label></div><button className="primary" onClick={exportTimeline} disabled={exporting||!tracks[0]?.clips?.length}><Upload size={16}/>{exporting?'Publishing…':'Publish / Export MP4'}</button>{exporting&&<p>{exportProgress}%</p>}{exportedFilePath&&<div className="youtube-handoff"><b>Your MP4 is ready.</b><p>Your video has been exported locally. Find the file, then upload it from YouTube Studio.</p><div className="publish-actions"><button className="quiet" onClick={()=>window.razerCut?.showExportedFile?.(exportedFilePath)}>Show exported file</button><button className="quiet" onClick={()=>window.razerCut?.openYouTubeStudio?.()}>Open YouTube Studio →</button></div></div>}</main></div>;
  return <div className="app-shell">
    <UpdateDialogs state={updateState} onDownload={downloadUpdate} onInstall={installUpdate} onDismiss={()=>setUpdateState({status:"dismissed"})}/><header className="titlebar"><div className="brand"><div className="brand-mark"><img src="./logo.png" alt=""/></div><b>RAZER <span>CUT</span></b><small>BUILT BY BLUFPS</small></div><div className="project-name">{projectName} <ChevronDown size={13}/></div><div className="top-actions"><span className="version">v{version}</span>{exporting&&<span className="version">{exportProgress}%</span>}<button className="quiet" title="Projects" onClick={()=>setScreen('home')}><FolderOpen size={14}/><span>Projects</span></button><button className="quiet" title="Report a Bug" onClick={reportBug}><Bug size={14}/><span>Report a Bug</span></button><button className="quiet" title="Save project" onClick={saveProject}><Save size={14}/><span>Save</span></button><button className="quiet" title="Check for updates" onClick={checkUpdates} disabled={updateState.status==='checking'}><Download size={14}/><span>Check for updates</span></button><button className={potato?'active':''} title="Potato mode" onClick={()=>setPotato(!potato)}><Gauge size={14}/><span>Potato mode</span></button><button className="primary" onClick={()=>setScreen('publish')} disabled={exporting}><Upload size={14}/><span>Publish</span></button></div></header>
    <div className="editor-menu-bar" role="toolbar" aria-label="Project commands"><div className="editor-menu-brand">RAZER CUT <span>EDITING WORKSPACE</span></div><div className="editor-menu-actions"><button onClick={createNewProject}>New</button><button onClick={openProject}>Open</button><button onClick={saveProject}>Save</button><i/><button onClick={undo} disabled={!history.length}>Undo</button><button onClick={redo} disabled={!future.length}>Redo</button></div><div className="editor-menu-project">{projectName}</div></div>
    <main className={(potato?'workspace potato':'workspace')+' workspace-page-'+workspace.toLowerCase()}>
      <aside className="media-panel editor-sidebar" aria-label="Media Pool sidebar"><div className="panel-heading"><div><span className="eyebrow">EDITOR SIDEBAR</span><h3>Media Pool</h3></div><button className="icon-btn" onClick={()=>importMedia(tab==='Videos'?'video':tab==='Audio'?'audio':'image')}><Plus size={17}/></button></div>
        <div className="tabs"><button className={tab==='Videos'?'selected':''} onClick={()=>setTab('Videos')}><Film size={14}/> Videos <em>{videos.length}</em></button><button className={tab==='Images'?'selected':''} onClick={()=>setTab('Images')}><ImageIcon size={14}/> Images <em>{images.length}</em></button><button className={tab==='Audio'?'selected':''} onClick={()=>setTab('Audio')}><AudioLines size={14}/> Audio <em>{audioFiles.length}</em></button></div>
        <button className="import-button" onClick={()=>importMedia(tab==='Videos'?'video':tab==='Audio'?'audio':'image')}><Upload size={15}/> Import {tab}</button>
        <div className="media-tools"><input aria-label="Search media" value={mediaSearch} onChange={e=>setMediaSearch(e.target.value)} placeholder="Search media…"/><select aria-label="Sort media" value={mediaSort} onChange={e=>setMediaSort(e.target.value)}><option value="name">Name</option><option value="size">File size</option><option value="duration">Duration</option></select><button className={mediaLayout==='grid'?'active':''} title="Grid view" onClick={()=>setMediaLayout('grid')}>Grid</button><button className={mediaLayout==='list'?'active':''} title="List view" onClick={()=>setMediaLayout('list')}>List</button></div>
        <div className={'media-list '+(mediaLayout==='grid'?'media-grid':'')}>{media.length===0?<div className="empty-media"><div className="empty-icon">{tab==='Videos'?<Film/>:tab==='Audio'?<AudioLines/>:<ImageIcon/>}</div><b>No {tab.toLowerCase()} yet</b><p>Import local {tab.toLowerCase()} to start building your project.</p></div>:visibleMedia.length===0?<div className="empty-media compact-empty"><b>No matching media</b><p>Try another search or import a file.</p></div>:visibleMedia.map(item=><div className="media-item" title={item.aiGenerated?[item.attribution,item.licenseUrl,item.sourceUrl].filter(Boolean).join(' · '):item.name} key={item.id} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',JSON.stringify({type:'media',item}))} onClick={()=>{setSelectedClip(item);setSourceClip(item);}} onDoubleClick={()=>addToTimeline(item)}><div className="media-thumb">{item.kind==='image'&&item.url?<img src={item.url} alt=""/>:item.kind==='video'&&item.url?<video src={item.url} muted preload="metadata"/>:item.kind==='audio'?<AudioLines/>:<Film/>}</div><div className="media-info"><b>{item.name}</b><small>{item.aiGenerated?'Commons · '+(item.license||'License info'):(item.size/1024/1024).toFixed(1)+' MB · Local file'}</small></div><button className="icon-btn" title="Add to timeline" onClick={()=>addToTimeline(item)}><Plus size={15}/></button></div>)}</div>
        <button className="sidebar-ai-coming" onClick={()=>setAssistant(value=>!value)} aria-expanded={assistant}><div className="sidebar-ai-icon"><Sparkles size={15}/></div><div><b>AI Assistant</b><span>{assistant?'CLOSE ASSISTANT':'OPEN ASSISTANT'}</span><small>Give editing instructions and let Razer Cut apply timeline changes.</small></div></button><button className="relink" onClick={relinkMissingMedia} disabled={!videos.some(i=>i.missing)&&!images.some(i=>i.missing)&&!audioFiles.some(i=>i.missing)}><FolderOpen size={14}/> Relink Missing Media</button>
      </aside>
      <section className="center-panel"><div className="viewer-toolbar"><div className="viewer-toolbar-project"><span className="viewer-workspace-chip">{workspace.toUpperCase()}</span><div><b>{workspace==="Edit"?"Edit Timeline":workspace==="Cut"?"Cut Assembly":workspace+" Workspace"}</b><small>{projectName} · {videos.length} video · {audioFiles.length} audio · {images.length} stills</small></div></div><div className="viewer-controls"><span className="viewer-status"><i/> {playing?"PLAYING":"READY"}</span><span className="viewer-timecode">{formatTimecode(playhead,exportFrameRate)}</span><span className="viewer-resolution">{exportAspectRatio} · {exportFrameRate} FPS</span><button className="icon-btn" title="Viewer options"><MoreHorizontal size={18}/></button></div></div>
        <div className="monitor-deck"><section className="source-monitor"><div className="monitor-label"><b>SOURCE VIEWER</b><span>{sourceClip?.name||'No source loaded'}</span></div>{sourceClip?.kind==='video'?<video key={sourceClip.id} src={sourceClip.url} controls playsInline preload="metadata"/>:sourceClip?.kind==='image'?<img src={sourceClip.url} alt={sourceClip.name}/>:sourceClip?.kind==='audio'?<div className="source-audio"><AudioLines size={28}/><b>{sourceClip.name}</b><audio src={sourceClip.url} controls/></div>:<div className="source-empty"><Film size={28}/><b>Source Viewer</b><span>Select media in the Media Pool</span></div>}<div className="source-actions"><button disabled={!sourceClip} onClick={()=>sourceClip&&addToTimeline(sourceClip)}>Insert to Timeline</button><button disabled={!sourceClip} onClick={()=>sourceClip&&setSelectedClip(sourceClip)}>Load in Program</button></div></section><section className="program-monitor"><div className="monitor-label"><b>PROGRAM VIEWER</b><span>{projectName} · {playhead.toFixed(2)}s</span></div><div className={"preview "+(workspace==='Shorts'||exportAspectRatio==='9:16'?'shorts-preview':'')}><div className="preview-grid"></div>{selectedClip?.kind==='video'?<video key={selectedClip.clipId||selectedClip.id} ref={previewRef} className="preview-video" style={{filter:"brightness("+(1+(selectedClip.color?.brightness||0))+") contrast("+(selectedClip.color?.contrast??1)+") saturate("+(selectedClip.color?.saturation??1)+") sepia("+(Number(selectedClip.color?.temperature)||0)+") hue-rotate("+(Number(selectedClip.color?.hue)||0)+"deg)",transform:"rotate("+(Number(selectedClip.rotation)||0)+"deg) scale("+(Number(selectedClip.cropZoom)||1)+") scaleX("+(selectedClip.flipH?-1:1)+") scaleY("+(selectedClip.flipV?-1:1)+")"}} src={selectedClip.url} playsInline preload="auto" onLoadedMetadata={e=>{const v=e.currentTarget;v.dataset.sequenceSwitch='false';setUpdate('Preview ready');v.currentTime=(Number(selectedClip.start)||0)+Math.max(0,playhead-timelineStart(selectedClip))*(Number(selectedClip.speed)||1);v.playbackRate=Number(selectedClip.speed)||1;v.volume=Math.max(0,Math.min(1,Number(selectedClip.sourceAudioVolume??1)));const actualDuration=Number(v.duration);const sourceMedia=videos.find(item=>item.id===selectedClip.id);const knownSourceDuration=Number(selectedClip.sourceDuration??sourceMedia?.duration??selectedClip.duration);const isUntrimmed=Number(selectedClip.start||0)===0&&!selectedClip.trimmed&&Number.isFinite(knownSourceDuration)&&Math.abs(Number(selectedClip.end)-knownSourceDuration)<0.05;if(actualDuration>0&&isUntrimmed&&Math.abs(actualDuration-knownSourceDuration)>0.1){updateSelectedClip({end:actualDuration,duration:actualDuration,sourceDuration:actualDuration});}else if(!selectedClip.end&&actualDuration>0){updateSelectedClip({end:actualDuration,duration:actualDuration,sourceDuration:actualDuration});}}} onTimeUpdate={e=>{const v=e.currentTarget;const sourceStart=Number(selectedClip.start)||0;const sequenceTime=timelineStart(selectedClip)+Math.max(0,v.currentTime-sourceStart)/(Number(selectedClip.speed)||1);setPlayhead(sequenceTime);const clipEnd=timelineEnd(selectedClip);if(clipEnd>timelineStart(selectedClip)&&sequenceTime>=clipEnd-.04){const next=sortClips(tracks[0]?.clips||[]).find(c=>c.kind==='video'&&timelineStart(c)>=clipEnd-.001);if(next){v.dataset.sequenceSwitch='true';setSelectedClip(next);setPlayhead(timelineStart(next));setPlaying(true);}else{v.pause();setPlayhead(clipEnd);setPlaying(false);}}}} onPlay={()=>{setPlaying(true);setUpdate('Playing');}} onPause={e=>{if(e.currentTarget.dataset.sequenceSwitch!=='true')setPlaying(false);}} onEnded={e=>{const clipEnd=timelineEnd(selectedClip);const next=sortClips(tracks[0]?.clips||[]).find(c=>c.kind==='video'&&timelineStart(c)>=clipEnd-.001);if(playing&&next){e.currentTarget.dataset.sequenceSwitch='true';setSelectedClip(next);setPlayhead(timelineStart(next));setPlaying(true);}else setPlaying(false);}} onError={e=>{setPlaying(false);const code=e.currentTarget.error?.code;setUpdate('Preview failed (media error '+(code||'unknown')+'). Try relinking or re-importing this clip.');}}/>:selectedClip?.kind==='image'?<img className="preview-image" style={{filter:"brightness("+(1+(selectedClip.color?.brightness||0))+") contrast("+(selectedClip.color?.contrast??1)+") saturate("+(selectedClip.color?.saturation??1)+") sepia("+(Number(selectedClip.color?.temperature)||0)+") hue-rotate("+(Number(selectedClip.color?.hue)||0)+"deg)",transform:"rotate("+(Number(selectedClip.rotation)||0)+"deg) scale("+(Number(selectedClip.cropZoom)||1)+") scaleX("+(selectedClip.flipH?-1:1)+") scaleY("+(selectedClip.flipV?-1:1)+")"}} src={selectedClip.url} alt={selectedClip.name}/>:selectedClip?.kind==='audio'?<div className="preview-content"><div className="preview-logo"><AudioLines size={35}/></div><h2>AUDIO CLIP<br/><span>SELECTED</span></h2><p>{selectedClip.name}</p><audio className="audio-preview" src={selectedClip.url} controls onLoadedMetadata={e=>{if(!selectedClip.end)updateSelectedClip({end:e.currentTarget.duration});e.currentTarget.playbackRate=Number(selectedClip.speed)||1;}}/></div>:<div className="preview-content"><div className="preview-logo"><img src="./logo.png" alt="Razer Cut"/></div><h2>NO CLIP LOADED</h2><p>Select a clip in the timeline or load media into the Source Viewer.</p></div>}{selectedClip?.kind==='video'&&activeOverlay?.kind==='image'&&<img className="preview-overlay" style={{left:'calc(50% + '+(Number(activeOverlay.x)||0)+'%)',top:'calc(50% + '+(Number(activeOverlay.y)||0)+'%)',width:((Number(activeOverlay.scale)||1)*100)+'%',height:((Number(activeOverlay.scale)||1)*100)+'%',transform:'translate(-50%,-50%)',opacity:Math.max(0,Math.min(1,Number(activeOverlay.opacity??1)))}} src={activeOverlay.url} alt={activeOverlay.name}/>}
         {selectedClip?.kind==='video'&&activeOverlay?.kind==='video'&&<video ref={overlayVideoRef} className="preview-overlay" style={{left:'calc(50% + '+(Number(activeOverlay.x)||0)+'%)',top:'calc(50% + '+(Number(activeOverlay.y)||0)+'%)',width:((Number(activeOverlay.scale)||1)*100)+'%',height:((Number(activeOverlay.scale)||1)*100)+'%',transform:'translate(-50%,-50%)',opacity:Math.max(0,Math.min(1,Number(activeOverlay.opacity??1)))}} src={activeOverlay.url} muted playsInline />}
         {activeCaption&&selectedClip?.kind==='video'&&<div className="caption-overlay" style={{fontSize:(Number(activeCaption.fontSize)||54)+'px',color:activeCaption.color||'#ffffff',backgroundColor:(activeCaption.backgroundColor||'#080b12')+Math.round(Math.max(0,Math.min(1,Number(activeCaption.backgroundOpacity??0.48)))*255).toString(16).padStart(2,'0'),fontFamily:activeCaption.fontFamily||'Arial',fontWeight:activeCaption.bold===false?500:800,textAlign:activeCaption.align||'center',top:(Number(activeCaption.positionY??82))+'%',bottom:'auto',WebkitTextStroke:(Number(activeCaption.outline??4)*0.35)+'px #10131b'}}>{activeCaption.text}</div>}<span className="preview-time">{selectedClip?.kind==='video'?'VIDEO PREVIEW':selectedClip?.kind==='audio'?'AUDIO PREVIEW':'00:00:00:00'}</span><span className="preview-quality">FULL PREVIEW</span></div>
        </section></div>
        <aside className="inspector-panel" aria-label="Clip inspector">
          <div className="inspector-heading"><div><span className="eyebrow">EDIT CONTROLS</span><b>Inspector</b><small>{selectedClip?.name||'No clip selected'}</small></div></div><WorkspacePages workspace={workspace} photos={images} videos={videos} audioFiles={audioFiles} tracks={tracks} selectedClip={selectedClip} onSelectClip={setSelectedClip} onImportPhotos={()=>importMedia('image')} onAddPhoto={item=>addToTimeline(item)} onSplit={splitSelectedClip} onTrimStart={()=>trimSelectedClip('start')} onTrimEnd={()=>trimSelectedClip('end')} onRippleDelete={rippleDeleteSelectedClip} onUpdateClip={updateSelectedClip} onOpenPublish={()=>setScreen('publish')} onSetWorkspace={setWorkspace} captionCount={tracks[3]?.clips?.length||0} onAddCaption={()=>{setEditingCaptionId(null);setCaptionText('');setCaptionSize(54);setCaptionColor('#ffffff');setCaptionBackground('#080b12');setCaptionBackgroundOpacity(0.48);setCaptionFontFamily('Arial');setCaptionBold(true);setCaptionAlign('center');setCaptionPosition(82);setCaptionOutline(4);setCaptionEditor(true);}} onImportSRT={importSRT} onExportSRT={exportSRT} exportAspectRatio={exportAspectRatio} onSetAspectRatio={setExportAspectRatio} onApplyTransition={kind=>{if(kind==='clear')updateSelectedClip({fadeIn:0,fadeOut:0});else if(kind==='both')updateSelectedClip({fadeIn:0.5,fadeOut:0.5});else updateSelectedClip({[kind]:0.5});setUpdate(kind==='clear'?'Clip fades cleared':'Clip fade applied');}}/>
          {(workspace==='Cut'||workspace==='Edit')&&selectedClip?.kind!=='video'&&<div className="inspector-empty">Select a video clip on the timeline to adjust speed, crop, rotation and fades.</div>}
          {workspace==='Media'&&<div className="inspector-empty">Import footage into the Media Pool, then drag clips onto the timeline to begin editing.</div>}
        </aside>
        <div className="transport">{selectedClip?.kind==='audio'&&selectedClip?.clipId&&<label className="volume-control">Volume <input type="range" min="0" max="2" step="0.05" value={selectedClip.volume??1} onChange={e=>updateSelectedClip({volume:Number(e.target.value)})}/></label>}<button title="Undo (Ctrl+Z)" onClick={undo} disabled={!history.length}><Undo2 size={16}/></button><button title="Play / pause selected video" onClick={()=>{if(playing){previewRef.current?.pause();setPlaying(false);}else startSequencePlayback();}} disabled={!tracks[0]?.clips?.some(c=>c.kind==='video')}>{playing?<span>Ⅱ</span>:<Play size={18} fill="currentColor"/>}</button><button title="Redo (Ctrl+Y)" onClick={redo} disabled={!future.length}><Redo2 size={16}/></button><span>{selectedClip?.name||'Timeline'}</span><input className="transport-scrubber" aria-label="Seek timeline" type="range" min="0" max={Math.max(0.1,sequenceDuration(tracks))} step="0.01" value={Math.min(playhead,Math.max(0.1,sequenceDuration(tracks)))} onChange={e=>seekToTime(Number(e.target.value))}/><span className="transport-time">{playhead.toFixed(2)}s / {sequenceDuration(tracks).toFixed(2)}s</span><span className="spacer"/><button><Settings2 size={16}/></button></div>
        {(workspace==='Edit'||workspace==='Cut')&&<div className="edit-tool-dock" aria-label="Quick editing tools">
          <div className="edit-tool-group"><span>EDIT</span><button title="Split selected clip at playhead" onClick={splitSelectedClip} disabled={!selectedClip?.clipId}><Scissors size={15}/> Split</button><button title="Trim selected clip start to playhead" onClick={()=>trimSelectedClip('start')} disabled={!selectedClip?.clipId}>Trim Start</button><button title="Trim selected clip end to playhead" onClick={()=>trimSelectedClip('end')} disabled={!selectedClip?.clipId}>Trim End</button><button title="Remove clip and close timeline gap" onClick={rippleDeleteSelectedClip} disabled={!selectedClip?.clipId}>Ripple Delete</button></div>
          <div className="edit-tool-group"><span>TRANSITIONS</span><button title="Apply a half-second fade in" onClick={()=>{updateSelectedClip({fadeIn:0.5});setUpdate('0.5 second fade-in applied');}} disabled={selectedClip?.kind!=='video'}>Fade In</button><button title="Apply a half-second fade out" onClick={()=>{updateSelectedClip({fadeOut:0.5});setUpdate('0.5 second fade-out applied');}} disabled={selectedClip?.kind!=='video'}>Fade Out</button><button title="Apply fade in and fade out" onClick={()=>{updateSelectedClip({fadeIn:0.5,fadeOut:0.5});setUpdate('Fade in and fade out applied');}} disabled={selectedClip?.kind!=='video'}>Fade Both</button></div>
          <div className="edit-tool-group"><span>CREATE</span><button onClick={()=>{setEditingCaptionId(null);setCaptionText('');setCaptionSize(54);setCaptionColor('#ffffff');setCaptionBackground('#080b12');setCaptionBackgroundOpacity(0.48);setCaptionFontFamily('Arial');setCaptionBold(true);setCaptionAlign('center');setCaptionPosition(82);setCaptionOutline(4);setCaptionEditor(true);}}><Plus size={14}/> Title</button><button onClick={duplicateSelectedClip} disabled={!selectedClip?.clipId}>Duplicate</button></div>
        </div>}
        <div className="timeline"><div className="timeline-top"><div className="timeline-title"><span className="eyebrow">TIMELINE</span><b>Sequence 01</b></div><div className="timeline-actions"><button onClick={addAudioTrack}>+ Audio Track</button><button onClick={splitSelectedClip} disabled={!selectedClip?.clipId}><Scissors size={14}/> Split at playhead</button><button onClick={()=>trimSelectedClip('start')} disabled={!selectedClip?.clipId}>Trim start</button><button onClick={()=>trimSelectedClip('end')} disabled={!selectedClip?.clipId}>Trim end</button><button onClick={()=>{setEditingCaptionId(null);setCaptionText('');setCaptionSize(54);setCaptionColor('#ffffff');setCaptionBackground('#080b12');setCaptionBackgroundOpacity(0.48);setCaptionEditor(true);}}>Add Title / Caption</button><button onClick={importSRT}>Import SRT</button><button onClick={exportSRT} disabled={!tracks[3]?.clips?.length}>Export SRT</button><button onClick={duplicateSelectedClip} disabled={!selectedClip?.clipId}>Duplicate</button><button onClick={()=>jumpClip(-1)}>Previous Clip</button><button onClick={()=>jumpClip(1)}>Next Clip</button><button className={snapToEdges?'active':''} onClick={()=>setSnapToEdges(value=>!value)}>Snap: {snapToEdges?'On':'Off'}</button><button onClick={removeSelectedClip} disabled={!selectedClip?.clipId}><X size={13}/> Remove</button><button onClick={rippleDeleteSelectedClip} disabled={!selectedClip?.clipId}>Ripple Delete</button><label className="timeline-zoom">Zoom <input type="range" min="0.25" max="1" step="0.05" value={timelineZoom} onChange={e=>setTimelineZoom(Number(e.target.value))}/><span>{Math.round(timelineZoom*100)}%</span></label></div></div><div className="timeline-scroll"><div className="ruler" style={{minWidth:'calc('+(100/timelineZoom)+'% - 112px)'}} onPointerDown={beginTimelineScrub} onPointerMove={moveTimelineScrub} onPointerUp={endTimelineScrub} onPointerCancel={endTimelineScrub}><span>0s</span><span>{Number((timelineScale/5).toFixed(1))}s</span><span>{Number((timelineScale*2/5).toFixed(1))}s</span><span>{Number((timelineScale*3/5).toFixed(1))}s</span><span>{Number((timelineScale*4/5).toFixed(1))}s</span><span>{Number(timelineScale.toFixed(1))}s</span><i className="ruler-playhead" style={{left:(playhead/timelineScale*100)+'%'}}/></div>{tracks.map((track,i)=><div className="track" key={track.name} style={{minWidth:(100/timelineZoom)+'%'}}><div className="track-label"><i style={{background:track.color}}/>{track.name}</div><div className="track-content" onPointerDown={beginTimelineScrub} onPointerMove={moveTimelineScrub} onPointerUp={endTimelineScrub} onPointerCancel={endTimelineScrub} onDragOver={e=>e.preventDefault()} onDrop={e=>handleTimelineDrop(e,i)}><i className="track-playhead" style={{left:(playhead/timelineScale*100)+'%'}}/>{track.clips.map((clip,j)=><button onPointerDown={e=>e.stopPropagation()} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',JSON.stringify({type:'clip',clipId:clip.clipId,fromTrack:i}))} className={'clip '+(selectedClip?.clipId===clip.clipId?'clip-selected':'')} key={clip.clipId||clip.id+j} onClick={e=>{e.stopPropagation();if(clip.kind==='caption'){setEditingCaptionId(clip.clipId);setCaptionText(clip.text||clip.name);setCaptionSize(clip.fontSize??54);setCaptionColor(clip.color??'#ffffff');setCaptionBackground(clip.backgroundColor??'#080b12');setCaptionBackgroundOpacity(clip.backgroundOpacity??0.48);setCaptionFontFamily(clip.fontFamily??'Arial');setCaptionBold(clip.bold!==false);setCaptionAlign(clip.align??'center');setCaptionPosition(clip.positionY??82);setCaptionOutline(clip.outline??4);setCaptionEditor(true);}else{setSelectedClip(clip);setPlaying(false);setPlayhead(timelineStart(clip));}}} style={{left:((timelineStart(clip)/timelineScale)*100)+'%',width:Math.max(2,(clipDuration(clip)/timelineScale)*100)+'%',background:track.color+'33',borderColor:track.color}}><span>{clip.name}</span></button>)}{track.clips.length===0&&<span className="track-placeholder">{i===0?'Drop video clips here':i===3?'Captions appear here':'Drop media here'}</span>}</div></div>)}</div></div>
        
      </section>
      {assistant&&<aside className="assistant-panel"><div className="assistant-head"><div className="assistant-title"><div className="ai-mark"><Sparkles size={16}/></div><div><b>Razer Cut AI</b><small>AI EDIT · CREATIVE ASSISTANT</small></div></div><button className="icon-btn" onClick={()=>setAssistant(false)}><X size={16}/></button></div><div className="assistant-body"><div className="ai-welcome"><div className="ai-orb"><Bot size={25}/></div><h3>Your creative co-pilot.</h3><p>Hosted free-tier AI: Cloudflare processes the AI request online, so the AI model itself does not run on your computer or use its CPU/GPU. Local reference previews may briefly use CPU. Daily free usage is limited; no paid fallback is enabled.</p></div><div className="ai-service-status"><span className="status-dot"></span><span>Razer Cut AI is ready · No API key or account setup required</span></div><small className="ai-note">AI requests are securely processed by the official Razer Cut service. Free daily usage is limited; no paid fallback is enabled.</small><label className="ai-field-label">STYLE REFERENCE LINK</label><input className="ai-input" value={aiReferenceUrl} onChange={e=>setAiReferenceUrl(e.target.value)} placeholder="YouTube / TikTok / Instagram URL"/><label className="ai-field-label">REFERENCE MEDIA FROM MEDIA POOL</label><select className="ai-input ai-multiselect" multiple value={selectedAIRefs} onChange={e=>setSelectedAIRefs(Array.from(e.target.selectedOptions).map(o=>o.value))}>{[...videos,...images].map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><small className="ai-note">AI Edit sends one contact sheet containing up to 16 sampled frames/images to your configured service. The reference URL is context only; import local media for visual analysis.</small><div className="ai-chat-history">{aiMessages.slice(-6).map((message,i)=><div className={message.role==='user'?'ai-message user':'ai-message'} key={i}>{message.text}</div>)}</div></div><div className="assistant-compose">{(aiPassSnapshot||lastAIRequest)&&<div className="compose-bottom ai-history-actions">{aiPassSnapshot&&<button className="quiet" onClick={undoAIPass}><Undo2 size={13}/> Undo AI edit</button>}{lastAIRequest&&<button className="quiet" onClick={redoAIEdit} disabled={aiBusy}><Redo2 size={13}/> Redo AI edit</button>}</div>}<textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder={mode==='AI Edit'?'Describe your edit, pacing, transitions, captions and style…':'Tell the AI what to change on your timeline…'}/><div className="compose-bottom"><span className="ai-note">{aiBusy?'Analyzing project…':'Selected footage frames and project data are sent to Cloudflare AI. Free daily limits apply.'}</span><button className="send" onClick={()=>runAIEdit()} disabled={aiBusy}><Sparkles size={15}/>{aiBusy?'Working…':mode==='AI Edit'?'AI Edit':'Send'}</button></div></div></aside>}
    </main>
    <nav className="workspace-nav workspace-nav-top" aria-label="Editing pages">{workspaces.map((w,i)=><button className={workspace===w?'current':''} onClick={()=>{setWorkspace(w);if(w==='Shorts'){setExportAspectRatio('9:16');const first=sortClips(tracks[0]?.clips||[]).find(c=>c.kind==='video')||videos[0];if(first){setSelectedClip(first);setPlayhead(first.clipId?timelineStart(first):0);setPlaying(false);setUpdate('Shorts preview loaded — use the vertical program monitor above');}}}} key={w} title={w}>{[<Layers3/>,<Scissors/>,<Film/>,<WandSparkles/>,<Aperture/>,<AudioLines/>,<Download/>,<Clapperboard/>][i]}<span>{w}</span></button>)}</nav>
    
    {showBugReport&&<div className="modal-backdrop bug-report-backdrop" role="dialog" aria-modal="true" aria-labelledby="bug-report-title"><div className="bug-report-modal"><button className="modal-close" aria-label="Close bug report" onClick={()=>setShowBugReport(false)}><X size={18}/></button><span className="eyebrow">RAZER CUT SUPPORT</span><h2 id="bug-report-title">Report a bug</h2><p className="bug-report-intro">Tell us what went wrong. Your report opens as a GitHub draft so you can review it before submitting.</p><label>What happened? <textarea value={bugDescription} onChange={e=>setBugDescription(e.target.value)} maxLength={1800} placeholder="Describe the problem…" autoFocus required/></label><label>Steps to reproduce <textarea value={bugSteps} onChange={e=>setBugSteps(e.target.value)} maxLength={1200} placeholder={"1. Open a project\n2. Import a video\n3. …"}/></label><div className="bug-report-two"><label>What did you expect? <textarea value={bugExpected} onChange={e=>setBugExpected(e.target.value)} maxLength={800} placeholder="Expected result…"/></label><label>What actually happened? <textarea value={bugActual} onChange={e=>setBugActual(e.target.value)} maxLength={800} placeholder="Actual result…"/></label></div><div className="bug-report-disclosure"><b>Included automatically</b><span>App version, operating system and architecture, active workspace, and counts of clips, tracks, and media items.</span><span>No videos, images, audio, project files, file paths, or private tokens are attached.</span><span>Nothing is sent silently. GitHub opens with a draft for you to review and submit.</span></div><div className="bug-report-actions"><button className="quiet" onClick={()=>setShowBugReport(false)}>Cancel</button><button className="primary" onClick={submitBugReport} disabled={!bugDescription.trim()}><Bug size={14}/> Continue to GitHub</button></div></div></div>}
    {captionEditor&&<div className="modal-backdrop"><div className="caption-modal"><button className="modal-close" onClick={()=>{setCaptionEditor(false);setEditingCaptionId(null);}}><X size={18}/></button><span className="eyebrow">CAPTION TRACK</span><h2>{editingCaptionId?'Edit caption':'Add caption'}</h2><textarea value={captionText} onChange={e=>setCaptionText(e.target.value)} placeholder="Type your title or caption…" autoFocus/><label className="caption-style-control">Text size <input type="range" min="24" max="96" step="1" value={captionSize} onChange={e=>setCaptionSize(Number(e.target.value))}/><span>{captionSize}px</span></label><label className="caption-style-control">Text color <input type="color" value={captionColor} onChange={e=>setCaptionColor(e.target.value)}/></label><label className="caption-style-control">Background <input type="color" value={captionBackground} onChange={e=>setCaptionBackground(e.target.value)}/></label><label className="caption-style-control">Background opacity <input type="range" min="0" max="1" step="0.05" value={captionBackgroundOpacity} onChange={e=>setCaptionBackgroundOpacity(Number(e.target.value))}/><span>{Math.round(captionBackgroundOpacity*100)}%</span></label><label className="caption-style-control">Font <select value={captionFontFamily} onChange={e=>setCaptionFontFamily(e.target.value)}><option>Arial</option><option>Impact</option><option>Georgia</option><option>Trebuchet MS</option><option>Verdana</option></select></label><label className="caption-style-control">Alignment <select value={captionAlign} onChange={e=>setCaptionAlign(e.target.value)}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label><label className="caption-style-control">Vertical position <input type="range" min="8" max="90" step="1" value={captionPosition} onChange={e=>setCaptionPosition(Number(e.target.value))}/><span>{captionPosition}%</span></label><label className="caption-style-control">Outline <input type="range" min="0" max="12" step="1" value={captionOutline} onChange={e=>setCaptionOutline(Number(e.target.value))}/><span>{captionOutline}px</span></label><label className="caption-style-control"><input type="checkbox" checked={captionBold} onChange={e=>setCaptionBold(e.target.checked)}/> Bold text</label><div className="caption-modal-actions"><button onClick={()=>{setCaptionEditor(false);setEditingCaptionId(null);}}>Cancel</button><button className="primary" onClick={saveCaption}>Save caption</button></div></div></div>}{showStart&&<div className="modal-backdrop"><div className="start-modal"><button className="modal-close" onClick={()=>setShowStart(false)}><X size={18}/></button><div className="modal-brand"><img className="modal-logo" src="./logo.png" alt="Razer Cut"/></div><small className="eyebrow">BUILT BY BLUFPS</small><h1>Make something<br/><span>worth watching.</span></h1><p>Start with your footage and build your edit manually. AI Edit is coming soon.</p><div className="mode-options"><button className="mode-card" onClick={()=>{setMode('AI Edit');setAssistant(true);setShowStart(false);}}><div className="mode-icon"><Sparkles/></div><b>AI Edit</b><span>Describe an edit and let Razer Cut apply it to your timeline.</span></button><button className={mode==='Hand Edit'?'mode-card chosen':'mode-card'} onClick={()=>setMode('Hand Edit')}><div className="mode-icon"><Scissors/></div><b>Hand Edit</b><span>Build your cut manually with a full creative workspace.</span>{mode==='Hand Edit'&&<Check className="mode-check" size={17}/>}</button></div><button className="start-import" onClick={async()=>{await importMedia('video');setShowStart(false);}}><FolderOpen size={16}/> Select local media</button><button className="continue" onClick={()=>setShowStart(false)}>Create project <span>→</span></button><div className="modal-foot">Your original media stays on your computer. AI editing requires a configured free Cloudflare AI service; the assistant can also be used in Manual Edit mode.</div></div></div>}
    <footer className="statusbar"><span><i/> All changes saved locally</span><span>Razer Cut <b>·</b> Built by BluFPS</span><span>{update}</span></footer>
  </div>;
}