(() => {
  // 1. Mobile Navigation Drawer
  const menuToggle = document.querySelector('.menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');

  if (menuToggle && mobileDrawer) {
    const closeMenu = () => {
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', '메뉴 열기');
      mobileDrawer.hidden = true;
      document.body.classList.remove('menu-open');
    };

    const openMenu = () => {
      menuToggle.setAttribute('aria-expanded', 'true');
      menuToggle.setAttribute('aria-label', '메뉴 닫기');
      mobileDrawer.hidden = false;
      document.body.classList.add('menu-open');
    };

    menuToggle.addEventListener('click', () => {
      const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      if (isOpen) closeMenu();
      else openMenu();
    });

    mobileDrawer.querySelectorAll('[data-close-menu], a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !mobileDrawer.hidden) closeMenu();
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth >= 960 && !mobileDrawer.hidden) closeMenu();
    });
  }

  // 2. Before & After Interactive Comparison Slider & Case Selector
  const viewer = document.querySelector('[data-ba-viewer]');
  if (viewer) {
    const range = viewer.querySelector('.ba-range');
    const beforeImg = document.getElementById('ba-img-before');
    const afterImg = document.getElementById('ba-img-after');
    const titleEl = document.getElementById('ba-current-title');
    const beforeLabelEl = document.getElementById('ba-label-before');
    const afterLabelEl = document.getElementById('ba-label-after');
    const detailLinkEl = document.getElementById('ba-detail-link');
    const buttons = document.querySelectorAll('[data-ba-select]');

    const updatePosition = (val) => {
      const clamped = Math.max(0, Math.min(100, Number(val)));
      viewer.style.setProperty('--ba-pos', `${clamped}%`);
      if (range && Number(range.value) !== clamped) {
        range.value = String(clamped);
      }
    };

    if (range) {
      range.addEventListener('input', (e) => updatePosition(e.target.value));
      range.addEventListener('change', (e) => updatePosition(e.target.value));
    }

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => {
          b.classList.remove('is-active');
          b.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('is-active');
        btn.setAttribute('aria-pressed', 'true');

        if (beforeImg) {
          beforeImg.src = btn.dataset.beforeSrc || '';
          beforeImg.alt = btn.dataset.beforeAlt || '';
        }
        if (afterImg) {
          afterImg.src = btn.dataset.afterSrc || '';
          afterImg.alt = btn.dataset.afterAlt || '';
        }
        if (titleEl) {
          titleEl.textContent = btn.dataset.workTitle || '';
        }
        if (beforeLabelEl) {
          beforeLabelEl.textContent = btn.dataset.beforeLabel || '시공 전';
        }
        if (afterLabelEl) {
          afterLabelEl.textContent = btn.dataset.afterLabel || '시공 후';
        }
        if (detailLinkEl) {
          const detailHref = btn.dataset.detailHref || '';
          if (detailHref) {
            detailLinkEl.setAttribute('href', detailHref);
            detailLinkEl.hidden = false;
          } else {
            detailLinkEl.hidden = true;
          }
        }
        updatePosition(50);
      });
    });
  }

  // 3. Portfolio Category Filter
  const filterButtons = document.querySelectorAll('[data-portfolio-filter]');
  const portfolioCards = document.querySelectorAll('[data-portfolio-category]');
  if (filterButtons.length > 0 && portfolioCards.length > 0) {
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const selected = btn.dataset.portfolioFilter || 'ALL';
        filterButtons.forEach((b) => {
          const isActive = b === btn;
          b.classList.toggle('is-active', isActive);
          b.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
        portfolioCards.forEach((card) => {
          const cat = card.dataset.portfolioCategory || '';
          card.hidden = selected !== 'ALL' && cat !== selected;
        });
      });
    });
  }

  // 4. Keep Main Homepage Metro More-Regions open on PC, collapsed by default on Mobile
  const metroMoreList = document.querySelectorAll('details.metro-more-regions');
  if (metroMoreList.length > 0) {
    const syncMetroDetails = () => {
      const isPc = window.innerWidth >= 960;
      metroMoreList.forEach((d) => {
        if (isPc) d.setAttribute('open', '');
        else d.removeAttribute('open');
      });
    };
    syncMetroDetails();
    let lastIsPc = window.innerWidth >= 960;
    window.addEventListener('resize', () => {
      const nowIsPc = window.innerWidth >= 960;
      if (nowIsPc !== lastIsPc) {
        lastIsPc = nowIsPc;
        syncMetroDetails();
      }
    });
  }
})();
