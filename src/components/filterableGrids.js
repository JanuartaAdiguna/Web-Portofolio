import { resolvePublicAsset } from './certificates.js';
import {
  PROJECT_FILTERS,
  PROJECTS_DATA,
  SKILL_FILTERS,
  SKILLS_DATA,
} from '../data/portfolioData.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const FADE_HALF_MS = 125; // 125ms out + 125ms in = ~250ms smooth transition
const MAX_ALL_DEFAULT = 3;

const SKILL_ICON_PATHS = {
  code: [
    'M8 6l-6 6 6 6',
    'M16 6l6 6-6 6',
    'M14 4l-4 16',
  ],
  browser: [
    'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5z',
    'M3 9h18',
    'M7 6h.01',
    'M10 6h.01',
  ],
  cpu: [
    'M7 7h10v10H7z',
    'M9 1v3',
    'M15 1v3',
    'M9 20v3',
    'M15 20v3',
    'M20 9h3',
    'M20 15h3',
    'M1 9h3',
    'M1 15h3',
  ],
  layout: [
    'M3 4a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4z',
    'M3 10h18',
    'M10 10v11',
  ],
  spark: [
    'M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8L12 2z',
  ],
  sliders: [
    'M4 21v-7',
    'M4 10V3',
    'M12 21v-9',
    'M12 8V3',
    'M20 21v-5',
    'M20 12V3',
    'M1 14h6',
    'M9 8h6',
    'M17 16h6',
  ],
};

function createStrokeIcon(iconKey) {
  const paths = SKILL_ICON_PATHS[iconKey] || SKILL_ICON_PATHS.code;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('skill-card-svg');

  for (const d of paths) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  }
  return svg;
}

function createRoundArrowLink(href, title) {
  const a = document.createElement('a');
  a.className = 'card-arrow-btn';
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.setAttribute('aria-label', `Open ${title}`);

  const arrow = document.createElement('span');
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '\u2197';
  a.appendChild(arrow);
  return a;
}

function buildFilterBar(container, filters, items, activeFilter, onSelect) {
  container.textContent = '';

  const nonEmptyFilters = filters.filter((filterName) => {
    if (filterName === 'All') return items.length > 0;
    return items.some((item) => item.category === filterName);
  });

  const buttons = [];

  for (const filterName of nonEmptyFilters) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'filter-chip';
    btn.textContent = filterName;
    btn.dataset.filter = filterName;
    btn.setAttribute('aria-pressed', filterName === activeFilter ? 'true' : 'false');

    btn.addEventListener('click', () => {
      onSelect(filterName);
    });

    btn.addEventListener('keydown', (event) => {
      const idx = buttons.indexOf(btn);
      let nextIdx = -1;
      if (event.key === 'ArrowRight') nextIdx = (idx + 1) % buttons.length;
      else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + buttons.length) % buttons.length;
      else if (event.key === 'Home') nextIdx = 0;
      else if (event.key === 'End') nextIdx = buttons.length - 1;

      if (nextIdx !== -1) {
        event.preventDefault();
        buttons[nextIdx].focus();
      }
    });

    buttons.push(btn);
    container.appendChild(btn);
  }

  return function updatePressed(nextActive) {
    for (const btn of buttons) {
      btn.setAttribute('aria-pressed', btn.dataset.filter === nextActive ? 'true' : 'false');
    }
  };
}

/** Cache whether public/projects/* images exist to prevent flicker across filter switches */
const imageStatusCache = new Map();

function buildProjectCard(item, resolvedCertLinks) {
  const article = document.createElement('article');
  article.className = 'portfolio-card project-grid-card';

  // 4:3 Media Area (from public/projects/ or sleek dark placeholder containing title)
  const media = document.createElement('div');
  media.className = 'card-media';

  const placeholder = document.createElement('div');
  placeholder.className = 'card-media-placeholder';

  const phKicker = document.createElement('span');
  phKicker.className = 'card-media-kicker';
  phKicker.textContent = item.category.toUpperCase();
  placeholder.appendChild(phKicker);

  const phTitle = document.createElement('span');
  phTitle.className = 'card-media-title';
  phTitle.textContent = item.title;
  placeholder.appendChild(phTitle);

  media.appendChild(placeholder);

  if (item.image) {
    const imgUrl = resolvePublicAsset(item.image);
    const cached = imageStatusCache.get(imgUrl);
    if (cached !== 'missing') {
      const img = document.createElement('img');
      img.className = 'card-media-img';
      img.src = imgUrl;
      img.alt = item.title;
      img.loading = 'lazy';
      img.decoding = 'async';

      if (cached === 'loaded') {
        img.classList.add('is-loaded');
      } else {
        img.addEventListener('load', () => {
          if (img.naturalWidth > 0) {
            imageStatusCache.set(imgUrl, 'loaded');
            img.classList.add('is-loaded');
          } else {
            imageStatusCache.set(imgUrl, 'missing');
            img.remove();
          }
        });
        img.addEventListener('error', () => {
          imageStatusCache.set(imgUrl, 'missing');
          img.remove();
        });
      }
      media.appendChild(img);
    }
  }

  article.appendChild(media);

  // Body
  const body = document.createElement('div');
  body.className = 'card-body';

  const meta = document.createElement('div');
  meta.className = 'card-meta';

  const chipGroup = document.createElement('div');
  chipGroup.className = 'card-meta-chips';

  const catChip = document.createElement('span');
  catChip.className = 'card-cat-chip';
  catChip.textContent = item.category;
  chipGroup.appendChild(catChip);

  if (item.badge && item.badge.toLowerCase() !== item.category.toLowerCase()) {
    const badgeChip = document.createElement('span');
    badgeChip.className = item.highlightBadge
      ? 'card-cat-chip card-cat-chip-accent'
      : 'card-cat-chip card-cat-chip-subtle';
    badgeChip.textContent = item.badge;
    chipGroup.appendChild(badgeChip);
  }

  meta.appendChild(chipGroup);

  if (item.year) {
    const yearEl = document.createElement('span');
    yearEl.className = 'card-year';
    yearEl.textContent = item.year;
    meta.appendChild(yearEl);
  }

  body.appendChild(meta);

  const titleEl = document.createElement('h3');
  titleEl.className = 'card-title';
  titleEl.textContent = item.title;
  body.appendChild(titleEl);

  const descEl = document.createElement('p');
  descEl.className = 'card-desc';
  descEl.textContent = item.description;
  body.appendChild(descEl);

  // Footer with optional tags + round arrow button (ONLY if a valid link exists)
  const resolvedLink = item.link || (item.certPath ? resolvedCertLinks.get(item.id) : null);
  const hasTags = Array.isArray(item.tags) && item.tags.length > 0;

  if (hasTags || resolvedLink) {
    const footer = document.createElement('div');
    footer.className = 'card-footer';

    if (hasTags) {
      const tagList = document.createElement('ul');
      tagList.className = 'tag-list card-tags';
      tagList.setAttribute('aria-label', 'Tags');
      for (const tag of item.tags) {
        const li = document.createElement('li');
        li.textContent = tag;
        tagList.appendChild(li);
      }
      footer.appendChild(tagList);
    }

    if (resolvedLink) {
      footer.appendChild(createRoundArrowLink(resolvedLink, item.title));
    }

    body.appendChild(footer);
  }

  article.appendChild(body);
  return article;
}

function buildSkillCard(group) {
  const article = document.createElement('article');
  article.className = 'portfolio-card skill-grid-card';

  const top = document.createElement('div');
  top.className = 'skill-card-head';

  const iconBox = document.createElement('span');
  iconBox.className = 'skill-card-icon';
  iconBox.setAttribute('aria-hidden', 'true');
  iconBox.appendChild(createStrokeIcon(group.icon));
  top.appendChild(iconBox);

  const catChip = document.createElement('span');
  catChip.className = 'card-cat-chip card-cat-chip-subtle';
  catChip.textContent = group.category;
  top.appendChild(catChip);

  article.appendChild(top);

  const title = document.createElement('h3');
  title.className = 'skill-card-title';
  title.textContent = group.name;
  article.appendChild(title);

  const tagList = document.createElement('ul');
  tagList.className = 'tag-list';
  tagList.setAttribute('aria-label', `${group.name} skills`);
  for (const skill of group.skills) {
    const li = document.createElement('li');
    li.textContent = skill;
    tagList.appendChild(li);
  }
  article.appendChild(tagList);

  return article;
}

function createFilterController({
  filterBar,
  gridEl,
  moreContainer,
  sectionLabel,
  filters,
  items,
  renderCard,
  getReducedMotion,
  onLayoutChange,
}) {
  let activeFilter = 'All';
  let showAllExpanded = false;
  let fadeTimer = 0;

  let moreBtn = null;
  if (moreContainer) {
    moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = 'btn-outline grid-more-btn';
    moreBtn.setAttribute('aria-controls', gridEl.id);
    moreBtn.addEventListener('click', () => {
      showAllExpanded = !showAllExpanded;
      transitionAndRender();
    });
    moreContainer.textContent = '';
    moreContainer.appendChild(moreBtn);
  }

  function updateMoreButton(totalInAll) {
    if (!moreContainer || !moreBtn) return;

    const shouldShowControl = activeFilter === 'All' && totalInAll > MAX_ALL_DEFAULT;
    if (!shouldShowControl) {
      moreContainer.hidden = true;
      return;
    }

    moreContainer.hidden = false;
    moreBtn.setAttribute('aria-expanded', showAllExpanded ? 'true' : 'false');
    moreBtn.textContent = showAllExpanded
      ? 'Show Less'
      : `Show All ${sectionLabel} (${totalInAll})`;
  }

  function renderCards(filterName) {
    const matchedItems =
      filterName === 'All'
        ? items
        : items.filter((item) => item.category === filterName);

    const visibleItems =
      filterName === 'All' && !showAllExpanded
        ? matchedItems.slice(0, MAX_ALL_DEFAULT)
        : matchedItems;

    const frag = document.createDocumentFragment();
    for (const item of visibleItems) {
      frag.appendChild(renderCard(item));
    }

    gridEl.textContent = '';
    gridEl.appendChild(frag);
    updateMoreButton(items.length);
    if (onLayoutChange) onLayoutChange();
  }

  function transitionAndRender() {
    if (fadeTimer) {
      clearTimeout(fadeTimer);
      fadeTimer = 0;
    }

    if (getReducedMotion()) {
      gridEl.classList.remove('is-fading');
      renderCards(activeFilter);
      return;
    }

    gridEl.classList.add('is-fading');
    fadeTimer = window.setTimeout(() => {
      fadeTimer = 0;
      renderCards(activeFilter);
      requestAnimationFrame(() => {
        gridEl.classList.remove('is-fading');
      });
    }, FADE_HALF_MS);
  }

  let updatePressed = () => {};

  function selectFilter(nextFilter) {
    if (nextFilter === activeFilter) return;
    activeFilter = nextFilter;
    showAllExpanded = false;
    updatePressed(activeFilter);
    transitionAndRender();
  }

  updatePressed = buildFilterBar(filterBar, filters, items, activeFilter, selectFilter);
  renderCards(activeFilter);

  return {
    rerenderCurrent() {
      renderCards(activeFilter);
    },
  };
}

/**
 * Initialize both filterable card grids (Projects and Skills & Domains).
 */
export function initFilterableGrids(options = {}) {
  const getReducedMotion = options.getReducedMotion || (() => false);
  const onLayoutChange = options.onLayoutChange || (() => {});

  const resolvedCertLinks = new Map();

  const projectsFilterBar = document.getElementById('projects-filters');
  const projectsGrid = document.getElementById('projects-grid');
  const projectsMore = document.getElementById('projects-more');

  let projectsController = null;
  if (projectsFilterBar && projectsGrid) {
    projectsController = createFilterController({
      filterBar: projectsFilterBar,
      gridEl: projectsGrid,
      moreContainer: projectsMore,
      sectionLabel: 'Projects',
      filters: PROJECT_FILTERS,
      items: PROJECTS_DATA,
      renderCard: (item) => buildProjectCard(item, resolvedCertLinks),
      getReducedMotion,
      onLayoutChange,
    });

    // Probe certificate PDFs (HTTP 200 + application/pdf) and enable round arrow button only if file exists
    const certItems = PROJECTS_DATA.filter((item) => item.certPath);
    Promise.all(
      certItems.map(async (item) => {
        const url = resolvePublicAsset(item.certPath);
        try {
          const res = await fetch(url, { method: 'HEAD' });
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && ct.includes('application/pdf')) {
            resolvedCertLinks.set(item.id, url);
            return true;
          }
        } catch {
          // Certificate PDF not uploaded yet — keep arrow link hidden
        }
        return false;
      })
    ).then((results) => {
      if (results.some(Boolean) && projectsController) {
        projectsController.rerenderCurrent();
      }
    });
  }

  const skillsFilterBar = document.getElementById('skills-filters');
  const skillsGrid = document.getElementById('skills-grid');
  const skillsMore = document.getElementById('skills-more');

  if (skillsFilterBar && skillsGrid) {
    createFilterController({
      filterBar: skillsFilterBar,
      gridEl: skillsGrid,
      moreContainer: skillsMore,
      sectionLabel: 'Skills',
      filters: SKILL_FILTERS,
      items: SKILLS_DATA,
      renderCard: buildSkillCard,
      getReducedMotion,
      onLayoutChange,
    });
  }
}
