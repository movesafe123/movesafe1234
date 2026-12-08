/**
 * MapEngine - Trình điều khiển bản đồ giao diện chuẩn Google Maps
 * Nền bản đồ sáng, trực quan, dễ nhìn, hỗ trợ TomTom Traffic Flow, Cảnh báo ngập & Trạm thời tiết đa điểm
 */

class MapEngine {
  constructor() {
    this.map = null;
    this.tomtomKey = '';
    this.layers = {
      baseStandard: null,
      baseSatellite: null,
      tomtomTraffic: null,
      floodMarkers: null,
      trafficMarkers: null,
      weatherMarkers: null,
      aqiOverlay: null,
      airHazards: null,
      routeSafeOutline: null,
      routeSafe: null,
      routeDanger: null,
      evLayer: null
    };
    this.currentBase = 'standard';
    this.weatherVisible = false; // Mặc định tắt để bản đồ sạch thoáng, chỉ bật khi người dùng bấm nút Thời tiết phường
    this.aqiVisible = false;
    this.trafficVisible = true;
    this.floodVisible = true;
    this.evVisible = false; // Mặc định tắt, chỉ bật khi chọn xe điện hoặc bấm chip trạm sạc
    this.evDisplayMode = 'default'; // 'default' | 'nearby' | 'all'
    this._evNearbyFilter = null;
    this._loadedEvCity = null;
    this._evPreparedStations = [];
    this._evMarkerCache = new Map();
    this._evCanvasDotCache = new Map();
    this._evCanvasRenderer = null;
    this._evViewportTimer = null;
  }

  init(containerId = 'map-container', initialCoords = [21.0285, 105.8542], zoom = 14.2) {
    if (this.map) return;

    this.map = L.map(containerId, {
      center: initialCoords,
      zoom: zoom,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      zoomControl: false, // Ẩn zoom mặc định của Leaflet để dùng cụm nút chuẩn Google Maps
      attributionControl: false // Tắt dòng chữ bản quyền Leaflet ở góc bản đồ
    });

    // Lớp bản đồ tiêu chuẩn: Google Maps chuẩn tích hợp vệt giao thông độ nét cao Retina scale=2 (đường nét dày dặn, to rõ)
    this.layers.baseStandard = L.tileLayer('https://{s}.google.com/vt/lyrs=m,traffic&hl=vi&scale=2&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
      updateWhenZooming: false,
      updateWhenIdle: true,
      keepBuffer: 6,
      crossOrigin: true
    }).addTo(this.map);

    // Lớp vệ tinh Google Maps Hybrid (scale=2 sắc nét cao)
    this.layers.baseSatellite = L.tileLayer('https://{s}.google.com/vt/lyrs=y,traffic&hl=vi&scale=2&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
      updateWhenZooming: false,
      updateWhenIdle: true,
      keepBuffer: 6,
      crossOrigin: true
    });

    // Đối tượng quản lý trạng thái hiển thị giao thông (đồng bộ liền mạch với base layer)
    this.trafficFlowVisible = true;
    this.layers.tomtomTraffic = {
      addTo: () => this.toggleTraffic(true),
      remove: () => this.toggleTraffic(false)
    };

    // Nhóm layer rốn ngập, kẹt xe và trạm thời tiết các quận
    this.layers.floodMarkers = L.layerGroup().addTo(this.map);
    this.layers.trafficMarkers = L.layerGroup().addTo(this.map);
    this.layers.airHazards = L.layerGroup().addTo(this.map);
    this.layers.weatherMarkers = L.layerGroup(); // Không addTo ngay từ đầu vì mặc định ẩn để bản đồ thoáng
    this.layers.aqiOverlay = L.layerGroup(); // Lớp phủ ô nhiễm không khí AQI (tùy chọn bật)
    this._evCanvasRenderer = (typeof L !== 'undefined' && typeof L.canvas === 'function')
      ? L.canvas({ padding: 0.35 })
      : null;
    this.layers.evLayer = L.layerGroup(); // Không addTo(this.map) ngay từ đầu

    // Tự động kiểm soát hiển thị theo mức Zoom (Chỉ chạy khi kết thúc zoom để giữ 60fps mượt mà)
    this.map.on('zoomend', () => {
      this.handleZoomLevel();
    });

    this.map.on('moveend', () => {
      if (this.map && this.map.getZoom() >= 15 && this.weatherVisible) {
        this.handleZoomLevel(true);
      }
      if (this.evVisible && this.map) {
        this._scheduleEvViewportRender();
      }
    });

    // Kích hoạt nạp trước bộ đệm ảnh vệ tinh trong thời gian rảnh rỗi (Pre-warm)
    this.prewarmSatellite();
  }

  // Tự động ẩn/hiện icon theo mức zoom
  handleZoomLevel(force = false) {
    if (!this.map) return;
    const currentZoom = Math.round(this.map.getZoom());
    if (!force && this._lastProcessedZoom === currentZoom) return;
    this._lastProcessedZoom = currentZoom;

    // 1. Cập nhật các trạm thời tiết theo mức zoom
    if (this.weatherVisible && this.layers.weatherMarkers) {
      if (currentZoom < 13) {
        if (this.map.hasLayer(this.layers.weatherMarkers)) {
          this.map.removeLayer(this.layers.weatherMarkers);
        }
      } else {
        this.updateWeatherMarkersByZoom(currentZoom);
      }
    } else if (this.layers.weatherMarkers && this.map.hasLayer(this.layers.weatherMarkers)) {
      this.map.removeLayer(this.layers.weatherMarkers);
    }

    // 2. Với trạm sạc xe điện (EV):
    // - Ở chế độ mặc định: Zoom < 13 tạm ẩn để thoáng bản đồ
    // - Ở chế độ 'all' hoặc 'nearby': luôn giữ hiển thị theo ý định người dùng
    if (this.layers.evLayer) {
      const keepVisibleOut = this.evDisplayMode === 'all' || this.evDisplayMode === 'nearby';
      if (currentZoom < 13 && !keepVisibleOut) {
        if (this.map.hasLayer(this.layers.evLayer)) {
          this.map.removeLayer(this.layers.evLayer);
        }
      } else {
        if (this.evVisible && this._loadedEvCity) {
          if (!this.map.hasLayer(this.layers.evLayer)) {
            this.map.addLayer(this.layers.evLayer);
          }
          this.updateEVMarkersByZoom(currentZoom);
        }
      }
    }

    // 3. Với traffic markers
    if (currentZoom < 12) {
      if (this.layers.trafficMarkers && this.map.hasLayer(this.layers.trafficMarkers)) {
        this.map.removeLayer(this.layers.trafficMarkers);
      }
    } else {
      if (this.trafficVisible !== false && this.layers.trafficMarkers && !this.map.hasLayer(this.layers.trafficMarkers)) {
        this.map.addLayer(this.layers.trafficMarkers);
      }
    }

    // 4. Với rốn ngập: nếu lùi ra quá xa (Zoom < 10) thì tạm ẩn để tránh chật bản đồ
    if (currentZoom < 10) {
      if (this.layers.floodMarkers && this.map.hasLayer(this.layers.floodMarkers)) {
        this.map.removeLayer(this.layers.floodMarkers);
      }
    } else {
      if (this.floodVisible !== false && this.layers.floodMarkers && !this.map.hasLayer(this.layers.floodMarkers)) {
        this.map.addLayer(this.layers.floodMarkers);
      }
    }
  }

  setEVDisplayMode(mode = 'default', nearbyAnchor = null) {
    this.evDisplayMode = mode === 'nearby' || mode === 'all' ? mode : 'default';
    if (this.evDisplayMode === 'nearby' && nearbyAnchor && Number.isFinite(nearbyAnchor.lat) && Number.isFinite(nearbyAnchor.lng)) {
      this._evNearbyFilter = {
        lat: Number(nearbyAnchor.lat),
        lng: Number(nearbyAnchor.lng),
        radiusKm: Number(nearbyAnchor.radiusKm) > 0 ? Number(nearbyAnchor.radiusKm) : 2.5,
        maxMarkers: Number(nearbyAnchor.maxMarkers) > 0 ? Number(nearbyAnchor.maxMarkers) : 20
      };
    } else if (this.evDisplayMode !== 'nearby') {
      this._evNearbyFilter = null;
    }
    if (this.map && this.evVisible) {
      this.updateEVMarkersByZoom(Math.round(this.map.getZoom()));
    }
  }

  _calcEvDistKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  _scheduleEvViewportRender() {
    if (this._evViewportTimer) clearTimeout(this._evViewportTimer);
    this._evViewportTimer = setTimeout(() => {
      this._evViewportTimer = null;
      if (this.map && this.evVisible) {
        this.updateEVMarkersByZoom(Math.round(this.map.getZoom()));
      }
    }, 90);
  }

  _prepareEvStations(stations) {
    const coordSlotCount = new Map();
    const prepared = [];
    (stations || []).forEach(st => {
      if (!st || typeof st.lat !== 'number' || typeof st.lng !== 'number') return;
      const role = this.resolveEVStationRole(st);
      const ck = `${st.lat.toFixed(5)},${st.lng.toFixed(5)}`;
      const slot = coordSlotCount.get(ck) || 0;
      coordSlotCount.set(ck, slot + 1);
      let displayLat = st.lat;
      let displayLng = st.lng;
      if (slot > 0) {
        const dir = slot % 2 === 1 ? 1 : -1;
        const step = Math.ceil(slot / 2);
        displayLng += dir * step * 0.000035;
      }
      const priority = st.geoQuality === 'needs_review'
        ? 0
        : (role.isSuperFast ? 4 : (role.isSwapOnly ? 3 : (role.isFast ? 2 : 1)));
      const color = role.isSwapOnly
        ? '#d97706'
        : (role.isSuperFast ? '#0284c7' : (role.isFast ? '#2563eb' : '#10b981'));

      prepared.push({
        ...st,
        _displayLat: displayLat,
        _displayLng: displayLng,
        _evRole: role,
        _evPriority: priority,
        _evColor: color
      });
    });
    return prepared;
  }

  _getOrCreateEvMarker(st) {
    const cacheKey = st.id || `${st._displayLat.toFixed(5)},${st._displayLng.toFixed(5)},${st.name || ''}`;
    if (this._evMarkerCache.has(cacheKey)) {
      return this._evMarkerCache.get(cacheKey);
    }

    const role = st._evRole || this.resolveEVStationRole(st);
    const isFast = role.isFast;
    const isSuperFast = role.isSuperFast;
    const isSwap = role.isSwapOnly;
    const pinClass = isSwap ? 'ev-swap' : (isSuperFast ? 'ev-super-fast' : (isFast ? 'ev-fast' : 'ev-standard'));

    let primaryLabel = 'Trạm sạc';
    let subLabel = '22kW';
    let iconSvg = '';

    if (isSwap) {
      primaryLabel = 'Đổi pin';
      subLabel = (st.operator || 'e-Scooter').split(/[\s(/]/)[0];
      iconSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"></path><path d="M16 21h5v-5"></path></svg>`;
    } else {
      primaryLabel = isSuperFast ? 'Siêu sạc' : 'Trạm sạc';
      subLabel = st.maxPowerKw ? `${st.maxPowerKw}kW` : (isFast ? 'DC Fast' : '22kW');
      if (role.hasSwapAlso) subLabel += ' + Pin';
      iconSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`;
    }

    const safeTitle = String(st.name || 'Trạm sạc xe điện').replace(/"/g, '&quot;');
    const pinHtml = `
      <div class="gm-ev-marker ${pinClass}" title="${safeTitle} - ${subLabel}">
        <div class="ev-marker-pill">
          <div class="ev-marker-icon-wrap">
            ${iconSvg}
          </div>
          <div class="ev-marker-content">
            <span class="ev-marker-label">${primaryLabel}</span>
            <span class="ev-marker-sub">${subLabel}</span>
          </div>
        </div>
        <div class="ev-marker-tip"></div>
      </div>
    `;

    const icon = L.divIcon({
      className: 'gm-ev-pin-container',
      html: pinHtml,
      iconSize: [110, 36],
      iconAnchor: [55, 34],
      popupAnchor: [0, -32]
    });

    const marker = L.marker([st._displayLat, st._displayLng], { icon });
    marker.bindPopup(() => this.generateEVPopupHtml(st), {
      maxWidth: 340,
      autoPanPadding: [20, 20]
    });
    marker._evStation = st;
    this._evMarkerCache.set(cacheKey, marker);
    return marker;
  }

  _getOrCreateEvCanvasDot(st) {
    const cacheKey = st.id || `${st._displayLat.toFixed(5)},${st._displayLng.toFixed(5)},${st.name || ''}`;
    if (this._evCanvasDotCache.has(cacheKey)) {
      return this._evCanvasDotCache.get(cacheKey);
    }
    const color = st._evColor || '#10b981';
    const dot = L.circleMarker([st._displayLat, st._displayLng], {
      renderer: this._evCanvasRenderer || undefined,
      radius: st._evPriority >= 4 ? 6.5 : 5,
      color: '#ffffff',
      weight: 1.5,
      opacity: 0.95,
      fillColor: color,
      fillOpacity: 0.9
    });
    dot.bindPopup(() => this.generateEVPopupHtml(st), {
      maxWidth: 340,
      autoPanPadding: [20, 20]
    });
    dot._evStation = st;
    this._evCanvasDotCache.set(cacheKey, dot);
    return dot;
  }

  _buildEvClusterMarker(stationsInCell, centerLat, centerLng, currentZoom) {
    const count = stationsInCell.length;
    const sizeClass = count >= 30 ? 'cluster-lg' : (count >= 10 ? 'cluster-md' : 'cluster-sm');
    const icon = L.divIcon({
      className: 'gm-ev-cluster-wrap',
      html: `<div class="gm-ev-cluster ${sizeClass}" title="Có ${count} trạm sạc & đổi pin — Bấm để phóng to khu vực"><span>${count}</span></div>`,
      iconSize: [38, 38],
      iconAnchor: [19, 19]
    });
    const marker = L.marker([centerLat, centerLng], { icon });
    marker.on('click', () => {
      if (this.map) {
        const nextZoom = Math.min(16, Math.max(14, currentZoom + 2));
        this.map.flyTo([centerLat, centerLng], nextZoom, { animate: true, duration: 0.45 });
      }
    });
    return marker;
  }

  // Tính toán danh sách layer tối ưu cho khung nhìn hiện tại (Viewport Culling + Grid Cluster + Canvas Dots)
  _computeVisibleEvPlan(currentZoom) {
    const list = this._evPreparedStations || [];
    if (!this.evVisible || list.length === 0) {
      return { hideLayer: true, detailedPills: [], canvasDots: [], clusters: [] };
    }

    if (this.evDisplayMode === 'nearby' && this._evNearbyFilter) {
      const { lat, lng, radiusKm, maxMarkers } = this._evNearbyFilter;
      const allRanked = list.map(st => ({ st, dKm: this._calcEvDistKm(lat, lng, st.lat, st.lng) }));
      allRanked.sort((a, b) => a.dKm - b.dKm);
      const trusted = allRanked.filter(r => r.st.geoQuality !== 'needs_review');
      const pool = trusted.filter(r => r.dKm <= Math.max(radiusKm, 6)).length >= 5 ? trusted : allRanked;
      const inRadius = pool.filter(r => r.dKm <= radiusKm);
      const picked = (inRadius.length >= 5
        ? inRadius.slice(0, maxMarkers)
        : pool.filter(r => r.dKm <= Math.max(radiusKm, 6)).slice(0, Math.min(15, maxMarkers))
      ).map(r => r.st);
      return { hideLayer: false, detailedPills: picked, canvasDots: [], clusters: [] };
    }

    if (currentZoom < 13 && this.evDisplayMode !== 'all') {
      return { hideLayer: true, detailedPills: [], canvasDots: [], clusters: [] };
    }

    const bounds = this.map && typeof this.map.getBounds === 'function' ? this.map.getBounds().pad(0.2) : null;
    const visibleStations = list.filter(st => {
      if (this.evDisplayMode === 'default' && st.geoQuality === 'needs_review' && currentZoom < 15) return false;
      if (!bounds) return true;
      return bounds.contains([st._displayLat, st._displayLng]);
    });

    // Zoom < 14 (bao quát quận/thành phố hoặc bật "Hiển thị tất cả" khi zoom xa): tự động chia ô theo tỷ lệ khung nhìn (~20-45 cụm)
    if (currentZoom < 14) {
      const latSpan = bounds ? Math.max(0.04, bounds.getNorth() - bounds.getSouth()) : 0.18;
      const cellDeg = Math.max(0.014, latSpan / 6);
      const cells = new Map();
      visibleStations.forEach(st => {
        const gy = Math.floor(st._displayLat / cellDeg);
        const gx = Math.floor(st._displayLng / cellDeg);
        const key = `${gy}:${gx}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(st);
      });

      const clusters = [];
      const singles = [];
      cells.forEach(group => {
        if (group.length >= 2) {
          let sumLat = 0;
          let sumLng = 0;
          for (const s of group) {
            sumLat += s._displayLat;
            sumLng += s._displayLng;
          }
          clusters.push({
            stations: group,
            lat: sumLat / group.length,
            lng: sumLng / group.length
          });
        } else if (group.length === 1) {
          singles.push(group[0]);
        }
      });

      const detailedPills = [];
      const canvasDots = [];
      singles.forEach(st => {
        if (currentZoom >= 13 && st._evPriority >= 3 && detailedPills.length < 24) {
          detailedPills.push(st);
        } else {
          canvasDots.push(st);
        }
      });
      return { hideLayer: false, detailedPills, canvasDots, clusters };
    }

    // Zoom >= 14 (Chi tiết phố/phường): Tối đa 40-65 pill DOM theo độ ưu tiên, phần vượt ngưỡng vẽ bằng 1 lớp Canvas
    const sorted = [...visibleStations].sort((a, b) => b._evPriority - a._evPriority);
    const maxPills = currentZoom >= 16 ? 65 : (currentZoom === 15 ? 52 : 38);
    const detailedPills = sorted.slice(0, maxPills);
    const canvasDots = sorted.slice(maxPills, maxPills + 240);
    return { hideLayer: false, detailedPills, canvasDots, clusters: [] };
  }

  // Điều tiết hiển thị trạm sạc xe điện mượt 60fps bằng Viewport Culling + Grid Cluster + Canvas Dots
  updateEVMarkersByZoom(currentZoom) {
    if (!this.layers.evLayer) return;
    const plan = this._computeVisibleEvPlan(currentZoom);

    if (plan.hideLayer) {
      if (this.map && this.map.hasLayer(this.layers.evLayer)) {
        this.map.removeLayer(this.layers.evLayer);
      }
      return;
    }

    if (this.map && !this.map.hasLayer(this.layers.evLayer)) {
      this.map.addLayer(this.layers.evLayer);
    }

    this.layers.evLayer.clearLayers();
    plan.canvasDots.forEach(st => {
      this.layers.evLayer.addLayer(this._getOrCreateEvCanvasDot(st));
    });
    plan.clusters.forEach(c => {
      this.layers.evLayer.addLayer(this._buildEvClusterMarker(c.stations, c.lat, c.lng, currentZoom));
    });
    plan.detailedPills.forEach(st => {
      this.layers.evLayer.addLayer(this._getOrCreateEvMarker(st));
    });
  }

  // Cập nhật marker thời tiết theo mức zoom: Không để dày đặc đè lên nhau
  updateWeatherMarkersByZoom(currentZoom) {
    if (!this.layers.weatherMarkers || !this.allWeatherStations) return;

    // Nếu tính năng thời tiết đang tắt hoặc kéo bản đồ ra xa (Zoom < 13) thì ẩn hoàn toàn
    if (!this.weatherVisible || currentZoom < 13) {
      if (this.map && this.map.hasLayer(this.layers.weatherMarkers)) {
        this.map.removeLayer(this.layers.weatherMarkers);
      }
      return;
    }

    let targetStations = [];
    let hasActiveRoute = false;
    let activePolyline = null;

    if (window.appState && window.appState.lastRouteResult && window.appState.lastRouteResult.routes) {
      const recommended = window.appState.lastRouteResult.routes.find(r => r.isRecommended) || window.appState.lastRouteResult.routes[0];
      if (recommended && recommended.polyline) {
        hasActiveRoute = true;
        activePolyline = recommended.polyline;
      }
    }

    if (hasActiveRoute) {
      // Khi đang tìm lộ trình: Chỉ hiện thời tiết ở điểm đầu, điểm cuối và 1 điểm giữa tuyến
      const sampleStep = Math.max(1, Math.floor(activePolyline.length / 4));
      targetStations = this.allWeatherStations.filter(station => {
        return activePolyline.some((pt, idx) => {
          if (idx !== 0 && idx !== activePolyline.length - 1 && idx % sampleStep !== 0) return false;
          const dLat = (station.lat - pt[0]) * 111000;
          const dLng = (station.lng - pt[1]) * 111000;
          return (dLat * dLat + dLng * dLng) < (1500 * 1500);
        });
      }).slice(0, 3);
    } else if (currentZoom === 13) {
      // Zoom 13: Chỉ hiện 1 trạm đại diện cho mỗi quận huyện để bao quát, tuyệt đối không đè nhau
      const seenDistricts = new Set();
      targetStations = this.allWeatherStations.filter(s => {
        const d = s.district || 'Hà Nội';
        if (!seenDistricts.has(d)) {
          seenDistricts.add(d);
          return true;
        }
        return false;
      });
    } else if (currentZoom === 14) {
      // Zoom 14: Hiện các phường trọng điểm (isHub)
      targetStations = this.allWeatherStations.filter(s => s.isHub === true);
    } else {
      // Zoom >= 15: Phóng to vào phố -> Lọc theo khung nhìn màn hình hiện tại
      const bounds = this.map ? this.map.getBounds() : null;
      if (bounds) {
        targetStations = this.allWeatherStations.filter(s => bounds.contains([s.lat, s.lng]));
      } else {
        targetStations = this.allWeatherStations;
      }
    }

    if (targetStations.length > 0) {
      if (!this.map.hasLayer(this.layers.weatherMarkers)) {
        this.map.addLayer(this.layers.weatherMarkers);
      }
    } else {
      if (this.map.hasLayer(this.layers.weatherMarkers)) {
        this.map.removeLayer(this.layers.weatherMarkers);
      }
      return;
    }

    this._lastRenderedStationCount = targetStations.length;
    this.layers.weatherMarkers.clearLayers();
    this.createWeatherMarkers(targetStations);
  }

  setTomTomKey(key) {
    if (key && key.trim()) {
      this.tomtomKey = key.trim();
      // Giữ nguyên lớp Google Traffic Flow (lyrs=m,traffic) để đảm bảo hiển thị vệt mật độ giao thông xanh/vàng/đỏ 24/7 không bao giờ bị lỗi hết hạn mức (403 InsufficientFunds)
    }
  }

  flyToCity(cityObj) {
    if (!this.map || !cityObj) return;
    this.map.flyTo([cityObj.lat, cityObj.lng], cityObj.zoom || 14.2, {
      animate: true,
      duration: 1.2
    });
    this._satellitePrewarmed = false;
    setTimeout(() => this.prewarmSatellite(), 1500);
  }

  // Nạp trước bộ nhớ đệm (Pre-warm) ảnh vệ tinh cho khu vực đang xem để mở tức thì
  prewarmSatellite() {
    if (!this.map || this._satellitePrewarmed) return;
    this._satellitePrewarmed = true;

    const doPrewarm = () => {
      try {
        if (!this.map) return;
        const zoom = Math.round(this.map.getZoom());
        const center = this.map.getCenter();
        const latRad = center.lat * Math.PI / 180;
        const n = Math.pow(2, zoom);
        const centerX = Math.floor((center.lng + 180) / 360 * n);
        const centerY = Math.floor((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2 * n);

        const subdomains = ['mt0', 'mt1', 'mt2', 'mt3'];
        // Tải trước 9 tile trung tâm (3x3 grid) xung quanh điểm nhìn
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const x = centerX + dx;
            const y = centerY + dy;
            const s = subdomains[Math.abs(x + y) % 4];
            const img = new Image();
            img.src = `https://${s}.google.com/vt/lyrs=y&hl=vi&scale=2&x=${x}&y=${y}&z=${zoom}`;
          }
        }
      } catch (e) {
        // Safe ignore
      }
    };

    if (window.requestIdleCallback) {
      window.requestIdleCallback(doPrewarm, { timeout: 3500 });
    } else {
      setTimeout(doPrewarm, 2000);
    }
  }

  // 1. Nhận danh sách các trạm thời tiết và phân bổ lên bản đồ
  renderWeatherStations(stations = []) {
    this.allWeatherStations = stations;
    this._lastRenderedStationCount = -1;
    if (!this.layers.weatherMarkers) return;
    if (!this.weatherVisible) {
      if (this.map && this.map.hasLayer(this.layers.weatherMarkers)) {
        this.map.removeLayer(this.layers.weatherMarkers);
      }
      return;
    }
    const currentZoom = this.map ? Math.round(this.map.getZoom()) : 13;
    this.updateWeatherMarkersByZoom(currentZoom);
  }

  // Tạo các marker thời tiết có dữ liệu chi tiết về các đường lớn
  createWeatherMarkers(stations = []) {
    stations.forEach(st => {
      const risk = st.floodRisk || { level: 'safe', text: 'Khô ráo', color: '#1e8e3e' };
      const rainText = st.rain1h > 0 ? `${st.rain1h}mm` : 'Khô';
      const riskClass = risk.level === 'danger' ? 'weather-danger' : (risk.level === 'warning' ? 'weather-warning' : (risk.level === 'caution' ? 'weather-caution' : 'weather-safe'));
      const wardName = st.ward || st.name.split('(')[0].trim();

      const customIcon = L.divIcon({
        className: 'gm-weather-pin-container',
        html: `
          <div class="gm-weather-pin ${riskClass}" title="${st.name}: ${st.temp}°C, ${st.description}${Number.isFinite(Number(st.aqi)) ? `, US AQI ${st.aqi}` : ''}">
            ${st.aqiColor ? `<span class="gm-wp-aqi-dot" style="background:${st.aqiColor};" title="US AQI ${st.aqi} (${st.aqiLabel || ''})"></span>` : ''}
            <span class="gm-wp-name">${wardName}</span>
            <span class="gm-wp-temp">${st.temp}°</span>
            <span class="gm-wp-rain">${rainText}</span>
          </div>
        `,
        iconSize: [122, 26],
        iconAnchor: [61, 13]
      });

      const marker = L.marker([st.lat, st.lng], { icon: customIcon });

      // Tối ưu: Popup Lazy Loading - chỉ render HTML khi click vào pin
      marker.bindPopup(() => this.generateWeatherPopupHtml(st));
      this.layers.weatherMarkers.addLayer(marker);
    });
  }

  generateWeatherPopupHtml(st) {
    const risk = st.floodRisk || { level: 'safe', text: 'Khô ráo', color: '#1e8e3e' };
    let streetsHtml = '';
    if (st.mainStreets && st.mainStreets.length > 0) {
      streetsHtml = `
        <div style="background: #f8fafc; border: 1px solid #dbeafe; border-radius: 8px; padding: 8px 10px; margin-bottom: 8px;">
          <div style="font-size: 11px; font-weight: 700; color: #1d4ed8; margin-bottom: 6px; display: flex; align-items: center; justify-content: space-between;">
            <span>CÁC TRỤC ĐƯỜNG LỚN (${st.mainStreets.length} tuyến):</span>
            <span style="font-size: 10px; color: #64748b; font-weight: 400;">Nhấn để kiểm tra</span>
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 4px;">
            ${st.mainStreets.map(street => `
              <span class="gm-street-badge" 
                    style="display: inline-block; background: #ffffff; border: 1px solid #bfdbfe; border-radius: 12px; padding: 2px 8px; font-size: 11px; font-weight: 500; color: #1d4ed8; cursor: pointer; transition: all 0.15s ease;"
                    onmouseover="this.style.background='#1d4ed8'; this.style.color='#fff';"
                    onmouseout="this.style.background='#fff'; this.style.color='#1d4ed8';"
                    onclick="window.appState && window.appState.searchStreetFromWard('${street.replace(/'/g, "\\'")}', '${st.name.replace(/'/g, "\\'")}')"
                    title="Nhấn để kiểm tra lưu thông trên ${street}">
                ${street}
              </span>
            `).join('')}
          </div>
        </div>
      `;
    }

    let extraInfoHtml = '';
    if (st.trafficHotspots && st.trafficHotspots.length > 0) {
      extraInfoHtml += `
        <div style="font-size: 11.5px; color: #475569; margin-bottom: 6px;">
          <strong>Giao cắt trọng điểm:</strong> ${st.trafficHotspots.join(' • ')}
        </div>
      `;
    }
    if (st.floodVulnerability) {
      extraInfoHtml += `
        <div style="font-size: 11.5px; color: #dc2626; margin-bottom: 6px;">
          <strong>Lưu ý ngập úng:</strong> ${st.floodVulnerability}
        </div>
      `;
    }

    return `
      <div style="font-family: var(--font-family); min-width: 280px; max-width: 320px;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
          <span style="font-size: 11px; font-weight: 700; color: ${risk.color || '#1e8e3e'}; text-transform: uppercase;">
            ${risk.text}
          </span>
          <span style="background: ${risk.color || '#1e8e3e'}; color: #fff; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 99px;">
            ${st.temp}°C
          </span>
        </div>
        <h3 style="font-size: 15px; font-weight: 700; color: #0f172a; margin-bottom: 4px; line-height: 1.3;">
          ${st.name}
        </h3>
        <div style="font-size: 12px; color: #475569; margin-bottom: 8px;">
          Trạng thái: <strong>${st.description}</strong> (Cảm giác như: ${st.feelsLike}°C)
        </div>

        ${streetsHtml}

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 7px 9px; font-size: 11px; margin-bottom: 8px; color: #334155;">
          <div><strong>Lượng mưa 1h:</strong> ${st.rain1h} mm</div>
          <div><strong>Độ ẩm:</strong> ${st.humidity}%</div>
          <div><strong>Tốc độ gió:</strong> ${st.windSpeed} km/h</div>
          <div><strong>Không khí:</strong> ${Number.isFinite(Number(st.aqi)) ? `<span style="color:${st.aqiColor || '#0f172a'}; font-weight:700;">AQI ${st.aqi} (${st.aqiLabel || ''})</span>` : 'Đang cập nhật'}</div>
          ${Number.isFinite(Number(st.pm25)) ? `<div style="grid-column: 1 / -1; color:#475569;"><strong>Bụi mịn PM2.5:</strong> ${st.pm25} µg/m³ ${st.whoRatio ? `(Gấp ${st.whoRatio}x ngưỡng WHO)` : ''}</div>` : ''}
        </div>

        ${extraInfoHtml}

        <div style="font-size: 12px; color: ${risk.color || '#1e8e3e'}; font-weight: 500; margin-bottom: 8px;">
          Đánh giá: ${st.rain1h >= 20 ? 'Nguy cơ ngập dồn các tuyến đường trũng xung quanh.' : (st.rain1h > 0 ? 'Mặt đường ướt trơn trượt, giảm tốc độ.' : 'Thời tiết thuận lợi cho việc lưu thông trên các trục đường.')}
        </div>

        <div style="display: flex; gap: 6px; margin-top: 8px;">
          <button 
            style="flex: 1; background: #2563eb; color: #fff; border: none; border-radius: 6px; padding: 7px 10px; font-size: 11.5px; font-weight: 600; cursor: pointer;"
            onclick="window.aiChat.open(); window.aiChat.sendMessage('Tình hình thời tiết và các tuyến đường lớn tại ${st.name.replace(/'/g, "\\'")} thế nào?')">
            Hỏi trợ lý AI
          </button>
          <button 
            style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 6px; padding: 7px 10px; font-size: 11.5px; font-weight: 600; cursor: pointer;"
            onclick="window.appState && window.appState.routeToLocation(${st.lat}, ${st.lng}, '${st.name.replace(/'/g, "\\'")}')">
            Chỉ đường đến đây
          </button>
        </div>
      </div>
    `;
  }

  // Mở popup thông tin trạm/phường theo tọa độ
  openWardPopup(lat, lng) {
    if (!this.layers.weatherMarkers) return;
    this.layers.weatherMarkers.eachLayer(layer => {
      if (layer && typeof layer.getLatLng === 'function') {
        const pos = layer.getLatLng();
        if (Math.abs(pos.lat - lat) < 0.003 && Math.abs(pos.lng - lng) < 0.003) {
          layer.openPopup();
        }
      }
    });
  }

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // 2. Vẽ các ghim ngập nước chuẩn phong cách Google Maps Pin
  renderFloodPoints(floodPoints = []) {
    if (!this.layers.floodMarkers) return;
    if (!this._floodMarkerMap) this._floodMarkerMap = new Map();

    const activePoints = floodPoints.filter(point => point.depth_cm > 0 && point.danger_level !== 'safe');
    const newIds = new Set(activePoints.map(p => String(p.id)));

    for (const [id, item] of this._floodMarkerMap.entries()) {
      if (!newIds.has(id)) {
        this.layers.floodMarkers.removeLayer(item.marker);
        if (item.circle) this.layers.floodMarkers.removeLayer(item.circle);
        this._floodMarkerMap.delete(id);
      }
    }

    activePoints.forEach(point => {
      const pId = String(point.id);
      const isCritical = point.danger_level === 'critical';
      const depthText = point.depth_cm ? `Ngập ${point.depth_cm}cm` : 'Điểm ngập';
      const badgeClass = isCritical ? '' : 'badge-medium';
      const pointClass = isCritical ? '' : 'point-medium';
      const color = isCritical ? '#d93025' : '#f9ab00';

      const safeName = this.escapeHtml(point.name || 'Điểm ngập');
      const safeSource = this.escapeHtml(point.source || 'Cộng đồng');
      const safeAdvice = this.escapeHtml(point.advice || 'Khuyến nghị vòng tránh qua tuyến khác.');
      const safePump = this.escapeHtml(point.pump_status || 'Đang vận hành');

      const isCrowdsource = String(point.source || '').toLowerCase().includes('cộng đồng') || String(point.id || '').includes('cs-') || String(point.id || '').includes('crowd-') || String(point.id || '').includes('local-');
      const verifyButtons = isCrowdsource ? `
        <div style="display: flex; gap: 6px; margin-top: 8px; border-top: 1px dashed #e2e8f0; padding-top: 6px;">
          <button style="flex: 1; background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; border-radius: 6px; padding: 5px 8px; font-size: 11px; font-weight: 600; cursor: pointer;"
                  onclick="window.crowdsourceService && window.crowdsourceService.voteReport('${pId}', 'up')">
            Xác nhận vẫn ngập
          </button>
          <button style="flex: 1; background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; border-radius: 6px; padding: 5px 8px; font-size: 11px; font-weight: 600; cursor: pointer;"
                  onclick="window.crowdsourceService && window.crowdsourceService.voteReport('${pId}', 'down')">
            Đã rút nước
          </button>
        </div>
      ` : '';

      const popupHtml = `
        <div style="font-family: var(--font-family); min-width: 250px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
            <span style="font-size: 11px; font-weight: 700; color: ${color}; text-transform: uppercase;">
              ${isCritical ? 'Rốn ngập sâu nguy hiểm' : 'Điểm ngập cục bộ'}
            </span>
            <span style="background: ${color}; color: #fff; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 99px;">
              ${point.depth_cm}cm
            </span>
          </div>
          <h3 style="font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 6px; line-height: 1.3;">
            ${safeName}
          </h3>
          <div style="font-size: 12px; color: #475569; margin-bottom: 8px;">
            Nguồn trạm đo: <strong>${safeSource}</strong>
          </div>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px; font-size: 12px; margin-bottom: 8px; line-height: 1.5;">
            <div><strong>Xe máy:</strong> ${point.passable_motorbike ? 'Có thể đi qua chậm' : 'Không nên đi (nguy cơ chết máy)'}</div>
            <div><strong>Ô tô:</strong> ${point.passable_car ? 'Xe gầm cao đi được' : 'Cảnh báo nguy cơ thủy kích'}</div>
          </div>
          <div style="font-size: 12px; color: #b91c1c; font-weight: 500; margin-bottom: 6px;">
            ${safeAdvice}
          </div>
          <div style="font-size: 11px; color: #64748b;">
            Trạm bơm: ${safePump}
          </div>
          <div style="display: flex; gap: 6px; margin-top: 8px; padding-top: 6px; border-top: 1px solid #f1f5f9;">
            <button style="flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 4px; background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; border-radius: 6px; padding: 6px 8px; font-size: 11px; font-weight: 700; cursor: pointer;"
                    onclick="window.appState && window.appState.openSosRescueModal(${point.lat}, ${point.lng}, '${safeName.replace(/'/g, "\\'")}')">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
              <span>Trú mưa / SOS</span>
            </button>
            <button style="flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 4px; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 6px; padding: 6px 8px; font-size: 11px; font-weight: 600; cursor: pointer;"
                    onclick="window.aiChat && (window.aiChat.open(), window.aiChat.sendMessage('Điểm ${safeName.replace(/'/g, "\\'")} đang ngập ${point.depth_cm}cm, tư vấn giúp tôi các tuyến đường cao ráo lân cận để đi vòng tránh điểm ngập này!'))">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>
              <span>Hỏi AI đường vòng</span>
            </button>
          </div>
          ${verifyButtons}
        </div>
      `;

      if (this._floodMarkerMap.has(pId)) {
        const existing = this._floodMarkerMap.get(pId);
        existing.marker.setPopupContent(popupHtml);
        existing.marker.setLatLng([point.lat, point.lng]);
        if (existing.circle) existing.circle.setLatLng([point.lat, point.lng]);
      } else {
        const customIcon = L.divIcon({
          className: 'gm-flood-pin-container',
          html: `
            <div class="gm-flood-pin">
              <div class="gm-flood-badge ${badgeClass}">
                ${depthText}
              </div>
              <div class="gm-pin-point ${pointClass}"></div>
            </div>
          `,
          iconSize: [72, 32],
          iconAnchor: [36, 32]
        });

        const marker = L.marker([point.lat, point.lng], { icon: customIcon });
        const circle = L.circle([point.lat, point.lng], {
          radius: isCritical ? 240 : 150,
          color: color,
          weight: 1.5,
          fillColor: color,
          fillOpacity: 0.12
        });

        marker.bindPopup(popupHtml);
        this.layers.floodMarkers.addLayer(marker);
        this.layers.floodMarkers.addLayer(circle);

        this._floodMarkerMap.set(pId, { marker, circle });
      }
    });

    this.handleZoomLevel();
  }

  // 3. Vẽ các ghim sự cố giao thông TomTom / VOV
  renderTrafficIncidents(incidents = []) {
    if (!this.layers.trafficMarkers) return;
    if (!this._trafficMarkerMap) this._trafficMarkerMap = new Map();

    // Chỉ hiển thị các điểm cảnh báo sự cố thực tế (Cấm đường, Rào chắn, Thi công, Sự cố, Ùn tắc).
    // Bỏ qua các điểm lưu thông bình thường để giữ bản đồ trực quan, thoáng đãng, không bị che khuất
    const alertIncidents = incidents.filter(inc => {
      const isRoadwork = inc.type === 'roadwork';
      const isClosure = inc.type === 'road_closure';
      const isAccident = inc.type === 'accident';
      const isRealJam = inc.isJam === true;
      return isRoadwork || isClosure || isAccident || isRealJam;
    });

    const newIds = new Set(alertIncidents.map(i => String(i.id)));

    for (const [id, marker] of this._trafficMarkerMap.entries()) {
      if (!newIds.has(id)) {
        this.layers.trafficMarkers.removeLayer(marker);
        this._trafficMarkerMap.delete(id);
      }
    }

    alertIncidents.forEach(inc => {
      const incId = String(inc.id);
      const isRoadwork = inc.type === 'roadwork';
      const isClosure = inc.type === 'road_closure';
      const isAccident = inc.type === 'accident';
      const isRealJam = inc.isJam === true;

      let pinText = 'Ùn tắc';
      let pinBg = '#d93025';
      let headerText = 'Cảnh báo đường bộ';
      let headerColor = '#b06000';

      if (isRoadwork) {
        pinText = 'Thi công';
        pinBg = '#e37400';
        headerText = 'Công trường thi công bảo trì';
        headerColor = '#b06000';
      } else if (isClosure) {
        pinText = 'Cấm đường';
        pinBg = '#d93025';
        headerText = 'Đoạn đường tạm cấm / Rào chắn';
        headerColor = '#d93025';
      } else if (isAccident) {
        pinText = 'Sự cố';
        pinBg = '#ea4335';
        headerText = 'Sự cố va chạm phương tiện';
        headerColor = '#ea4335';
      } else if (isRealJam) {
        pinText = 'Ùn tắc';
        pinBg = '#d93025';
        headerText = 'Ùn tắc phương tiện cao điểm';
        headerColor = '#d93025';
      }

      const speedText = isClosure
        ? 'Tạm cấm lưu thông một chiều phục vụ thi công'
        : (isRealJam ? `Vận tốc ùn ứ: ~${inc.speedKmh || 8} km/h` : `Vận tốc lưu thông: ~${inc.speedKmh || 40} km/h`);

      const cleanDesc = String(inc.description || inc.categoryName || 'Sự cố trên tuyến đường')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu, '')
        .trim();
      const safeDesc = this.escapeHtml(cleanDesc);
      const safeSource = this.escapeHtml(inc.source || 'TomTom Traffic v5');

      const isCrowdsource = String(inc.source || '').toLowerCase().includes('cộng đồng') || incId.includes('cs-') || incId.includes('crowd-') || incId.includes('local-');
      const verifyButtons = isCrowdsource ? `
        <div style="display: flex; gap: 6px; margin-top: 8px; border-top: 1px dashed #e2e8f0; padding-top: 6px;">
          <button style="flex: 1; background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; border-radius: 6px; padding: 5px 8px; font-size: 11px; font-weight: 600; cursor: pointer;"
                  onclick="window.crowdsourceService && window.crowdsourceService.voteReport('${incId}', 'up')">
            Xác nhận vẫn tắc
          </button>
          <button style="flex: 1; background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; border-radius: 6px; padding: 5px 8px; font-size: 11px; font-weight: 600; cursor: pointer;"
                  onclick="window.crowdsourceService && window.crowdsourceService.voteReport('${incId}', 'down')">
            Đã thông thoáng
          </button>
        </div>
      ` : '';

      const popupHtml = `
        <div style="font-family: var(--font-family); min-width: 240px;">
          <div style="font-size: 11px; font-weight: 700; color: ${headerColor}; text-transform: uppercase; margin-bottom: 4px;">
            ${headerText}
          </div>
          <h4 style="font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 6px; line-height: 1.3;">
            ${safeDesc}
          </h4>
          <div style="font-size: 12px; color: #475569; margin-bottom: 4px;">
            ${speedText} ${inc.delaySeconds > 0 ? `• Độ trễ: <strong>+${Math.round(inc.delaySeconds / 60)} phút</strong>` : ''}
          </div>
          <div style="font-size: 11px; color: #64748b; border-top: 1px solid #f1f5f9; padding-top: 4px; margin-top: 6px;">
            Nguồn: ${safeSource}
          </div>
          ${verifyButtons}
          <div style="display: flex; gap: 6px; margin-top: 8px; border-top: 1px solid #f1f5f9; padding-top: 6px;">
            <button 
              style="flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 4px; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 6px; padding: 6px 8px; font-size: 11px; font-weight: 600; cursor: pointer; transition: background 0.15s ease;"
              onclick="window.aiChat && (window.aiChat.open(), window.aiChat.sendMessage('Tuyến đường tại ${safeDesc.replace(/'/g, "\\'")} đang gặp sự cố/ùn tắc, bạn hãy phân tích và tư vấn giúp tôi các tuyến đường tránh né điểm nghẽn này an toàn nhất?'))">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"></path></svg>
              Hỏi AI đường vòng
            </button>
            <button 
              style="flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 4px; background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; border-radius: 6px; padding: 6px 8px; font-size: 11px; font-weight: 600; cursor: pointer; transition: background 0.15s ease;"
              onclick="window.appState && window.appState.openSosRescueModal && window.appState.openSosRescueModal(${inc.lat}, ${inc.lng}, '${safeDesc.replace(/'/g, "\\'")}')">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
              Trú mưa / SOS
            </button>
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'gm-traffic-pin-container',
        html: `<div class="gm-traffic-pin" style="background: ${pinBg};">${pinText}</div>`,
        iconSize: [64, 24],
        iconAnchor: [32, 12]
      });

      if (this._trafficMarkerMap.has(incId)) {
        const marker = this._trafficMarkerMap.get(incId);
        marker.setIcon(customIcon);
        marker.setPopupContent(popupHtml);
        marker.setLatLng([inc.lat, inc.lng]);
      } else {
        const marker = L.marker([inc.lat, inc.lng], { icon: customIcon });
        marker.bindPopup(popupHtml);
        this.layers.trafficMarkers.addLayer(marker);
        this._trafficMarkerMap.set(incId, marker);
      }
    });

    this.handleZoomLevel();
  }

  // 4. Vẽ tuyến đường chuẩn phong cách Google Maps
  displayRoute({ recommendedRoute, dangerRoute, hasHazard }) {
    if (this.layers.routeSafeOutline) this.map.removeLayer(this.layers.routeSafeOutline);
    if (this.layers.routeSafe) this.map.removeLayer(this.layers.routeSafe);
    if (this.layers.routeDanger) this.map.removeLayer(this.layers.routeDanger);

    if (hasHazard && dangerRoute) {
      this.layers.routeDanger = L.polyline(dangerRoute.polyline, {
        color: '#d93025',
        weight: 6,
        opacity: 0.75,
        dashArray: '8, 8'
      }).addTo(this.map);
    }

    if (recommendedRoute) {
      this.layers.routeSafeOutline = L.polyline(recommendedRoute.polyline, {
        color: '#ffffff',
        weight: 10,
        opacity: 0.95
      }).addTo(this.map);

      this.layers.routeSafe = L.polyline(recommendedRoute.polyline, {
        color: '#1e8e3e',
        weight: 6,
        opacity: 1
      }).addTo(this.map);

      this.map.fitBounds(this.layers.routeSafe.getBounds(), { padding: [60, 60] });
    }
  }

  // Bật / tắt các lớp
  toggleTraffic(show) {
    if (!this.map) return;
    this.trafficFlowVisible = show;
    if (this.currentBase === 'standard' && this.layers.baseStandard) {
      const url = show
        ? 'https://{s}.google.com/vt/lyrs=m,traffic&hl=vi&scale=2&x={x}&y={y}&z={z}'
        : 'https://{s}.google.com/vt/lyrs=m&hl=vi&scale=2&x={x}&y={y}&z={z}';
      this.layers.baseStandard.setUrl(url);
    } else if (this.currentBase === 'satellite' && this.layers.baseSatellite) {
      const url = show
        ? 'https://{s}.google.com/vt/lyrs=y,traffic&hl=vi&scale=2&x={x}&y={y}&z={z}'
        : 'https://{s}.google.com/vt/lyrs=y&hl=vi&scale=2&x={x}&y={y}&z={z}';
      this.layers.baseSatellite.setUrl(url);
    }
  }

  toggleFloods(show) {
    if (!this.map) return;
    this.floodVisible = show;
    this.handleZoomLevel(true);
  }

  toggleIncidents(show) {
    if (!this.map) return;
    this.trafficVisible = show;
    this.handleZoomLevel(true);
  }

  toggleWeather(show) {
    if (!this.map) return;
    this.weatherVisible = show;
    this.handleZoomLevel(true);
  }

  toggleAqiOverlay(show) {
    if (!this.map || !this.layers.aqiOverlay) return;
    this.aqiVisible = Boolean(show);
    const legendEl = typeof document !== 'undefined' ? document.getElementById('gm-aqi-legend') : null;
    if (legendEl) legendEl.style.display = this.aqiVisible ? 'flex' : 'none';
    if (this.aqiVisible) {
      if (!this.map.hasLayer(this.layers.aqiOverlay)) {
        this.map.addLayer(this.layers.aqiOverlay);
      }
      if (this._lastAqiStations && this._lastAqiStations.length > 0) {
        this.renderAqiOverlay(this._lastAqiStations, this._lastCityAirQuality);
      }
    } else if (this.map.hasLayer(this.layers.aqiOverlay)) {
      this.map.removeLayer(this.layers.aqiOverlay);
    }
  }

  renderAqiOverlay(stations = [], cityAirQuality = null) {
    if (!this.layers.aqiOverlay) return;
    this._lastAqiStations = Array.isArray(stations) ? stations : [];
    this._lastCityAirQuality = cityAirQuality;
    this.layers.aqiOverlay.clearLayers();

    const list = this._lastAqiStations;
    if (!list.length && cityAirQuality && Number.isFinite(Number(cityAirQuality.aqi))) {
      return;
    }

    // Lấy tối đa 1 trạm đại diện cho mỗi quận/khu vực để vòng phủ AQI mịn thoáng, không chồng đè rối mắt
    const seenDistricts = new Set();
    const zoneStations = [];
    for (const st of list) {
      const key = st.district || st.ward || st.id;
      if (!seenDistricts.has(key)) {
        seenDistricts.add(key);
        zoneStations.push(st);
      }
    }

    zoneStations.forEach(st => {
      const aqi = Number.isFinite(Number(st.aqi)) ? Number(st.aqi) : Number(cityAirQuality?.aqi || 68);
      const pm25 = Number.isFinite(Number(st.pm25)) ? Number(st.pm25) : Number(cityAirQuality?.pm25 || 20);
      const cat = (typeof window !== 'undefined' && window.weatherService && typeof window.weatherService.classifyAqi === 'function')
        ? window.weatherService.classifyAqi(aqi)
        : { color: '#eab308', label: 'Trung bình', maskAdvice: 'Đeo khẩu trang chống bụi đường' };
      const whoRatio = st.whoRatio || Number((pm25 / 15).toFixed(1));

      const circle = L.circle([st.lat, st.lng], {
        radius: 1150,
        color: cat.color,
        weight: 1,
        opacity: 0.45,
        fillColor: cat.color,
        fillOpacity: 0.14
      });

      const safeName = (st.name || st.ward || 'Khu vực').replace(/'/g, "\\'");
      circle.bindPopup(`
        <div style="font-family: var(--font-family); min-width: 235px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">
            <span style="font-size:11px; font-weight:700; color:${cat.color}; text-transform:uppercase;">Chất lượng không khí</span>
            <span style="background:${cat.color}; color:#fff; font-size:11px; font-weight:700; padding:2px 8px; border-radius:99px;">AQI ${aqi}</span>
          </div>
          <div style="font-weight:700; font-size:14px; color:#0f172a; margin-bottom:4px;">${st.name || st.ward}</div>
          <div style="font-size:12px; color:#334155; margin-bottom:6px;">
            Mức độ: <strong style="color:${cat.color};">${cat.label}</strong> • PM2.5: <strong>${pm25} µg/m³</strong> (${whoRatio}x WHO)
          </div>
          <div style="font-size:11.5px; color:#475569; margin-bottom:8px;">${cat.maskAdvice}</div>
          <button type="button" style="width:100%; background:#1a73e8; color:#fff; border:none; border-radius:6px; padding:6px 10px; font-size:11.5px; font-weight:600; cursor:pointer;"
            onclick="window.appState && window.appState.openCommuteComfortModal(${st.lat}, ${st.lng}, '${safeName}')">
            Xem chi tiết sức khỏe & 15P
          </button>
        </div>
      `);

      this.layers.aqiOverlay.addLayer(circle);
    });

    if (this.aqiVisible && this.map && !this.map.hasLayer(this.layers.aqiOverlay)) {
      this.map.addLayer(this.layers.aqiOverlay);
    }
  }

  renderAirHazards(hazards = []) {
    if (!this.layers.airHazards) return;
    this.layers.airHazards.clearLayers();
    if (!Array.isArray(hazards) || hazards.length === 0) return;

    hazards.forEach(h => {
      if (!Number.isFinite(Number(h.lat)) || !Number.isFinite(Number(h.lng))) return;
      const icon = L.divIcon({
        className: 'gm-air-hazard-pin-container',
        html: `
          <div class="gm-air-hazard-pin" title="${h.name || 'Điểm khói bụi cục bộ'}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/>
            </svg>
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      const marker = L.marker([Number(h.lat), Number(h.lng)], { icon });
      marker.bindPopup(`
        <div style="font-family: var(--font-family); min-width: 225px;">
          <div style="font-size:11px; font-weight:700; color:#7e22ce; text-transform:uppercase; margin-bottom:4px;">Cảnh báo khói bụi cộng đồng</div>
          <div style="font-size:14px; font-weight:700; color:#0f172a; margin-bottom:4px;">${h.name || 'Điểm phát sinh khói bụi'}</div>
          <div style="font-size:12px; color:#475569; margin-bottom:6px;">${h.description || 'Khu vực có khói bụi công trường / đốt rác cục bộ.'}</div>
          <div style="font-size:11px; color:#64748b; margin-bottom:8px;">Xác nhận: <strong>${h.confirmations || 1}</strong> • Báo hết khói: <strong>${h.clearVotes || 0}</strong></div>
          <div style="display:flex; gap:6px;">
            <button type="button" style="flex:1; background:#f3e8ff; color:#6b21a8; border:1px solid #d8b4fe; border-radius:6px; padding:5px 8px; font-size:11px; font-weight:600; cursor:pointer;"
              onclick="window.crowdsourceService && window.crowdsourceService.voteReport('${h.id}', 'up')">Còn khói bụi</button>
            <button type="button" style="flex:1; background:#ecfdf5; color:#065f46; border:1px solid #a7f3d0; border-radius:6px; padding:5px 8px; font-size:11px; font-weight:600; cursor:pointer;"
              onclick="window.crowdsourceService && window.crowdsourceService.voteReport('${h.id}', 'down')">Đã thoáng</button>
          </div>
        </div>
      `);
      this.layers.airHazards.addLayer(marker);
    });
  }

  switchBaseMap(type) {
    if (!this.map) return;
    if (type === 'satellite') {
      if (this.currentBase === 'satellite') return;
      this.currentBase = 'satellite';

      const satUrl = (this.trafficFlowVisible !== false)
        ? 'https://{s}.google.com/vt/lyrs=y,traffic&hl=vi&scale=2&x={x}&y={y}&z={z}'
        : 'https://{s}.google.com/vt/lyrs=y&hl=vi&scale=2&x={x}&y={y}&z={z}';
      if (this.layers.baseSatellite) this.layers.baseSatellite.setUrl(satUrl);

      // 1. Thêm lớp vệ tinh lên trên trước, giữ lớp chuẩn bên dưới để không bị nháy màn hình xám
      if (this.layers.baseSatellite.setZIndex) this.layers.baseSatellite.setZIndex(2);
      if (this.layers.baseStandard.setZIndex) this.layers.baseStandard.setZIndex(1);
      this.layers.baseSatellite.addTo(this.map);

      // 2. Gỡ lớp chuẩn sau khi các ô vệ tinh đầu tiên đã nạp xong (hoặc tối đa 600ms)
      const onSatelliteReady = () => {
        if (this.currentBase === 'satellite' && this.map.hasLayer(this.layers.baseStandard)) {
          this.map.removeLayer(this.layers.baseStandard);
        }
      };
      this.layers.baseSatellite.once('load', onSatelliteReady);
      setTimeout(onSatelliteReady, 600);
    } else {
      if (this.currentBase === 'standard') return;
      this.currentBase = 'standard';

      const stdUrl = (this.trafficFlowVisible !== false)
        ? 'https://{s}.google.com/vt/lyrs=m,traffic&hl=vi&scale=2&x={x}&y={y}&z={z}'
        : 'https://{s}.google.com/vt/lyrs=m&hl=vi&scale=2&x={x}&y={y}&z={z}';
      if (this.layers.baseStandard) this.layers.baseStandard.setUrl(stdUrl);

      if (this.layers.baseStandard.setZIndex) this.layers.baseStandard.setZIndex(2);
      if (this.layers.baseSatellite.setZIndex) this.layers.baseSatellite.setZIndex(1);
      this.layers.baseStandard.addTo(this.map);

      const onStandardReady = () => {
        if (this.currentBase === 'standard' && this.map.hasLayer(this.layers.baseSatellite)) {
          this.map.removeLayer(this.layers.baseSatellite);
        }
      };
      this.layers.baseStandard.once('load', onStandardReady);
      setTimeout(onStandardReady, 600);
    }
  }

  async toggleEV(show, forceReload = false) {
    if (!this.map) return;
    this.evVisible = show;
    const currentZoom = Math.round(this.map.getZoom());

    if (show) {
      const currentCity = window.appState ? window.appState.currentCity : 'hanoi';
      const needsLoad = forceReload || this._loadedEvCity !== currentCity || this._evPreparedStations.length === 0;

      if (needsLoad && !this._evLoading && window.supabaseService) {
        this._evLoading = true;
        try {
          this.layers.evLayer.clearLayers();
          this._evMarkerCache.clear();
          this._evCanvasDotCache.clear();
          const stations = await window.supabaseService.getEVStations(currentCity);
          if (Array.isArray(stations)) {
            this._evStationsData = stations;
            this._evPreparedStations = this._prepareEvStations(stations);
            this._loadedEvCity = currentCity;
          }
        } catch (err) {
          console.warn('[MapEngine] Lỗi nạp trạm sạc EV:', err);
        } finally {
          this._evLoading = false;
        }
      }

      this.updateEVMarkersByZoom(currentZoom);
    } else {
      this.evDisplayMode = 'default';
      this._evNearbyFilter = null;
      if (this._evViewportTimer) {
        clearTimeout(this._evViewportTimer);
        this._evViewportTimer = null;
      }
      if (this.map.hasLayer(this.layers.evLayer)) {
        this.map.removeLayer(this.layers.evLayer);
      }
    }
  }

  estimateEVPortAvailability(st) {
    const total = Math.max(1, Number(st?.totalPoints || st?.capacity || 2));
    if (st && st.isOperational === false) {
      return { available: 0, total, isSimulated: true, label: 'Đang bảo trì' };
    }
    const hour = new Date().getHours();
    let occupancyRatio = 0.38;
    if ((hour >= 11 && hour <= 13) || (hour >= 17 && hour <= 21)) {
      occupancyRatio = 0.65;
    } else if (hour >= 22 || hour <= 6) {
      occupancyRatio = 0.18;
    }
    const idStr = String(st?.id || st?.name || 'ev');
    let hash = 0;
    for (let i = 0; i < idStr.length; i++) {
      hash = ((hash << 5) - hash) + idStr.charCodeAt(i);
      hash |= 0;
    }
    const jitter = ((Math.abs(hash) % 5) - 2) * 0.06;
    const finalOcc = Math.max(0.05, Math.min(0.88, occupancyRatio + jitter));
    const available = Math.max(1, Math.min(total, Math.round(total * (1 - finalOcc))));
    return {
      available,
      total,
      isSimulated: true,
      label: `Trống ~${available}/${total} trụ (Mô phỏng theo giờ)`
    };
  }

  resolveEVSourceLabel(st) {
    if (Array.isArray(st?.verifiedSources) && st.verifiedSources.length > 0) {
      return st.verifiedSources.slice(0, 2).join(' + ');
    }
    const id = String(st?.id || '');
    const src = String(st?.source || '');
    if (id.startsWith('evcs-') || /EVCS\.VN/i.test(src)) return 'EVCS.VN';
    if (id.startsWith('tt-') || /TomTom/i.test(src)) return 'TomTom EV';
    if (id.startsWith('osm-') || /OpenStreetMap|Overpass/i.test(src)) return 'OpenStreetMap';
    if (id.startsWith('ocm-') || /Open Charge Map/i.test(src)) return 'OpenChargeMap';
    return 'MoveSafe VN';
  }

  resolveEVStationRole(st) {
    const conns = Array.isArray(st?.connectors) ? st.connectors : [];
    const hasCarConn = conns.some(c => /ccs|type\s*2|chademo/i.test(String(c?.type || '')));
    const isChargingExplicit = st?.stationKind === 'charging';
    const isSwapExplicit = st?.stationKind === 'battery_swap';
    const isFast = Boolean(st?.isFastCharge || (st?.maxPowerKw && st.maxPowerKw >= 50));
    const isSuperFast = Boolean(st?.maxPowerKw && st.maxPowerKw >= 120);
    const hasChargingHardware = isChargingExplicit || (st?.maxPowerKw && st.maxPowerKw >= 20) || hasCarConn;
    const mentionsSwap = Boolean(
      isSwapExplicit ||
      st?.supportsBatterySwap === true ||
      (st?.name && /selex|đổi pin|trạm tđp|tủ đổi/i.test(st.name)) ||
      (st?.operator && st.operator.toLowerCase().includes('selex'))
    );
    const isSwapOnly = isSwapExplicit || (!hasChargingHardware && mentionsSwap);
    const hasSwapAlso = !isSwapOnly && mentionsSwap;
    return { isSwapOnly, hasSwapAlso, isFast, isSuperFast };
  }

  generateEVPopupHtml(st) {
    const role = this.resolveEVStationRole(st);
    const isFast = role.isFast;
    const isSwap = role.isSwapOnly;

    const safeName = String(st.name || 'Trạm sạc xe điện').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const safeAddress = String(st.address || st.town || 'Việt Nam').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const safeOperator = String(st.operator || st.provider || 'Hệ thống đối tác').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const sourceLabel = this.resolveEVSourceLabel(st);
    const portAvail = this.estimateEVPortAvailability(st);
    const statusText = st.isOperational !== false ? 'Đang hoạt động 24/7' : 'Đang bảo trì';
    const statusColor = st.isOperational !== false ? '#10b981' : '#f59e0b';

    // Thẻ cổng kết nối
    let connectorsHtml = '';
    if (Array.isArray(st.connectors) && st.connectors.length > 0) {
      connectorsHtml = `
        <div style="margin-top: 8px; margin-bottom: 8px;">
          <div style="font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.3px;">Cổng kết nối khả dụng:</div>
          <div style="display: flex; flex-wrap: wrap; gap: 4px;">
            ${st.connectors.map(c => {
        const isDc = (c.current === 'DC') || (c.powerKw && c.powerKw >= 50);
        const tagClass = isDc ? 'tag-dc' : 'tag-ac';
        const pLabel = c.powerKw ? `${c.powerKw}kW` : '';
        return `<span class="ev-connector-tag ${tagClass}">${c.type || 'Tiêu chuẩn'} ${pLabel}</span>`;
      }).join('')}
          </div>
        </div>
      `;
    }

    const typeBadge = isSwap
      ? 'Đổi pin xe máy điện'
      : (role.hasSwapAlso
        ? `${isFast ? 'DC Supercharge' : 'Trạm sạc'} + Đổi pin`
        : (isFast ? 'DC Supercharge' : 'AC Tiêu chuẩn'));
    const badgeBg = isSwap ? '#fef3c7' : (isFast ? '#eff6ff' : '#f0fdf4');
    const badgeColor = isSwap ? '#b45309' : (isFast ? '#1d4ed8' : '#047857');
    const badgeBorder = isSwap ? '#fde68a' : (isFast ? '#bfdbfe' : '#bbf7d0');

    const geoNoticeHtml = (st.geoQuality === 'approx' || st.geoQuality === 'needs_review')
      ? `<div style="margin-bottom: 8px; padding: 6px 8px; border-radius: 6px; background: #fffbeb; border: 1px solid #fde68a; color: #92400e; font-size: 11px; display: flex; align-items: flex-start; gap: 6px; line-height: 1.35;">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="flex-shrink: 0; margin-top: 1px;"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
          <span>${st.geoQuality === 'needs_review' ? `Vị trí đang kiểm định (${String(st.geoIssue || 'cần xác thực thực địa').replace(/</g, '&lt;')})` : 'Vị trí ước lượng theo khu vực'}</span>
        </div>`
      : '';

    return `
      <div style="font-family: var(--font-family); min-width: 280px; max-width: 320px; line-height: 1.4;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
          <span style="background: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeBorder}; font-size: 10.5px; font-weight: 700; padding: 2px 7px; border-radius: 6px;">
            ${typeBadge}
          </span>
          <span style="font-size: 11px; font-weight: 600; color: ${statusColor}; display: flex; align-items: center; gap: 4px;">
            <span style="display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: ${statusColor};"></span>
            ${statusText}
          </span>
        </div>

        <h3 style="font-size: 14.5px; font-weight: 700; color: #0f172a; margin: 0 0 4px 0; line-height: 1.35;">
          ${safeName}
        </h3>

        <div style="font-size: 11.5px; color: #64748b; margin-bottom: 8px; display: flex; align-items: flex-start; gap: 4px;">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink: 0; margin-top: 2px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
          <span>${safeAddress}</span>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 7px 9px; font-size: 11px; margin-bottom: 8px; color: #334155;">
          <div><strong>Đơn vị:</strong> ${safeOperator}</div>
          <div><strong>Công suất:</strong> ${st.maxPowerKw || (isFast ? 60 : 22)} kW</div>
          <div><strong>Quy mô:</strong> ${st.totalPoints || st.capacity || 2} trụ sạc</div>
          <div><strong>Nguồn:</strong> ${sourceLabel}</div>
          <div style="grid-column: 1 / -1; padding-top: 4px; border-top: 1px dashed #cbd5e1; color: ${st.isOperational !== false ? '#047857' : '#b45309'};">
            <strong>Khả dụng ước tính:</strong> Trống ~${portAvail.available}/${portAvail.total} trụ <span style="color: #64748b; font-weight: 500;">(Mô phỏng theo giờ)</span>
          </div>
        </div>

        ${geoNoticeHtml}
        ${connectorsHtml}

        <div style="display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap;">
          <button 
            style="flex: 1; min-width: 120px; display: inline-flex; align-items: center; justify-content: center; gap: 5px; background: #2563eb; color: #fff; border: none; border-radius: 6px; padding: 8px 10px; font-size: 11.5px; font-weight: 600; cursor: pointer; transition: background 0.15s ease;"
            onmouseover="this.style.background='#1d4ed8'"
            onmouseout="this.style.background='#2563eb'"
            onclick="window.appState && window.appState.routeToLocation(${st.lat}, ${st.lng}, '${safeName.replace(/'/g, "\\'")}')">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3" transform="rotate(45 12 12)"></rect><path d="M9.5 14.5v-3a1 1 0 0 1 1-1h4"></path><polyline points="12.5 8.5 14.5 10.5 12.5 12.5"></polyline></svg>
            Chỉ đường né ngập
          </button>
          <button 
            style="display: inline-flex; align-items: center; justify-content: center; gap: 4px; background: #fff7ed; color: #c2410c; border: 1px solid #fed7aa; border-radius: 6px; padding: 8px 10px; font-size: 11.5px; font-weight: 600; cursor: pointer; transition: background 0.15s ease;"
            onmouseover="this.style.background='#ffedd5'"
            onmouseout="this.style.background='#fff7ed'"
            onclick="window.appState && window.appState.showNearbyFoodForEV(${st.lat}, ${st.lng}, '${safeName.replace(/'/g, "\\'")}')"
            title="Tìm quán cafe, ăn uống giải trí gần trạm trong lúc chờ sạc pin">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path><line x1="6" y1="1" x2="6" y2="4"></line><line x1="10" y1="1" x2="10" y2="4"></line><line x1="14" y1="1" x2="14" y2="4"></line></svg>
            Cafe / Chờ sạc
          </button>
          <button 
            style="display: inline-flex; align-items: center; justify-content: center; gap: 4px; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; border-radius: 6px; padding: 8px 10px; font-size: 11.5px; font-weight: 600; cursor: pointer; transition: background 0.15s ease;"
            onmouseover="this.style.background='#d1fae5'"
            onmouseout="this.style.background='#ecfdf5'"
            onclick="window.appState && typeof window.appState.insertWaypointToRoute === 'function' && window.appState.insertWaypointToRoute(${st.lat}, ${st.lng}, '${safeName.replace(/'/g, "\\'")}')">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
            + Ghé sạc
          </button>
        </div>
      </div>
    `;
  }

  async focusEVStation(stationIdOrName) {
    if (!this.layers.evLayer) return false;
    if (!this.evVisible || this._evPreparedStations.length === 0) {
      await this.toggleEV(true);
    }
    const term = String(stationIdOrName || '').toLowerCase().trim();
    const targetSt = (this._evPreparedStations || []).find(st =>
      st && (String(st.id || '').toLowerCase() === term ||
        (st.name && st.name.toLowerCase().includes(term)) ||
        (st.address && st.address.toLowerCase().includes(term)))
    );

    if (targetSt) {
      this.map.flyTo([targetSt._displayLat, targetSt._displayLng], 16, { animate: true, duration: 0.7 });
      setTimeout(() => {
        if (!this.map.hasLayer(this.layers.evLayer)) {
          this.layers.evLayer.addTo(this.map);
        }
        this.updateEVMarkersByZoom(16);
        const marker = this._getOrCreateEvMarker(targetSt);
        if (!this.layers.evLayer.hasLayer(marker)) {
          this.layers.evLayer.addLayer(marker);
        }
        marker.openPopup();
      }, 780);
      return true;
    }
    return false;
  }

  focusOnEVStation(stationIdOrName) {
    return this.focusEVStation(stationIdOrName);
  }

  clearRoute() {
    if (!this.map) return;
    if (this.layers.routeSafeOutline) {
      this.map.removeLayer(this.layers.routeSafeOutline);
      this.layers.routeSafeOutline = null;
    }
    if (this.layers.routeSafe) {
      this.map.removeLayer(this.layers.routeSafe);
      this.layers.routeSafe = null;
    }
    if (this.layers.routeDanger) {
      this.map.removeLayer(this.layers.routeDanger);
      this.layers.routeDanger = null;
    }
    if (this._extraRouteLayers) {
      this._extraRouteLayers.forEach(l => this.map.removeLayer(l));
      this._extraRouteLayers = [];
    }
  }

  // Xóa toàn bộ các ghim địa điểm ăn uống, giải trí do AI đề xuất
  clearFoodPlaces() {
    if (this.layers.foodMarkers) {
      this.layers.foodMarkers.clearLayers();
    }
  }

  renderFoodPlaces(spots = [], centerLat = null, centerLng = null, options = {}) {
    if (!this.map || !Array.isArray(spots) || spots.length === 0) return;
    if (!this.layers.foodMarkers) {
      this.layers.foodMarkers = L.layerGroup().addTo(this.map);
    } else {
      this.layers.foodMarkers.clearLayers();
      if (!this.map.hasLayer(this.layers.foodMarkers)) {
        this.layers.foodMarkers.addTo(this.map);
      }
    }

    const validCoords = [];
    spots.forEach((spot, idx) => {
      if (typeof spot.lat !== 'number' || typeof spot.lng !== 'number') return;
      validCoords.push([spot.lat, spot.lng]);

      const cat = spot.category || 'food';
      let themeColor = '#ea580c';
      let themeBg = '#fff7ed';
      let themeBorder = '#fed7aa';
      let themeText = '#7c2d12';
      let catLabel = 'Đề xuất Ẩm thực';

      if (cat === 'cinema' || /(?:cgv|beta|lotte|cinema|rạp)/i.test(spot.name)) {
        themeColor = '#7c3aed';
        themeBg = '#f5f3ff';
        themeBorder = '#ddd6fe';
        themeText = '#5b21b6';
        catLabel = 'Đề xuất Rạp phim';
      } else if (cat === 'cafe' || /(?:cafe|cà phê|coffee|trà)/i.test(spot.name)) {
        themeColor = '#d97706';
        themeBg = '#fffbeb';
        themeBorder = '#fde68a';
        themeText = '#92400e';
        catLabel = 'Đề xuất Cafe & Trà';
      } else if (cat === 'ev' || /(?:trạm\s*sạc|vinfast|sạc)/i.test(spot.name)) {
        themeColor = '#059669';
        themeBg = '#ecfdf5';
        themeBorder = '#a7f3d0';
        themeText = '#065f46';
        catLabel = 'Trạm Sạc EV';
      } else if (cat === 'shelter' || /(?:trú\s*mưa|bãi\s*gửi\s*xe|cứu\s*hộ)/i.test(spot.name)) {
        themeColor = '#2563eb';
        themeBg = '#eff6ff';
        themeBorder = '#bfdbfe';
        themeText = '#1e40af';
        catLabel = 'Điểm Trú Mưa Cao Ráo';
      }

      const shortName = String(spot.name || '').split('(')[0].split('&')[0].trim().slice(0, 22);
      const safeName = this.escapeHtml(spot.name || 'Địa điểm');
      const safeAddr = this.escapeHtml(spot.address || '');
      const safeFeature = this.escapeHtml(spot.feature || '');
      const safePrice = this.escapeHtml(spot.price || '');

      const iconHtml = `
        <div class="gm-food-pin" style="display: inline-flex; align-items: center; gap: 5px; background: #ffffff; color: #1e293b; border: 2px solid ${themeColor}; border-radius: 99px; padding: 3px 9px 3px 5px; box-shadow: 0 3px 10px rgba(0,0,0,0.18); font-family: var(--font-family); font-size: 11.5px; font-weight: 700; white-space: nowrap;">
          <span style="display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: 50%; background: ${themeColor}; color: #fff; font-size: 10.5px; font-weight: 700;">${idx + 1}</span>
          <span>${this.escapeHtml(shortName)}</span>
        </div>
      `;

      const icon = L.divIcon({
        className: 'gm-food-pin-container',
        html: iconHtml,
        iconSize: [140, 28],
        iconAnchor: [70, 14]
      });

      const marker = L.marker([spot.lat, spot.lng], { icon, zIndexOffset: 800 });
      const popupHtml = `
        <div style="font-family: var(--font-family); min-width: 250px; max-width: 300px; line-height: 1.4;">
          <div style="font-size: 10.5px; font-weight: 700; color: ${themeColor}; text-transform: uppercase; margin-bottom: 4px;">
            ${catLabel} #${idx + 1}
          </div>
          <h4 style="font-size: 14px; font-weight: 700; color: #0f172a; margin: 0 0 4px 0;">
            ${safeName}
          </h4>
          <div style="font-size: 11.5px; color: #475569; margin-bottom: 6px;">
            <strong>Địa chỉ:</strong> ${safeAddr}
          </div>
          <div style="background: ${themeBg}; border: 1px solid ${themeBorder}; border-radius: 6px; padding: 6px 8px; font-size: 11.5px; color: ${themeText}; margin-bottom: 6px;">
            ${safeFeature}
          </div>
          <div style="font-size: 11.5px; color: #15803d; font-weight: 600; margin-bottom: 8px;">
            Mức giá: ${safePrice}
          </div>
          <div style="display: flex; gap: 6px; margin-top: 8px;">
            <button
              style="flex: 1; background: #1a73e8; color: #fff; border: none; border-radius: 6px; padding: 7px 10px; font-size: 11.5px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 4px;"
              onclick="window.appState && window.appState.routeToLocation(${spot.lat}, ${spot.lng}, '${safeName.replace(/'/g, "\\'")}')">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 11 22 2 13 21 11 13 3 11"></polygon></svg>
              Chỉ đường an toàn
            </button>
            <button
              style="background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; border-radius: 6px; padding: 7px 10px; font-size: 11.5px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 4px;"
              onclick="window.appState && window.appState.openCommuteComfortModal(${spot.lat}, ${spot.lng}, '${safeName.replace(/'/g, "\\'")}')"
              title="Xem nhiệt độ mặt đường, dự báo mưa 15P và chỉ số di chuyển">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"></path></svg>
              Thời tiết 15P
            </button>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        if (window.appState && typeof window.appState.openPlaceDetailsCard === 'function') {
          window.appState.openPlaceDetailsCard(spot);
        }
      });
      this.layers.foodMarkers.addLayer(marker);
    });

    const shouldPreserve = options.preserveViewport || (window.appState && window.appState.isDirectionsOpen && window.appState.lastRouteResult);
    if (!shouldPreserve) {
      if (validCoords.length > 1) {
        const bounds = L.latLngBounds(validCoords);
        this.map.flyToBounds(bounds, { padding: [70, 70], maxZoom: 15, duration: 0.9 });
      } else if (validCoords.length === 1) {
        this.map.flyTo(validCoords[0], 15, { duration: 0.9 });
      } else if (centerLat && centerLng) {
        this.map.flyTo([centerLat, centerLng], 14, { duration: 0.9 });
      }
    }
  }

  focusShelterOnMap(shelter) {
    if (!this.map || !shelter || typeof shelter.lat !== 'number' || typeof shelter.lng !== 'number') return;
    if (this._shelterMarker) {
      this.map.removeLayer(this._shelterMarker);
      this._shelterMarker = null;
    }

    const safeName = this.escapeHtml(shelter.name || 'Điểm trú mưa cao ráo');
    const safeAddr = this.escapeHtml(shelter.address || '');
    const safeNote = this.escapeHtml(shelter.note || 'Cốt nền cao ráo, gửi xe an toàn');

    const icon = L.divIcon({
      className: 'gm-shelter-pin-container',
      html: `
        <div style="display: inline-flex; align-items: center; gap: 5px; background: #1e8e3e; color: #ffffff; border: 2px solid #ffffff; border-radius: 99px; padding: 4px 10px; box-shadow: 0 3px 10px rgba(30,142,62,0.38); font-family: var(--font-family); font-size: 11px; font-weight: 700; white-space: nowrap;">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
          <span>Trú mưa an toàn</span>
        </div>
      `,
      iconSize: [130, 28],
      iconAnchor: [65, 14]
    });

    this._shelterMarker = L.marker([shelter.lat, shelter.lng], { icon, zIndexOffset: 950 }).addTo(this.map);
    this._shelterMarker.bindPopup(`
      <div style="font-family: var(--font-family); min-width: 240px; max-width: 290px; line-height: 1.4;">
        <div style="font-size: 10.5px; font-weight: 700; color: #15803d; text-transform: uppercase; margin-bottom: 4px;">
          Điểm Gửi Xe & Trú Mưa Cao Ráo
        </div>
        <h4 style="font-size: 14px; font-weight: 700; color: #0f172a; margin: 0 0 4px 0;">
          ${safeName}
        </h4>
        <div style="font-size: 11.5px; color: #475569; margin-bottom: 6px;">
          ${safeAddr}
        </div>
        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 6px 8px; font-size: 11.5px; color: #166534; margin-bottom: 8px;">
          ${safeNote}
        </div>
        <button
          style="width: 100%; background: #1a73e8; color: #fff; border: none; border-radius: 6px; padding: 7px 10px; font-size: 12px; font-weight: 600; cursor: pointer;"
          onclick="window.appState && window.appState.routeToLocation(${shelter.lat}, ${shelter.lng}, '${safeName.replace(/'/g, "\\'")}')">
          Chỉ đường tới điểm trú mưa này
        </button>
      </div>
    `);

    this.map.flyTo([shelter.lat, shelter.lng], 16, { duration: 0.85 });
    setTimeout(() => {
      if (this._shelterMarker) this._shelterMarker.openPopup();
    }, 900);
  }

  zoomIn() { if (this.map) this.map.zoomIn(); }
  zoomOut() { if (this.map) this.map.zoomOut(); }
}

window.mapEngine = new MapEngine();
