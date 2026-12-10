import React, { useMemo, useState } from 'react';
import { Aperture, AudioLines, Download, Film, Layers3, Plus, Scissors, Trash2 } from 'lucide-react';

export default function WorkspacePages({workspace,photos=[],videos=[],audioFiles=[],tracks=[],selectedClip,onSelectClip,onImportPhotos,onAddPhoto,onSplit,onTrimStart,onTrimEnd,onRippleDelete,onUpdateClip,onOpenPublish,onSetWorkspace,captionCount=0,onAddCaption,onImportSRT,onExportSRT,exportAspectRatio='16:9',onSetAspectRatio,onApplyTransition}) {
  const [albumName,setAlbumName]=useState('My Album');
  const [albums,setAlbums]=useState([]);
  const [activeAlbum,setActiveAlbum]=useState('All Photos');
  const [activeNode,setActiveNode]=useState('Transform');
  const videoClips=useMemo(()=>tracks.flatMap((t,index)=>(t.clips||[]).filter(c=>c.kind==='video').map(c=>({...c,trackIndex:index}))),[tracks]);
  const audioClips=useMemo(()=>tracks.flatMap((t,index)=>(t.clips||[]).filter(c=>c.kind==='audio').map(c=>({...c,trackIndex:index}))),[tracks]);
  const selectedPhoto=selectedClip?.kind==='image'?selectedClip:null;
  const selectedTrackIndex=selectedClip?.clipId?tracks.findIndex(track=>(track.clips||[]).some(clip=>clip.clipId===selectedClip.clipId)):-1;
  const hasTimelineSelection=Boolean(selectedClip?.clipId);
  const makeAlbum=()=>{const name=albumName.trim();if(name&&!albums.includes(name)){setAlbums(old=>[...old,name]);setActiveAlbum(name);}};
  const header=(title,tag,copy)=><><div className="workspace-tool-heading"><strong>{title}</strong><span>{tag}</span></div><p className="workspace-tool-copy">{copy}</p></>;
  if(workspace==='Photo')return <div className="workspace-tool-page">
    {header('Photo Album','PHOTO WORKSPACE','Organize still images, preview selected photos and place them into your video sequence.')}
    <div className="workspace-tool-actions"><button onClick={onImportPhotos}><Plus size={12}/> Import Photos</button><button onClick={()=>selectedPhoto&&onAddPhoto(selectedPhoto)} disabled={!selectedPhoto}>Add to Timeline</button></div>
    <div style={{display:'flex',gap:5}}><input aria-label="Album name" value={albumName} onChange={e=>setAlbumName(e.target.value)} placeholder="New album name" style={{minWidth:0,flex:1,background:'#0a111a',border:'1px solid #34465a',borderRadius:5,padding:7,color:'#dce8f4',fontSize:10}}/><button className="workspace-tool-button" onClick={makeAlbum}>Create Album</button></div>
    <div className="workspace-tool-actions"><button onClick={()=>setActiveAlbum('All Photos')}>All Photos ({photos.length})</button>{albums.map(name=><button key={name} onClick={()=>setActiveAlbum(name)}>{name}</button>)}</div>
    {photos.length?<div className="workspace-photo-grid">{photos.map(photo=><button key={photo.id} className={'workspace-photo '+(selectedClip?.id===photo.id?'selected':'')} onClick={()=>onSelectClip(photo)}><img src={photo.url} alt=""/><span>{photo.name}</span></button>)}</div>:<div className="workspace-empty">Your photo album is empty. Import photos to build a still-image collection.</div>}
    {selectedPhoto&&<><div className="workspace-tool-heading"><strong>Photo Adjustments</strong><span>LIVE PREVIEW</span></div>
      <label className="workspace-tool-copy">Exposure <input type="range" min="-0.5" max="0.5" step=".01" value={selectedPhoto.color?.brightness??0} onChange={e=>onUpdateClip({color:{...(selectedPhoto.color||{}),brightness:Number(e.target.value)}})}/> {Number(selectedPhoto.color?.brightness??0).toFixed(2)}</label>
      <label className="workspace-tool-copy">Saturation <input type="range" min="0" max="2" step=".01" value={selectedPhoto.color?.saturation??1} onChange={e=>onUpdateClip({color:{...(selectedPhoto.color||{}),saturation:Number(e.target.value)}})}/> {Number(selectedPhoto.color?.saturation??1).toFixed(2)}</label>
      <label className="workspace-tool-copy">Warmth <input type="range" min="0" max="1" step=".01" value={selectedPhoto.color?.temperature??0} onChange={e=>onUpdateClip({color:{...(selectedPhoto.color||{}),temperature:Number(e.target.value)}})}/> {Number(selectedPhoto.color?.temperature??0).toFixed(2)}</label>
      <div className="workspace-tool-actions"><button onClick={()=>onUpdateClip({color:{brightness:0,contrast:1,saturation:1,temperature:0,hue:0},rotation:0,cropZoom:1,flipH:false,flipV:false})}>Reset Photo</button><button onClick={()=>onUpdateClip({rotation:((Number(selectedPhoto.rotation)||0)+90)%360})}>Rotate 90°</button><button onClick={()=>onUpdateClip({flipH:!selectedPhoto.flipH})}>Flip Horizontal</button></div></>}
    <p className="workspace-tool-copy">Album collections are currently session-only. Photo files remain on your computer.</p>
    <div className="workspace-tool-actions"><button onClick={()=>onSetWorkspace('Media')}><Film size={12}/> Media Pool</button></div>
  </div>;
  if(workspace==='Cut')return <div className="workspace-tool-page">
    {header('Cut Page','FAST ASSEMBLY','Build a quick sequence from your video clips, then refine it in the Edit page.')}
    <div className="workspace-stat-grid"><div className="workspace-stat"><b>{videoClips.length}</b><span>Video clips</span></div><div className="workspace-stat"><b>{tracks.length}</b><span>Tracks</span></div><div className="workspace-stat"><b>{Math.round(videoClips.reduce((n,c)=>n+(Number(c.duration)||0),0))}s</b><span>Clip duration</span></div></div>
    <div className="workspace-clip-list">{videoClips.length?videoClips.map(clip=><button key={clip.clipId} className={'workspace-clip '+(selectedClip?.clipId===clip.clipId?'selected':'')} onClick={()=>onSelectClip(clip)}><span>{clip.name}</span><small>{(Number(clip.duration)||0).toFixed(1)}s</small></button>):<div className="workspace-empty">Import videos in Media, then add them to the timeline.</div>}</div>
    <div className="workspace-tool-actions"><button onClick={()=>onSetWorkspace('Edit')}><Scissors size={12}/> Open Edit Page</button><button onClick={onSplit} disabled={!selectedClip?.clipId}>Split</button><button onClick={onTrimStart} disabled={!selectedClip?.clipId}>Trim Start</button><button onClick={onTrimEnd} disabled={!selectedClip?.clipId}>Trim End</button><button onClick={onRippleDelete} disabled={!selectedClip?.clipId}><Trash2 size={12}/> Ripple Delete</button></div>
    <p className="workspace-tool-copy">Use the timeline below for precise placement. Select a clip before trimming or splitting.</p>
  </div>;
  if(workspace==='Edit')return <div className="resolve-inspector">
    <div className="inspector-tabs"><button className="active">Video</button><button>Audio</button><button>Effects</button></div>
    <div className="inspector-selection"><span className="inspector-light"/><div><b>{selectedClip?.name||'No clip selected'}</b><small>{selectedClip?.kind?.toUpperCase()||'SELECT A TIMELINE CLIP'} · {selectedTrackIndex>=0?'TRACK '+(selectedTrackIndex+1):'SOURCE MEDIA'}</small></div></div>
    <details className="inspector-section" open><summary><span>Transform</span><small>ZOOM · ROTATION · FLIP</small></summary>
      <div className="inspector-field-grid">
        <label>Zoom<input type="number" min=".1" max="4" step=".01" value={selectedClip?(selectedTrackIndex===1?(selectedClip.scale??1):(selectedClip.cropZoom??1)):1} disabled={!hasTimelineSelection} onChange={e=>onUpdateClip(selectedTrackIndex===1?{scale:Number(e.target.value)||1}:{cropZoom:Number(e.target.value)||1})}/></label>
        {selectedTrackIndex!==1&&<label>Rotation<input type="number" step="1" value={selectedClip?.rotation??0} disabled={!hasTimelineSelection} onChange={e=>onUpdateClip({rotation:Number(e.target.value)})}/></label>}
      </div>
      {selectedTrackIndex===1&&<><div className="inspector-field-grid"><label>Position X<input type="number" step="1" value={selectedClip?.x??0} onChange={e=>onUpdateClip({x:Number(e.target.value)})}/></label><label>Position Y<input type="number" step="1" value={selectedClip?.y??0} onChange={e=>onUpdateClip({y:Number(e.target.value)})}/></label></div><label className="inspector-range">Overlay opacity<input type="range" min="0" max="1" step=".01" value={selectedClip?.opacity??1} onChange={e=>onUpdateClip({opacity:Number(e.target.value)})}/><b>{Math.round((selectedClip?.opacity??1)*100)}%</b></label></>}
      <div className="inspector-inline-actions"><button disabled={!hasTimelineSelection} onClick={()=>onUpdateClip(selectedTrackIndex===1?{scale:1,x:0,y:0,opacity:1}:{rotation:0,cropZoom:1,flipH:false,flipV:false})}>Reset</button>{selectedTrackIndex!==1&&<><button disabled={!hasTimelineSelection} onClick={()=>onUpdateClip({flipH:!selectedClip?.flipH})}>Flip H</button><button disabled={!hasTimelineSelection} onClick={()=>onUpdateClip({flipV:!selectedClip?.flipV})}>Flip V</button></>}</div>
    </details>
    {selectedTrackIndex!==1&&<details className="inspector-section" open><summary><span>Speed Change</span><small>CLIP PLAYBACK</small></summary>
      <label className="inspector-range">Speed<input type="range" min=".25" max="2" step=".05" value={selectedClip?.speed??1} disabled={!hasTimelineSelection} onChange={e=>onUpdateClip({speed:Number(e.target.value)})}/><b>{Number(selectedClip?.speed??1).toFixed(2)}×</b></label>
      <div className="inspector-inline-actions"><button disabled={!hasTimelineSelection} onClick={()=>onUpdateClip({speed:.5})}>50%</button><button disabled={!hasTimelineSelection} onClick={()=>onUpdateClip({speed:1})}>100%</button><button disabled={!hasTimelineSelection} onClick={()=>onUpdateClip({speed:2})}>200%</button></div>
    </details>}
    {selectedTrackIndex!==1&&<details className="inspector-section" open><summary><span>Color</span><small>IMAGE ADJUSTMENTS</small></summary>
      <label className="inspector-range">Brightness<input type="range" min="-.5" max=".5" step=".01" value={selectedClip?.color?.brightness??0} disabled={!hasTimelineSelection} onChange={e=>onUpdateClip({color:{...(selectedClip?.color||{}),brightness:Number(e.target.value)}})}/><b>{Number(selectedClip?.color?.brightness??0).toFixed(2)}</b></label>
      <label className="inspector-range">Contrast<input type="range" min=".5" max="2" step=".01" value={selectedClip?.color?.contrast??1} disabled={!hasTimelineSelection} onChange={e=>onUpdateClip({color:{...(selectedClip?.color||{}),contrast:Number(e.target.value)}})}/><b>{Number(selectedClip?.color?.contrast??1).toFixed(2)}</b></label>
      <label className="inspector-range">Saturation<input type="range" min="0" max="2" step=".01" value={selectedClip?.color?.saturation??1} disabled={!hasTimelineSelection} onChange={e=>onUpdateClip({color:{...(selectedClip?.color||{}),saturation:Number(e.target.value)}})}/><b>{Number(selectedClip?.color?.saturation??1).toFixed(2)}</b></label>
      <div className="inspector-inline-actions"><button disabled={!hasTimelineSelection} onClick={()=>onUpdateClip({color:{brightness:0,contrast:1,saturation:1,temperature:0,hue:0}})}>Reset Grade</button></div>
    </details>}
    <details className="inspector-section" open><summary><span>Audio</span><small>CLIP LEVEL</small></summary>
      {selectedClip?.kind==='audio'?<label className="inspector-range">Volume<input type="range" min="0" max="2" step=".01" value={selectedClip?.volume??1} disabled={!hasTimelineSelection} onChange={e=>onUpdateClip({volume:Number(e.target.value)})}/><b>{Math.round((selectedClip?.volume??1)*100)}%</b></label>:<label className="inspector-range">Source audio<input type="range" min="0" max="1" step=".01" value={selectedClip?.sourceAudioVolume??1} disabled={!hasTimelineSelection||selectedClip.kind!=='video'||selectedTrackIndex===1} onChange={e=>onUpdateClip({sourceAudioVolume:Number(e.target.value)})}/><b>{Math.round((selectedClip?.sourceAudioVolume??1)*100)}%</b></label>}
    </details>
    {selectedTrackIndex!==1&&<details className="inspector-section" open><summary><span>Transitions</span><small>CLIP FADES</small></summary>
      <div className="inspector-field-grid"><label>Fade In (sec)<input type="number" min="0" max="10" step=".1" value={selectedClip?.fadeIn??0} disabled={!hasTimelineSelection} onChange={e=>onUpdateClip({fadeIn:Math.max(0,Number(e.target.value)||0)})}/></label><label>Fade Out (sec)<input type="number" min="0" max="10" step=".1" value={selectedClip?.fadeOut??0} disabled={!hasTimelineSelection} onChange={e=>onUpdateClip({fadeOut:Math.max(0,Number(e.target.value)||0)})}/></label></div>
      <div className="inspector-inline-actions"><button disabled={!hasTimelineSelection} onClick={()=>onApplyTransition('fadeIn')}>Fade In .5s</button><button disabled={!hasTimelineSelection} onClick={()=>onApplyTransition('fadeOut')}>Fade Out .5s</button><button disabled={!hasTimelineSelection} onClick={()=>onApplyTransition('both')}>Both</button><button disabled={!hasTimelineSelection} onClick={()=>onApplyTransition('clear')}>Clear</button></div>
      <p className="inspector-note">Clip fades are supported. Cross-dissolves, wipes and other full transitions still require the effects engine.</p>
    </details>}
    <div className="inspector-footer-actions"><button disabled={!selectedClip?.clipId} onClick={onSplit}>Split at Playhead</button><button disabled={!selectedClip?.clipId} onClick={onRippleDelete}>Ripple Delete</button><button onClick={onAddCaption}>Add Title</button></div>
  </div>;
  if(workspace==='Shorts')return <div className="workspace-tool-page shorts-tools">
    {header('YouTube Shorts Studio','VERTICAL VIDEO WORKSPACE','The program monitor above is the live vertical preview. Select footage on the timeline, play it, and check your 9:16 framing before export.')}
    <div className="shorts-format-card"><div className="shorts-format-preview"><span>9:16</span><b>SHORTS</b></div><div><strong>Vertical video</strong><small>1080 × 1920 · 30 FPS recommended</small><small>{exportAspectRatio==='9:16'?'Vertical export selected':'Select vertical format before export'}</small></div></div>
    <div className="workspace-tool-heading"><strong>Format</strong><span>CANVAS</span></div>
    <div className="workspace-tool-actions"><button className="shorts-primary" onClick={()=>onSetAspectRatio('9:16')}>Set 9:16 Vertical</button><button onClick={()=>onSetAspectRatio('16:9')}>Switch to 16:9</button><button onClick={onOpenPublish}><Download size={12}/> Export settings</button></div>
    <div className="workspace-tool-heading"><strong>Text & subtitles</strong><span>{captionCount} ITEMS</span></div>
    <div className="workspace-tool-actions"><button onClick={onAddCaption}>+ Add title / caption</button><button onClick={onImportSRT}>Import SRT</button><button onClick={onExportSRT} disabled={!captionCount}>Export SRT</button></div>
    <div className="workspace-tool-heading"><strong>Shorts checklist</strong><span>BEFORE EXPORT</span></div>
    <ul className="shorts-checklist"><li>Start with a clear hook</li><li>Keep the subject inside the central safe area</li><li>Keep captions clear of bottom platform controls</li><li>Trim pauses and maintain intentional pacing</li><li>Review the vertical preview before exporting</li></ul>
    <p className="workspace-tool-copy">Use the Edit page for precise cuts, audio, graphics, and overlays. Export creates a local MP4; upload it to YouTube through YouTube Studio.</p>
    <div className="workspace-tool-actions"><button onClick={()=>onSetWorkspace('Edit')}><Scissors size={12}/> Return to Edit</button><button onClick={onOpenPublish}><Download size={12}/> Publish Shorts</button></div>
  </div>;
  if(workspace==='Fusion')return <div className="workspace-tool-page">
    {header('Fusion Compositing','NODE WORKSPACE','Use the current overlay transform controls to position and blend layered footage.')}
    <div className="fusion-node-flow">{['Media In','Transform','Merge','Media Out'].map((node,i)=><React.Fragment key={node}>{i>0&&<span className="fusion-node-arrow">→</span>}<button className={'fusion-node '+(activeNode===node?'active':'')} onClick={()=>setActiveNode(node)}>{node}</button></React.Fragment>)}</div>
    <div className="workspace-tool-heading"><strong>{activeNode} Node</strong><span>SELECTED</span></div>
    <p className="workspace-tool-copy">{activeNode==='Transform'?'Adjust scale, position and opacity for selected V2 overlays in the Inspector.':activeNode==='Merge'?'Composite an overlay above the main video track.':'Connect media through the current compositing chain.'}</p>
    <p className="workspace-tool-copy">This is the first node-workspace interface; a full node-based effects engine is not implemented yet.</p>
    <div className="workspace-tool-actions"><button onClick={()=>onSetWorkspace('Edit')}>Back to Edit</button><button onClick={()=>onSetWorkspace('Color')}>Color Page →</button></div>
  </div>;
  if(workspace==='Color')return <div className="workspace-tool-page resolve-color-page">
    {header('Color','PRIMARY CORRECTION','Select a timeline video clip. Adjustments update its live program preview.')}
    <div className="workspace-stat-grid"><div className="workspace-stat"><b>{selectedClip?.kind==='video'?'VIDEO':'—'}</b><span>Selected clip</span></div><div className="workspace-stat"><b>{Number(selectedClip?.color?.contrast??1).toFixed(2)}</b><span>Contrast</span></div><div className="workspace-stat"><b>{Number(selectedClip?.color?.saturation??1).toFixed(2)}</b><span>Saturation</span></div></div>
    {selectedClip?.kind==='video'?<><div className="workspace-tool-heading"><strong>Primary Wheels · Basic</strong><span>LIVE IMAGE ADJUSTMENT</span></div>
      <label className="workspace-tool-copy">Exposure / Brightness <input type="range" min="-.5" max=".5" step=".01" value={selectedClip.color?.brightness??0} onChange={e=>onUpdateClip({color:{...(selectedClip.color||{}),brightness:Number(e.target.value)}})}/> {Number(selectedClip.color?.brightness??0).toFixed(2)}</label>
      <label className="workspace-tool-copy">Contrast <input type="range" min=".5" max="2" step=".01" value={selectedClip.color?.contrast??1} onChange={e=>onUpdateClip({color:{...(selectedClip.color||{}),contrast:Number(e.target.value)}})}/> {Number(selectedClip.color?.contrast??1).toFixed(2)}</label>
      <label className="workspace-tool-copy">Saturation <input type="range" min="0" max="2" step=".01" value={selectedClip.color?.saturation??1} onChange={e=>onUpdateClip({color:{...(selectedClip.color||{}),saturation:Number(e.target.value)}})}/> {Number(selectedClip.color?.saturation??1).toFixed(2)}</label>
      <label className="workspace-tool-copy">Temperature <input type="range" min="0" max="1" step=".01" value={selectedClip.color?.temperature??0} onChange={e=>onUpdateClip({color:{...(selectedClip.color||{}),temperature:Number(e.target.value)}})}/> {Number(selectedClip.color?.temperature??0).toFixed(2)}</label>
      <label className="workspace-tool-copy">Hue <input type="range" min="-180" max="180" step="1" value={selectedClip.color?.hue??0} onChange={e=>onUpdateClip({color:{...(selectedClip.color||{}),hue:Number(e.target.value)}})}/> {Number(selectedClip.color?.hue??0)}°</label>
      <div className="workspace-tool-actions"><button onClick={()=>onUpdateClip({color:{brightness:0,contrast:1,saturation:1,temperature:0,hue:0}})}>Reset Grade</button><button onClick={()=>onUpdateClip({color:{brightness:-.04,contrast:1.18,saturation:1.12,temperature:.12,hue:0}})}>Cinematic</button><button onClick={()=>onUpdateClip({color:{brightness:.04,contrast:1.12,saturation:1.45,temperature:0,hue:0}})}>Vivid</button><button onClick={()=>onUpdateClip({color:{brightness:0,contrast:1.12,saturation:0,temperature:0,hue:0}})}>Monochrome</button></div></>:<div className="workspace-empty">Select a video clip on the timeline to enable primary correction.</div>}
    <p className="workspace-tool-copy">These are clip-level preview adjustments. Professional scopes, node grading and advanced color science are not implemented yet.</p>
    <div className="workspace-tool-actions"><button onClick={()=>onSetWorkspace('Edit')}>Edit Page</button><button onClick={()=>onSetWorkspace('Deliver')}><Download size={12}/> Deliver</button></div>
  </div>;
  if(workspace==='Fairlight')return <div className="workspace-tool-page resolve-fairlight-page">
    {header('Fairlight','AUDIO MIXER','Select an audio clip to adjust clip gain, pan and basic tone controls.')}
    <div className="workspace-stat-grid"><div className="workspace-stat"><b>{audioFiles.length}</b><span>Audio assets</span></div><div className="workspace-stat"><b>{audioClips.length}</b><span>Timeline clips</span></div><div className="workspace-stat"><b>{tracks.filter(t=>(t.name||'').startsWith('A')).length}</b><span>Audio tracks</span></div></div>
    <div className="workspace-clip-list">{audioClips.length?audioClips.map(clip=><button key={clip.clipId} className={'workspace-clip '+(selectedClip?.clipId===clip.clipId?'selected':'')} onClick={()=>onSelectClip(clip)}><span>{clip.name}</span><small>{Math.round((clip.volume??1)*100)}%</small></button>):<div className="workspace-empty">Import audio in Media and add it to an audio track.</div>}</div>
    {selectedClip?.kind==='audio'?<><div className="workspace-tool-heading"><strong>Channel Strip</strong><span>SELECTED CLIP</span></div>
      <label className="workspace-tool-copy">Clip gain <input type="range" min="0" max="2" step=".01" value={selectedClip.volume??1} onChange={e=>onUpdateClip({volume:Number(e.target.value)})}/> {Math.round((selectedClip.volume??1)*100)}%</label>
      <label className="workspace-tool-copy">Pan <input type="range" min="-1" max="1" step=".01" value={selectedClip.pan??0} onChange={e=>onUpdateClip({pan:Number(e.target.value)})}/> {Number(selectedClip.pan??0).toFixed(2)}</label>
      <label className="workspace-tool-copy">Fade In <input type="range" min="0" max="5" step=".05" value={selectedClip.fadeIn??0} onChange={e=>onUpdateClip({fadeIn:Number(e.target.value)})}/> {Number(selectedClip.fadeIn??0).toFixed(2)}s</label>
      <label className="workspace-tool-copy">Fade Out <input type="range" min="0" max="5" step=".05" value={selectedClip.fadeOut??0} onChange={e=>onUpdateClip({fadeOut:Number(e.target.value)})}/> {Number(selectedClip.fadeOut??0).toFixed(2)}s</label>
      <label className="workspace-tool-copy">Bass EQ <input type="range" min="-12" max="12" step="1" value={selectedClip.bass??0} onChange={e=>onUpdateClip({bass:Number(e.target.value)})}/> {Number(selectedClip.bass??0)} dB</label>
      <label className="workspace-tool-copy">Treble EQ <input type="range" min="-12" max="12" step="1" value={selectedClip.treble??0} onChange={e=>onUpdateClip({treble:Number(e.target.value)})}/> {Number(selectedClip.treble??0)} dB</label>
      <label className="workspace-tool-copy"><input type="checkbox" checked={!!selectedClip.muted} onChange={e=>onUpdateClip({muted:e.target.checked})}/> Mute clip</label>
      <div className="workspace-tool-actions"><button onClick={()=>onUpdateClip({volume:1,pan:0,fadeIn:0,fadeOut:0,bass:0,treble:0,muted:false})}>Reset Channel</button></div></>:<div className="workspace-empty">Choose an audio clip in the list or timeline to edit its channel strip.</div>}
    <div className="workspace-tool-actions"><button onClick={()=>onSetWorkspace('Edit')}>Return to Edit</button></div>
  </div>;
  if(workspace==='Deliver')return <div className="workspace-tool-page">
    {header('Deliver','EXPORT WORKSPACE','Choose a render preset, export your MP4, and review the completed file.')}
    <div className="workspace-stat-grid"><div className="workspace-stat"><b>{videoClips.length}</b><span>Video clips</span></div><div className="workspace-stat"><b>{Math.round(Math.max(0,...tracks.flatMap(t=>(t.clips||[]).map(c=>(Number(c.timelineStart)||0)+(Number(c.duration)||0)))))}s</b><span>Sequence length</span></div><div className="workspace-stat"><b>MP4</b><span>Current format</span></div></div>
    <div className="workspace-tool-actions"><button onClick={onOpenPublish}><Download size={12}/> Open Export Settings</button><button onClick={()=>onSetWorkspace('Edit')}>Back to Edit</button></div>
  </div>;
  return <div className="workspace-tool-page">{header('Media','MEDIA MANAGEMENT','Import and organize your video, image and audio assets in the Media Pool.')}</div>;
}
