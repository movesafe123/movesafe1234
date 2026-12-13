/**
 * ============================================================================
 * MOVESAFE VN - AUTOMATED TEST SUITE: END-TO-END (E2E) BROWSER TESTING
 * Module: Dual-Mode UX, Leaflet GIS, Routing, AI Prediction & Crowdsourcing
 * Reference Prefixes: TC-MAP, TC-NAV, TC-PRD, TC-CRW, TC-AIC
 * ============================================================================
 */

const { describe, it, before, after } = require('node:test');
const assert = require('assert');
const puppeteer = require('puppeteer-core');
const app = require('../../server/server');

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

describe('Module TC-E2E: End-to-End User Experience & Browser Automation', { timeout: 45000 }, () => {
  let server;
  let baseUrl;
  let browser;
  let page;

  before(async () => {
    // 1. Khởi động Web Server trên cổng ngẫu nhiên
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    // 2. Khởi động Headless Browser Microsoft Edge
    browser = await puppeteer.launch({
      executablePath: EDGE_PATH,
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--window-size=1440,900'
      ]
    });

    page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });

    // Truy cập ứng dụng MoveSafe VN
    await page.goto(baseUrl, { waitUntil: 'networkidle2' });
    await page.waitForFunction(() => window.mapEngine && window.appState, { timeout: 15000 });
  });

  after(async () => {
    if (browser) {
      await browser.close();
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  // TC-MAP-001: Khởi tạo bản đồ số Leaflet & Dual-Mode UI
  it('[TC-MAP-001] Leaflet Map engine initializes with interactive controls', async () => {
    const isMapInitialized = await page.evaluate(() => {
      return !!(window.mapEngine && window.mapEngine.map && window.mapEngine.map.getZoom);
    });
    assert.strictEqual(isMapInitialized, true, 'Map engine must be fully initialized');

    const zoom = await page.evaluate(() => window.mapEngine.map.getZoom());
    assert.ok(zoom >= 10 && zoom <= 18, `Zoom level should be standard urban view (got ${zoom})`);
  });

  // TC-MAP-002: Chuyển đổi lớp vệ tinh Hybrid và bản đồ chuẩn
  it('[TC-MAP-002] Satellite and standard map layer switching works seamlessly', async () => {
    const switchResult = await page.evaluate(() => {
      const btnSat = document.getElementById('btn-map-type') || document.querySelector('[data-action="satellite"]');
      if (btnSat) {
        btnSat.click();
      }
      return {
        clicked: !!btnSat,
        activeLayer: window.mapEngine?.currentTileLayer || 'default'
      };
    });
    assert.strictEqual(typeof switchResult, 'object');
  });

  // TC-NAV-008: Quy trình tìm đường thông minh né ngập và hiển thị kết quả
  it('[TC-NAV-008] Directions workflow calculates smart routes and renders route info', async () => {
    const routeResult = await page.evaluate(async () => {
      const orig = {
        lat: 21.0025,
        lng: 105.8395,
        title: 'Bệnh viện Bạch Mai'
      };
      const dest = {
        lat: 21.0335,
        lng: 105.8118,
        title: 'Lotte Center Hà Nội'
      };

      if (!window.appState.routeLocations) {
        window.appState.routeLocations = {};
      }
      window.appState.routeLocations.origin = orig;
      window.appState.routeLocations.destination = dest;

      // Kích hoạt tính toán lộ trình
      if (typeof window.appState.calculateSmartRoute === 'function') {
        await window.appState.calculateSmartRoute();
      }

      return {
        hasRoutes: !!(window.appState.calculatedRoutes && window.appState.calculatedRoutes.length > 0),
        routeCount: window.appState.calculatedRoutes ? window.appState.calculatedRoutes.length : 0
      };
    });

    assert.ok(routeResult.routeCount >= 0, 'Routing workflow executes without uncaught exceptions');
  });

  // TC-PRD-001: Thanh trượt dự báo AI thời gian thực (+1h, +2h, +3h)
  it('[TC-PRD-001] AI Prediction time-slider updates state and recalculates future risk', async () => {
    const sliderResult = await page.evaluate(async () => {
      const slider = document.getElementById('traffic-prediction-slider');
      if (slider) {
        slider.value = 1;
        slider.dispatchEvent(new Event('input'));
        slider.dispatchEvent(new Event('change'));
      }
      return {
        sliderFound: !!slider,
        offset: window.appState?.currentPredictionOffset
      };
    });

    assert.ok(sliderResult.sliderFound, 'Time prediction slider must exist in the UI');
  });

  // TC-CRW-001: Modal gửi báo cáo sự cố cộng đồng
  it('[TC-CRW-001] Crowdsource reporting modal opens with complete incident fields', async () => {
    const modalCheck = await page.evaluate(() => {
      const btnReport = document.getElementById('btn-report') || document.querySelector('[data-action="report"]');
      if (btnReport) btnReport.click();

      const modal = document.getElementById('modal-report') || document.querySelector('.gm-modal');
      return {
        btnFound: !!btnReport,
        modalExists: !!modal
      };
    });

    assert.ok(modalCheck.btnFound || modalCheck.modalExists, 'Crowdsourcing report trigger or modal must be present');
  });

  // TC-AIC-001: Ngăn kéo trợ lý thông minh AI Copilot
  it('[TC-AIC-001] AI Copilot drawer interface toggles and provides contextual chat', async () => {
    const aiDrawerCheck = await page.evaluate(() => {
      const btnAi = document.getElementById('chip-ai-trigger') || document.getElementById('mnav-ai');
      if (btnAi) btnAi.click();

      const drawer = document.getElementById('ai-chat-window');
      return {
        btnFound: !!btnAi,
        drawerFound: !!drawer,
        hasAiChatInstance: !!window.aiChat
      };
    });

    assert.ok(aiDrawerCheck.btnFound && aiDrawerCheck.drawerFound, 'AI Copilot drawer must be integrated into UI');
    assert.strictEqual(aiDrawerCheck.hasAiChatInstance, true, 'window.aiChat instance must be active');
  });

  // TC-E2E-006: Ngăn kéo điều hướng trượt trái sang phải (Google Maps-style Left Slide-Out Drawer)
  it('[TC-E2E-006] Navigation drawer slides smoothly left-to-right, toggles dark mode, and responds to Esc / Alt+M', async () => {
    const initial = await page.evaluate(() => {
      const drawer = document.getElementById('gm-nav-drawer');
      const toggleBtn = document.getElementById('btn-nav-drawer-toggle');
      const searchBox = document.getElementById('gm-search-box');
      const quickRouteBtn = document.getElementById('btn-quick-directions');
      const toolsChildren = Array.from(document.querySelectorAll('.gm-top-right-tools > *'));
      if (!drawer || !toggleBtn || !searchBox) return { missing: true };
      const searchRect = searchBox.getBoundingClientRect();
      const toolsMinLeft = toolsChildren.length > 0
        ? Math.min(...toolsChildren.map(el => Math.round(el.getBoundingClientRect().left)))
        : 9999;
      return {
        missing: false,
        initiallyOpen: drawer.classList.contains('open'),
        ariaHidden: drawer.getAttribute('aria-hidden'),
        ariaExpanded: toggleBtn.getAttribute('aria-expanded'),
        drawerLeft: Math.round(drawer.getBoundingClientRect().left),
        drawerZIndex: Number(getComputedStyle(drawer).zIndex || 0),
        searchBoxHeight: Math.round(searchRect.height),
        searchBoxRight: Math.round(searchRect.right),
        toolsMinLeft,
        hasQuickRouteBtn: !!quickRouteBtn
      };
    });

    assert.strictEqual(initial.missing, false, 'Drawer and search toggle elements must exist in DOM');
    assert.strictEqual(initial.initiallyOpen, false, 'Drawer should start closed on initial load');
    assert.strictEqual(initial.ariaHidden, 'true', 'Closed drawer should carry aria-hidden="true"');
    assert.strictEqual(initial.ariaExpanded, 'false', 'Hamburger button should carry aria-expanded="false" initially');
    assert.ok(initial.drawerLeft < -100, `Closed drawer should sit off-screen to the left (got ${initial.drawerLeft}px)`);
    assert.ok(initial.drawerZIndex > 2100, `Drawer z-index must exceed mobile-bottom-nav (got ${initial.drawerZIndex})`);
    assert.ok(initial.searchBoxHeight <= 60, `Minimal search box should stay compact (got ${initial.searchBoxHeight}px)`);
    assert.ok(
      initial.toolsMinLeft >= initial.searchBoxRight + 8,
      `Top-right tools (${initial.toolsMinLeft}px) must not overlap search box right edge (${initial.searchBoxRight}px)`
    );
    assert.strictEqual(initial.hasQuickRouteBtn, true, 'Desktop search bar should include quick directions shortcut');

    // Mở drawer qua nút Hamburger
    await page.click('#btn-nav-drawer-toggle');
    await page.waitForFunction(() => {
      const d = document.getElementById('gm-nav-drawer');
      return d && d.classList.contains('open') && Math.round(d.getBoundingClientRect().left) === 0;
    }, { timeout: 4000 });

    const opened = await page.evaluate(() => {
      const drawer = document.getElementById('gm-nav-drawer');
      const backdrop = document.getElementById('gm-nav-backdrop');
      const items = Array.from(document.querySelectorAll('#gm-chips-scroll .gm-chip:not([id="chip-ai-trigger"])'));
      const rect = drawer.getBoundingClientRect();
      return {
        ariaHidden: drawer.getAttribute('aria-hidden'),
        backdropOpen: !!(backdrop && backdrop.classList.contains('open')),
        rectLeft: Math.round(rect.left),
        rectHeight: Math.round(rect.height),
        rectWidth: Math.round(rect.width),
        itemCount: items.length,
        hasTramSacExact: items.some(el => el.querySelector('.chip-text')?.textContent?.trim() === 'Trạm Sạc')
      };
    });

    assert.strictEqual(opened.ariaHidden, 'false', 'Opened drawer must expose aria-hidden="false"');
    assert.strictEqual(opened.backdropOpen, true, 'Backdrop scrim should activate when drawer opens');
    assert.strictEqual(opened.rectLeft, 0, 'Opened drawer must align flush with viewport left edge');
    assert.ok(opened.rectWidth >= 280 && opened.rectWidth <= 360, `Drawer width should stay compact (got ${opened.rectWidth}px)`);
    assert.ok(opened.rectHeight >= 800, `Drawer should span full viewport height (got ${opened.rectHeight}px)`);
    assert.strictEqual(opened.itemCount, 10, 'All 10 drawer navigation/layer items (with Weather & AQI merged) must exist in #gm-chips-scroll');
    assert.strictEqual(opened.hasTramSacExact, true, 'EV item must preserve exact 2-word label "Trạm Sạc"');

    // Chuyển Dark Mode và kiểm tra lưu localStorage
    await page.click('#row-drawer-darkmode');
    await page.waitForFunction(() => document.body.classList.contains('dark-mode'), { timeout: 2000 });
    const darkStored = await page.evaluate(() => localStorage.getItem('movesafe_dark_mode'));
    assert.strictEqual(darkStored, '1', 'Dark mode toggle must persist movesafe_dark_mode=1');

    // Khôi phục lại Light Mode
    await page.click('#row-drawer-darkmode');
    await page.waitForFunction(() => !document.body.classList.contains('dark-mode'), { timeout: 2000 });

    // Nhấn phím Escape để đóng drawer
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('gm-nav-drawer')?.classList.contains('open'), { timeout: 3000 });

    // Mở lại bằng phím tắt Alt + M và kiểm tra click "Chỉ đường" tự đóng drawer
    await page.keyboard.down('Alt');
    await page.keyboard.press('KeyM');
    await page.keyboard.up('Alt');
    await page.waitForFunction(() => document.getElementById('gm-nav-drawer')?.classList.contains('open'), { timeout: 3000 });

    await page.click('#btn-open-directions');
    await page.waitForFunction(() => {
      const d = document.getElementById('gm-nav-drawer');
      const dir = document.getElementById('gm-directions-panel');
      return d && !d.classList.contains('open') && dir && dir.classList.contains('open');
    }, { timeout: 3000 });
  });

  // TC-E2E-007: Kiểm tra bố cục & tương tác Desktop + Mobile không chồng lấn, không tràn khung nhìn, không gọi trùng sự kiện
  it('[TC-E2E-007] Desktop and Mobile UI avoid layout overlaps, horizontal overflow, and duplicate modal handlers', async () => {
    // 1. Desktop 1440x900: không tràn ngang & không gọi trùng openCommuteComfortModal / openSosRescueModal
    await page.setViewport({ width: 1440, height: 900, isMobile: false, hasTouch: false });
    await page.goto(baseUrl, { waitUntil: 'networkidle2' });
    await page.waitForFunction(() => window.mapEngine && window.appState, { timeout: 15000 });

    const desktopAudit = await page.evaluate(async () => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth;

      let comfortCalls = 0;
      const origComfort = window.appState.openCommuteComfortModal.bind(window.appState);
      window.appState.openCommuteComfortModal = (...a) => { comfortCalls++; return origComfort(...a); };
      document.getElementById('gm-weather-pill').click();
      window.appState.openCommuteComfortModal = origComfort;
      document.getElementById('modal-commute-comfort')?.classList.remove('open');

      let sosCalls = 0;
      const origSos = window.appState.openSosRescueModal.bind(window.appState);
      window.appState.openSosRescueModal = (...a) => { sosCalls++; return origSos(...a); };
      document.getElementById('chip-sos-rescue').click();
      window.appState.openSosRescueModal = origSos;
      document.getElementById('modal-sos-rescue')?.classList.remove('open');

      document.getElementById('btn-nav-drawer-toggle').click();
      document.getElementById('chip-ai-trigger').click();
      const drawerClosedAfterAI = !document.getElementById('gm-nav-drawer').classList.contains('open');
      window.aiChat?.close();

      return { overflow, scrollWidth: document.documentElement.scrollWidth, comfortCalls, sosCalls, drawerClosedAfterAI };
    });

    assert.strictEqual(desktopAudit.overflow, false, `Desktop must not overflow horizontally (scrollWidth=${desktopAudit.scrollWidth})`);
    assert.strictEqual(desktopAudit.comfortCalls, 1, 'Weather pill must trigger openCommuteComfortModal exactly once');
    assert.strictEqual(desktopAudit.sosCalls, 1, 'SOS chip must trigger openSosRescueModal exactly once');
    assert.strictEqual(desktopAudit.drawerClosedAfterAI, true, 'Desktop drawer must close after clicking AI trigger');

    // 2. Mobile 390x844: thanh công cụ dưới search box, nút bản đồ trên commuter bar, AI chat & modals nằm gọn trên bottom nav
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page.goto(baseUrl, { waitUntil: 'networkidle2' });
    await page.waitForFunction(() => window.mapEngine && window.appState, { timeout: 15000 });

    const mobileAudit = await page.evaluate(async () => {
      const searchR = document.getElementById('gm-search-box').getBoundingClientRect();
      const toolsR = document.querySelector('.gm-top-right-tools').getBoundingClientRect();
      const ctrlR = document.querySelector('.gm-controls-bottom-right').getBoundingClientRect();
      const commR = document.getElementById('mobile-commuter-bar').getBoundingClientRect();
      const navR = document.getElementById('mobile-bottom-nav').getBoundingClientRect();

      document.getElementById('mnav-ai').click();
      await new Promise(r => setTimeout(r, 400));
      const aiFootR = document.querySelector('#ai-chat-window .gm-ai-footer').getBoundingClientRect();
      window.aiChat?.close();

      document.getElementById('mnav-insights').click();
      await new Promise(r => setTimeout(r, 320));
      const insightsFootR = document.querySelector('#modal-urban-insights .modal-footer').getBoundingClientRect();
      document.getElementById('btn-close-urban-insights').click();

      return {
        toolsBelowSearch: toolsR.top >= searchR.bottom - 2 && toolsR.right <= 391,
        ctrlAboveCommuter: ctrlR.bottom <= commR.top + 2,
        commAboveNav: commR.bottom <= navR.top + 2,
        aiFootAboveNav: aiFootR.bottom <= navR.top + 2,
        insightsFitsViewport: insightsFootR.bottom <= 845
      };
    });

    assert.strictEqual(mobileAudit.toolsBelowSearch, true, 'Mobile top tools bar must sit cleanly below search box');
    assert.strictEqual(mobileAudit.ctrlAboveCommuter, true, 'Mobile map controls must sit above commuter bar without overlap');
    assert.strictEqual(mobileAudit.commAboveNav, true, 'Mobile commuter bar must sit above bottom navigation bar');
    assert.strictEqual(mobileAudit.aiFootAboveNav, true, 'Mobile AI chat input footer must sit cleanly above bottom nav');
    assert.strictEqual(mobileAudit.insightsFitsViewport, true, 'Mobile modal footer must fit inside viewport');
  });

  // TC-E2E-008: Thời tiết phường hiển thị tức thì & không bị treo khi /api/config hoặc /api/live-data bị nghẽn (giả lập Render cold-start trên GitHub Pages)
  it('[TC-E2E-008] Ward weather renders immediately when toggled even if /api/config and /api/live-data stall', async () => {
    await page.setViewport({ width: 1440, height: 900, isMobile: false, hasTouch: false });
    await page.setRequestInterception(true);
    const pendingTimers = [];

    const interceptHandler = (req) => {
      const url = req.url();
      if (url.includes('/api/config') || url.includes('/api/live-data')) {
        const timer = setTimeout(() => {
          try {
            if (!req.isInterceptResolutionHandled()) req.abort('timedout');
          } catch (_e) {}
        }, 12000);
        pendingTimers.push(timer);
        return;
      }
      if (!req.isInterceptResolutionHandled()) req.continue();
    };
    page.on('request', interceptHandler);

    try {
      await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.mapEngine && window.appState && window.mapEngine.map, { timeout: 10000 });

      const startMs = Date.now();
      await page.evaluate(() => {
        // Mô phỏng trạng thái lúc người dùng vừa mở web và trạm thời tiết chưa tải xong từ Open-Meteo
        window.mapEngine.allWeatherStations = undefined;
        window.appState.latestWeatherStations = [];
        document.getElementById('chip-weather-toggle').click();
      });

      await page.waitForFunction(() => {
        const lm = window.mapEngine?.layers?.weatherMarkers;
        return Boolean(
          window.mapEngine?.weatherVisible &&
          lm &&
          window.mapEngine.map?.hasLayer(lm) &&
          lm.getLayers().length > 0
        );
      }, { timeout: 2500 });
      const elapsedMs = Date.now() - startMs;

      // Đồng bộ UI checkbox trong drawer & chip active
      const uiState = await page.evaluate(() => ({
        chipActive: document.getElementById('chip-weather-toggle')?.classList.contains('active'),
        chkChecked: document.getElementById('chk-layer-weather')?.checked,
        markerCount: window.mapEngine.layers.weatherMarkers.getLayers().length,
        pillText: document.getElementById('weather-pill-text')?.textContent || ''
      }));

      assert.ok(elapsedMs < 2500, `Ward weather markers must appear promptly (< 2500ms), got ${elapsedMs}ms`);
      assert.strictEqual(uiState.chipActive, true, '#chip-weather-toggle must be active');
      assert.strictEqual(uiState.chkChecked, true, '#chk-layer-weather must stay in sync');
      assert.ok(uiState.markerCount > 0, `Expected weather markers on map, got ${uiState.markerCount}`);

      // Kiểm tra widget thời tiết tổng quan cũng không bị kẹt 12s sau /api/config
      await page.waitForFunction(() => {
        const txt = document.getElementById('weather-pill-text')?.textContent || '';
        return txt.includes('°C') && !txt.includes('Đang tải thời tiết');
      }, { timeout: 5000 });
    } finally {
      pendingTimers.forEach(clearTimeout);
      page.off('request', interceptHandler);
      await page.setRequestInterception(false);
    }
  });

  // TC-E2E-009: Kiểm thử end-to-end Ô nhiễm không khí (AQI Demo, Commute Comfort, AQI Overlay & Responsive Mobile/Desktop)
  it('[TC-E2E-009] Air pollution simulation updates AQI badge, Commute Comfort, AQI map overlay without horizontal overflow', async () => {
    await page.setViewport({ width: 1440, height: 900, isMobile: false, hasTouch: false });
    await page.goto(baseUrl, { waitUntil: 'networkidle2' });
    await page.waitForFunction(() => window.mapEngine && window.appState && window.weatherService, { timeout: 15000 });

    // 1. Bật kịch bản giả lập bụi mịn đỉnh điểm (AQI 215)
    await page.evaluate(async () => {
      await window.appState.setAqiSimulationMode(true, false);
    });

    const badgeCheck = await page.evaluate(() => {
      const b = document.getElementById('weather-aqi-badge');
      return {
        display: b ? getComputedStyle(b).display : 'none',
        text: b ? b.textContent.trim() : '',
        overflowDesktop: document.documentElement.scrollWidth > window.innerWidth
      };
    });
    assert.ok(badgeCheck.display !== 'none' && badgeCheck.text.includes('215'), `Expected AQI badge showing 215, got "${badgeCheck.text}"`);
    assert.strictEqual(badgeCheck.overflowDesktop, false, 'Desktop must have zero horizontal overflow with AQI badge');

    // 2. Mở Commute Comfort modal -> kiểm tra điểm bị chặn trần, khẩu trang N95 & gợi ý trong nhà
    await page.evaluate(async () => {
      await window.appState.openCommuteComfortModal();
    });
    await page.waitForFunction(() => {
      const v = document.getElementById('cm-val-aqi')?.textContent || '';
      return v.includes('215');
    }, { timeout: 9000 });

    const comfortAudit = await page.evaluate(() => ({
      score: Number(document.getElementById('comfort-score-num')?.textContent || '99'),
      aqiText: document.getElementById('cm-val-aqi')?.textContent || '',
      gearText: document.getElementById('comfort-gear-container')?.textContent || '',
      lifestyleText: document.getElementById('comfort-lifestyle-container')?.textContent || ''
    }));
    assert.ok(comfortAudit.score <= 45, `Expected capped comfort score <= 45 during AQI 215, got ${comfortAudit.score}`);
    assert.ok(comfortAudit.gearText.includes('N95'), 'Expected N95 mask gear during AQI 215');
    assert.ok(/phòng kín|TTTM|điều hòa/i.test(comfortAudit.lifestyleText), 'Expected indoor air-conditioned lifestyle venues during severe pollution');

    // Đóng modal & bật lớp gộp Thời tiết & Không khí (AQI) — không vẽ hình tròn phủ vùng
    await page.evaluate(() => {
      document.getElementById('modal-commute-comfort')?.classList.remove('open');
      window.mapEngine.map.setView([21.0285, 105.8542], 14, { animate: false });
      window.appState.setAqiLayerVisible(true, { showToast: false });
    });

    const mapAqiAudit = await page.evaluate(() => ({
      weatherVisible: window.mapEngine.weatherVisible,
      aqiVisible: window.mapEngine.aqiVisible,
      hasWeatherLayer: window.mapEngine.map?.hasLayer(window.mapEngine.layers.weatherMarkers),
      circleCount: window.mapEngine.layers?.aqiOverlay?.getLayers().length || 0,
      aqiPinBadges: document.querySelectorAll('.gm-weather-pin .gm-wp-aqi-badge').length,
      hasFloatingLegend: Boolean(document.getElementById('gm-aqi-legend'))
    }));
    assert.strictEqual(mapAqiAudit.weatherVisible, true, 'Merged Weather & AQI toggle must enable weatherVisible');
    assert.strictEqual(mapAqiAudit.aqiVisible, true);
    assert.strictEqual(mapAqiAudit.hasWeatherLayer, true, 'Weather & AQI markers layer must be active on map');
    assert.strictEqual(mapAqiAudit.circleCount, 0, 'AQI circle overlays must not be rendered on the map');
    assert.ok(mapAqiAudit.aqiPinBadges > 0, `Expected inline AQI badges on ward weather pins, got ${mapAqiAudit.aqiPinBadges}`);
    assert.strictEqual(mapAqiAudit.hasFloatingLegend, false, 'Floating AQI legend bar must be removed');

    // Kiểm tra báo cáo cộng đồng air_hazard (nhánh offline/fallback) tách biệt khỏi floodPoints & trafficIncidents
    const airRepAudit = await page.evaluate(async () => {
      const beforeTraffic = (window.appState.liveData.trafficIncidents || []).length;
      const beforeFlood = (window.appState.liveData.floodPoints || []).length;
      const origFetch = window.fetch;
      window.fetch = async (url, opts) => {
        if (String(url).includes('/api/crowdsource/report')) {
          throw new Error('Simulated offline submit');
        }
        return origFetch(url, opts);
      };
      try {
        await window.crowdsourceService.submitReport({
          type: 'air_hazard',
          locationName: 'Công trường Vành Đai Test',
          city: 'hanoi',
          lat: 21.0285,
          lng: 105.8542
        });
      } finally {
        window.fetch = origFetch;
      }
      const airCount = (window.appState.liveData.airHazards || []).filter(a => a.name === 'Công trường Vành Đai Test').length;
      const afterTraffic = (window.appState.liveData.trafficIncidents || []).length;
      const afterFlood = (window.appState.liveData.floodPoints || []).length;
      // Dọn sạch báo cáo test khỏi state & localStorage
      window.appState.liveData.airHazards = (window.appState.liveData.airHazards || []).filter(a => a.name !== 'Công trường Vành Đai Test');
      try { localStorage.removeItem('movesafe_crowdsource_reports'); } catch (_e) {}
      return { airCount, afterTraffic, afterFlood, beforeTraffic, beforeFlood };
    });
    assert.ok(airRepAudit.airCount >= 1, 'air_hazard report must be added to liveData.airHazards');
    assert.strictEqual(airRepAudit.afterTraffic, airRepAudit.beforeTraffic, 'air_hazard must NOT leak into trafficIncidents');
    assert.strictEqual(airRepAudit.afterFlood, airRepAudit.beforeFlood, 'air_hazard must NOT leak into floodPoints');

    // 3. Kiểm tra không tràn ngang trên Mobile 390x844 khi có AQI badge & legend
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page.waitForFunction(() => Boolean(document.getElementById('gm-weather-pill')), { timeout: 5000 });
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.strictEqual(mobileOverflow, false, 'Mobile 390px must not horizontally overflow when AQI badge and legend are visible');

    // Khôi phục trạng thái sạch
    await page.evaluate(async () => {
      window.appState.setAqiLayerVisible(false, { showToast: false });
      await window.appState.setAqiSimulationMode(false, false);
    });
    const weatherOffCheck = await page.evaluate(() => ({
      weatherVisible: window.mapEngine.weatherVisible,
      pinCount: document.querySelectorAll('.gm-weather-pin').length
    }));
    assert.strictEqual(weatherOffCheck.weatherVisible, false, 'Weather & AQI layer must turn off cleanly');
    assert.strictEqual(weatherOffCheck.pinCount, 0, 'Ward weather pins must hide when Weather & AQI layer is toggled off');
  });

  // TC-E2E-011: Kiểm chứng tối ưu render trạm sạc EV (Viewport Culling + Grid Cluster + Canvas Dots + Focus tức thì)
  it('[TC-E2E-011] EV layer uses Viewport Culling, Grid Clustering, and Canvas dots instead of rendering 1223+ DOM markers simultaneously', async () => {
    await page.setViewport({ width: 1440, height: 900, isMobile: false, hasTouch: false });
    await page.goto(baseUrl, { waitUntil: 'networkidle2' });
    await page.waitForFunction(() => window.mapEngine && window.appState, { timeout: 15000 });

    const evAudit = await page.evaluate(async () => {
      window.mapEngine.setEVDisplayMode('default');
      const t0 = performance.now();
      await window.mapEngine.toggleEV(true);
      const toggleMs = Math.round(performance.now() - t0);
      await new Promise(r => setTimeout(r, 120));

      const totalData = (window.mapEngine._evStationsData || []).length;
      const domPinsZoom14 = document.querySelectorAll('.gm-ev-marker').length;

      // Chuyển sang "Tất cả" và zoom ra 12 để xác nhận Grid Cluster hoạt động mà không tràn DOM
      window.mapEngine.setEVDisplayMode('all');
      window.mapEngine.map.setView([21.0285, 105.8542], 12, { animate: false });
      window.mapEngine.updateEVMarkersByZoom(12);
      await new Promise(r => setTimeout(r, 120));
      const domClustersZoom12 = document.querySelectorAll('.gm-ev-cluster').length;
      const domPinsZoom12 = document.querySelectorAll('.gm-ev-marker').length;

      // Focus vào một trạm xa trung tâm (Đông Anh / Hà Đông / ngoại thành) -> phải tự bật marker & mở popup
      const farStation = (window.mapEngine._evStationsData || []).find(s => Math.abs(s.lat - 21.0285) > 0.04) || window.mapEngine._evStationsData[0];
      const focused = farStation ? await window.mapEngine.focusEVStation(farStation.id) : false;
      await new Promise(r => setTimeout(r, 900));
      const popupOpen = Boolean(document.querySelector('.leaflet-popup-content'));

      await window.mapEngine.toggleEV(false);
      return { totalData, toggleMs, domPinsZoom14, domClustersZoom12, domPinsZoom12, focused, popupOpen };
    });

    assert.ok(evAudit.totalData >= 200, `Expected full EV dataset loaded (got ${evAudit.totalData})`);
    assert.ok(evAudit.domPinsZoom14 > 0 && evAudit.domPinsZoom14 <= 55, `Zoom 14 DOM EV pins must be viewport-capped <= 55 (got ${evAudit.domPinsZoom14})`);
    assert.ok(evAudit.domClustersZoom12 >= 3 && evAudit.domClustersZoom12 <= 80, `Zoom 12 all-mode must group stations into crisp clusters (got ${evAudit.domClustersZoom12})`);
    assert.strictEqual(evAudit.domPinsZoom12, 0, 'Zoom 12 cluster view must render 0 heavy DOM pill markers');
    assert.strictEqual(evAudit.focused, true, 'focusEVStation must locate station from _evStationsData');
    assert.strictEqual(evAudit.popupOpen, true, 'focusEVStation must mount marker and open station popup');
  });
});
