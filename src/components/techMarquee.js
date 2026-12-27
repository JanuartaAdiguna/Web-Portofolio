import {
  siCss,
  siGit,
  siHtml5,
  siHuggingface,
  siJavascript,
  siNumpy,
  siPython,
  siPytorch,
  siScikitlearn,
  siVite,
} from 'simple-icons';

const TECH_STACK = [
  { name: 'Python', icon: siPython },
  { name: 'NumPy', icon: siNumpy },
  { name: 'PyTorch', icon: siPytorch },
  { name: 'Hugging Face', icon: siHuggingface },
  { name: 'scikit-learn', icon: siScikitlearn },
  { name: 'JavaScript', icon: siJavascript },
  { name: 'HTML', icon: siHtml5 },
  { name: 'CSS', icon: siCss },
  { name: 'Vite', icon: siVite },
  { name: 'Git', icon: siGit },
];

const SVG_NS = 'http://www.w3.org/2000/svg';

function buildGroup(items, isClone) {
  const list = document.createElement('ul');
  list.className = isClone ? 'marquee-group marquee-group-clone' : 'marquee-group';
  if (isClone) {
    list.setAttribute('aria-hidden', 'true');
  }

  for (const item of items) {
    const li = document.createElement('li');
    li.className = 'marquee-item';

    if (item.icon && item.icon.path) {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('width', '18');
      svg.setAttribute('height', '18');
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      svg.classList.add('marquee-icon');

      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', item.icon.path);
      svg.appendChild(path);
      li.appendChild(svg);
    }

    const label = document.createElement('span');
    label.className = 'marquee-label';
    label.textContent = item.name;
    li.appendChild(label);

    list.appendChild(li);
  }

  return list;
}

export function initTechMarquee(trackElement) {
  if (!trackElement) return;
  trackElement.textContent = '';
  trackElement.appendChild(buildGroup(TECH_STACK, false));
  trackElement.appendChild(buildGroup(TECH_STACK, true));
}
