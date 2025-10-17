 const apiKey = document.querySelector('#apiKeyMeta').content.trim();
const galleryGrid = document.getElementById('galleryGrid');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const categoryFilters = document.getElementById('categoryFilters');
const effectSelect = document.getElementById('effectSelect');
const loadMoreBtn = document.getElementById('loadMoreBtn');
const favoritesBtn = document.getElementById('favoritesBtn');
const lightboxModal = new bootstrap.Modal(document.getElementById('lightboxModal'));
const lbImage = document.getElementById('lbImage');
const lbCaption = document.getElementById('lbCaption');
const lbPrev = document.getElementById('lbPrev');
const lbNext = document.getElementById('lbNext');
const lbClose = document.getElementById('lbClose');
const lbDownload = document.getElementById('lbDownload');
const lbLike = document.getElementById('lbLike');

let currentPhotos = [];
let currentIndex = 0;
let currentPage = 1;
let currentQuery = '';
let currentCategory = 'all';
let activeEffect = 'none';
let showingFavorites = false;

injectStyles();

async function fetchPhotos(url) {
  const res = await fetch(url, { headers: { Authorization: apiKey } });
  const data = await res.json();
  return data.photos || [];
}

async function loadPhotos(clear = false) {
  if (showingFavorites) return;
  const base = currentQuery ? `https://api.pexels.com/v1/search?query=${encodeURIComponent(currentQuery)}` : 'https://api.pexels.com/v1/curated';
  const url = `${base}&page=${currentPage}&per_page=12`;
  const photos = await fetchPhotos(url);
  if (clear) {
    galleryGrid.innerHTML = '';
    currentPhotos = [];
  }
  renderPhotos(photos);
}

function renderPhotos(photos) {
  photos.forEach(p => {
    const col = document.createElement('div');
    col.className = 'photo-col fade-in-up';
    col.innerHTML = `
      <div class="photo-card" data-id="${p.id}">
        <div class="photo-badges"><div class="badge-sml">${escapeHtml(p.photographer)}</div></div>
        <div class="photo-actions">
          <button class="action-btn like-btn" title="Like">❤</button>
        </div>
        <img class="photo-img" src="${p.src.medium}" alt="${escapeHtml(p.alt || 'Photo')}" />
        <div class="photo-overlay">
          <div>
            <p class="photo-title mb-0">${escapeHtml(p.alt || 'Untitled')}</p>
            <p class="photo-sub mb-0">by ${escapeHtml(p.photographer)}</p>
          </div>
        </div>
      </div>`;
    const card = col.querySelector('.photo-card');
    const likeBtn = col.querySelector('.like-btn');
    const imgEl = col.querySelector('.photo-img');

    imgEl.style.filter = activeEffect;
    if (isLiked(p.id)) likeBtn.classList.add('active');

    likeBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      animateHeart(likeBtn);
      toggleLikePhoto(p, likeBtn);
    });

    card.addEventListener('click', () => openLightboxByObject(p));

    galleryGrid.appendChild(col);
    currentPhotos.push(p);
  });
}

function openLightboxByObject(photoObj) {
  const idx = currentPhotos.findIndex(p => p.id == photoObj.id);
  if (idx === -1) return;
  openLightbox(idx);
}

function openLightbox(index) {
  if (index < 0 || index >= currentPhotos.length) return;
  currentIndex = index;
  const p = currentPhotos[currentIndex];
  lbImage.src = p.src.large2x;
  lbImage.alt = p.alt || 'Photo';
  lbCaption.textContent = `${p.photographer} — ${p.alt || ''}`;
  lbDownload.onclick = () => downloadImage(p.src.original, `photo-${p.id}.jpg`);
  updateLightboxLikeState(p.id);
  lightboxModal.show();
}

lbPrev.onclick = () => changePhoto(-1);
lbNext.onclick = () => changePhoto(1);
function changePhoto(dir) {
  currentIndex = (currentIndex + dir + currentPhotos.length) % currentPhotos.length;
  openLightbox(currentIndex);
}

async function downloadImage(url, filename) {
  try {
    const res = await fetch(url, { mode: 'cors' });
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
  } catch (err) {
    window.open(url, '_blank');
  }
}

function toggleLikePhoto(photoObj, btnElement = null) {
  const liked = getLikedPhotos();
  const exists = liked.some(p => p.id === photoObj.id);
  if (exists) {
    const next = liked.filter(p => p.id !== photoObj.id);
    localStorage.setItem('likedPhotos', JSON.stringify(next));
    if (btnElement) btnElement.classList.remove('active');
    showUndoToast(photoObj);
  } else {
    liked.push(photoObj);
    localStorage.setItem('likedPhotos', JSON.stringify(liked));
    if (btnElement) btnElement.classList.add('active');
    animateFavoriteFly(btnElement);
    showSimpleToast('Added to favorites');
  }
  updateAllLikeButtons(photoObj.id);
  updateLightboxLikeState(photoObj.id);
  updateFavoritesCount();
}

function getLikedPhotos() {
  try {
    return JSON.parse(localStorage.getItem('likedPhotos') || '[]');
  } catch {
    return [];
  }
}

function isLiked(id) {
  return getLikedPhotos().some(p => p.id === id);
}

function updateAllLikeButtons(photoId) {
  document.querySelectorAll('.photo-card').forEach(card => {
    const id = card.dataset.id;
    const btn = card.querySelector('.like-btn');
    if (!btn) return;
    if (String(id) === String(photoId)) {
      if (isLiked(photoId)) btn.classList.add('active'); else btn.classList.remove('active');
    }
  });
}

function updateLightboxLikeState(photoId) {
  lbLike.classList.toggle('active', isLiked(photoId));
  lbLike.onclick = () => {
    const p = currentPhotos[currentIndex];
    toggleLikePhoto(p);
    animateHeart(lbLike);
  };
}

searchBtn.onclick = () => {
  currentQuery = searchInput.value.trim();
  currentPage = 1;
  currentPhotos = [];
  showingFavorites = false;
  favoritesBtn.classList.remove('active');
  loadPhotos(true);
};

categoryFilters.addEventListener('click', e => {
  if (e.target.matches('button')) {
    categoryFilters.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    currentCategory = e.target.dataset.category;
    currentQuery = currentCategory === 'all' ? '' : currentCategory;
    currentPage = 1;
    currentPhotos = [];
    showingFavorites = false;
    favoritesBtn.classList.remove('active');
    loadPhotos(true);
  }
});

loadMoreBtn.onclick = () => {
  if (showingFavorites) return;
  currentPage++;
  loadPhotos();
};

effectSelect.onchange = () => {
  activeEffect = effectSelect.value;
  document.querySelectorAll('.photo-img').forEach(img => img.style.filter = activeEffect);
};

favoritesBtn.addEventListener('click', () => {
  showingFavorites = !showingFavorites;
  favoritesBtn.classList.toggle('active', showingFavorites);
  if (showingFavorites) {
    galleryGrid.innerHTML = '';
    const liked = getLikedPhotos();
    if (liked.length === 0) {
      galleryGrid.innerHTML = '<div class="small-note text-white">No favorites yet. Click ❤ on any photo to save it here.</div>';
      currentPhotos = [];
      return;
    }
    currentPhotos = [];
    renderPhotos(liked);
  } else {
    currentPhotos = [];
    currentPage = 1;
    loadPhotos(true);
  }
});

document.addEventListener('keydown', (e) => {
  if (!document.querySelector('.modal.show')) return;
  if (e.key === 'Escape') lightboxModal.hide();
  if (e.key === 'ArrowRight') changePhoto(1);
  if (e.key === 'ArrowLeft') changePhoto(-1);
});

document.addEventListener('DOMContentLoaded', () => {
  loadPhotos(true);
  updateFavoritesCount();
});

function escapeHtml(text) {
  if (!text) return '';
  return text.replace(/[&<>"']/g, function (m) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
  });
}

function injectStyles() {
  if (document.getElementById('lumina-extra-styles')) return;
  const css = `
  .like-btn.active{background:#ff6b81;color:#fff}
  .like-anim{animation:pop .52s cubic-bezier(.2,.9,.3,1)}
  @keyframes pop{0%{transform:scale(.8);opacity:.6}50%{transform:scale(1.25)}100%{transform:scale(1)}}
  .fly-heart{position:absolute;z-index:12000;pointer-events:none;transform-origin:center;animation:flyUp .9s cubic-bezier(.2,.9,.3,1)}
  @keyframes flyUp{0%{transform:translateY(0) scale(1);opacity:1}60%{transform:translateY(-80px) scale(1.25);opacity:1}100%{transform:translateY(-140px) scale(.9);opacity:0}}
  .lumina-toast-container{position:fixed;right:18px;bottom:18px;z-index:13000}
  .lumina-toast{min-width:260px;background:rgba(20,20,30,0.95);color:#fff;border-radius:10px;padding:10px 12px;box-shadow:0 10px 30px rgba(2,6,23,0.6);display:flex;align-items:center;gap:10px}
  .lumina-toast button{background:transparent;border:0;color:#0d6efd;font-weight:600;cursor:pointer}
  .small-note{padding:24px}
  `;
  const s = document.createElement('style');
  s.id = 'lumina-extra-styles';
  s.appendChild(document.createTextNode(css));
  document.head.appendChild(s);
  const container = document.createElement('div');
  container.className = 'lumina-toast-container';
  container.id = 'luminaToastContainer';
  document.body.appendChild(container);
}

function animateHeart(el) {
  if (!el) return;
  el.classList.add('like-anim');
  setTimeout(() => el.classList.remove('like-anim'), 520);
}

function animateFavoriteFly(btn) {
  if (!btn) return;
  const rect = btn.getBoundingClientRect();
  const heart = document.createElement('div');
  heart.innerText = '❤';
  heart.className = 'fly-heart';
  heart.style.left = `${rect.left + rect.width/2}px`;
  heart.style.top = `${rect.top + rect.height/2}px`;
  heart.style.fontSize = '20px';
  document.body.appendChild(heart);
  setTimeout(() => heart.remove(), 900);
}

function showSimpleToast(text) {
  const container = document.getElementById('luminaToastContainer');
  const toast = document.createElement('div');
  toast.className = 'lumina-toast';
  toast.innerHTML = `<div style="flex:1">${escapeHtml(text)}</div><div><button class="close-toast">Close</button></div>`;
  container.appendChild(toast);
  toast.querySelector('.close-toast').addEventListener('click', () => toast.remove());
  setTimeout(() => toast.remove(), 2200);
}

function showUndoToast(removedPhoto) {
  const container = document.getElementById('luminaToastContainer');
  const toast = document.createElement('div');
  toast.className = 'lumina-toast';
  toast.innerHTML = `<div style="flex:1">Removed from favorites</div><div><button class="undo-btn">Undo</button></div>`;
  container.appendChild(toast);
  const undoBtn = toast.querySelector('.undo-btn');
  const removeNode = () => toast.remove();
  undoBtn.addEventListener('click', () => {
    const liked = getLikedPhotos();
    liked.push(removedPhoto);
    localStorage.setItem('likedPhotos', JSON.stringify(liked));
    updateAllLikeButtons(removedPhoto.id);
    updateLightboxLikeState(removedPhoto.id);
    updateFavoritesCount();
    removeNode();
    showSimpleToast('Restored');
  });
  setTimeout(() => {
    if (document.body.contains(toast)) toast.remove();
  }, 5000);
  updateFavoritesCount();
}

function updateFavoritesCount() {
  const count = getLikedPhotos().length;
  favoritesBtn.innerHTML = `Favorites${count ? ' ('+count+')' : ''}`;
}
