(() => {
  const isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const assetPrefix = isEn ? '../' : '';
  const t = isEn ? {
    notFound: 'Project not found',
    projects: 'Projects',
    services: 'Services',
    role: 'Role',
    year: 'Year',
    galleryLabel: name => `${name} project images`,
    screenAlt: (name, i) => `${name} — screen ${i}`,
    projectAlt: name => `${name} project`,
    fallbackAbout: name => `${name} — Ency Agency`
  } : {
    notFound: 'Проект не найден',
    projects: 'Проекты',
    services: 'Услуги',
    role: 'Роль',
    year: 'Год',
    galleryLabel: name => `Изображения проекта ${name}`,
    screenAlt: (name, i) => `${name} — экран ${i}`,
    projectAlt: name => `Проект ${name}`,
    fallbackAbout: name => `Проект ${name} — Ency Agency`
  };

  const cases = window.RISE_CASES || [];
  const slug = new URLSearchParams(location.search).get('p');
  const item = cases.find(project => project.slug === slug);
  const title = document.getElementById('case-title');
  const crumb = document.getElementById('case-crumb');
  const about = document.getElementById('case-about');
  const info = document.getElementById('case-info');
  const gallery = document.getElementById('case-gallery');

  const setMeta = (selector, attr, value) => {
    const el = document.querySelector(selector);
    if (el && value) el.setAttribute(attr, value);
  };

  if (slug) {
    document.querySelectorAll('.lang-switch').forEach(link => {
      link.setAttribute('href', (isEn ? '../case.html?p=' : 'en/case.html?p=') + encodeURIComponent(slug));
    });
  }

  if (!item) {
    title.textContent = t.notFound;
    crumb.textContent = t.notFound;
    document.title = `${t.notFound} — Ency Agency`;
    return;
  }

  const pageTitle = `${item.title} — Ency Agency`;
  const cleanAbout = (item.about || t.fallbackAbout(item.title)).replace(/\s+/g, ' ').trim();
  const ruUrl = `https://ency.agency/case.html?p=${encodeURIComponent(item.slug)}`;
  const enUrl = `https://ency.agency/en/case.html?p=${encodeURIComponent(item.slug)}`;
  const canonicalUrl = isEn ? enUrl : ruUrl;
  const ogImage = item.cover?.startsWith('http') ? item.cover : `https://ency.agency/${item.cover}`;
  const resolveAsset = src => (src && !src.startsWith('http') && !src.startsWith('../')) ? assetPrefix + src : src;

  title.textContent = item.title;
  crumb.textContent = item.title;
  document.title = pageTitle;

  setMeta('meta[name="description"]', 'content', cleanAbout);
  setMeta('link[rel="canonical"]', 'href', canonicalUrl);
  setMeta('link[rel="alternate"][hreflang="ru"]', 'href', ruUrl);
  setMeta('link[rel="alternate"][hreflang="en"]', 'href', enUrl);
  setMeta('link[rel="alternate"][hreflang="x-default"]', 'href', ruUrl);
  setMeta('meta[property="og:title"]', 'content', pageTitle);
  setMeta('meta[property="og:description"]', 'content', cleanAbout);
  setMeta('meta[property="og:url"]', 'content', canonicalUrl);
  setMeta('meta[property="og:image"]', 'content', ogImage);
  setMeta('meta[name="twitter:title"]', 'content', pageTitle);
  setMeta('meta[name="twitter:description"]', 'content', cleanAbout);
  setMeta('meta[name="twitter:image"]', 'content', ogImage);

  const ld = document.createElement('script');
  ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CreativeWork',
        name: item.title,
        description: cleanAbout,
        url: canonicalUrl,
        image: ogImage,
        inLanguage: isEn ? 'en' : 'ru',
        datePublished: item.year || '2026',
        keywords: item.tags || 'UX/UI, Web Design',
        creator: { '@type': 'Organization', name: 'Ency Agency', url: 'https://ency.agency/' }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: t.projects, item: isEn ? 'https://ency.agency/en/#selected-work' : 'https://ency.agency/#selected-work' },
          { '@type': 'ListItem', position: 2, name: item.title, item: canonicalUrl }
        ]
      }
    ]
  });
  document.head.append(ld);

  gallery.setAttribute('aria-label', t.galleryLabel(item.title));
  if (item.about) { about.textContent = item.about; about.hidden = false; }

  const details = [
    item.tags && [t.services, item.tags],
    item.role && [t.role, item.role],
    item.year && [t.year, item.year]
  ].filter(Boolean);

  details.forEach(([label, value, url]) => {
    const group = document.createElement('div');
    const dt = document.createElement('dt'); dt.textContent = label;
    const dd = document.createElement('dd');
    if (url) {
      const a = document.createElement('a'); a.href = url; a.textContent = value; a.target = '_blank'; a.rel = 'noopener noreferrer'; dd.append(a);
    } else dd.textContent = value;
    group.append(dt, dd); info.append(group);
  });
  info.hidden = !details.length;

  (item.gallery.length ? item.gallery : [item.cover]).forEach((src, index) => {
    const img = document.createElement('img');
    img.src = resolveAsset(src); img.alt = t.screenAlt(item.title, index + 1); img.decoding = 'async';
    if (index) img.loading = 'lazy';
    img.addEventListener('error', () => { img.hidden = true; }, { once: true });
    gallery.append(img);
  });

  const more = document.querySelector('.ghost-more-grid');
  const all = [{ slug: 'ghost', title: 'Ghost', cover: 'assets/projects/ghost.webp' }, ...cases];
  const start = all.findIndex(project => project.slug === slug);
  more.replaceChildren();
  for (let offset = 1; offset <= 2; offset++) {
    const next = all[(start + offset) % all.length];
    const a = document.createElement('a');
    a.href = next.slug === 'ghost' ? 'ghost.html' : `case.html?p=${encodeURIComponent(next.slug)}`;
    const label = document.createElement('span'); label.textContent = next.title;
    const media = document.createElement('div'); media.className = 'ghost-more-media';
    const img = document.createElement('img'); img.src = resolveAsset(next.cover); img.alt = t.projectAlt(next.title); img.loading = 'lazy'; img.decoding = 'async';
    media.append(img);
    a.append(label, media); more.append(a);
  }
})();
