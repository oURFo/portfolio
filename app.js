const categories = new Map([
  ['all', '全部作品'],
  ['games', '遊戲與互動'],
  ['life', '生活與旅遊'],
  ['learn', '學習與閱讀'],
  ['emt', 'EMT'],
]);

const navigation = document.querySelector('#categories');
const search = document.querySelector('#search');
const title = document.querySelector('#category-title');
const resultCount = document.querySelector('#result-count');
const grid = document.querySelector('#projects');
const template = document.querySelector('#project-template');
const catalog = document.querySelector('#catalog');
const viewer = document.querySelector('#project-viewer');
const viewerBack = document.querySelector('#viewer-back');
const viewerTitle = document.querySelector('#viewer-title');
const viewerExternal = document.querySelector('#viewer-external');
const viewerMessage = document.querySelector('#viewer-message');
const viewerFrame = document.querySelector('#viewer-frame');
const viewerExpand = document.querySelector('#viewer-expand');

function fitViewer() {
  const height = window.visualViewport?.height ?? window.innerHeight;
  viewer.style.setProperty('--visible-height', Math.floor(height) + 'px');
}

function updateExpandedState() {
  const expanded = document.fullscreenElement === viewer || viewer.classList.contains('expanded-viewer');
  viewerExpand.textContent = expanded ? '退出全螢幕' : '全螢幕';
  viewerExpand.setAttribute('aria-pressed', String(expanded));
  fitViewer();
}

viewerExpand.addEventListener('click', async () => {
  if (document.fullscreenElement === viewer) {
    await document.exitFullscreen();
  } else if (viewer.classList.contains('expanded-viewer')) {
    viewer.classList.remove('expanded-viewer');
  } else {
    try {
      if (!document.fullscreenEnabled || !viewer.requestFullscreen) throw new Error('Fullscreen unavailable');
      await viewer.requestFullscreen();
    } catch {
      viewer.classList.add('expanded-viewer');
    }
  }
  updateExpandedState();
});

document.addEventListener('fullscreenchange', updateExpandedState);
window.addEventListener('resize', fitViewer);
window.visualViewport?.addEventListener('resize', fitViewer);

async function start() {
  const response = await fetch('./projects.json');
  if (!response.ok) throw new Error('Unable to load projects');
  const projects = await response.json();

  for (const [id, label] of categories) {
    const link = document.createElement('a');
    const count = id === 'all' ? projects.length : projects.filter(project => project.category === id).length;
    const number = document.createElement('span');
    link.href = '#' + id;
    number.textContent = count;
    link.append(label, number);
    navigation.append(link);
  }

  function render() {
    const [hash, projectId] = location.hash.slice(1).split('/');
    const category = categories.has(hash) ? hash : 'all';
    const activeProject = projects.find(item => String(item.id) === projectId && item.tag !== 'Android');
    const wasViewing = !viewer.hidden;
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const results = projects.filter(project => {
      const text = [project.title, project.description, project.tag, categories.get(project.category)]
        .join(' ').toLowerCase();
      return (category === 'all' || category === project.category) &&
        words.every(word => text.includes(word));
    });

    title.textContent = categories.get(category);
    for (const link of navigation.querySelectorAll('a')) {
      if (link.hash === '#' + category) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }

    viewer.hidden = !activeProject;
    catalog.hidden = Boolean(activeProject);
    document.body.classList.toggle('viewing-project', Boolean(activeProject));
    if (activeProject) {
      viewerBack.href = '#' + category;
      viewerTitle.textContent = activeProject.title;
      viewerExternal.href = activeProject.url;
      viewerExpand.hidden = Boolean(activeProject.embedMessage);
      fitViewer();
      viewerMessage.hidden = !activeProject.embedMessage;
      viewerMessage.textContent = activeProject.embedMessage || '';
      if (viewerFrame.dataset.projectId !== projectId) {
        viewerFrame.replaceChildren();
        viewerFrame.dataset.projectId = projectId;
        if (!activeProject.embedMessage) {
          const frame = document.createElement('iframe');
          frame.src = activeProject.url;
          frame.title = activeProject.title;
          frame.allow = 'fullscreen; autoplay; microphone';
          viewerFrame.append(frame);
        }
        window.scrollTo(0, 0);
        viewerBack.focus({ preventScroll: true });
      }
      return;
    }

    viewerFrame.replaceChildren();
    viewer.classList.remove('expanded-viewer');
    if (document.fullscreenElement === viewer) document.exitFullscreen().catch(() => {});
    updateExpandedState();
    delete viewerFrame.dataset.projectId;
    resultCount.textContent = results.length ? `${results.length} 件作品` : '找不到符合的作品';
    grid.replaceChildren(...results.map((project, index) => {
      const card = template.content.cloneNode(true);
      const cover = card.querySelector('img');
      const open = card.querySelector('a');
      cover.src = project.image;
      cover.loading = index < 3 ? 'eager' : 'lazy';
      cover.classList.toggle('portrait', project.id === 16);
      card.querySelector('.tag').textContent = project.tag;
      card.querySelector('h2').textContent = project.title;
      card.querySelector('p').textContent = project.description;
      const isAndroid = project.tag === 'Android';
      open.href = isAndroid ? project.url : '#' + category + '/' + project.id;
      if (!isAndroid) open.removeAttribute('target');
      open.textContent = isAndroid ? '前往 Google Play' : '前往';
      open.setAttribute('aria-label', open.textContent + '：' + project.title + (isAndroid ? '（在新分頁開啟）' : ''));
      return card;
    }));
    if (wasViewing) title.focus({ preventScroll: true });
  }

  search.addEventListener('input', render);
  viewerBack.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    location.replace(viewerBack.hash);
  });
  window.addEventListener('hashchange', () => {
    if (location.hash !== '#content') render();
  });
  render();
}

start().catch(() => {
  resultCount.textContent = '目前無法載入作品，請重新整理頁面。';
});

async function showVisitorCount() {
  const counter = document.querySelector('#visitor-counter');
  const endpoint = counter.dataset.endpoint;
  if (!endpoint) return;

  const storageKey = 'yuyang-portfolio-visitor-id';
  let visitor = 'pageview';
  try {
    const visitorId = localStorage.getItem(storageKey) || crypto.randomUUID();
    localStorage.setItem(storageKey, visitorId);
    visitor = visitorId;
  } catch {
    // Count the opening even when browser storage is disabled.
  }

  const options = {
    credentials: 'omit',
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  };
  const response = await fetch(endpoint, { ...options, method: 'POST', body: visitor });
  if (!response.ok) return;
  let { count, pageviews, error } = await response.json();
  if (visitor === 'pageview' && error === 'invalid_visitor') {
    const totals = await fetch(endpoint, options);
    if (!totals.ok) return;
    ({ count, pageviews } = await totals.json());
  }
  if (!Number.isSafeInteger(count) || count < 0) return;
  const format = new Intl.NumberFormat('zh-TW');
  document.querySelector('#visitor-total').textContent = format.format(count);
  counter.hidden = false;
  if (Number.isSafeInteger(pageviews) && pageviews >= 0) {
    document.querySelector('#pageview-total').textContent = format.format(pageviews);
    document.querySelector('#pageview-counter').hidden = false;
  }
}

showVisitorCount().catch(() => {
  // The portfolio remains usable when the counting service is unavailable.
});
