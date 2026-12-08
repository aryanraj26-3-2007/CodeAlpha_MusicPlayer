/**
 * Nocturne Music Player — Vanilla JavaScript (HTML5 Audio API)
 */

const DEFAULT_COVER = './assets/images/velvet-meridian.jpg';

const DEFAULT_PLAYLIST = [
  {
    id: 'track-velvet-meridian',
    title: 'Velvet Meridian',
    artist: 'Elena Vance',
    album: 'Midnight Acoustics',
    year: '2026',
    artwork: './assets/images/velvet-meridian.jpg',
    src: './assets/music/velvet-meridian.wav',
    duration: 24,
  },
  {
    id: 'track-solstice-drift',
    title: 'Solstice Drift',
    artist: 'Kaito Takahashi',
    album: 'Kyoto Tape Loops',
    year: '2026',
    artwork: './assets/images/solstice-drift.jpg',
    src: './assets/music/solstice-drift.wav',
    duration: 26,
  },
  {
    id: 'track-amber-circuit',
    title: 'Amber Circuit',
    artist: 'Nora & The Wires',
    album: 'Modular Bloom',
    year: '2026',
    artwork: './assets/images/amber-circuit.jpg',
    src: './assets/music/amber-circuit.wav',
    duration: 22,
  },
  {
    id: 'track-coastal-nocturne',
    title: 'Coastal Nocturne',
    artist: 'Julian Mercer',
    album: 'Tidal Echoes',
    year: '2026',
    artwork: './assets/images/coastal-nocturne.jpg',
    src: './assets/music/coastal-nocturne.wav',
    duration: 28,
  },
  {
    id: 'track-paper-lanterns',
    title: 'Paper Lanterns',
    artist: 'Soraia',
    album: 'Late Night Espresso',
    year: '2026',
    artwork: './assets/images/paper-lanterns.jpg',
    src: './assets/music/paper-lanterns.wav',
    duration: 24,
  },
  {
    id: 'track-northern-static',
    title: 'Northern Static',
    artist: 'Haldor',
    album: 'Fjord Ambient Works',
    year: '2026',
    artwork: './assets/images/northern-static.jpg',
    src: './assets/music/northern-static.wav',
    duration: 26,
  },
];

const STORAGE_KEYS = {
  VOLUME: 'nocturne_volume',
  MUTED: 'nocturne_muted',
  SHUFFLE: 'nocturne_shuffle',
  REPEAT: 'nocturne_repeat',
  AUTOPLAY: 'nocturne_autoplay',
  CUSTOM_TRACKS: 'nocturne_custom_tracks',
};

// Application State
const state = {
  playlist: [],
  currentIndex: 0,
  isPlaying: false,
  isSeeking: false,
  shuffle: false,
  repeatMode: 'off', // 'off' | 'all' | 'one'
  autoplay: true,
  volume: 0.8,
  muted: false,
  searchQuery: '',
  sourceTab: 'file',
};

// HTML5 Audio Instance
const audio = new Audio();
audio.preload = 'metadata';

// Optional Web Audio API Analyser for live spectrum bars
let audioCtx = null;
let analyser = null;
let frequencyData = null;
let visualizerRafId = null;

// DOM Elements
const els = {
  vinylDisc: document.getElementById('vinyl-disc'),
  trackArtwork: document.getElementById('track-artwork'),
  artworkFallback: document.getElementById('artwork-fallback'),
  fallbackTitle: document.getElementById('fallback-title'),
  trackTitle: document.getElementById('track-title'),
  trackArtist: document.getElementById('track-artist'),
  trackAlbum: document.getElementById('track-album'),
  trackYear: document.getElementById('track-year'),
  visualizer: document.getElementById('visualizer'),
  visualizerBars: Array.from(document.querySelectorAll('#visualizer span')),

  errorBanner: document.getElementById('audio-error-banner'),
  errorMessage: document.getElementById('audio-error-message'),
  errorSkipBtn: document.getElementById('error-skip-btn'),
  errorDismissBtn: document.getElementById('error-dismiss-btn'),

  progressSlider: document.getElementById('progress-slider'),
  progressFill: document.getElementById('progress-fill'),
  seekTooltip: document.getElementById('seek-tooltip'),
  currentTime: document.getElementById('current-time'),
  totalDuration: document.getElementById('total-duration'),

  playPauseBtn: document.getElementById('play-pause-btn'),
  iconPlay: document.getElementById('icon-play'),
  iconPause: document.getElementById('icon-pause'),
  prevBtn: document.getElementById('prev-btn'),
  nextBtn: document.getElementById('next-btn'),
  shuffleBtn: document.getElementById('shuffle-btn'),
  repeatBtn: document.getElementById('repeat-btn'),
  repeatOneBadge: document.getElementById('repeat-one-badge'),

  muteBtn: document.getElementById('mute-btn'),
  iconVolHigh: document.getElementById('icon-vol-high'),
  iconVolLow: document.getElementById('icon-vol-low'),
  iconVolMuted: document.getElementById('icon-vol-muted'),
  volumeSlider: document.getElementById('volume-slider'),
  volumeFill: document.getElementById('volume-fill'),
  volumeValue: document.getElementById('volume-value'),

  playlistList: document.getElementById('playlist-list'),
  playlistSummary: document.getElementById('playlist-summary'),
  playlistSearch: document.getElementById('playlist-search'),
  playlistEmpty: document.getElementById('playlist-empty'),
  playlistEmptyMsg: document.getElementById('playlist-empty-msg'),
  emptyActionBtn: document.getElementById('empty-action-btn'),
  autoplayCheckbox: document.getElementById('autoplay-checkbox'),
  resetPlaylistBtn: document.getElementById('reset-playlist-btn'),

  openModalBtn: document.getElementById('open-add-track-btn'),
  closeModalBtn: document.getElementById('close-modal-btn'),
  cancelModalBtn: document.getElementById('cancel-modal-btn'),
  modal: document.getElementById('add-track-modal'),
  addTrackForm: document.getElementById('add-track-form'),
  formTabs: Array.from(document.querySelectorAll('.form-tab')),
  sourceFilePanel: document.getElementById('source-file-panel'),
  sourceUrlPanel: document.getElementById('source-url-panel'),
  trackFileInput: document.getElementById('track-file-input'),
  trackSrcInput: document.getElementById('track-src-input'),
  trackTitleInput: document.getElementById('track-title-input'),
  trackArtistInput: document.getElementById('track-artist-input'),
  trackAlbumInput: document.getElementById('track-album-input'),
  trackCoverInput: document.getElementById('track-cover-input'),
  modalFormError: document.getElementById('modal-form-error'),
};

/**
 * Format seconds into M:SS
 */
function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Safely escape HTML text
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Initialize Web Audio API analyser safely after user gesture
 */
function ensureAudioAnalyser() {
  if (analyser || !window.AudioContext) return;
  try {
    audioCtx = new window.AudioContext();
    const source = audioCtx.createMediaElementSource(audio);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    source.connect(analyser);
    analyser.connect(audioCtx.destination);
    frequencyData = new Uint8Array(analyser.frequencyBinCount);
  } catch {
    // Fallback gracefully if MediaElementSource cannot attach
    analyser = null;
  }
}

function renderVisualizerFrame() {
  if (!state.isPlaying) {
    els.visualizer.classList.remove('is-active');
    els.visualizerBars.forEach((bar) => {
      bar.style.height = '4px';
    });
    visualizerRafId = null;
    return;
  }

  els.visualizer.classList.add('is-active');

  if (analyser && frequencyData) {
    analyser.getByteFrequencyData(frequencyData);
    els.visualizerBars.forEach((bar, i) => {
      const bin = frequencyData[Math.min(i, frequencyData.length - 1)] || 0;
      const height = 4 + Math.round((bin / 255) * 24);
      bar.style.height = `${height}px`;
    });
  } else {
    const now = performance.now() / 160;
    els.visualizerBars.forEach((bar, i) => {
      const wave = Math.abs(Math.sin(now + i * 0.45));
      const height = 5 + Math.round(wave * 18);
      bar.style.height = `${height}px`;
    });
  }

  visualizerRafId = requestAnimationFrame(renderVisualizerFrame);
}

/**
 * Core Playback API: play(), pause(), nextSong(), previousSong()
 */
export async function play() {
  if (state.playlist.length === 0) return;

  hideErrorBanner();
  ensureAudioAnalyser();

  if (audioCtx && audioCtx.state === 'suspended') {
    try {
      await audioCtx.resume();
    } catch {
      // Ignore resume error
    }
  }

  try {
    await audio.play();
    state.isPlaying = true;
    syncPlaybackUI();
  } catch (err) {
    // Handle missing/unsupported audio or blocked playback cleanly
    if (err && err.name !== 'AbortError') {
      state.isPlaying = false;
      syncPlaybackUI();
      showErrorBanner(`Could not play "${getCurrentTrack()?.title || 'track'}". Check that the audio file exists and is supported.`);
    }
  }
}

export function pause() {
  audio.pause();
  state.isPlaying = false;
  syncPlaybackUI();
}

export function nextSong(fromAutoEnd = false) {
  if (state.playlist.length === 0) return;

  if (fromAutoEnd && state.repeatMode === 'one') {
    audio.currentTime = 0;
    play();
    return;
  }

  let nextIndex;
  if (state.shuffle && state.playlist.length > 1) {
    do {
      nextIndex = Math.floor(Math.random() * state.playlist.length);
    } while (nextIndex === state.currentIndex);
  } else {
    nextIndex = state.currentIndex + 1;
    if (nextIndex >= state.playlist.length) {
      if (fromAutoEnd && state.repeatMode === 'off') {
        // Stop cleanly at end of playlist when repeat is off
        audio.currentTime = 0;
        pause();
        updateProgressUI(0, audio.duration || getCurrentTrack()?.duration || 0);
        return;
      }
      nextIndex = 0;
    }
  }

  loadSong(nextIndex, true);
}

export function previousSong() {
  if (state.playlist.length === 0) return;

  // Restart current track if more than 3 seconds elapsed
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    updateProgressUI(0, audio.duration || getCurrentTrack()?.duration || 0);
    return;
  }

  let prevIndex;
  if (state.shuffle && state.playlist.length > 1) {
    do {
      prevIndex = Math.floor(Math.random() * state.playlist.length);
    } while (prevIndex === state.currentIndex);
  } else {
    prevIndex = (state.currentIndex - 1 + state.playlist.length) % state.playlist.length;
  }

  loadSong(prevIndex, state.isPlaying);
}

function getCurrentTrack() {
  return state.playlist[state.currentIndex] || null;
}

/**
 * Load track into HTML5 Audio element and update player UI
 */
function loadSong(index, autoPlay = false) {
  if (state.playlist.length === 0) {
    audio.removeAttribute('src');
    audio.load();
    state.isPlaying = false;
    renderEmptyPlayer();
    renderPlaylist();
    return;
  }

  const safeIndex = Math.max(0, Math.min(index, state.playlist.length - 1));
  state.currentIndex = safeIndex;
  const track = state.playlist[safeIndex];

  hideErrorBanner();
  audio.src = track.src;
  audio.load();

  els.trackTitle.textContent = track.title;
  els.trackArtist.textContent = track.artist;
  els.trackAlbum.textContent = track.album || 'Single';
  els.trackYear.textContent = track.year || '2026';

  updateArtwork(track.artwork, track.title);
  updateProgressUI(0, track.duration || 0);
  renderPlaylist();

  document.title = `${track.title} · ${track.artist} — Nocturne`;

  if (autoPlay) {
    play();
  } else {
    state.isPlaying = false;
    syncPlaybackUI();
  }
}

function renderEmptyPlayer() {
  els.trackTitle.textContent = 'No Track Loaded';
  els.trackArtist.textContent = 'Playlist Empty';
  els.trackAlbum.textContent = 'Add a track or reset list';
  els.trackYear.textContent = '—';
  updateArtwork('', 'No Track Loaded');
  updateProgressUI(0, 0);
  syncPlaybackUI();
}

function updateArtwork(src, title) {
  els.fallbackTitle.textContent = title || 'Nocturne Audio';
  if (!src) {
    els.trackArtwork.hidden = true;
    els.artworkFallback.hidden = false;
    return;
  }
  els.trackArtwork.hidden = false;
  els.artworkFallback.hidden = true;
  els.trackArtwork.alt = `Album artwork for ${title}`;
  els.trackArtwork.src = src;
}

function syncPlaybackUI() {
  els.vinylDisc.classList.toggle('is-playing', state.isPlaying);
  els.iconPlay.hidden = state.isPlaying;
  els.iconPause.hidden = !state.isPlaying;
  els.playPauseBtn.setAttribute('aria-label', state.isPlaying ? 'Pause' : 'Play');

  if (state.isPlaying && !visualizerRafId) {
    visualizerRafId = requestAnimationFrame(renderVisualizerFrame);
  }

  // Update active playing equalizer state in playlist
  const items = els.playlistList.querySelectorAll('.playlist-item');
  items.forEach((item) => {
    const itemIndex = Number(item.dataset.index);
    const isCurrent = itemIndex === state.currentIndex;
    item.classList.toggle('is-active', isCurrent);
    item.classList.toggle('is-playing', isCurrent && state.isPlaying);
  });
}

function updateProgressUI(current, duration) {
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const safeCurrent = Number.isFinite(current) && current >= 0 ? Math.min(current, safeDuration || current) : 0;
  const percent = safeDuration > 0 ? Math.min(100, (safeCurrent / safeDuration) * 100) : 0;

  if (!state.isSeeking) {
    els.progressSlider.max = safeDuration > 0 ? String(safeDuration) : '100';
    els.progressSlider.value = String(safeCurrent);
    els.progressFill.style.width = `${percent}%`;
    els.currentTime.textContent = formatTime(safeCurrent);
  }

  els.totalDuration.textContent = formatTime(safeDuration);
}

function updateVolumeUI() {
  const effectiveVolume = state.muted ? 0 : state.volume;
  audio.volume = state.volume;
  audio.muted = state.muted;

  els.volumeSlider.value = String(effectiveVolume);
  els.volumeFill.style.width = `${effectiveVolume * 100}%`;
  els.volumeValue.textContent = `${Math.round(effectiveVolume * 100)}%`;

  els.muteBtn.setAttribute('aria-pressed', String(state.muted));
  els.muteBtn.setAttribute('aria-label', state.muted ? 'Unmute audio' : 'Mute audio');

  els.iconVolMuted.hidden = !(state.muted || effectiveVolume === 0);
  els.iconVolLow.hidden = state.muted || effectiveVolume === 0 || effectiveVolume >= 0.5;
  els.iconVolHigh.hidden = state.muted || effectiveVolume < 0.5;
}

function toggleShuffle() {
  state.shuffle = !state.shuffle;
  els.shuffleBtn.classList.toggle('is-active', state.shuffle);
  els.shuffleBtn.setAttribute('aria-pressed', String(state.shuffle));
  localStorage.setItem(STORAGE_KEYS.SHUFFLE, String(state.shuffle));
}

function cycleRepeatMode() {
  const order = ['off', 'all', 'one'];
  const next = order[(order.indexOf(state.repeatMode) + 1) % order.length];
  state.repeatMode = next;
  syncRepeatUI();
  localStorage.setItem(STORAGE_KEYS.REPEAT, next);
}

function syncRepeatUI() {
  const mode = state.repeatMode;
  els.repeatBtn.dataset.repeatMode = mode;
  els.repeatBtn.classList.toggle('is-active', mode !== 'off');
  els.repeatOneBadge.hidden = mode !== 'one';
  const labels = {
    off: 'Repeat mode: Off',
    all: 'Repeat mode: Repeat All',
    one: 'Repeat mode: Repeat One',
  };
  els.repeatBtn.setAttribute('aria-label', labels[mode]);
  els.repeatBtn.title = `${labels[mode]} (R)`;
}

function showErrorBanner(message) {
  els.errorMessage.textContent = message;
  els.errorBanner.hidden = false;
}

function hideErrorBanner() {
  els.errorBanner.hidden = true;
}

/**
 * Render Playlist Items and Summary
 */
function renderPlaylist() {
  const query = state.searchQuery.trim().toLowerCase();
  const filtered = state.playlist
    .map((track, index) => ({ track, index }))
    .filter(({ track }) => {
      if (!query) return true;
      return (
        track.title.toLowerCase().includes(query) ||
        track.artist.toLowerCase().includes(query) ||
        (track.album || '').toLowerCase().includes(query)
      );
    });

  const totalSecs = state.playlist.reduce((sum, t) => sum + (Number.isFinite(t.duration) ? t.duration : 0), 0);
  const trackWord = state.playlist.length === 1 ? 'track' : 'tracks';
  els.playlistSummary.textContent = `${state.playlist.length} ${trackWord} · ${formatTime(totalSecs)} total`;

  els.playlistList.innerHTML = '';

  if (filtered.length === 0) {
    els.playlistEmpty.hidden = false;
    if (state.playlist.length === 0) {
      els.playlistEmptyMsg.textContent = 'Your playlist is empty.';
      els.emptyActionBtn.textContent = 'Restore Default Tracks';
    } else {
      els.playlistEmptyMsg.textContent = `No songs matching "${state.searchQuery}".`;
      els.emptyActionBtn.textContent = 'Clear Filter';
    }
    return;
  }

  els.playlistEmpty.hidden = true;

  filtered.forEach(({ track, index }) => {
    const isActive = index === state.currentIndex;
    const li = document.createElement('li');
    li.className = `playlist-item${isActive ? ' is-active' : ''}${isActive && state.isPlaying ? ' is-playing' : ''}`;
    li.dataset.index = String(index);
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(isActive));
    li.tabIndex = 0;

    li.innerHTML = `
      <span class="playlist-item__index">
        ${
          isActive
            ? '<span class="mini-eq" aria-hidden="true"><i></i><i></i><i></i></span>'
            : String(index + 1).padStart(2, '0')
        }
      </span>
      <img
        class="playlist-item__thumb"
        src="${escapeHtml(track.artwork || DEFAULT_COVER)}"
        alt="${escapeHtml(track.title)} artwork"
        referrerpolicy="no-referrer"
      />
      <div class="playlist-item__info">
        <p class="playlist-item__title">${escapeHtml(track.title)}</p>
        <p class="playlist-item__meta">${escapeHtml(track.artist)} · ${escapeHtml(track.album || 'Single')}</p>
      </div>
      <span class="playlist-item__duration">${track.duration ? formatTime(track.duration) : '--:--'}</span>
      <button
        type="button"
        class="playlist-item__remove"
        data-remove-index="${index}"
        aria-label="Remove ${escapeHtml(track.title)} from playlist"
        title="Remove track"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    `;

    // Fallback if thumbnail fails to load
    const thumb = li.querySelector('.playlist-item__thumb');
    thumb.addEventListener('error', () => {
      thumb.src = DEFAULT_COVER;
    }, { once: true });

    li.addEventListener('click', (e) => {
      const removeBtn = e.target.closest('[data-remove-index]');
      if (removeBtn) {
        e.stopPropagation();
        removeTrackFromPlaylist(Number(removeBtn.dataset.removeIndex));
        return;
      }
      if (index === state.currentIndex) {
        state.isPlaying ? pause() : play();
      } else {
        loadSong(index, true);
      }
    });

    li.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        loadSong(index, true);
      }
    });

    els.playlistList.appendChild(li);
  });
}

function removeTrackFromPlaylist(index) {
  if (index < 0 || index >= state.playlist.length) return;
  const wasPlaying = state.isPlaying;
  const removed = state.playlist[index];

  if (removed && removed.isObjectUrl && removed.src.startsWith('blob:')) {
    URL.revokeObjectURL(removed.src);
  }

  state.playlist.splice(index, 1);
  saveCustomTracks();

  if (state.playlist.length === 0) {
    loadSong(0, false);
    return;
  }

  if (index === state.currentIndex) {
    const nextIdx = index >= state.playlist.length ? 0 : index;
    loadSong(nextIdx, wasPlaying);
  } else {
    if (index < state.currentIndex) {
      state.currentIndex -= 1;
    }
    renderPlaylist();
  }
}

function resetPlaylist() {
  state.playlist.forEach((t) => {
    if (t.isObjectUrl && t.src.startsWith('blob:')) {
      URL.revokeObjectURL(t.src);
    }
  });
  localStorage.removeItem(STORAGE_KEYS.CUSTOM_TRACKS);
  state.playlist = DEFAULT_PLAYLIST.map((t) => ({ ...t }));
  state.searchQuery = '';
  els.playlistSearch.value = '';
  loadSong(0, false);
}

function saveCustomTracks() {
  const customOnly = state.playlist.filter((t) => t.isCustom && !t.isObjectUrl);
  try {
    localStorage.setItem(STORAGE_KEYS.CUSTOM_TRACKS, JSON.stringify(customOnly));
  } catch {
    // Ignore storage quota issues
  }
}

/**
 * Modal Controls for Adding Tracks
 */
function openAddModal() {
  els.modalFormError.hidden = true;
  els.addTrackForm.reset();
  setModalTab('file');
  els.modal.hidden = false;
  els.trackTitleInput.focus();
}

function closeAddModal() {
  els.modal.hidden = true;
}

function setModalTab(tab) {
  state.sourceTab = tab;
  els.formTabs.forEach((btn) => {
    const active = btn.dataset.sourceTab === tab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  els.sourceFilePanel.hidden = tab !== 'file';
  els.sourceUrlPanel.hidden = tab !== 'url';
}

function handleAddTrackSubmit(e) {
  e.preventDefault();
  els.modalFormError.hidden = true;

  const title = els.trackTitleInput.value.trim();
  const artist = els.trackArtistInput.value.trim();
  const album = els.trackAlbumInput.value.trim() || 'Custom Session';

  if (!title || !artist) {
    els.modalFormError.textContent = 'Please provide both a song title and artist name.';
    els.modalFormError.hidden = false;
    return;
  }

  let src = '';
  let isObjectUrl = false;

  if (state.sourceTab === 'file') {
    const file = els.trackFileInput.files && els.trackFileInput.files[0];
    if (!file) {
      els.modalFormError.textContent = 'Please select an audio file from your computer.';
      els.modalFormError.hidden = false;
      return;
    }
    src = URL.createObjectURL(file);
    isObjectUrl = true;
  } else {
    src = els.trackSrcInput.value.trim();
    if (!src) {
      els.modalFormError.textContent = 'Please enter an audio file path or URL.';
      els.modalFormError.hidden = false;
      return;
    }
  }

  let artwork = DEFAULT_COVER;
  const coverFile = els.trackCoverInput.files && els.trackCoverInput.files[0];
  if (coverFile) {
    artwork = URL.createObjectURL(coverFile);
  }

  const newTrack = {
    id: `custom-${Date.now()}`,
    title,
    artist,
    album,
    year: String(new Date().getFullYear()),
    artwork,
    src,
    duration: 0,
    isCustom: true,
    isObjectUrl,
  };

  state.playlist.push(newTrack);
  saveCustomTracks();
  closeAddModal();
  loadSong(state.playlist.length - 1, true);
}

/**
 * Bind HTML5 Audio Events & UI Listeners
 */
function bindEvents() {
  // HTML5 Audio API Events
  audio.addEventListener('loadedmetadata', () => {
    const track = getCurrentTrack();
    if (track && Number.isFinite(audio.duration) && audio.duration > 0) {
      track.duration = Math.round(audio.duration);
      renderPlaylist();
    }
    updateProgressUI(audio.currentTime, audio.duration);
  });

  audio.addEventListener('timeupdate', () => {
    updateProgressUI(audio.currentTime, audio.duration || getCurrentTrack()?.duration || 0);
  });

  audio.addEventListener('ended', () => {
    if (state.repeatMode === 'one') {
      audio.currentTime = 0;
      play();
      return;
    }
    if (state.autoplay || state.repeatMode === 'all') {
      nextSong(true);
    } else {
      audio.currentTime = 0;
      pause();
    }
  });

  audio.addEventListener('error', () => {
    state.isPlaying = false;
    syncPlaybackUI();
    const track = getCurrentTrack();
    showErrorBanner(`Audio source unavailable for "${track?.title || 'this track'}".`);
  });

  // Artwork fallback handler
  els.trackArtwork.addEventListener('error', () => {
    els.trackArtwork.hidden = true;
    els.artworkFallback.hidden = false;
  });

  // Playback Controls
  els.playPauseBtn.addEventListener('click', () => {
    state.isPlaying ? pause() : play();
  });
  els.prevBtn.addEventListener('click', previousSong);
  els.nextBtn.addEventListener('click', () => nextSong(false));
  els.shuffleBtn.addEventListener('click', toggleShuffle);
  els.repeatBtn.addEventListener('click', cycleRepeatMode);

  // Seek Progress Bar
  els.progressSlider.addEventListener('input', () => {
    state.isSeeking = true;
    const val = Number(els.progressSlider.value);
    const max = Number(els.progressSlider.max) || 100;
    const pct = max > 0 ? (val / max) * 100 : 0;
    els.progressFill.style.width = `${pct}%`;
    els.currentTime.textContent = formatTime(val);
  });

  els.progressSlider.addEventListener('change', () => {
    const val = Number(els.progressSlider.value);
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = Math.min(val, audio.duration);
    }
    state.isSeeking = false;
  });

  els.progressSlider.addEventListener('mousemove', (e) => {
    const rect = els.progressSlider.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const max = Number(els.progressSlider.max) || 0;
    els.seekTooltip.textContent = formatTime(ratio * max);
    els.seekTooltip.style.left = `${ratio * 100}%`;
    els.seekTooltip.classList.add('is-visible');
  });

  els.progressSlider.addEventListener('mouseleave', () => {
    els.seekTooltip.classList.remove('is-visible');
  });

  // Volume & Mute Controls
  els.volumeSlider.addEventListener('input', () => {
    const nextVol = Number(els.volumeSlider.value);
    state.volume = nextVol;
    state.muted = nextVol === 0;
    updateVolumeUI();
    localStorage.setItem(STORAGE_KEYS.VOLUME, String(state.volume));
    localStorage.setItem(STORAGE_KEYS.MUTED, String(state.muted));
  });

  els.muteBtn.addEventListener('click', () => {
    state.muted = !state.muted;
    if (!state.muted && state.volume === 0) {
      state.volume = 0.6;
    }
    updateVolumeUI();
    localStorage.setItem(STORAGE_KEYS.MUTED, String(state.muted));
  });

  // Error Banner Actions
  els.errorSkipBtn.addEventListener('click', () => {
    hideErrorBanner();
    nextSong(false);
  });
  els.errorDismissBtn.addEventListener('click', hideErrorBanner);

  // Playlist Search, Autoplay, Reset
  els.playlistSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderPlaylist();
  });

  els.emptyActionBtn.addEventListener('click', () => {
    if (state.playlist.length === 0) {
      resetPlaylist();
    } else {
      state.searchQuery = '';
      els.playlistSearch.value = '';
      renderPlaylist();
    }
  });

  els.autoplayCheckbox.addEventListener('change', (e) => {
    state.autoplay = e.target.checked;
    localStorage.setItem(STORAGE_KEYS.AUTOPLAY, String(state.autoplay));
  });

  els.resetPlaylistBtn.addEventListener('click', resetPlaylist);

  // Modal Controls
  els.openModalBtn.addEventListener('click', openAddModal);
  els.closeModalBtn.addEventListener('click', closeAddModal);
  els.cancelModalBtn.addEventListener('click', closeAddModal);
  els.modal.addEventListener('click', (e) => {
    if (e.target === els.modal) closeAddModal();
  });
  els.formTabs.forEach((btn) => {
    btn.addEventListener('click', () => setModalTab(btn.dataset.sourceTab));
  });
  els.trackFileInput.addEventListener('change', () => {
    const file = els.trackFileInput.files && els.trackFileInput.files[0];
    if (file && !els.trackTitleInput.value.trim()) {
      els.trackTitleInput.value = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
    }
  });
  els.addTrackForm.addEventListener('submit', handleAddTrackSubmit);

  // Global Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.modal.hidden) {
      closeAddModal();
      return;
    }
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || !els.modal.hidden) return;

    if (e.code === 'Space') {
      e.preventDefault();
      state.isPlaying ? pause() : play();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (Number.isFinite(audio.duration)) {
        audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      audio.currentTime = Math.max(0, audio.currentTime - 5);
    } else if (e.key.toLowerCase() === 'm') {
      els.muteBtn.click();
    } else if (e.key.toLowerCase() === 's') {
      toggleShuffle();
    } else if (e.key.toLowerCase() === 'r') {
      cycleRepeatMode();
    } else if (e.key.toLowerCase() === 'n') {
      nextSong(false);
    } else if (e.key.toLowerCase() === 'p') {
      previousSong();
    }
  });
}

/**
 * Restore saved settings & custom tracks and initialize player
 */
function init() {
  const savedVol = Number(localStorage.getItem(STORAGE_KEYS.VOLUME));
  if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
    state.volume = savedVol;
  }
  state.muted = localStorage.getItem(STORAGE_KEYS.MUTED) === 'true';
  state.shuffle = localStorage.getItem(STORAGE_KEYS.SHUFFLE) === 'true';
  const savedRepeat = localStorage.getItem(STORAGE_KEYS.REPEAT);
  if (savedRepeat === 'off' || savedRepeat === 'all' || savedRepeat === 'one') {
    state.repeatMode = savedRepeat;
  }
  const savedAutoplay = localStorage.getItem(STORAGE_KEYS.AUTOPLAY);
  if (savedAutoplay !== null) {
    state.autoplay = savedAutoplay === 'true';
  }

  let customTracks = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_TRACKS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) customTracks = parsed;
    }
  } catch {
    customTracks = [];
  }

  state.playlist = [...DEFAULT_PLAYLIST.map((t) => ({ ...t })), ...customTracks];

  els.shuffleBtn.classList.toggle('is-active', state.shuffle);
  els.shuffleBtn.setAttribute('aria-pressed', String(state.shuffle));
  els.autoplayCheckbox.checked = state.autoplay;

  syncRepeatUI();
  updateVolumeUI();
  bindEvents();
  loadSong(0, false);
}

init();
