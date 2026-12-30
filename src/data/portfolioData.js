/**
 * Centralized portfolio data arrays for easy editing and extension.
 * All Projects, Achievements, and Certificates live in PROJECTS_DATA;
 * all Technical and Creative skill groups live in SKILLS_DATA.
 */

export const PROJECT_FILTERS = [
  'All',
  'UI/UX',
  'Frontend',
  'AI & NLP',
  'Achievements',
  'Certificates',
];

export const PROJECTS_DATA = [
  {
    id: 'sirana',
    title: 'SIRANA: Integrated Air Quality Monitoring Mobile Application',
    category: 'UI/UX',
    badge: '1st Place, UINIC 8.0',
    highlightBadge: true,
    year: '2026',
    image: 'projects/sirana.jpg',
    description:
      'User-centered mobile application design concept for local air quality monitoring, haze distribution tracking, personalized activity recommendations, and suspected air pollution reporting.',
    tags: ['UI/UX Design', 'User Flows', 'Mobile App'],
    link: null,
  },
  {
    id: 'pawsphere',
    title: 'PawSphere: Integrated Pet Care Web Application',
    category: 'Frontend',
    badge: 'Frontend Development',
    year: '',
    image: 'projects/pawsphere.jpg',
    description:
      'Responsive pet care web platform integrating veterinary consultations, clinic discovery, pet adoption, donations, and a marketplace built with React, Tailwind CSS, and REST API.',
    tags: ['React', 'Tailwind CSS', 'REST API'],
    link: null,
  },
  {
    id: 'essay-ai-classification',
    title: 'AI Involvement Classification in Student Essays',
    category: 'AI & NLP',
    badge: 'Indonesian NLP',
    year: '',
    image: 'projects/essay-ai-classification.jpg',
    description:
      'Indonesian text classification model built with IndoBERT to identify and classify levels of AI involvement across student-written academic essays.',
    tags: ['IndoBERT', 'Indonesian NLP', 'Transformers'],
    link: null,
  },
  {
    id: 'speech-emotion-recognition',
    title: 'Speech Emotion Recognition',
    category: 'AI & NLP',
    badge: 'Audio Deep Learning',
    year: '',
    image: 'projects/speech-emotion-recognition.jpg',
    description:
      'Acoustic emotion recognition pipeline extracting Mel-Spectrogram representations from the RAVDESS speech dataset for classification with a 2D CNN architecture.',
    tags: ['2D CNN', 'Mel-Spectrogram', 'RAVDESS'],
    link: null,
  },
  {
    id: 'achievement-uinic',
    title: '1st Place and Best Favorite — UINIC 8.0',
    category: 'Achievements',
    badge: 'UI/UX Competition',
    highlightBadge: true,
    year: 'November 2026',
    image: 'projects/achievement-uinic.jpg',
    description:
      'Awarded 1st Place and Best Favorite at the UINIC 8.0 UI/UX Design Competition 2026 for the SIRANA air quality monitoring mobile application.',
    tags: ['UINIC 8.0', 'UI/UX Design'],
    link: null,
  },
  {
    id: 'achievement-stack',
    title: 'Best Team — SIC Tech Talk and Practice (STACK)',
    category: 'Achievements',
    badge: 'Universitas Udayana',
    highlightBadge: true,
    year: 'April 2025',
    image: 'projects/achievement-stack.jpg',
    description:
      'Awarded Best Team in the SIC Tech Talk and Practice (STACK) Web Design and Development Project at Universitas Udayana.',
    tags: ['Web Design', 'Development'],
    link: null,
  },
  {
    id: 'cert-text-mining',
    title: 'Introduction to Text Mining',
    category: 'Certificates',
    badge: 'Great Learning',
    year: '',
    image: 'projects/cert-text-mining.jpg',
    description:
      'Foundational text mining analytics for unstructured data, practicing data cleaning and hierarchical clustering models to analyze text datasets.',
    tags: ['Text Mining', 'Great Learning'],
    link: null,
    certPath: 'certificates/text-mining.pdf',
  },
  {
    id: 'cert-devops',
    title: 'Belajar Dasar-Dasar DevOps',
    category: 'Certificates',
    badge: 'Dicoding',
    year: '',
    image: 'projects/cert-devops.jpg',
    description:
      'Core DevOps principles, practical applications, real-world case studies, and the CALMS framework for collaboration and deployment workflows.',
    tags: ['DevOps', 'Dicoding'],
    link: null,
    certPath: 'certificates/devops.pdf',
  },
];

export const SKILL_FILTERS = ['All', 'Technical', 'Creative'];

export const SKILLS_DATA = [
  {
    id: 'programming',
    name: 'Programming',
    category: 'Technical',
    icon: 'code',
    skills: ['Python', 'JavaScript', 'Java', 'C'],
  },
  {
    id: 'frontend',
    name: 'Frontend',
    category: 'Technical',
    icon: 'browser',
    skills: ['React.js', 'Tailwind CSS', 'HTML', 'CSS', 'Vite', 'Laravel', 'REST API', 'Web Development'],
  },
  {
    id: 'ai-domains',
    name: 'AI, NLP & Domains',
    category: 'Technical',
    icon: 'cpu',
    skills: ['NLP', 'IndoBERT', 'Machine Learning', '2D CNN', 'Multimedia Processing', 'Network Security'],
  },
  {
    id: 'ui-ux-design',
    name: 'UI/UX Design',
    category: 'Creative',
    icon: 'layout',
    skills: [
      'UI/UX Design',
      'User Experience Design',
      'Wireframing',
      'Prototyping',
      'Design Systems',
      'User Flows',
    ],
  },
  {
    id: 'graphic-motion',
    name: 'Graphic & Motion',
    category: 'Creative',
    icon: 'spark',
    skills: ['Graphic Design', 'Video Editing', 'Motion Graphics'],
  },
  {
    id: 'tools',
    name: 'Tools',
    category: 'Creative',
    icon: 'sliders',
    skills: ['Figma', 'Adobe Illustrator', 'Adobe After Effects', 'Adobe Premiere Pro'],
  },
];
