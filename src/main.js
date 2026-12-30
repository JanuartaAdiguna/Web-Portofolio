import 'geist/css/mono.css';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import './styles/main.css';
import { initEdgerunnersMoon } from './ascii/edgerunnersMoon.js';
import { initCvLink } from './components/certificates.js';
import { initContactEmail } from './components/contactEmail.js';
import { initFilterableGrids } from './components/filterableGrids.js';
import { initScrambleText } from './components/scrambleText.js';
import { initTechMarquee } from './components/techMarquee.js';

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let lenis = null;
let moonController = null;
let scrambleController = null;

function setupSmoothScroll(isReducedMotion) {
  if (isReducedMotion) {
    if (lenis) {
      lenis.destroy();
      lenis = null;
    }
    return;
  }

  if (!lenis) {
    lenis = new Lenis({ autoRaf: true, lerp: 0.08, anchors: true });
  }
}

function setupHeaderAndMobileNav() {
  const header = document.getElementById('site-header');
  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileNav = document.getElementById('mobile-nav');

  const updateHeaderState = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 12);
  };
  updateHeaderState();
  window.addEventListener('scroll', updateHeaderState, { passive: true });

  if (!menuBtn || !mobileNav) return;

  const closeMenu = () => {
    mobileNav.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.textContent = 'MENU';
  };

  menuBtn.addEventListener('click', () => {
    const isOpen = !mobileNav.hidden;
    if (isOpen) {
      closeMenu();
    } else {
      mobileNav.hidden = false;
      menuBtn.setAttribute('aria-expanded', 'true');
      menuBtn.textContent = 'CLOSE';
    }
  });

  mobileNav.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', closeMenu);
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 680 && !mobileNav.hidden) {
      closeMenu();
    }
  });
}

async function bootstrap() {
  const isReducedMotion = reducedMotionQuery.matches;

  setupSmoothScroll(isReducedMotion);
  setupHeaderAndMobileNav();

  const marqueeTrack = document.getElementById('tech-marquee-track');
  initTechMarquee(marqueeTrack);
  initContactEmail();
  initCvLink();
  initFilterableGrids({
    getReducedMotion: () => reducedMotionQuery.matches,
    onLayoutChange: () => {
      if (lenis) {
        lenis.resize();
      }
    },
  });

  const scrambleEl = document.getElementById('hero-scramble');
  if (scrambleEl) {
    scrambleController = initScrambleText(scrambleEl, {
      reducedMotion: isReducedMotion,
    });
  }

  const canvas = document.getElementById('moon-ascii-canvas');
  if (canvas) {
    try {
      moonController = await initEdgerunnersMoon(canvas, {
        reducedMotion: isReducedMotion,
      });
    } catch (err) {
      console.error('Failed to initialize Edgerunners Moon ASCII canvas:', err);
    }
  }

  reducedMotionQuery.addEventListener('change', (event) => {
    setupSmoothScroll(event.matches);
    if (moonController) {
      moonController.setReducedMotion(event.matches);
    }
    if (scrambleController) {
      scrambleController.setReducedMotion(event.matches);
    }
  });
}

bootstrap();
