const mainSections = [
  ['all', 'Все фотографии'], ['preparations', 'Сборы'], ['registry', 'ЗАГС'], ['restaurant', 'Ресторан'],
];
const preparationSections = [
  ['bride', 'Сборы невесты'], ['groom', 'Сборы жениха'], ['joint-preparations', 'Сборы жениха и невесты'],
];
const restaurantSections = [
  ['couple', 'Жених и невеста'], ['guests', 'Гости'], ['speeches', 'Поздравления'],
  ['first-dance', 'Первый танец'], ['games', 'Конкурсы'], ['party', 'Дискотека'],
  ['cake', 'Свадебный торт'], ['details', 'Детали и оформление'],
];
const labels = new Map([...mainSections, ...preparationSections, ...restaurantSections]);
const parentSections = new Map([
  ...preparationSections.map(([key]) => [key, 'preparations']),
  ...restaurantSections.map(([key]) => [key, 'restaurant']),
]);
const find = (id) => document.getElementById(id);
const grid = find('grid');
const size = find('grid-size');
const loadMore = find('load-more');
const viewer = find('viewer');
const viewerPreview = find('viewer-preview');
const viewerOriginal = find('viewer-original');
const openOriginal = find('open-original');
const originalPhotos = 'https://raw.githubusercontent.com/kraveckate3456-ops/danil-ekaterina-wedding/408324090011de0da8dbd630343783ec9052a0f2/photos';
const pageSize = 36;
let visible = [];
let shown = 0;
let position = 0;

const cardTemplate = document.createElement('template');
cardTemplate.innerHTML = `
  <figure class="card">
    <button class="photo-button" type="button"><img alt="" loading="lazy" decoding="async"></button>
    <figcaption class="card-caption">
      <span class="card-category"></span>
      <a class="icon-button" aria-label="Скачать оригинал" title="Скачать оригинал" download>
        <svg aria-hidden="true"><use href="./icons.svg#download"/></svg>
      </a>
    </figcaption>
  </figure>`;

function layout() {
  const narrow = innerWidth <= 520;
  const gap = narrow ? 9 : 14;
  const factor = narrow ? .40 : innerWidth <= 940 ? .88 : 1;
  const proportion = Math.max(123, Number(size.value) * factor);
  const columns = Math.max(1, Math.floor((grid.clientWidth + gap) / (proportion + gap)));
  const width = (grid.clientWidth - gap * (columns - 1)) / columns;
  grid.style.setProperty('--columns', columns);
  grid.style.setProperty('--card-height', `${Math.ceil(width * 9 / 16) + 52}px`);
}

function photoFile(photo) {
  const path = `./photos/${photo.id}.jpg`;
  return photo.iphoneCompatible ? `${path}?v=iphone-1` : path;
}

function downloadLink(link, photo) {
  link.href = photoFile(photo);
  link.download = photo.iphoneCompatible ? photo.name.replace(/\.(?=.*\.)/g, '-') : photo.name;
  if (link.classList.contains('icon-button')) {
    const label = photo.iphoneCompatible ? 'Скачать фото' : 'Скачать оригинал';
    link.setAttribute('aria-label', label);
    link.title = label;
  }
}

async function downloadOriginal(event) {
  const filename = openOriginal.dataset.downloadName;
  if (!filename || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const url = openOriginal.href;
  try {
    const response = await fetch(url);
    if (!response.ok || response.headers.get('Content-Type')?.split(';')[0] !== 'image/jpeg') {
      throw new Error('original unavailable');
    }
    const objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
  } catch {
    location.assign(url);
  }
}

function addBatch() {
  const fragment = document.createDocumentFragment();
  for (const [offset, photo] of visible.slice(shown, shown + pageSize).entries()) {
    const card = cardTemplate.content.cloneNode(true);
    const button = card.querySelector('button');
    const image = card.querySelector('img');
    const download = card.querySelector('a');
    button.dataset.index = shown + offset;
    button.setAttribute('aria-label', `Открыть фотографию ${photo.name}`);
    image.src = `./thumbs/${photo.id}.jpg`;
    image.width = photo.width;
    image.height = photo.height;
    downloadLink(download, photo);
    card.querySelector('.card-category').textContent = labels.get(photo.category);
    fragment.append(card);
  }
  grid.append(fragment);
  shown = grid.childElementCount;
  loadMore.hidden = shown >= visible.length;
}

function showPhoto(index) {
  if (index < 0 || index >= visible.length) return;
  position = index;
  const photo = visible[index];
  viewerPreview.src = `./thumbs/${photo.id}.jpg`;
  viewerOriginal.hidden = true;
  viewerOriginal.src = photoFile(photo);
  find('viewer-name').textContent = photo.name;
  find('viewer-position').textContent = `${position + 1} из ${visible.length}`;
  find('viewer-category').textContent = labels.get(photo.category);
  if (photo.iphoneCompatible) {
    openOriginal.href = `${originalPhotos}/${photo.id}.jpg`;
    openOriginal.textContent = 'Скачать оригинал';
    openOriginal.dataset.downloadName = photo.name;
  } else {
    openOriginal.href = photoFile(photo);
    openOriginal.textContent = 'Открыть оригинал';
    delete openOriginal.dataset.downloadName;
  }
  const download = find('viewer-download');
  downloadLink(download, photo);
  find('previous').disabled = position === 0;
  find('next').disabled = position === visible.length - 1;
  if (!viewer.open) viewer.showModal();
}

function addTabs(navigation, sections, groups, onSelect) {
  for (const [key, title] of sections) {
    const button = document.createElement('button');
    const count = document.createElement('small');
    button.type = 'button';
    button.className = 'tab';
    button.dataset.key = key;
    count.textContent = groups.get(key).length.toLocaleString('ru-RU');
    button.append(title, count);
    button.addEventListener('click', () => onSelect(key));
    navigation.append(button);
  }
}

function updateTabs(navigation, active) {
  for (const button of navigation.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.key === active));
  }
}

async function start() {
  let photos;
  try {
    const response = await fetch('./catalog.json?v=iphone-1');
    if (!response.ok) throw new Error('catalog');
    photos = await response.json();
  } catch {
    const empty = find('empty');
    empty.textContent = 'Не удалось загрузить фотографии. Обновите страницу.';
    empty.hidden = false;
    return;
  }

  const nav = find('categories');
  const preparationFilters = find('preparation-filters');
  const restaurantFilters = find('restaurant-filters');
  const groups = new Map([...labels.keys()].map((key) => [key, []]));
  for (const photo of photos) {
    groups.get('all').push(photo);
    groups.get(photo.category).push(photo);
    const parent = parentSections.get(photo.category);
    if (parent) groups.get(parent).push(photo);
  }
  const select = (key) => {
    const primary = parentSections.get(key) || key;
    preparationFilters.hidden = primary !== 'preparations';
    restaurantFilters.hidden = primary !== 'restaurant';
    updateTabs(nav, primary);
    updateTabs(preparationFilters, key);
    updateTabs(restaurantFilters, key);
    visible = groups.get(key);
    shown = 0;
    grid.replaceChildren();
    find('collection-title').textContent = labels.get(key);
    const plural = new Intl.PluralRules('ru').select(visible.length);
    const endings = { one: 'фотография', few: 'фотографии', many: 'фотографий' };
    find('collection-count').textContent = `${visible.length} ${endings[plural]}`;
    const empty = find('empty');
    empty.textContent = 'В этом разделе пока нет фотографий.';
    empty.hidden = visible.length > 0;
    addBatch();
  };
  addTabs(nav, mainSections, groups, select);
  addTabs(preparationFilters, [['preparations', 'Все фотографии'], ...preparationSections], groups, select);
  addTabs(restaurantFilters, [['restaurant', 'Все фотографии'], ...restaurantSections], groups, select);
  grid.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-index]');
    if (button) showPhoto(Number(button.dataset.index));
  });
  find('previous').addEventListener('click', () => showPhoto(position - 1));
  find('next').addEventListener('click', () => showPhoto(position + 1));
  find('close-viewer').addEventListener('click', () => viewer.close());
  openOriginal.addEventListener('click', downloadOriginal);
  viewerOriginal.addEventListener('load', () => { viewerOriginal.hidden = false; });
  viewer.addEventListener('close', () => {
    viewerPreview.removeAttribute('src');
    viewerOriginal.removeAttribute('src');
  });
  viewer.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(position + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  let swipe;
  const stage = find('viewer-photos');
  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    swipe = { x: event.clientX, y: event.clientY };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointerup', (event) => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.4)) showPhoto(position + (dx < 0 ? 1 : -1));
    swipe = null;
  });
  stage.addEventListener('pointercancel', () => { swipe = null; });
  size.addEventListener('input', layout);
  new ResizeObserver(layout).observe(grid);
  loadMore.addEventListener('click', () => {
    const first = shown;
    addBatch();
    grid.children[first]?.querySelector('button').focus({ preventScroll: true });
  });
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && shown < visible.length && document.activeElement !== loadMore) addBatch();
  }, { rootMargin: '350px' }).observe(loadMore);
  select('all');
}

start();
