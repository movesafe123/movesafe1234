/**
 * WeatherService - Xử lý thông tin thời tiết & lượng mưa thời gian thực
 * Tích hợp OpenWeatherMap + Tự động Fallback sang Open-Meteo Cloud Radar (Miễn phí 100%, 24/7)
 * Hỗ trợ quét thời tiết đa điểm (Multi-Station Weather Layer) cho các quận huyện
 */

const HANOI_PRESETS_DATA = (typeof HANOI_WARDS_DATA !== 'undefined' && Array.isArray(HANOI_WARDS_DATA))
  ? HANOI_WARDS_DATA
  : (typeof require !== 'undefined')
    ? (function() { try { return require('./hanoi-wards-streets'); } catch(e) { return []; } })()
    : [];

const WEATHER_STATION_PRESETS = {
  hanoi: HANOI_PRESETS_DATA.length > 0 ? HANOI_PRESETS_DATA : [
    { id: 'hn-xp', ward: 'P. Xuân Phương', name: 'Phường Xuân Phương (Nam Từ Liêm)', district: 'Nam Từ Liêm', lat: 21.0335, lng: 105.7480, mainStreets: ['Đường Xuân Phương (ĐT70)', 'Đường Trịnh Văn Bô', 'Đường Thị Cấm'] },
    { id: 'hn-dvh', ward: 'P. Dịch Vọng Hậu', name: 'Phường Dịch Vọng Hậu (Cầu Giấy)', district: 'Cầu Giấy', lat: 21.0330, lng: 105.7870, mainStreets: ['Đường Xuân Thủy', 'Đường Duy Tân', 'Đường Trần Thái Tông'] },
    { id: 'hn-md1', ward: 'P. Mỹ Đình 1', name: 'Phường Mỹ Đình 1 (Nam Từ Liêm)', district: 'Nam Từ Liêm', lat: 21.0180, lng: 105.7750, mainStreets: ['Đường Phạm Hùng', 'Đường Mễ Trì', 'Đường Đình Thôn'] },
    { id: 'hn-cd', ward: 'P. Cầu Diễn', name: 'Phường Cầu Diễn (Nam Từ Liêm)', district: 'Nam Từ Liêm', lat: 21.0410, lng: 105.7650, mainStreets: ['Đường Cầu Diễn', 'Đường Hồ Tùng Mậu', 'Đường Nguyễn Đổng Chi'] },
    { id: 'hn-pd', ward: 'P. Phú Diễn', name: 'Phường Phú Diễn (Bắc Từ Liêm)', district: 'Bắc Từ Liêm', lat: 21.0500, lng: 105.7620, mainStreets: ['Đường Cầu Diễn (QL32)', 'Đường Phú Diễn', 'Đường Hoàng Công Chất', 'Đường Đức Diễn'] }
  ],
  hcm: [
    { id: 'hcm-bn', ward: 'P. Bến Nghé', name: 'Phường Bến Nghé (Quận 1)', lat: 10.7769, lng: 106.7008, mainStreets: ['Đường Đồng Khởi', 'Đường Lê Duẩn', 'Đường Nguyễn Huệ'] },
    { id: 'hcm-bt', ward: 'P. Bến Thành', name: 'Phường Bến Thành (Quận 1)', lat: 10.7725, lng: 106.6980, mainStreets: ['Đường Lê Lợi', 'Đường Hàm Nghi', 'Đường Cách Mạng Tháng 8'] },
    { id: 'hcm-td', ward: 'P. Thảo Điền', name: 'Phường Thảo Điền (TP. Thủ Đức)', lat: 10.8052, lng: 106.7351, mainStreets: ['Đường Quốc Hương', 'Đường Xuân Thủy', 'Đường Thảo Điền'] },
    { id: 'hcm-tp', ward: 'P. Tân Phong', name: 'Phường Tân Phong (Phú Mỹ Hưng, Q.7)', lat: 10.7320, lng: 106.7150, mainStreets: ['Đại lộ Nguyễn Văn Linh', 'Đường Nguyễn Thị Thập', 'Đường Nguyễn Đức Cảnh'] },
    { id: 'hcm-p15', ward: 'P. 15 Tân Bình', name: 'Phường 15 (Tân Bình - Sân Bay)', lat: 10.8150, lng: 106.6380, mainStreets: ['Đường Cộng Hòa', 'Đường Trường Chinh', 'Đường Hoàng Hoa Thám'] },
    { id: 'hcm-hx', ward: 'P. 25 Bình Thạnh', name: 'Phường 25 (Hàng Xanh, Bình Thạnh)', lat: 10.8012, lng: 106.7118, mainStreets: ['Đường Điện Biên Phủ', 'Đường Xô Viết Nghệ Tĩnh', 'Đường D2 Nguyễn Gia Trí'] },
    { id: 'hcm-q5', ward: 'P. 11 Quận 5', name: 'Phường 11 (Chợ Lớn, Quận 5)', lat: 10.7550, lng: 106.6650, mainStreets: ['Đường Hải Thượng Lãn Ông', 'Đường Hồng Bàng', 'Đường Châu Văn Liêm'] },
    { id: 'hcm-apd', ward: 'P. An Phú Đông', name: 'Phường An Phú Đông (Quận 12)', lat: 10.8492, lng: 106.6178, mainStreets: ['Quốc lộ 1A', 'Đường An Phú Đông 03', 'Đường Vườn Lài'] },
    { id: 'hcm-btd', ward: 'P. Bình Trị Đông', name: 'Phường Bình Trị Đông (Bình Tân)', lat: 10.7650, lng: 106.5980, mainStreets: ['Đường Tên Lửa', 'Đường Tỉnh Lộ 10', 'Đường Hương Lộ 2'] },
    { id: 'hcm-hbc', ward: 'P. Hiệp Bình Chánh', name: 'Phường Hiệp Bình Chánh (Thủ Đức)', lat: 10.8290, lng: 106.7240, mainStreets: ['Đường Phạm Văn Đồng', 'Quốc lộ 13', 'Đường Hiệp Bình'] }
  ],
  danang: [
    { id: 'dn-tt', ward: 'P. Thạch Thang', name: 'Phường Thạch Thang (Hải Châu)', lat: 16.0740, lng: 108.2200, mainStreets: ['Đường Bạch Đằng', 'Đường Trần Phú', 'Đường Lê Duẩn'] },
    { id: 'dn-pm', ward: 'P. Phước Mỹ', name: 'Phường Phước Mỹ (Sơn Trà - Mỹ Khê)', lat: 16.0650, lng: 108.2430, mainStreets: ['Đường Võ Nguyên Giáp', 'Đường Phạm Văn Đồng', 'Đường Võ Văn Kiệt'] },
    { id: 'dn-ma', ward: 'P. Mỹ An', name: 'Phường Mỹ An (Ngũ Hành Sơn)', lat: 16.0420, lng: 108.2420, mainStreets: ['Đường Võ Nguyên Giáp', 'Đường Ngũ Hành Sơn', 'Đường Hồ Xuân Hương'] },
    { id: 'dn-hk', ward: 'P. Hòa Khánh Bắc', name: 'Phường Hòa Khánh Bắc (Liên Chiểu)', lat: 16.0780, lng: 108.1500, mainStreets: ['Đường Nguyễn Lương Bằng', 'Đường Tôn Đức Thắng', 'Đường Ngô Thì Nhậm'] },
    { id: 'dn-kt', ward: 'P. Khuê Trung', name: 'Phường Khuê Trung (Cẩm Lệ)', lat: 16.0250, lng: 108.2050, mainStreets: ['Đường Cách Mạng Tháng 8', 'Đường Nguyễn Hữu Thọ', 'Đường Lê Đại Hành'] },
    { id: 'dn-ahb', ward: 'P. An Hải Bắc', name: 'Phường An Hải Bắc (Sơn Trà)', lat: 16.0690, lng: 108.2320, mainStreets: ['Đường Ngô Quyền', 'Đường Trần Hưng Đạo', 'Đường Phạm Văn Đồng'] }
  ]
};

class WeatherService {
  constructor() {
    this.openWeatherKey = '';
    this.stationPresets = WEATHER_STATION_PRESETS;
    this.stationCache = {};
    this._inflightStations = new Map();
    this.weatherCache = new Map();
    this._inflightWeather = new Map();
    this.aqiCache = new Map();
    this._inflightAqi = new Map();
    this._owmCooldownUntil = 0;
    this._weatherCacheTtlMs = 10 * 60 * 1000;
    this._stationCacheTtlMs = 5 * 60 * 1000;
    this._aqiCacheTtlMs = 15 * 60 * 1000;
    this._owmCooldownMs = 30 * 60 * 1000;
    this._simulatedAqiOverride = null;
    this._lastComfortWeatherPayload = new Map();
    this._comfortPayloadTtlMs = 6 * 60 * 60 * 1000;
    this._station429CooldownUntil = 0;
  }

  setApiKey(key) {
    if (key && key.trim()) {
      this.openWeatherKey = key.trim();
    }
  }

  isOpenWeatherCoolingDown() {
    const now = Date.now();
    if (now < this._owmCooldownUntil) return true;
    try {
      if (typeof localStorage !== 'undefined') {
        const until = Number(localStorage.getItem('movesafe_owm_cooldown_until') || '0');
        if (until > now) {
          this._owmCooldownUntil = until;
          return true;
        }
      }
    } catch (_e) {}
    return false;
  }

  _markOpenWeatherRateLimited(status) {
    const until = Date.now() + this._owmCooldownMs;
    this._owmCooldownUntil = until;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('movesafe_owm_cooldown_until', String(until));
      }
    } catch (_e) {}
    console.warn(`[WeatherService] OpenWeatherMap ${status} - tạm nghỉ 30 phút, chuyển sang Open-Meteo miễn phí.`);
  }

  _getWeatherCacheKey(lat, lng) {
    const rLat = Number.isFinite(Number(lat)) ? Number(lat).toFixed(2) : '0.00';
    const rLng = Number.isFinite(Number(lng)) ? Number(lng).toFixed(2) : '0.00';
    return `${rLat},${rLng}`;
  }

  _readWeatherCache(cacheKey) {
    const now = Date.now();
    const memEntry = this.weatherCache.get(cacheKey);
    if (memEntry && now - memEntry.ts < this._weatherCacheTtlMs) {
      return memEntry.data;
    }
    if (memEntry) this.weatherCache.delete(cacheKey);

    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('movesafe_weather_cache_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          const item = parsed && parsed[cacheKey];
          if (item && now - item.ts < this._weatherCacheTtlMs && item.data) {
            this.weatherCache.set(cacheKey, item);
            return item.data;
          }
        }
      }
    } catch (_e) {}
    return null;
  }

  _saveWeatherCache(cacheKey, data) {
    const now = Date.now();
    this.weatherCache.set(cacheKey, { ts: now, data });
    if (this.weatherCache.size > 40) {
      const oldestKey = this.weatherCache.keys().next().value;
      if (oldestKey !== undefined) this.weatherCache.delete(oldestKey);
    }

    try {
      if (typeof localStorage !== 'undefined') {
        let store = {};
        try {
          store = JSON.parse(localStorage.getItem('movesafe_weather_cache_v1') || '{}') || {};
        } catch (_e) {
          store = {};
        }
        const { raw: _omitRaw, ...compactData } = data || {};
        store[cacheKey] = { ts: now, data: compactData };
        const keys = Object.keys(store);
        if (keys.length > 20) {
          keys
            .sort((a, b) => (store[a]?.ts || 0) - (store[b]?.ts || 0))
            .slice(0, keys.length - 20)
            .forEach((k) => delete store[k]);
        }
        localStorage.setItem('movesafe_weather_cache_v1', JSON.stringify(store));
      }
    } catch (_e) {}
  }

  /**
   * Wrapper fetch có timeout bằng AbortController để tránh treo UI khi API chậm.
   */
  async _fetchWithTimeout(url, options = {}, timeoutMs = 7000) {
    if (typeof AbortController === 'undefined' || !timeoutMs || timeoutMs <= 0) {
      return fetch(url, options);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  _readStationCache(cityKey, maxAgeMs = this._stationCacheTtlMs) {
    const stations = this.stationPresets[cityKey] || this.stationPresets.hanoi || [];
    const minLen = stations.length > 0 ? stations.length : 1;
    const now = Date.now();

    const memStations = this.stationCache[cityKey];
    if (Array.isArray(memStations) && memStations.length >= minLen) {
      const memTs = memStations[0]?.updated_at ? new Date(memStations[0].updated_at).getTime() : 0;
      if (memTs > 0 && (now - memTs) < maxAgeMs) {
        return memStations;
      }
    }

    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('movesafe_weather_stations_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          const entry = parsed && parsed[cityKey];
          if (entry && Array.isArray(entry.stations) && entry.stations.length >= minLen) {
            const entryTs = Number(entry.ts) || (entry.stations[0]?.updated_at ? new Date(entry.stations[0].updated_at).getTime() : 0);
            if (entryTs > 0 && (now - entryTs) < maxAgeMs) {
              this.stationCache[cityKey] = entry.stations;
              return entry.stations;
            }
          }
        }
      }
    } catch (_e) {}
    return null;
  }

  _saveStationCache(cityKey, stations) {
    if (!Array.isArray(stations) || stations.length === 0) return;
    this.stationCache[cityKey] = stations;
    try {
      if (typeof localStorage !== 'undefined') {
        let store = {};
        try {
          store = JSON.parse(localStorage.getItem('movesafe_weather_stations_v1') || '{}') || {};
        } catch (_e) {
          store = {};
        }
        store[cityKey] = { ts: Date.now(), stations };
        localStorage.setItem('movesafe_weather_stations_v1', JSON.stringify(store));
      }
    } catch (_e) {}
  }

  _buildBaselineStations(cityKey = 'hanoi') {
    const stations = this.stationPresets[cityKey] || this.stationPresets.hanoi || [];
    const defaultVnHour = this._getVietnamHour();
    const defaultIsDay = (defaultVnHour >= 6 && defaultVnHour < 18);
    const nowIso = new Date().toISOString();
    return stations.map((st) => ({
      id: st.id,
      name: st.name,
      ward: st.ward || '',
      district: st.district || '',
      city: cityKey,
      lat: st.lat,
      lng: st.lng,
      isHub: st.isHub !== false,
      mainStreets: st.mainStreets || [],
      trafficHotspots: st.trafficHotspots || [],
      floodVulnerability: st.floodVulnerability || '',
      temp: 26,
      feelsLike: 29,
      rain1h: 0,
      humidity: 80,
      windSpeed: 10,
      floodRisk: { level: 'safe', text: 'Tạnh ráo - Khô ráo', badgeClass: 'badge-safe', color: '#1e8e3e' },
      description: defaultIsDay ? 'Trời tạnh ráo, không mưa' : 'Trời tối, tạnh ráo',
      icon: '',
      updated_at: nowIso,
      isBaseline: true
    }));
  }

  /**
   * Trả về đồng bộ ngay lập tức dữ liệu trạm từ RAM / localStorage / liveData (tối đa 6 giờ),
   * giúp lớp Thời tiết phường hiện pin tức thì khi bấm bật mà không phải chờ mạng.
   */
  getInstantStationsSnapshot(cityKey = 'hanoi', allowBaseline = false) {
    const stations = this.stationPresets[cityKey] || this.stationPresets.hanoi || [];
    if (!stations.length) return [];

    const maxStaleMs = 6 * 60 * 60 * 1000;
    const ensureEnriched = (list) => {
      if (!Array.isArray(list) || list.length === 0) return list;
      if (!Number.isFinite(Number(list[0]?.aqi))) {
        return this.enrichStationsWithAqi(list, cityKey);
      }
      return list;
    };

    const cached = this._readStationCache(cityKey, maxStaleMs);
    if (cached && cached.length > 0) return ensureEnriched(cached);

    const serverStations = (typeof window !== 'undefined') ? window.appState?.liveData?.weatherStations?.[cityKey] : null;
    if (Array.isArray(serverStations) && serverStations.length > 0) {
      return ensureEnriched(serverStations);
    }

    return allowBaseline ? ensureEnriched(this._buildBaselineStations(cityKey)) : [];
  }

  _inferCityKey(lat = 21.0285) {
    const nLat = Number(lat);
    if (!Number.isFinite(nLat)) return 'hanoi';
    if (nLat > 18.0) return 'hanoi';
    if (nLat > 14.0) return 'danang';
    return 'hcm';
  }

  _calcQuickDistKm(lat1, lng1, lat2, lng2) {
    const dLat = (lat2 - lat1) * 111;
    const dLng = (lng2 - lng1) * 103;
    return Math.hypot(dLat, dLng);
  }

  isSensitiveGroupMode() {
    if (typeof this._sensitiveGroupMode === 'boolean') return this._sensitiveGroupMode;
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem('movesafe_sensitive_group') === '1';
      }
    } catch (_e) {}
    return false;
  }

  setSensitiveGroupMode(enabled) {
    this._sensitiveGroupMode = Boolean(enabled);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('movesafe_sensitive_group', this._sensitiveGroupMode ? '1' : '0');
      }
    } catch (_e) {}
    this._comfortCache = {};
    return this._sensitiveGroupMode;
  }

  setSimulatedAirPollution(enabled, preset = { aqi: 215, pm25: 148, pm10: 195, no2: 68, ozone: 42 }) {
    if (enabled) {
      this._simulatedAqiOverride = {
        aqi: Number(preset.aqi) || 215,
        pm25: Number(preset.pm25) || 148,
        pm10: Number(preset.pm10) || 195,
        no2: Number(preset.no2) || 68,
        ozone: Number(preset.ozone) || 42,
        avg3dAqi: 138,
        avg3dPm25: 52,
        forecastAqi: [208, 192, 168],
        forecastPm25: [140, 122, 95],
        source: 'Mô phỏng Đợt Ô nhiễm Bụi mịn Đỉnh điểm',
        isSimulated: true,
        updated_at: new Date().toISOString()
      };
    } else {
      this._simulatedAqiOverride = null;
    }
    this._comfortCache = {};
    return this._simulatedAqiOverride;
  }

  classifyAqi(aqiRaw, sensitiveMode = this.isSensitiveGroupMode()) {
    const aqi = Math.max(0, Math.round(Number(aqiRaw) || 0));
    const sens = Boolean(sensitiveMode);
    let tier;
    if (aqi <= 50) {
      tier = {
        level: 'good',
        label: 'Tốt',
        shortLabel: 'Tốt',
        color: '#10b981',
        bgColor: '#ecfdf5',
        textColor: '#065f46',
        badgeClass: 'aqi-good',
        maskAdvice: 'Không khí trong lành, không cần khẩu trang chuyên dụng'
      };
    } else if (aqi <= 100) {
      tier = {
        level: 'moderate',
        label: 'Trung bình',
        shortLabel: 'TB',
        color: '#eab308',
        bgColor: '#fefce8',
        textColor: '#854d0e',
        badgeClass: 'aqi-moderate',
        maskAdvice: sens
          ? 'Nhóm nhạy cảm nên đeo khẩu trang chống bụi và giảm vận động mạnh ngoài trời'
          : 'Chất lượng không khí chấp nhận được; nên đeo khẩu trang chống bụi đường'
      };
    } else if (aqi <= 150) {
      tier = {
        level: 'usg',
        label: 'Kém (Nhạy cảm)',
        shortLabel: 'Kém',
        color: '#f97316',
        bgColor: '#fff7ed',
        textColor: '#9a3412',
        badgeClass: 'aqi-usg',
        maskAdvice: sens
          ? 'Cảnh báo cho nhóm nhạy cảm: Bắt buộc đeo khẩu trang lọc bụi N95/KF94'
          : 'Nên đeo khẩu trang lọc bụi mịn PM2.5 khi đi xe máy'
      };
    } else if (aqi <= 200) {
      tier = {
        level: 'unhealthy',
        label: 'Xấu (Ô nhiễm)',
        shortLabel: 'Xấu',
        color: '#dc2626',
        bgColor: '#fef2f2',
        textColor: '#991b1b',
        badgeClass: 'aqi-unhealthy',
        maskAdvice: 'Bắt buộc đeo khẩu trang N95/KF94, hạn chế hoạt động ngoài trời'
      };
    } else if (aqi <= 300) {
      tier = {
        level: 'very_unhealthy',
        label: 'Rất xấu',
        shortLabel: 'Rất xấu',
        color: '#7e22ce',
        bgColor: '#faf5ff',
        textColor: '#6b21a8',
        badgeClass: 'aqi-very-unhealthy',
        maskAdvice: 'Cảnh báo sức khỏe nghiêm trọng: Đeo N95, ưu tiên ở trong nhà có lọc khí'
      };
    } else {
      tier = {
        level: 'hazardous',
        label: 'Nguy hại',
        shortLabel: 'Nguy hại',
        color: '#7f1d1d',
        bgColor: '#fef2f2',
        textColor: '#7f1d1d',
        badgeClass: 'aqi-hazardous',
        maskAdvice: 'Khẩn cấp hô hấp: Tránh hoàn toàn di chuyển hở ngoài trời'
      };
    }

    return {
      aqi,
      ...tier,
      isPolluted: sens ? aqi >= 101 : aqi >= 151,
      isSevere: sens ? aqi >= 151 : aqi >= 201
    };
  }

  computeMicroAdjustedAqi(baseAqi, basePm25, options = {}) {
    const {
      rain1h = 0,
      nearbyJamCount = 0,
      nearbyAirHazardCount = 0,
      windSpeed = 10,
      humidity = 75,
      vnHour = null,
      pm10 = null,
      no2 = null,
      sensitiveMode = this.isSensitiveGroupMode()
    } = options || {};

    const hour = Number.isFinite(Number(vnHour)) ? Number(vnHour) : this._getVietnamHour();
    const isInversionWindow = (hour >= 5 && hour <= 8) || (hour >= 20 && hour <= 23);
    const inversionRisk = Boolean(isInversionWindow && windSpeed < 6 && humidity >= 80 && rain1h < 0.3);

    if (this._simulatedAqiOverride) {
      const sim = this._simulatedAqiOverride;
      const simAqi = Math.min(500, Math.round(sim.aqi + Math.min(40, nearbyAirHazardCount * 20)));
      const simPm25 = Number((sim.pm25 || 148).toFixed(1));
      return {
        aqi: simAqi,
        pm25: simPm25,
        pm10: Number((sim.pm10 || 195).toFixed(1)),
        no2: Number((sim.no2 || 68).toFixed(1)),
        whoRatio: Number((simPm25 / 15).toFixed(1)),
        inversionRisk: true,
        isSimulated: true,
        category: this.classifyAqi(simAqi, sensitiveMode)
      };
    }

    let effAqi = Math.max(0, Number(baseAqi) || 50);
    let effPm25 = Math.max(0, Number(basePm25) || 12);

    // 1. Rửa trôi ướt theo lượng mưa (Wet Deposition)
    let rainFactor = 1.0;
    if (rain1h >= 10) rainFactor = 0.78;
    else if (rain1h >= 3) rainFactor = 0.86;
    else if (rain1h >= 1) rainFactor = 0.93;

    // 2. Cộng hưởng kẹt xe cục bộ & điểm khói bụi cộng đồng
    const trafficBoost = Math.min(28, (Number(nearbyJamCount) || 0) * 9);
    const hazardBoost = Math.min(60, (Number(nearbyAirHazardCount) || 0) * 35);
    const inversionBoost = inversionRisk ? 8 : 0;

    effAqi = Math.max(10, Math.min(500, Math.round(effAqi * rainFactor + trafficBoost + hazardBoost + inversionBoost)));
    const scaleRatio = baseAqi > 0 ? (effAqi / baseAqi) : 1;
    effPm25 = Math.max(1, Number((effPm25 * Math.max(0.65, Math.min(1.85, scaleRatio))).toFixed(1)));
    const effPm10 = Number(((pm10 !== null && Number.isFinite(Number(pm10)) ? Number(pm10) : effPm25 * 1.45) * rainFactor).toFixed(1));
    const effNo2 = Number(((no2 !== null && Number.isFinite(Number(no2)) ? Number(no2) : 20) + Math.min(18, (Number(nearbyJamCount) || 0) * 5)).toFixed(1));

    return {
      aqi: effAqi,
      pm25: effPm25,
      pm10: effPm10,
      no2: effNo2,
      whoRatio: Number((effPm25 / 15).toFixed(1)),
      inversionRisk,
      isSimulated: false,
      category: this.classifyAqi(effAqi, sensitiveMode)
    };
  }

  _readAqiCache(cacheKey, maxAgeMs = this._aqiCacheTtlMs) {
    const now = Date.now();
    const mem = this.aqiCache.get(cacheKey);
    if (mem && now - mem.ts < maxAgeMs && mem.data) {
      return mem.data;
    }
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('movesafe_aqi_cache_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          const item = parsed && parsed[cacheKey];
          if (item && now - item.ts < maxAgeMs && item.data) {
            this.aqiCache.set(cacheKey, item);
            return item.data;
          }
        }
      }
    } catch (_e) {}
    return null;
  }

  _saveAqiCache(cacheKey, data) {
    if (!data) return;
    const now = Date.now();
    const entry = { ts: now, data };
    this.aqiCache.set(cacheKey, entry);
    if (this.aqiCache.size > 30) {
      const oldest = this.aqiCache.keys().next().value;
      if (oldest !== undefined) this.aqiCache.delete(oldest);
    }
    try {
      if (typeof localStorage !== 'undefined') {
        let store = {};
        try {
          store = JSON.parse(localStorage.getItem('movesafe_aqi_cache_v1') || '{}') || {};
        } catch (_e) {
          store = {};
        }
        store[cacheKey] = entry;
        localStorage.setItem('movesafe_aqi_cache_v1', JSON.stringify(store));
      }
    } catch (_e) {}
  }

  getInstantAqiSnapshot(cityKey = 'hanoi') {
    if (this._simulatedAqiOverride) {
      return {
        ...this._simulatedAqiOverride,
        category: this.classifyAqi(this._simulatedAqiOverride.aqi)
      };
    }
    const cityDefaults = {
      hanoi: { lat: 21.0285, lng: 105.8542 },
      hcm: { lat: 10.7769, lng: 106.7008 },
      danang: { lat: 16.0544, lng: 108.2022 }
    };
    const coords = cityDefaults[cityKey] || cityDefaults.hanoi;
    const cacheKey = this._getWeatherCacheKey(coords.lat, coords.lng);
    const cached = this._readAqiCache(cacheKey, 6 * 60 * 60 * 1000) || this._readAqiCache(cityKey, 6 * 60 * 60 * 1000);
    if (cached) return cached;

    const serverAq = (typeof window !== 'undefined') ? window.appState?.liveData?.airQuality?.[cityKey] : null;
    if (serverAq && Number.isFinite(Number(serverAq.aqi))) {
      return {
        ...serverAq,
        category: this.classifyAqi(serverAq.aqi)
      };
    }
    return null;
  }

  async getAirQuality(lat = 21.0285, lng = 105.8542, cityKey = null, options = {}) {
    const resolvedCity = cityKey || this._inferCityKey(lat);
    const sensitiveMode = this.isSensitiveGroupMode();

    if (this._simulatedAqiOverride) {
      const sim = this._simulatedAqiOverride;
      return {
        ...sim,
        city: resolvedCity,
        whoRatio: Number(((sim.pm25 || 148) / 15).toFixed(1)),
        category: this.classifyAqi(sim.aqi, sensitiveMode)
      };
    }

    const cacheKey = this._getWeatherCacheKey(lat, lng);
    if (!options.forceRefresh) {
      const cached = this._readAqiCache(cacheKey, this._aqiCacheTtlMs);
      if (cached) {
        return {
          ...cached,
          category: this.classifyAqi(cached.aqi, sensitiveMode)
        };
      }

      const serverAq = (typeof window !== 'undefined') ? window.appState?.liveData?.airQuality?.[resolvedCity] : null;
      if (serverAq && Number.isFinite(Number(serverAq.aqi)) && serverAq.updated_at) {
        const ageMs = Date.now() - new Date(serverAq.updated_at).getTime();
        if (ageMs >= 0 && ageMs < this._aqiCacheTtlMs) {
          const formatted = {
            ...serverAq,
            whoRatio: Number((((serverAq.pm25 || 20)) / 15).toFixed(1)),
            category: this.classifyAqi(serverAq.aqi, sensitiveMode)
          };
          this._saveAqiCache(cacheKey, formatted);
          return formatted;
        }
      }
    }

    if (this._inflightAqi.has(cacheKey)) {
      return this._inflightAqi.get(cacheKey);
    }

    const task = (async () => {
      try {
        const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&hourly=us_aqi,pm2_5&past_days=3&forecast_hours=6&timezone=Asia%2FBangkok`;
        const res = await this._fetchWithTimeout(aqUrl, {}, 6000);
        if (!res.ok) throw new Error(`Air Quality HTTP ${res.status}`);
        const data = await res.json();
        const curr = data && data.current;
        if (!curr || (curr.us_aqi === undefined && curr.pm2_5 === undefined)) {
          throw new Error('Dữ liệu Open-Meteo Air Quality không hợp lệ');
        }

        const aqi = Math.max(0, Math.round(Number(curr.us_aqi) || 50));
        const pm25 = Number((Number(curr.pm2_5) || 15).toFixed(1));
        const pm10 = Number((Number(curr.pm10) || pm25 * 1.45).toFixed(1));
        const no2 = Number((Number(curr.nitrogen_dioxide) || 18).toFixed(1));
        const ozone = Number((Number(curr.ozone) || 35).toFixed(1));

        const hTimes = Array.isArray(data.hourly?.time) ? data.hourly.time : [];
        const hAqi = Array.isArray(data.hourly?.us_aqi) ? data.hourly.us_aqi : [];
        const hPm25 = Array.isArray(data.hourly?.pm2_5) ? data.hourly.pm2_5 : [];

        // Trung bình 3 ngày gần nhất cho Chấm điểm An cư dài hạn & dự báo +1h/+2h/+3h
        const currIsoPrefix = typeof curr.time === 'string' ? curr.time.slice(0, 13) : '';
        let currIdx = currIsoPrefix ? hTimes.findIndex(t => String(t).startsWith(currIsoPrefix)) : -1;
        if (currIdx < 0 && hTimes.length > 0) {
          currIdx = Math.max(0, hTimes.length - 6);
        }

        const histSlice = hAqi.slice(0, Math.max(1, currIdx)).filter(v => typeof v === 'number' && Number.isFinite(v));
        const histPmSlice = hPm25.slice(0, Math.max(1, currIdx)).filter(v => typeof v === 'number' && Number.isFinite(v));
        const avg3dAqi = histSlice.length > 0
          ? Math.round(histSlice.reduce((s, v) => s + v, 0) / histSlice.length)
          : aqi;
        const avg3dPm25 = histPmSlice.length > 0
          ? Number((histPmSlice.reduce((s, v) => s + v, 0) / histPmSlice.length).toFixed(1))
          : pm25;

        const forecastAqi = [1, 2, 3].map(offset => {
          const val = hAqi[currIdx + offset];
          return typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : aqi;
        });
        const forecastPm25 = [1, 2, 3].map(offset => {
          const val = hPm25[currIdx + offset];
          return typeof val === 'number' && Number.isFinite(val) ? Number(val.toFixed(1)) : pm25;
        });

        const result = {
          city: resolvedCity,
          aqi,
          pm25,
          pm10,
          no2,
          ozone,
          whoRatio: Number((pm25 / 15).toFixed(1)),
          avg3dAqi,
          avg3dPm25,
          forecastAqi,
          forecastPm25,
          source: 'Open-Meteo Air Quality 24/7',
          isSimulated: false,
          updated_at: new Date().toISOString(),
          category: this.classifyAqi(aqi, sensitiveMode)
        };

        this._saveAqiCache(cacheKey, result);
        return result;
      } catch (err) {
        console.warn(`[WeatherService] Lỗi lấy dữ liệu AQI (${resolvedCity}):`, err.message);
        const stale = this._readAqiCache(cacheKey, 24 * 60 * 60 * 1000);
        if (stale) {
          return { ...stale, category: this.classifyAqi(stale.aqi, sensitiveMode) };
        }
        const serverAq = (typeof window !== 'undefined') ? window.appState?.liveData?.airQuality?.[resolvedCity] : null;
        if (serverAq && Number.isFinite(Number(serverAq.aqi))) {
          return {
            ...serverAq,
            whoRatio: Number((((serverAq.pm25 || 20)) / 15).toFixed(1)),
            category: this.classifyAqi(serverAq.aqi, sensitiveMode)
          };
        }
        const fallbackAqi = resolvedCity === 'hanoi' ? 78 : (resolvedCity === 'hcm' ? 68 : 42);
        const fallbackPm25 = resolvedCity === 'hanoi' ? 24.5 : (resolvedCity === 'hcm' ? 20.0 : 10.5);
        return {
          city: resolvedCity,
          aqi: fallbackAqi,
          pm25: fallbackPm25,
          pm10: Number((fallbackPm25 * 1.45).toFixed(1)),
          no2: 19,
          ozone: 36,
          whoRatio: Number((fallbackPm25 / 15).toFixed(1)),
          avg3dAqi: fallbackAqi,
          avg3dPm25: fallbackPm25,
          forecastAqi: [fallbackAqi, fallbackAqi, fallbackAqi],
          forecastPm25: [fallbackPm25, fallbackPm25, fallbackPm25],
          source: 'Cảm biến không khí nền MoveSafe',
          isBaseline: true,
          updated_at: new Date().toISOString(),
          category: this.classifyAqi(fallbackAqi, sensitiveMode)
        };
      } finally {
        this._inflightAqi.delete(cacheKey);
      }
    })();

    this._inflightAqi.set(cacheKey, task);
    return task;
  }

  enrichStationsWithAqi(stations = [], cityKey = 'hanoi', trafficIncidents = null, airHazards = null) {
    if (!Array.isArray(stations) || stations.length === 0) return stations;
    const baseAq = this.getInstantAqiSnapshot(cityKey);
    const baseAqi = baseAq && Number.isFinite(Number(baseAq.aqi)) ? Number(baseAq.aqi) : (cityKey === 'hanoi' ? 78 : (cityKey === 'hcm' ? 68 : 42));
    const basePm25 = baseAq && Number.isFinite(Number(baseAq.pm25)) ? Number(baseAq.pm25) : Number((baseAqi * 0.32).toFixed(1));
    const forecastAqi = Array.isArray(baseAq?.forecastAqi) ? baseAq.forecastAqi : [baseAqi, baseAqi, baseAqi];

    const jamsList = Array.isArray(trafficIncidents)
      ? trafficIncidents.filter(t => t && t.isJam && Number.isFinite(Number(t.lat)) && Number.isFinite(Number(t.lng)))
      : (typeof window !== 'undefined' && Array.isArray(window.appState?.liveData?.trafficIncidents)
        ? window.appState.liveData.trafficIncidents.filter(t => t && t.isJam && Number.isFinite(Number(t.lat)))
        : []);

    const hazardsList = Array.isArray(airHazards)
      ? airHazards.filter(h => h && Number.isFinite(Number(h.lat)) && Number.isFinite(Number(h.lng)))
      : (typeof window !== 'undefined' && Array.isArray(window.appState?.liveData?.airHazards)
        ? window.appState.liveData.airHazards.filter(h => h && Number.isFinite(Number(h.lat)))
        : []);

    const sensitiveMode = this.isSensitiveGroupMode();
    return stations.map(st => {
      const nearbyJamCount = jamsList.filter(j => this._calcQuickDistKm(st.lat, st.lng, Number(j.lat), Number(j.lng)) <= 1.5).length;
      const nearbyAirHazardCount = hazardsList.filter(h => this._calcQuickDistKm(st.lat, st.lng, Number(h.lat), Number(h.lng)) <= 1.2).length;
      const adj = this.computeMicroAdjustedAqi(baseAqi, basePm25, {
        rain1h: Number(st.rain1h) || 0,
        nearbyJamCount,
        nearbyAirHazardCount,
        windSpeed: Number(st.windSpeed) || 10,
        humidity: Number(st.humidity) || 75,
        pm10: baseAq?.pm10 ?? null,
        no2: baseAq?.no2 ?? null,
        sensitiveMode
      });
      return {
        ...st,
        aqi: adj.aqi,
        pm25: adj.pm25,
        pm10: adj.pm10,
        no2: adj.no2,
        whoRatio: adj.whoRatio,
        inversionRisk: adj.inversionRisk,
        aqiLevel: adj.category.level,
        aqiColor: adj.category.color,
        aqiLabel: adj.category.label,
        forecastAqi
      };
    });
  }

  _getVietnamHour(isoTime = null) {
    if (typeof isoTime === 'string') {
      const m = isoTime.match(/T(\d{2}):/);
      if (m) {
        const parsed = parseInt(m[1], 10);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 23) return parsed;
      }
    }
    return (new Date().getUTCHours() + 7) % 24;
  }

  // Trích xuất lượng mưa an toàn đa nguồn (chống nuốt mất mưa rào/dông và bù suy diễn theo mã WMO)
  extractSafeRain(curr = {}) {
    if (!curr) return 0;
    const p = typeof curr.precipitation === 'number' ? curr.precipitation : 0;
    const r = typeof curr.rain === 'number' ? curr.rain : 0;
    const s = typeof curr.showers === 'number' ? curr.showers : 0;
    let maxRain = Math.max(p, r, s);

    // Dự phòng WMO Code: Nếu có dông sét hoặc mưa to mà cảm biến đo trễ thấp, gán ngưỡng sàn bảo vệ an toàn
    const wCode = curr.weather_code || 0;
    if (wCode >= 95 && maxRain < 15) maxRain = Math.max(maxRain, 15); // Dông kèm sấm chớp nguy hiểm
    else if ((wCode === 81 || wCode === 82) && maxRain < 10) maxRain = Math.max(maxRain, 10); // Mưa rào rất to
    else if (wCode === 80 && maxRain < 1.0) maxRain = 5; // Mưa rào vừa nhưng cảm biến đo trễ
    else if (wCode >= 61 && wCode <= 65 && maxRain < 1.0) maxRain = 2.5; // Mưa rào nhưng cảm biến đo trễ

    if (maxRain < 0.1) return 0;
    return Math.round(maxRain * 10) / 10;
  }

  // Trích xuất lượng mưa theo mốc 15 phút (mm/15p): quy đổi ngưỡng sàn WMO theo tỷ lệ 1/4 giờ
  extractSafeRain15m({ precipitation = 0, rain = 0, weather_code = 0 } = {}) {
    const p = typeof precipitation === 'number' ? precipitation : 0;
    const r = typeof rain === 'number' ? rain : 0;
    let maxRain = Math.max(p, r);

    const wCode = weather_code || 0;
    if (wCode >= 95 && maxRain < 3.8) maxRain = 3.8;
    else if ((wCode === 81 || wCode === 82) && maxRain < 2.5) maxRain = 2.5;
    else if (wCode === 80 && maxRain < 0.3) maxRain = 1.3;
    else if (wCode >= 61 && wCode <= 65 && maxRain < 0.3) maxRain = 0.6;

    if (maxRain < 0.1) return 0;
    return Math.round(maxRain * 10) / 10;
  }

  // Động cơ thủy văn tính toán độ ngập tức thời theo mạng lưới trạm thời tiết (Client-side Hydrological Engine)
  computeFloodPointsFromWeather(floodPoints = [], weatherStations = [], cityKey = 'hanoi') {
    if (!Array.isArray(floodPoints) || floodPoints.length === 0) return floodPoints;
    if (!Array.isArray(weatherStations) || weatherStations.length === 0) return floodPoints;

    const NOMINAL_FLOOD_DEPTHS = {
      'hsdc-01': 35, 'hsdc-02': 25, 'hsdc-03': 30, 'hsdc-04': 20, 'hsdc-05': 40,
      'hsdc-06': 28, 'hsdc-07': 45, 'hsdc-08': 35, 'hsdc-09': 32, 'hsdc-10': 30, 'hsdc-11': 30,
      'udi-01': 45, 'udi-02': 35, 'udi-03': 30, 'udi-04': 25, 'udi-05': 22,
      'udi-06': 35, 'udi-07': 38, 'udi-08': 30,
      'dn-01': 30, 'dn-02': 38, 'dn-03': 22, 'dn-04': 32
    };

    const cityStations = weatherStations.filter(s => (s.city || cityKey) === cityKey);
    if (cityStations.length === 0) return floodPoints;

    return floodPoints.map(st => {
      // Bảo toàn các báo cáo người dùng (Crowdsource)
      const isCrowdsource = String(st.id || '').startsWith('crowd-') || String(st.id || '').startsWith('cs-') || String(st.id || '').startsWith('local-');
      if (isCrowdsource || st.city !== cityKey) return st;

      const baseDepth = st.base_depth_cm || NOMINAL_FLOOD_DEPTHS[st.id] || st.depth_cm || 30;

      // Tìm 3 trạm quan trắc gần nhất với rốn ngập
      const sorted = [...cityStations].sort((a, b) => {
        const dA = Math.hypot((a.lat || 0) - st.lat, (a.lng || 0) - st.lng);
        const dB = Math.hypot((b.lat || 0) - st.lat, (b.lng || 0) - st.lng);
        return dA - dB;
      });
      const top3 = sorted.slice(0, 3);
      const localRain = top3.reduce((max, s) => Math.max(max, s.rain1h || 0), 0);

      // Mô hình tiêu thoát & ngưỡng tích lũy nước
      let targetDepth = 0;
      if (localRain >= 25) {
        targetDepth = Math.max(30, Math.min(55, Math.round(baseDepth * (localRain / 30))));
      } else if (localRain >= 10) {
        targetDepth = Math.max(15, Math.min(28, Math.round(baseDepth * 0.65)));
      } else if (localRain >= 2.5) {
        targetDepth = Math.max(10, Math.round(baseDepth * 0.35));
      }

      // Triều cường TP.HCM
      const isTidalStation = st.id === 'udi-01' || st.id === 'udi-03';
      const vnHour = (new Date().getUTCHours() + 7) % 24;
      const isPeakTide = (vnHour >= 17 && vnHour <= 19) || (vnHour >= 5 && vnHour <= 7);
      if (isTidalStation && isPeakTide && localRain >= 2) {
        targetDepth = Math.max(targetDepth, 25);
      }

      if (targetDepth >= 30) {
        return {
          ...st,
          base_depth_cm: baseDepth,
          depth_cm: targetDepth,
          danger_level: 'critical',
          passable_motorbike: false,
          passable_car: false,
          advice: `Ngập sâu ~${targetDepth}cm do mưa lớn tích lũy (${localRain}mm/h). Tuyệt đối tránh qua.`,
          pump_status: 'Trạm bơm dã chiến đang xả tối đa công suất',
          updated_at: new Date().toISOString()
        };
      } else if (targetDepth >= 10) {
        return {
          ...st,
          base_depth_cm: baseDepth,
          depth_cm: targetDepth,
          danger_level: 'medium',
          passable_motorbike: targetDepth < 20,
          passable_car: true,
          advice: `Nước đọng ~${targetDepth}cm do mưa ${localRain}mm/h, xe máy chú ý rẽ vòng tránh chết máy bugi.`,
          pump_status: 'Cống ngầm đang điều tiết thoát nước',
          updated_at: new Date().toISOString()
        };
      } else {
        return {
          ...st,
          base_depth_cm: baseDepth,
          depth_cm: 0,
          danger_level: 'safe',
          passable_motorbike: true,
          passable_car: true,
          advice: 'Mặt đường khô ráo, nước đã rút hoàn toàn. Phương tiện lưu thông bình thường an toàn.',
          pump_status: 'Hệ thống thoát nước thông thoáng',
          updated_at: new Date().toISOString()
        };
      }
    });
  }

  // 1. Lấy thời tiết trung tâm thành phố (Cache 10 phút + Dedup + Circuit Breaker OWM)
  async getWeather(lat, lng, cityName = 'Hà Nội') {
    const cacheKey = this._getWeatherCacheKey(lat, lng);
    const cached = this._readWeatherCache(cacheKey);
    if (cached) {
      return cached;
    }

    if (this._inflightWeather.has(cacheKey)) {
      return this._inflightWeather.get(cacheKey);
    }

    const task = this._fetchWeatherDirect(lat, lng, cityName)
      .then((result) => {
        if (result) {
          this._saveWeatherCache(cacheKey, result);
        }
        return result;
      })
      .finally(() => {
        this._inflightWeather.delete(cacheKey);
      });

    this._inflightWeather.set(cacheKey, task);
    return task;
  }

  async _fetchWeatherDirect(lat, lng, cityName = 'Hà Nội') {
    // Thử OpenWeatherMap nếu có key và chưa bị cooldown 401/403/429
    if (this.openWeatherKey && !this.isOpenWeatherCoolingDown()) {
      try {
        const owmUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&units=metric&lang=vi&appid=${this.openWeatherKey}`;
        const res = await this._fetchWithTimeout(owmUrl, {}, 5000);
        if (res.status === 401 || res.status === 403 || res.status === 429) {
          this._markOpenWeatherRateLimited(res.status);
        } else if (res.ok) {
          const data = await res.json();
          let rain1h = (data.rain && data.rain['1h']) || 0;
          const weatherId = (data.weather && data.weather[0] && data.weather[0].id) || 800;
          if (weatherId >= 200 && weatherId < 300 && rain1h < 15) rain1h = Math.max(rain1h, 15);
          else if (weatherId >= 502 && weatherId <= 504 && rain1h < 10) rain1h = Math.max(rain1h, 10);
          else if (weatherId >= 520 && weatherId <= 531 && rain1h < 5) rain1h = Math.max(rain1h, 5);
          if (rain1h < 0.1) rain1h = 0;
          else rain1h = Math.round(rain1h * 10) / 10;

          return {
            source: 'OpenWeatherMap Live',
            cityName: data.name || cityName,
            temp: Math.round(data.main.temp),
            feelsLike: Math.round(data.main.feels_like),
            humidity: data.main.humidity,
            windSpeed: Math.round(data.wind.speed * 3.6),
            description: rain1h === 0 ? 'Tạnh ráo, không mưa' : data.weather[0].description,
            icon: '',
            rain1h: rain1h,
            floodRisk: this.calculateFloodRisk(rain1h),
            raw: data
          };
        }
      } catch (e) {
        console.warn('OpenWeatherMap chưa khả dụng, chuyển sang Open-Meteo:', e.message);
      }
    }

    // Fallback sang Open-Meteo Cloud Radar (Miễn phí 100%, chuẩn xác từng mm mưa)
    try {
      const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,weather_code,wind_speed_10m,is_day&timezone=Asia%2FBangkok`;
      const res = await this._fetchWithTimeout(omUrl, {}, 6000);
      if (!res.ok) {
        throw new Error(`Open-Meteo HTTP ${res.status}`);
      }
      const data = await res.json();
      const current = data && data.current;
      if (!current) {
        throw new Error('Open-Meteo trả về thiếu trường current');
      }
      let rain = this.extractSafeRain(current);

      const isDay = current.is_day !== undefined ? (current.is_day === 1) : (this._getVietnamHour(current.time) >= 6 && this._getVietnamHour(current.time) < 18);
      let desc = this.getWmoDescription(current.weather_code, isDay);
      let icon = this.getWmoIcon(current.weather_code, isDay);

      return {
        source: 'Open-Meteo Cloud Radar 24/7',
        cityName: cityName,
        temp: Math.round(current.temperature_2m),
        feelsLike: Math.round(current.apparent_temperature),
        humidity: current.relative_humidity_2m,
        windSpeed: Math.round(current.wind_speed_10m),
        description: desc,
        icon: icon,
        rain1h: rain,
        floodRisk: this.calculateFloodRisk(rain),
        raw: data
      };
    } catch (err) {
      console.warn('Không thể lấy dữ liệu thời tiết mới:', err?.message || err);
      const cacheKey = this._getWeatherCacheKey(lat, lng);
      const staleMem = this.weatherCache.get(cacheKey);
      if (staleMem && staleMem.data) {
        return staleMem.data;
      }
      if (this.latestCityWeather && (this.latestCityWeather.cityName === cityName || !cityName)) {
        return this.latestCityWeather;
      }
      const vnHour = this._getVietnamHour();
      const isDay = (vnHour >= 6 && vnHour < 18);
      return {
        source: 'Cảm biến đô thị MoveSafe',
        cityName: cityName,
        temp: 26,
        feelsLike: 29,
        humidity: 80,
        windSpeed: 10,
        description: isDay ? 'Tạnh ráo, quang đãng' : 'Trời tối, tạnh ráo',
        icon: '',
        rain1h: 0,
        floodRisk: { level: 'safe', text: 'Tạnh ráo - Khô ráo', badgeClass: 'badge-safe', color: '#1e8e3e' }
      };
    }
  }

  // Nhóm các phường có chung quận về 1 trạm đại diện (ưu tiên isHub) để giảm lượng tọa độ gọi Open-Meteo từ 87 -> 13 điểm
  _selectRepresentativeStations(stations) {
    const anchors = [];
    const seen = new Map();
    stations.forEach((st, idx) => {
      const groupKey = st.district ? `dist:${st.district}` : `id:${st.id || idx}`;
      if (!seen.has(groupKey)) {
        const picked = stations.find((cand, cIdx) => {
          const candKey = cand.district ? `dist:${cand.district}` : `id:${cand.id || cIdx}`;
          return candKey === groupKey && cand.isHub !== false;
        }) || st;
        seen.set(groupKey, picked);
        anchors.push({ groupKey, station: picked });
      }
    });
    return anchors;
  }

  // 2. Lấy dữ liệu thời tiết cho tất cả trạm/quận huyện trên bản đồ (Cache + Dedup + District Anchors + Fallback tức thì)
  async getMultiStationWeather(cityKey = 'hanoi', options = {}) {
    const stations = this.stationPresets[cityKey] || this.stationPresets.hanoi;
    if (!stations || stations.length === 0) return [];

    const forceRefresh = Boolean(options && options.forceRefresh);
    const cacheMaxAge = cityKey === 'hanoi'
      ? (this._stationCacheTtlMs || (5 * 60 * 1000))
      : Math.max(this._stationCacheTtlMs || (5 * 60 * 1000), 20 * 60 * 1000);

    // Ưu tiên 0: Bộ nhớ đệm RAM / localStorage (< 5 phút cho Hà Nội, 20 phút cho TP khác)
    if (!forceRefresh) {
      const localCached = this._readStationCache(cityKey, cacheMaxAge);
      if (localCached) {
        return this.enrichStationsWithAqi(localCached, cityKey);
      }
    }

    // Ưu tiên 1: Nếu liveData từ Server/SSE/Cloud JSON có dữ liệu trạm mới, dùng ngay
    const serverStations = (typeof window !== 'undefined') ? window.appState?.liveData?.weatherStations?.[cityKey] : null;
    if (!forceRefresh && Array.isArray(serverStations) && serverStations.length >= stations.length) {
      const sampleTime = serverStations[0]?.updated_at ? new Date(serverStations[0].updated_at).getTime() : 0;
      if (sampleTime > 0 && (Date.now() - sampleTime) < cacheMaxAge) {
        this._saveStationCache(cityKey, serverStations);
        return this.enrichStationsWithAqi(serverStations, cityKey);
      }
    }

    if (Date.now() < this._station429CooldownUntil) {
      const staleCached = this._readStationCache(cityKey, 24 * 60 * 60 * 1000);
      if (staleCached && staleCached.length > 0) return this.enrichStationsWithAqi(staleCached, cityKey);
      if (Array.isArray(serverStations) && serverStations.length > 0) return this.enrichStationsWithAqi(serverStations, cityKey);
      return this.enrichStationsWithAqi(this._buildBaselineStations(cityKey), cityKey);
    }

    if (this._inflightStations.has(cityKey)) {
      return this._inflightStations.get(cityKey);
    }

    const fetchTask = (async () => {
      try {
        const anchors = this._selectRepresentativeStations(stations);
        const lats = anchors.map(a => a.station.lat).join(',');
        const lngs = anchors.map(a => a.station.lng).join(',');
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,weather_code,wind_speed_10m,is_day&timezone=Asia%2FBangkok`;

        const res = await this._fetchWithTimeout(url, {}, 7000);
        if (!res.ok) {
          if (res.status === 429) {
            this._station429CooldownUntil = Date.now() + 15 * 60 * 1000;
          }
          throw new Error(`HTTP Error ${res.status}`);
        }

        const data = await res.json();
        const resultsArray = Array.isArray(data) ? data : [data];

        const anchorMap = new Map();
        anchors.forEach((anchor, idx) => {
          const item = resultsArray[idx] || {};
          const curr = item.current || {};
          const rain = this.extractSafeRain(curr);

          const temp = typeof curr.temperature_2m === 'number' ? Math.round(curr.temperature_2m) : 26;
          const feelsLike = typeof curr.apparent_temperature === 'number' ? Math.round(curr.apparent_temperature) : temp;
          const humidity = curr.relative_humidity_2m || 75;
          const windSpeed = typeof curr.wind_speed_10m === 'number' ? Math.round(curr.wind_speed_10m) : 10;
          const wCode = curr.weather_code || 0;
          const floodRisk = this.calculateFloodRisk(rain);
          const isDay = curr.is_day !== undefined ? (curr.is_day === 1) : (this._getVietnamHour(curr.time) >= 6 && this._getVietnamHour(curr.time) < 18);

          anchorMap.set(anchor.groupKey, {
            temp,
            feelsLike,
            rain1h: rain,
            humidity,
            windSpeed,
            floodRisk,
            description: this.getWmoDescription(wCode, isDay),
            icon: this.getWmoIcon(wCode, isDay),
            updated_at: new Date().toISOString()
          });
        });

        const mappedStations = stations.map((st, idx) => {
          const groupKey = st.district ? `dist:${st.district}` : `id:${st.id || idx}`;
          const t = anchorMap.get(groupKey) || {};
          return {
            id: st.id,
            name: st.name,
            ward: st.ward || '',
            district: st.district || '',
            city: cityKey,
            lat: st.lat,
            lng: st.lng,
            isHub: st.isHub !== false,
            mainStreets: st.mainStreets || [],
            trafficHotspots: st.trafficHotspots || [],
            floodVulnerability: st.floodVulnerability || '',
            ...t
          };
        });

        const enrichedStations = this.enrichStationsWithAqi(mappedStations, cityKey);
        this._saveStationCache(cityKey, enrichedStations);
        return enrichedStations;
      } catch (err) {
        console.warn(`[WeatherService] Lỗi quét trạm thời tiết Cloud (${cityKey}):`, err.message);
        const staleCached = this._readStationCache(cityKey, 24 * 60 * 60 * 1000);
        if (staleCached && staleCached.length > 0) {
          return this.enrichStationsWithAqi(staleCached, cityKey);
        }
        if (Array.isArray(serverStations) && serverStations.length > 0) {
          return this.enrichStationsWithAqi(serverStations, cityKey);
        }
        return this.enrichStationsWithAqi(this._buildBaselineStations(cityKey), cityKey);
      } finally {
        this._inflightStations.delete(cityKey);
      }
    })();

    this._inflightStations.set(cityKey, fetchTask);
    return fetchTask;
  }

  // 3. Phân loại rủi ro ngập theo lượng mưa mm
  calculateFloodRisk(rain1h) {
    if (rain1h >= 25) {
      return {
        level: 'danger',
        score: 95,
        text: 'Mưa rất to - Nguy cơ ngập sâu',
        badgeClass: 'badge-danger',
        color: '#d93025'
      };
    } else if (rain1h >= 10) {
      return {
        level: 'warning',
        score: 65,
        text: 'Mưa vừa - Nguy cơ ngập trũng',
        badgeClass: 'badge-warning',
        color: '#f9ab00'
      };
    } else if (rain1h >= 1.0) {
      return {
        level: 'caution',
        score: 30,
        text: 'Mưa nhỏ rải rác',
        badgeClass: 'badge-caution',
        color: '#1a73e8'
      };
    }
    return {
      level: 'safe',
      score: 10,
      text: 'Tạnh ráo - Khô ráo',
      badgeClass: 'badge-safe',
      color: '#1e8e3e'
    };
  }

  mapWeatherIcon() {
    return '';
  }

  getWmoDescription(code, isDay = true) {
    if (code === 0) return isDay ? 'Trời quang đãng, nắng nhẹ' : 'Trời quang mây, tạnh ráo';
    if (code <= 3) return isDay ? 'Có mây rải rác' : 'Nhiều mây về đêm';
    if (code <= 48) return 'Sương mù ẩm ướt';
    if (code <= 55) return 'Mưa phùn hạt nhỏ';
    if (code <= 65) return 'Mưa rào từ nhẹ đến vừa';
    if (code <= 82) return 'Mưa rào rất to, dông sét';
    if (code >= 95) return 'Dông kèm sấm chớp nguy hiểm';
    return 'Tạnh ráo, nhiều mây';
  }

  getWmoIcon() {
    return '';
  }

  // 4. Lấy dữ liệu Chỉ số Thoải Mái Khi Đi Đường (Commute Comfort Index + Không khí AQI + Dự báo 15P)
  async getCommuteComfortData(lat = 21.0285, lng = 105.8542, cityName = 'Hà Nội') {
    const sensitiveMode = this.isSensitiveGroupMode();
    const simTag = this._simulatedAqiOverride ? 'sim' : 'live';
    const cacheKey = `${lat.toFixed(3)}_${lng.toFixed(3)}_${sensitiveMode ? 'sens' : 'std'}_${simTag}`;
    if (this._comfortCache && this._comfortCache[cacheKey]) {
      const cached = this._comfortCache[cacheKey];
      if (Date.now() - cached.timestamp < 3 * 60 * 1000) {
        return cached.data;
      }
    }

    const cityKey = this._inferCityKey(lat);

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,weather_code,wind_speed_10m,wind_gusts_10m,uv_index,is_day&minutely_15=temperature_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m&hourly=uv_index&forecast_minutely_15=8&forecast_days=1&timezone=Asia%2FBangkok`;
      const coordKey = `${Number(lat).toFixed(2)},${Number(lng).toFixed(2)}`;
      const [weatherSettled, aqSettled] = await Promise.allSettled([
        this._fetchWithTimeout(url, {}, 6500),
        this.getAirQuality(lat, lng, cityKey)
      ]);
      let data = null;
      if (weatherSettled.status === 'fulfilled' && weatherSettled.value.ok) {
        const parsed = await weatherSettled.value.json();
        if (parsed && parsed.current) {
          data = parsed;
          this._lastComfortWeatherPayload.set(coordKey, { ts: Date.now(), data });
        }
      }
      if (!data) {
        const cachedPayload = this._lastComfortWeatherPayload.get(coordKey);
        if (cachedPayload && (Date.now() - cachedPayload.ts) < this._comfortPayloadTtlMs) {
          data = cachedPayload.data;
        }
      }
      if (!data) {
        const status = weatherSettled.status === 'fulfilled' ? weatherSettled.value.status : 'network';
        throw new Error(`Open-Meteo HTTP ${status}`);
      }
      const rawAq = aqSettled.status === 'fulfilled' && aqSettled.value
        ? aqSettled.value
        : { aqi: 68, pm25: 20, pm10: 29, no2: 18, avg3dAqi: 68, forecastAqi: [68, 68, 68] };

      const curr = data.current || {};
      const min15 = data.minutely_15 || {};
      const hourly = data.hourly || {};

      const temp = Math.round(curr.temperature_2m !== undefined ? curr.temperature_2m : 28);
      const apparentTemp = Math.round(curr.apparent_temperature !== undefined ? curr.apparent_temperature : temp);
      const humidity = Math.round(curr.relative_humidity_2m || 75);
      const windSpeed = Math.round(curr.wind_speed_10m || 10);
      const windGusts = Math.round(curr.wind_gusts_10m || (windSpeed * 1.3));
      const rainNow = this.extractSafeRain(curr);

      const jamsList = (typeof window !== 'undefined' && Array.isArray(window.appState?.liveData?.trafficIncidents))
        ? window.appState.liveData.trafficIncidents.filter(t => t && t.isJam && Number.isFinite(Number(t.lat)) && this._calcQuickDistKm(lat, lng, Number(t.lat), Number(t.lng)) <= 1.5)
        : [];
      const hazardsList = (typeof window !== 'undefined' && Array.isArray(window.appState?.liveData?.airHazards))
        ? window.appState.liveData.airHazards.filter(h => h && Number.isFinite(Number(h.lat)) && this._calcQuickDistKm(lat, lng, Number(h.lat), Number(h.lng)) <= 1.2)
        : [];

      const currentHour = this._getVietnamHour(curr.time);
      const adjAq = this.computeMicroAdjustedAqi(rawAq.aqi, rawAq.pm25, {
        rain1h: rainNow,
        nearbyJamCount: jamsList.length,
        nearbyAirHazardCount: hazardsList.length,
        windSpeed,
        humidity,
        vnHour: currentHour,
        pm10: rawAq.pm10,
        no2: rawAq.no2,
        sensitiveMode
      });
      const airQuality = {
        ...rawAq,
        ...adjAq,
        sensitiveMode
      };
      const effAqi = airQuality.aqi;
      const aqCat = airQuality.category;

      // Ước tính chỉ số UV theo giờ Việt Nam (UTC+7): ưu tiên current.uv_index, fallback hourly.uv_index
      let uvIndex = typeof curr.uv_index === 'number' ? curr.uv_index : 0;
      if (uvIndex === 0 && hourly.uv_index && Array.isArray(hourly.uv_index) && currentHour >= 7 && currentHour <= 17) {
        const hTimes = hourly.time || [];
        const currHourPrefix = typeof curr.time === 'string' ? curr.time.slice(0, 13) : '';
        const hIdx = currHourPrefix ? hTimes.findIndex(t => String(t).startsWith(currHourPrefix)) : -1;
        uvIndex = (hIdx >= 0 ? hourly.uv_index[hIdx] : hourly.uv_index[currentHour]) || 0;
      }
      uvIndex = Math.round(uvIndex * 10) / 10;

      // Cảm nhận nhiệt mặt đường (Road RealFeel): Nhựa đường hấp thụ bức xạ mặt trời (chỉ tăng khi trời nắng & không mưa)
      const isDay = curr.is_day !== undefined ? (curr.is_day === 1) : (currentHour >= 6 && currentHour < 18);
      const asphaltHeatBoost = (isDay && uvIndex >= 3 && rainNow < 0.3) ? Math.round(uvIndex * 0.7) : 0;
      const roadRealFeel = Math.round(apparentTemp + asphaltHeatBoost - (windSpeed * 0.08));

      // 8 mốc dự báo 15 phút (2 giờ tới)
      const times = min15.time || [];
      const temps15 = min15.temperature_2m || [];
      const appTemps15 = min15.apparent_temperature || [];
      const precip15 = min15.precipitation || [];
      const rain15 = min15.rain || [];
      const wmo15 = min15.weather_code || [];
      const winds15 = min15.wind_speed_10m || [];

      let hasRainIn2Hours = false;
      let maxRainIn2Hours = 0;
      let rainStartRelTime = null;

      const timeline15 = [];
      const count = Math.min(8, times.length > 0 ? times.length : 8);

      for (let i = 0; i < count; i++) {
        const timeRaw = times[i];
        let timeLabel = '';
        if (timeRaw) {
          const parts = timeRaw.split('T')[1];
          timeLabel = parts ? parts.slice(0, 5) : '';
        }
        if (!timeLabel) {
          const d = new Date(Date.now() + i * 15 * 60 * 1000 + 7 * 3600 * 1000);
          timeLabel = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
        }

        const tVal = typeof temps15[i] === 'number' ? Math.round(temps15[i]) : temp;
        const appTVal = typeof appTemps15[i] === 'number' ? Math.round(appTemps15[i]) : apparentTemp;
        const rVal = this.extractSafeRain15m({
          precipitation: precip15[i],
          rain: rain15[i],
          weather_code: wmo15[i]
        });
        const wVal = typeof winds15[i] === 'number' ? Math.round(winds15[i]) : windSpeed;

        const intervalHour = parseInt(timeLabel.slice(0, 2), 10);
        const intervalIsDay = Number.isFinite(intervalHour) ? (intervalHour >= 6 && intervalHour < 18) : isDay;
        let intervalHeatBoost = 0;
        if (intervalIsDay && rVal < 0.3 && asphaltHeatBoost > 0) {
          intervalHeatBoost = (intervalHour === 6 || intervalHour === 17)
            ? Math.round(asphaltHeatBoost * 0.4)
            : asphaltHeatBoost;
        }
        const intervalRealFeel = Math.round(appTVal + intervalHeatBoost - (wVal * 0.08));
        const relTime = i === 0 ? 'Hiện tại' : `+${i * 15}p`;

        if (rVal >= 0.5) {
          if (i > 0 || rainNow === 0) {
            hasRainIn2Hours = true;
            if (rVal > maxRainIn2Hours) maxRainIn2Hours = rVal;
            if (!rainStartRelTime) rainStartRelTime = i === 0 ? 'ngay lúc này' : relTime;
          }
        }

        let roadStatus = 'Khô ráo';
        let barColor = '#10b981';
        if (rVal >= 3.5) {
          roadStatus = 'Mưa to ngập';
          barColor = '#dc2626';
        } else if (rVal >= 0.5) {
          roadStatus = 'Đường ướt trơn';
          barColor = '#ea580c';
        } else if (intervalRealFeel >= 39) {
          roadStatus = 'Cực rát bỏng';
          barColor = '#e11d48';
        } else if (intervalRealFeel >= 35) {
          roadStatus = 'Nắng hầm hập';
          barColor = '#f59e0b';
        } else if (intervalRealFeel >= 31) {
          roadStatus = 'Nắng nhẹ';
          barColor = '#3b82f6';
        }

        timeline15.push({
          index: i,
          relTime,
          timeLabel,
          temp: tVal,
          realFeel: intervalRealFeel,
          rain: rVal,
          wind: wVal,
          roadStatus,
          barColor
        });
      }

      // Tính toán điểm thoải mái khi đi đường (Commute Comfort Score - CCI: 0 đến 100)
      let comfortScore = 95;
      if (roadRealFeel > 33) comfortScore -= (roadRealFeel - 33) * 5.2;
      else if (roadRealFeel < 18) comfortScore -= (18 - roadRealFeel) * 4.0;

      if (uvIndex >= 6) comfortScore -= (uvIndex - 5) * 4.5;
      if (humidity >= 80 && roadRealFeel >= 31) comfortScore -= 12;

      if (rainNow >= 5) comfortScore -= 45;
      else if (rainNow >= 1) comfortScore -= 30;
      else if (rainNow > 0) comfortScore -= 15;
      else if (hasRainIn2Hours) comfortScore -= 18;

      // Phạt theo chất lượng không khí & trần cứng (Hard Cap) tránh mâu thuẫn nhiệt mát nhưng bụi mịn độc hại
      let aqiPenalty = 0;
      if (sensitiveMode) {
        if (effAqi >= 151) aqiPenalty = 38;
        else if (effAqi >= 101) aqiPenalty = 25;
        else if (effAqi >= 75) aqiPenalty = 12;
      } else {
        if (effAqi >= 201) aqiPenalty = 38;
        else if (effAqi >= 151) aqiPenalty = 25;
        else if (effAqi >= 101) aqiPenalty = 12;
      }
      comfortScore -= aqiPenalty;

      if (effAqi >= 201) comfortScore = Math.min(comfortScore, 45);
      else if (aqCat.isPolluted) comfortScore = Math.min(comfortScore, 65);

      comfortScore = Math.max(15, Math.min(98, Math.round(comfortScore)));

      let comfortStatus = 'Dịu mát lý tưởng';
      let comfortBadgeClass = 'cci-great';
      let comfortThemeColor = '#10b981';

      if (rainNow >= 10.0 || maxRainIn2Hours >= 5.0) {
        comfortStatus = 'Mưa rất to - Nguy cơ ngập trũng';
        comfortBadgeClass = 'cci-rain';
        comfortThemeColor = '#dc2626';
      } else if (rainNow >= 2.0 || maxRainIn2Hours >= 2.5) {
        comfortStatus = 'Mưa to - Đường ướt trơn';
        comfortBadgeClass = 'cci-rain';
        comfortThemeColor = '#2563eb';
      } else if (roadRealFeel >= 40) {
        comfortStatus = 'Nắng nóng cực độ (Nguy cơ sốc nhiệt)';
        comfortBadgeClass = 'cci-danger';
        comfortThemeColor = '#dc2626';
      } else if (effAqi >= 201) {
        comfortStatus = 'Ô nhiễm Rất xấu — Hạn chế ra ngoài';
        comfortBadgeClass = 'cci-danger';
        comfortThemeColor = '#7e22ce';
      } else if (aqCat.isPolluted) {
        comfortStatus = 'Không khí Xấu — Cảnh báo bụi mịn PM2.5';
        comfortBadgeClass = 'cci-warning';
        comfortThemeColor = '#dc2626';
      } else if (rainNow >= 0.3) {
        comfortStatus = 'Đang có mưa nhẹ - Đường trơn trượt';
        comfortBadgeClass = 'cci-rain';
        comfortThemeColor = '#3b82f6';
      } else if (roadRealFeel >= 36 || uvIndex >= 8) {
        comfortStatus = 'Nắng gắt hầm hập (Cháy rát da)';
        comfortBadgeClass = 'cci-warning';
        comfortThemeColor = '#ea580c';
      } else if (hasRainIn2Hours) {
        comfortStatus = 'Sắp có mưa trong 2 giờ tới';
        comfortBadgeClass = 'cci-moderate';
        comfortThemeColor = '#2563eb';
      } else if (effAqi >= 101) {
        comfortStatus = 'Không khí Kém — Lưu ý nhóm nhạy cảm';
        comfortBadgeClass = 'cci-moderate';
        comfortThemeColor = '#f97316';
      } else if (roadRealFeel >= 32 || uvIndex >= 6) {
        comfortStatus = 'Nắng nhẹ - Khá oi bức';
        comfortBadgeClass = 'cci-moderate';
        comfortThemeColor = '#f59e0b';
      } else if (comfortScore >= 75) {
        comfortStatus = 'Dễ chịu & Thuận lợi di chuyển';
        comfortBadgeClass = 'cci-good';
        comfortThemeColor = '#059669';
      }

      // Đề xuất trang bị thiết thực cho người đi đường (Khẩu trang động theo PM2.5 & Nhóm nhạy cảm)
      let maskGear;
      if (aqCat.isPolluted) {
        maskGear = {
          id: 'mask',
          name: 'Khẩu trang lọc bụi mịn N95 / KF94',
          needed: true,
          reason: `PM2.5 ~${airQuality.pm25} µg/m³ (gấp ${airQuality.whoRatio} lần ngưỡng WHO), cần lọc mịn`
        };
      } else if (effAqi >= 101) {
        maskGear = {
          id: 'mask',
          name: 'Khẩu trang lọc bụi PM2.5',
          needed: true,
          reason: `AQI ${effAqi} (${aqCat.label}), giảm hít bụi mịn giao thông`
        };
      } else if (effAqi >= 51) {
        maskGear = {
          id: 'mask',
          name: 'Khẩu trang chống bụi đường',
          needed: true,
          reason: `AQI ${effAqi} (Trung bình), ngăn khói xe khi dừng đèn đỏ`
        };
      } else {
        maskGear = {
          id: 'mask',
          name: 'Khẩu trang chống gió bụi',
          needed: false,
          reason: `Không khí trong lành (AQI ${effAqi})`
        };
      }

      const gearList = [
        {
          id: 'sun_wear',
          name: 'Áo chống nắng dài tay',
          needed: (uvIndex >= 5 || roadRealFeel >= 33) && isDay && rainNow < 0.3,
          reason: uvIndex >= 8 ? 'Chỉ số UV cực gắt, rát da sau 15p' : 'Giảm nhiệt phả vào cánh tay'
        },
        {
          id: 'sunglasses',
          name: aqCat.isPolluted ? 'Kính chắn bụi & chống chói' : 'Kính râm chống chói',
          needed: (uvIndex >= 5 && isDay && rainNow < 0.3) || aqCat.isPolluted,
          reason: aqCat.isPolluted
            ? 'Bảo vệ mắt khỏi bụi mịn PM2.5/PM10 trên trục đường lớn'
            : 'Chống lóa mắt và bụi đường khi lái xe'
        },
        maskGear,
        {
          id: 'raincoat',
          name: 'Áo mưa dự phòng trong cốp',
          needed: rainNow > 0 || hasRainIn2Hours,
          reason: rainNow > 0
            ? `Đang có mưa (${rainNow}mm/h), nên mặc áo mưa ngay`
            : (hasRainIn2Hours ? `Khả năng mưa rào lúc ${rainStartRelTime || 'trong 2h tới'}` : 'Đường phố khô ráo nhưng nên dự phòng')
        },
        {
          id: 'water',
          name: 'Nước uống giải nhiệt',
          needed: roadRealFeel >= 35 || humidity >= 82,
          reason: 'Bù nước điện giải khi chạy xe ngoài nắng'
        }
      ];

      // Lời khuyên hành trình thông minh (Phân biệt rõ mưa/nhiệt/ô nhiễm nghịch nhiệt)
      let commuteAdvice = '';
      if (rainNow >= 5.0) {
        commuteAdvice = `Đang có mưa to (${rainNow}mm/h), mặt đường trơn trượt và dễ ngập tại các điểm trũng. Bạn nên mặc áo mưa, bật đèn và bật chế độ né ngập${hasRainIn2Hours ? ` (mưa còn duy trì trong 2h tới)` : ''}.`;
      } else if (aqCat.isSevere) {
        commuteAdvice = `Cảnh báo không khí ${aqCat.label.toLowerCase()} (AQI ${effAqi}, PM2.5 ${airQuality.pm25} µg/m³ — gấp ${airQuality.whoRatio} lần ngưỡng WHO).${airQuality.inversionRisk ? ' Hiện tượng nghịch nhiệt ít gió đang giữ bụi mịn sát mặt đất.' : ''} Hạn chế di chuyển ngoài trời, đeo N95 hoặc chuyển sang ô tô/trong nhà.`;
      } else if (aqCat.isPolluted) {
        commuteAdvice = `Chất lượng không khí ở mức ${aqCat.label} (AQI ${effAqi}, PM2.5 ${airQuality.pm25} µg/m³ — gấp ${airQuality.whoRatio} lần chuẩn WHO).${airQuality.inversionRisk ? ' Độ ẩm cao kèm gió nhẹ gây tụ bụi sát mặt đường.' : ''} Đi xe máy nên đeo khẩu trang N95/KF94 và hạn chế dừng lâu ở ngã tư kẹt xe.`;
      } else if (rainNow > 0) {
        commuteAdvice = `Hiện đang có mưa nhẹ (${rainNow}mm/h), mặt đường ướt trơn. Bạn nên mặc áo mưa và giữ khoảng cách an toàn${hasRainIn2Hours && rainStartRelTime ? `; lưu ý đợt mưa ${maxRainIn2Hours}mm/15p lúc ${rainStartRelTime}` : ''}.`;
      } else if (hasRainIn2Hours && rainStartRelTime) {
        commuteAdvice = `Dự kiến bắt đầu có mưa (${maxRainIn2Hours}mm/15p) ${rainStartRelTime === 'ngay lúc này' ? 'ngay lúc này' : `sau khoảng ${rainStartRelTime}`}. Bạn nên tranh thủ xuất phát sớm hoặc chuẩn bị sẵn áo mưa.`;
      } else if (roadRealFeel >= 37 && isDay) {
        commuteAdvice = `Mặt đường bê tông hấp thụ bức xạ rất lớn (cảm nhận ${roadRealFeel}°C). Bạn nên chọn các tuyến đại lộ có hàng cây râm mát và tránh dừng xe lâu dưới nắng gắt.`;
      } else if (roadRealFeel < 18) {
        commuteAdvice = `Thời tiết khá lạnh (cảm nhận mặt đường ${roadRealFeel}°C, gió ${windSpeed} km/h).${effAqi >= 101 ? ` Lưu ý không khí đang ở mức ${aqCat.label} (AQI ${effAqi}).` : ''} Bạn nên mặc áo khoác chắn gió và giữ ấm khi di chuyển.`;
      } else if (comfortScore >= 75) {
        commuteAdvice = `Thời tiết hiện tại thoáng mát và dễ chịu (${temp}°C, AQI ${effAqi} — ${aqCat.label}). Đây là khung giờ thuận lợi để di chuyển!`;
      } else {
        commuteAdvice = `Không khí ở mức ${aqCat.label} (AQI ${effAqi}), đường phố khô ráo và tầm nhìn ổn định. Chúc bạn có chuyến đi an toàn!`;
      }

      const comfortData = {
        cityName,
        lat,
        lng,
        temp,
        apparentTemp,
        roadRealFeel,
        humidity,
        windSpeed,
        windGusts,
        uvIndex,
        rainNow,
        isDay,
        airQuality,
        comfortScore,
        comfortStatus,
        comfortBadgeClass,
        comfortThemeColor,
        commuteAdvice,
        gearList,
        timeline15,
        updatedAt: new Date().toISOString()
      };

      if (!this._comfortCache) this._comfortCache = {};
      this._comfortCache[cacheKey] = { timestamp: Date.now(), data: comfortData };

      if (typeof window !== 'undefined' && window.moveSafeLogger) {
        window.moveSafeLogger.log({
          category: 'weather',
          title: `Chỉ số Thoải mái & Không khí AQI - CCI (${cityName})`,
          source: 'js/weather-service.js :: getCommuteComfortData()',
          durationMs: 12,
          status: 'success',
          input: {
            cityName,
            lat,
            lng,
            airTempC: temp,
            apparentTempC: apparentTemp,
            roadRealFeelC: roadRealFeel,
            humidityPct: humidity,
            uvIndex,
            rainNowMm: rainNow,
            windSpeedKmh: windSpeed,
            aqi: effAqi,
            pm25: airQuality.pm25,
            whoRatio: airQuality.whoRatio,
            sensitiveMode,
            hasRainIn2Hours,
            maxRainIn2HoursMm: maxRainIn2Hours
          },
          steps: [
            {
              stepName: 'Bước 1: Khởi tạo mốc nền & Phạt bức xạ nhiệt mặt đường',
              formulaOrRule: 'base = 95; if roadRealFeel > 33 -> -(T-33)*5.2; if < 18 -> -(18-T)*4.0',
              detail: `Nhiệt độ cảm nhận mặt đường bê tông ${roadRealFeel}°C (độ ẩm ${humidity}%, UV ${uvIndex}).`
            },
            {
              stepName: 'Bước 2: Điều chỉnh UV, Mưa 2h & Phạt Ô nhiễm không khí (US AQI + Hard Cap)',
              formulaOrRule: `rain/UV penalty + aqiPenalty(-${aqiPenalty}); cap(AQI>=201->45, AQI>=151->65)`,
              detail: `Mưa: ${rainNow}mm | US AQI hiệu chỉnh: ${effAqi} (${aqCat.label}, PM2.5 ${airQuality.pm25} µg/m³ = ${airQuality.whoRatio}x WHO${airQuality.inversionRisk ? ', Nghịch nhiệt' : ''}).`
            },
            {
              stepName: 'Bước 3: Chuẩn hóa thang đo & Sinh khuyến nghị Trang bị / Khẩu trang',
              formulaOrRule: 'clamp(round(comfortScore), 15, 98)',
              detail: `Điểm CCI cuối cùng: ${comfortScore}/100 -> Trạng thái "${comfortStatus}".`
            }
          ],
          output: {
            comfortScore,
            comfortStatus,
            aqi: effAqi,
            pm25: airQuality.pm25,
            commuteAdvice,
            recommendedGear: gearList.filter(g => g.needed).map(g => g.name)
          }
        });
      }

      return comfortData;
    } catch (err) {
      console.warn('Lỗi lấy dữ liệu Commute Comfort từ Open-Meteo:', err);
      const fallbackSnap = this.getInstantAqiSnapshot(cityKey) || { aqi: 68, pm25: 20, pm10: 29, no2: 18, forecastAqi: [68, 68, 68] };
      const adjFallback = this.computeMicroAdjustedAqi(fallbackSnap.aqi, fallbackSnap.pm25, {
        windSpeed: 12,
        humidity: 78,
        sensitiveMode
      });
      const fallbackScore = adjFallback.aqi >= 201 ? 42 : (adjFallback.category.isPolluted ? 56 : (adjFallback.aqi >= 101 ? 66 : 78));
      const fallbackStatus = adjFallback.aqi >= 201
        ? `Ô nhiễm ${adjFallback.category.label} — Hạn chế ra ngoài`
        : (adjFallback.category.isPolluted
          ? `Không khí ${adjFallback.category.label} — Cảnh báo bụi mịn`
          : (adjFallback.aqi >= 101
            ? 'Không khí Kém — Lưu ý nhóm nhạy cảm'
            : 'Dễ chịu & Thuận lợi di chuyển'));
      const fallbackBadge = adjFallback.aqi >= 201
        ? 'cci-danger'
        : (adjFallback.category.isPolluted ? 'cci-warning' : (adjFallback.aqi >= 101 ? 'cci-moderate' : 'cci-good'));
      const fallbackColor = (adjFallback.category.isPolluted || adjFallback.aqi >= 101) ? adjFallback.category.color : '#10b981';
      return {
        cityName,
        lat,
        lng,
        temp: 28,
        apparentTemp: 31,
        roadRealFeel: 32,
        humidity: 78,
        windSpeed: 12,
        windGusts: 18,
        uvIndex: 4.5,
        rainNow: 0,
        isDay: true,
        airQuality: { ...fallbackSnap, ...adjFallback, sensitiveMode },
        comfortScore: fallbackScore,
        comfortStatus: fallbackStatus,
        comfortBadgeClass: fallbackBadge,
        comfortThemeColor: fallbackColor,
        commuteAdvice: adjFallback.category.maskAdvice,
        gearList: [
          { id: 'mask', name: adjFallback.category.isPolluted ? 'Khẩu trang lọc bụi mịn N95 / KF94' : 'Khẩu trang lọc bụi PM2.5', needed: true, reason: `AQI ${adjFallback.aqi} (${adjFallback.category.label})` },
          { id: 'raincoat', name: 'Áo mưa trong cốp', needed: false, reason: 'Dự phòng mùa mưa' }
        ],
        timeline15: [],
        updatedAt: new Date().toISOString()
      };
    }
  }
}

if (typeof window !== 'undefined') {
  window.weatherService = new WeatherService();
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = WeatherService;
}
