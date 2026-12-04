(() => {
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

  if (!item) {
    title.textContent = 'Проект не найден';
    crumb.textContent = 'Проект не найден';
    document.title = 'Проект не найден — vdsgn';
    return;
  }

  const pageTitle = `${item.title} — vdsgn`;
  const cleanAbout = (item.about || `Проект ${item.title} — vdsgn.`).replace(/\s+/g, ' ').trim();
  const canonicalUrl = `https://www.vdsgn.com/case.html?p=${encodeURIComponent(item.slug)}`;
  const ogImage = item.cover?.startsWith('http') ? item.cover : `https://www.vdsgn.com/${item.cover}`;

  title.textContent = item.title;
  crumb.textContent = item.title;
  document.title = pageTitle;

  setMeta('meta[name="description"]', 'content', cleanAbout);
  setMeta('link[rel="canonical"]', 'href', canonicalUrl);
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
        datePublished: item.year || '2026',
        keywords: item.tags || 'UX/UI, Web Design',
        creator: { '@type': 'Organization', name: 'vdsgn', url: 'https://www.vdsgn.com/' }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Проекты', item: 'https://www.vdsgn.com/#selected-work' },
          { '@type': 'ListItem', position: 2, name: item.title, item: canonicalUrl }
        ]
      }
    ]
  });
  document.head.append(ld);

  gallery.setAttribute('aria-label', `Изображения проекта ${item.title}`);
  if (item.about) { about.textContent = item.about; about.hidden = false; }

  const details = [
    item.tags && ['Услуги', item.tags],
    item.role && ['Роль', item.role],
    item.year && ['Год', item.year]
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
    img.src = src; img.alt = `${item.title} — экран ${index + 1}`; img.decoding = 'async';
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
    const img = document.createElement('img'); img.src = next.cover; img.alt = `Проект ${next.title}`; img.loading = 'lazy'; img.decoding = 'async';
    media.append(img);
    a.append(label, media); more.append(a);
  }
})();
