import {
  Brush, Camera, Check, ChevronDown, CircleHelp, createElement, Eraser,
  FolderOpen, Image, Maximize, Minimize, PaintBucket, Pause, Pipette, Play, Redo2, RotateCcw,
  Save, Search, Settings, Sparkles, Square, StepForward, Trash2, Undo2, X, type IconNode
} from 'lucide'
import { categories } from './materials'

export function icon(glyph: IconNode, size = 20, fill = false) {
  return createElement(glyph, {
    width: size, height: size, 'stroke-width': 1.85, 'aria-hidden': 'true',
    ...(fill && { fill: 'currentColor' }),
  }).outerHTML
}

const diagonal = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 18 18 6"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/></svg>'
export const tools = [
  ['brush', 'Brush', 'B', icon(Brush, 21)],
  ['eraser', 'Eraser', 'E', icon(Eraser, 21)],
  ['line', 'Line', 'L', diagonal],
  ['box', 'Box', 'R', icon(Square, 20)],
  ['fill', 'Fill', 'F', icon(PaintBucket, 21)],
  ['pick', 'Pick', 'I', icon(Pipette, 21)],
] as const
export type Tool = typeof tools[number][0]
export const pauseIcon = icon(Pause, 17, true)
export const playIcon = icon(Play, 17, true)
export const fullIcon = icon(Maximize, 18)
export const exitIcon = icon(Minimize, 18)
export const closeIcon = icon(X, 19)
export const chevron = icon(ChevronDown, 15)
export const check = icon(Check, 16)
export const removeIcon = icon(Trash2, 17)

export function shell() {
  return `
  <header>
    <div class="brand"><img src="/grainbox.svg" width="35" height="35" alt="">Grainbox</div>
    <div class="divider"></div>
    <button id="scene" class="scene-picker" aria-haspopup="dialog">
      ${icon(Image, 18)}<span id="scene-name">Twilight Basin</span>${chevron}
    </button>
    <div class="spacer"></div>
    <nav aria-label="World actions">
      <button id="guide" class="icon-btn" aria-label="How to play" data-tip="How to play (?)">${icon(CircleHelp, 21)}</button>
      <button id="settings" class="icon-btn" aria-label="Settings" data-tip="Settings">${icon(Settings, 21)}</button>
      <div class="divider"></div>
      <button id="load" class="action secondary" aria-label="Load world">${icon(FolderOpen, 18)}<span>Load</span></button>
      <button id="save" class="action primary" aria-label="Save world">${icon(Save, 17)}<span>Save</span></button>
    </nav>
  </header>
  <main>
    <section class="workspace" aria-label="World editor">
      <div id="stage">
        <canvas id="world" width="360" height="216" aria-label="Particle sandbox. Draw with the selected material." tabindex="0"></canvas>
        <canvas id="preview" aria-hidden="true"></canvas>
        <div class="hud playback">
          <button id="toggle" class="transport" aria-label="Pause" data-tip="Pause (Space)">${pauseIcon}</button>
          <button id="step" aria-label="Step one frame" data-tip="Step one frame (.)">${icon(StepForward, 17, true)}</button>
          <span class="divider"></span>
          <button id="speed" aria-label="Simulation speed" aria-expanded="false"><span id="rate">1×</span>${chevron}</button>
          <span class="divider"></span>
          <button id="restart" aria-label="Restart scene" data-tip="Restart scene">${icon(RotateCcw, 17)}</button>
          <div id="speeds" class="popover" hidden>
            ${[0.25,0.5,1,1.5,2].map(n => `<button data-speed="${n}" aria-pressed="${n===1}">${n}×${check}</button>`).join('')}
          </div>
        </div>
        <div class="hud display-actions">
          <button id="snapshot" aria-label="Download image" data-tip="Download image">${icon(Camera, 19)}</button>
          <span class="divider"></span>
          <button id="expand" aria-label="Fullscreen" data-tip="Fullscreen (G)">${fullIcon}</button>
        </div>
        <div class="hud metrics">
          <span id="dot"></span><span id="fps">Live</span><span class="divider"></span>
          <span id="count"></span>
        </div>
        <div id="toast" role="status" hidden></div>
      </div>
      <section class="panel toolbar" aria-label="Drawing controls">
        <div class="tool-list" aria-label="Drawing tools" role="group">
          ${tools.map(([name,label,key,image]) => `<button data-tool="${name}" data-tip="${label} (${key})" aria-pressed="${name==='brush'}">${image}<span>${label}</span></button>`).join('')}
        </div>
        <div class="divider"></div>
        <label class="brush-size">
          <span>Size <output for="size">6 px</output></span>
          <input type="range" id="size" aria-label="Brush size" value="6" min="1" max="32" />
        </label>
        <div class="divider"></div>
        <div class="history">
          <button id="undo" class="icon-btn" aria-label="Undo" data-tip="Undo (⌘/Ctrl Z)" disabled>${icon(Undo2, 21)}</button>
          <button id="redo" class="icon-btn" aria-label="Redo" data-tip="Redo (⌘/Ctrl Shift Z)" disabled>${icon(Redo2, 21)}</button>
        </div>
        <div class="divider"></div>
        <button id="clear" class="danger" aria-label="Clear canvas" data-tip="Clear canvas">${icon(Trash2, 19)}<span>Clear</span></button>
      </section>
    </section>
    <aside class="panel" aria-label="Material palette">
      <div class="aside-title">
        <h1>Materials<span id="total"></span></h1>
        <button id="new-materials" class="new-filter" data-category="New" aria-label="New materials" data-tip="Show the 30 new materials" aria-pressed="false">${icon(Sparkles,14)}<span>New</span></button>
        <button id="search" class="icon-btn" aria-label="Search materials" data-tip="Search materials (/)">${icon(Search, 19)}</button>
        <div id="search-area" hidden>${icon(Search, 18)}<input id="query" placeholder="Search materials" aria-label="Material name" autocomplete="off"><button id="stop-search" class="icon-btn" aria-label="Close search">${closeIcon}</button></div>
      </div>
      <div class="filters" role="group" aria-label="Filter materials">
        ${categories.map(cat => `<button data-category="${cat}" aria-pressed="${cat==='All'}">${cat}</button>`).join('')}
      </div>
      <div id="palette" tabindex="-1"></div>
    </aside>
  </main>
  <div id="tip" role="tooltip" hidden></div>
  <dialog aria-labelledby="dialog-title"></dialog>`
}
