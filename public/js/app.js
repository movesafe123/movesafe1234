// Smart API Resolver: Định tuyến thông minh sang Backend Cloud Render khi chạy trên GitHub Pages
if (typeof window !== 'undefined' && typeof window.getApiUrl !== 'function') {
  window.MOVESAFE_API_URL = localStorage.getItem('movesafe_api_url') || 'https://movesafe1234.onrender.com';
  window.getApiUrl = function (endpoint) {
    if (!endpoint) return '';
    var cleanPath = endpoint.startsWith('/') ? endpoint : '/' + endpoint;
    var isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || !window.location.hostname.includes('github.io');
    if (isLocal) return cleanPath;
    var base = (window.MOVESAFE_API_URL || 'https://movesafe1234.onrender.com').replace(/\/+$/, '');
    return base + cleanPath;
  };
}

/**
 * App.js - Bộ điều khiển trung tâm trải nghiệm người dùng chuẩn Google Maps
 * MoveSafe VN: Bản đồ toàn màn hình, thanh tìm kiếm nổi, điều hướng né ngập & Vòng lặp cập nhật 24/24 trên Cloud
 */

// Kho dữ liệu các rốn ngập trọng điểm đô thị phục vụ Chế độ Giả lập ngẫu nhiên (Simulation Pool) & Chấm điểm Bất động sản
const SIMULATION_FLOOD_POOLS = {
  hanoi: [
    {
      name: 'Khu vực Triều Khúc - Tân Triều ("Vịnh Triều Khúc")',
      lat: 20.9820,
      lng: 105.8015,
      source: 'Rốn ngập trũng sâu Triều Khúc - Tân Triều',
      pump_status: 'Thoát nước qua mương Tân Triều bị quá tải'
    },
    {
      name: 'Đường Phùng Khoang - Chợ Phùng Khoang',
      lat: 20.9915,
      lng: 105.7915,
      source: 'Rốn ngập trũng thấp Nam Từ Liêm',
      pump_status: 'Cống tràn hồ Phùng Khoang'
    },
    {
      name: 'Phố Bùi Xương Trạch (Khương Đình - Định Công)',
      lat: 20.9912,
      lng: 105.8195,
      source: 'Vùng trũng thoát nước ven sông Tô Lịch',
      pump_status: 'Trạm bơm dã chiến đang xả'
    },
    {
      name: 'Khu vực Định Công (Phố Định Công - Cầu Định Công)',
      lat: 20.9835,
      lng: 105.8360,
      source: 'Rốn ngập trũng Hoàng Mai',
      pump_status: 'Nước sông Lừ dâng cao'
    },
    {
      name: 'Đường Chiến Thắng (Hà Đông - Thanh Xuân)',
      lat: 20.9805,
      lng: 105.7955,
      source: 'Rốn ngập Văn Quán - Chiến Thắng',
      pump_status: 'Đang mở cửa xả hồ Văn Quán'
    },
    {
      name: 'Đường Nguyễn Trãi (Trước ĐH KHXH&NV & ĐH Hà Nội)',
      lat: 20.9935,
      lng: 105.8010,
      source: 'Trục hướng tâm Thanh Xuân',
      pump_status: 'Cửa xả đang mở'
    },
    {
      name: 'Khu vực Cầu Trắng - Phố Tô Hiệu (Hà Đông)',
      lat: 20.9705,
      lng: 105.7725,
      source: 'Rốn ngập trung tâm Hà Đông',
      pump_status: 'Trạm bơm Hà Đông vận hành'
    },
    {
      name: 'Đường Tố Hữu (Đoạn Lương Thế Vinh - Trung Văn)',
      lat: 20.9942,
      lng: 105.7892,
      source: 'Trục hướng tâm Nam Từ Liêm',
      pump_status: 'Cửa cống thoát nước đang xả'
    },
    {
      name: 'Hầm chui Đại lộ Thăng Long (Số 3, 5, 6 & KĐT Geleximco)',
      lat: 20.9965,
      lng: 105.7485,
      source: 'Hầm chui ngập sâu Nam Từ Liêm - Hoài Đức',
      pump_status: 'Máy bơm công suất lớn hầm chui đang xả'
    },
    {
      name: 'KĐT Resco Cổ Nhuế (Đường Phạm Văn Đồng rẽ vào)',
      lat: 21.0664,
      lng: 105.7828,
      source: 'Vùng trũng Bắc Từ Liêm',
      pump_status: 'Trạm bơm Cổ Nhuế vận hành 100%'
    },
    {
      name: 'Phố Hoa Bằng (Đoạn qua ngõ 99)',
      lat: 21.0261,
      lng: 105.7947,
      source: 'Vùng trũng Cầu Giấy',
      pump_status: 'Đang khơi thông dòng chảy'
    },
    {
      name: 'Đường Cầu Giấy (Đoạn trước Đại học GTVT)',
      lat: 21.0312,
      lng: 105.8015,
      source: 'Điểm trũng giao thông Cầu Giấy',
      pump_status: 'Cống hộp đang xả'
    },
    {
      name: 'Phố Trần Bình (Sau Bến xe Mỹ Đình)',
      lat: 21.0335,
      lng: 105.7760,
      source: 'Rốn ngập Nam Từ Liêm',
      pump_status: 'Trạm bơm dã chiến đang ép nước'
    },
    {
      name: 'Đường Phạm Hùng (Trước tòa nhà Keangnam)',
      lat: 21.0175,
      lng: 105.7842,
      source: 'Trục Vành Đai 3',
      pump_status: 'Đang vận hành trạm bơm Cầu Bươu'
    },
    {
      name: 'Ngã tư Thái Hà - Chùa Bộc',
      lat: 21.0075,
      lng: 105.8245,
      source: 'Rốn trũng ngập Đống Đa',
      pump_status: 'Đang điều tiết thoát nước mương Chùa Bộc'
    },
    {
      name: 'Phố Nguyễn Khuyến (Khu vực trước THCS Lý Thường Kiệt)',
      lat: 21.0280,
      lng: 105.8340,
      source: 'Rốn ngập HSDC Văn Miếu',
      pump_status: 'Trạm bơm dã chiến đang xả'
    },
    {
      name: 'Phố Thụy Khuê (Đoạn dốc La Pho - Tam Đa)',
      lat: 21.0435,
      lng: 105.8260,
      source: 'Rốn ngập ven Hồ Tây',
      pump_status: 'Trạm bơm Thụy Khuê đang vận hành'
    },
    {
      name: 'Ngã tư Phan Bội Châu - Lý Thường Kiệt',
      lat: 21.0245,
      lng: 105.8450,
      source: 'Rốn ngập HSDC Hoàn Kiếm',
      pump_status: 'Trạm bơm Yên Sở đang vận hành'
    },
    {
      name: 'Phố Minh Khai (Chân cầu Vĩnh Tuy)',
      lat: 20.9992,
      lng: 105.8678,
      source: 'Trục giao thông Hai Bà Trưng',
      pump_status: 'Máy bơm đang hoạt động'
    },
    {
      name: 'Phố Vương Thừa Vũ - Hoàng Văn Thái',
      lat: 20.9995,
      lng: 105.8235,
      source: 'Vùng trũng Thanh Xuân',
      pump_status: 'Đang bơm xả ra sông Tô Lịch'
    },
    {
      name: 'Phố Đội Cấn (Đoạn ngõ 209 Đội Cấn)',
      lat: 21.0345,
      lng: 105.8235,
      source: 'Vùng trũng Ba Đình',
      pump_status: 'Đang mở cống ngầm thoát nước'
    },
    {
      name: 'Đường Giải Phóng (Trước cổng Bến xe Giáp Bát)',
      lat: 20.9832,
      lng: 105.8425,
      source: 'Cửa ngõ phía Nam Hoàng Mai',
      pump_status: 'Trạm bơm Yên Sở đang xả hết công suất'
    },
    {
      name: 'Đường Ngọc Hồi (Đoạn trước BV Nông Nghiệp)',
      lat: 20.9635,
      lng: 105.8445,
      source: 'Vùng trũng Thanh Trì',
      pump_status: 'Mở cửa xả đầm Linh Đàm'
    },
    {
      name: 'Vành đai 3 - Bán đảo Linh Đàm',
      lat: 20.9755,
      lng: 105.8225,
      source: 'Nút giao ngập úng Hoàng Mai',
      pump_status: 'Trạm bơm Linh Đàm đang vận hành'
    }
  ],
  hcm: [
    {
      name: 'Đường Quốc Hương - Thảo Điền ("Rốn ngập Thảo Điền", TP. Thủ Đức)',
      lat: 10.8052,
      lng: 106.7351,
      source: 'Rốn ngập bán đảo Thảo Điền',
      pump_status: 'Máy bơm dã chiến công suất lớn đang hút'
    },
    {
      name: 'Đường Huỳnh Tấn Phát (Quận 7 - Gần cầu Phú Mỹ)',
      lat: 10.7412,
      lng: 106.7389,
      source: 'Vùng trũng triều cường Quận 7',
      pump_status: 'Trạm bơm Phú Xuân đang xả'
    },
    {
      name: 'Đường Trần Xuân Soạn (Quận 7 - Dọc Kênh Tẻ)',
      lat: 10.7558,
      lng: 106.7082,
      source: 'Điểm tràn bờ kênh Tẻ triều dâng',
      pump_status: 'Van ngăn triều đang đóng'
    },
    {
      name: 'Đường Nguyễn Văn Quá (Quận 12 - Chợ Cầu)',
      lat: 10.8421,
      lng: 106.6289,
      source: 'Vùng trũng Quận 12',
      pump_status: 'Cống hộp đang xả tối đa'
    },
    {
      name: 'Đường Ung Văn Khiêm (Bình Thạnh - Gần Bến xe Miền Đông)',
      lat: 10.8068,
      lng: 106.7198,
      source: 'Rốn ngập Bình Thạnh',
      pump_status: 'Trạm bơm Thanh Đa đang vận hành'
    },
    {
      name: 'Đường Nguyễn Hữu Cảnh (Bình Thạnh - Chân cầu Sài Gòn)',
      lat: 10.7925,
      lng: 106.7145,
      source: 'Rốn trũng Nguyễn Hữu Cảnh',
      pump_status: 'Máy bơm chống ngập siêu công suất đang hoạt động'
    },
    {
      name: 'Đường Kha Vạn Cân - Tô Ngọc Vân (Chợ Thủ Đức)',
      lat: 10.8512,
      lng: 106.7582,
      source: 'Rốn trũng Chợ Thủ Đức',
      pump_status: 'Cửa xả rạch Cầu Ngang đang mở'
    },
    {
      name: 'Đường Lê Văn Việt - Lã Xuân Oai (TP. Thủ Đức)',
      lat: 10.8355,
      lng: 106.7785,
      source: 'Vùng trũng Tăng Nhơn Phú',
      pump_status: 'Hệ thống rạch Trau Trảu đang tiêu thoát'
    },
    {
      name: 'Đường Phan Huy Ích (Gò Vấp - Tân Bình)',
      lat: 10.8295,
      lng: 106.6345,
      source: 'Vùng trũng rạch Tham Lương',
      pump_status: 'Trạm bơm Tham Lương đang xả'
    },
    {
      name: 'Đường Lê Đức Thọ (Gò Vấp)',
      lat: 10.8415,
      lng: 106.6712,
      source: 'Vùng trũng Gò Vấp',
      pump_status: 'Đang mở cửa xả rạch Tham Lương'
    },
    {
      name: 'Đường Võ Văn Ngân (TP. Thủ Đức)',
      lat: 10.8505,
      lng: 106.7625,
      source: 'Dốc ngập nước xiết Thủ Đức',
      pump_status: 'Cống thoát dốc đang dẫn nước'
    },
    {
      name: 'Đường An Dương Vương - Bến Phú Định (Quận 8)',
      lat: 10.7285,
      lng: 106.6215,
      source: 'Vùng trũng ven sông Chợ Đệm',
      pump_status: 'Cửa van ngăn triều đang đóng'
    },
    {
      name: 'Vòng xoay An Lạc - Hồ Học Lãm (Bình Tân)',
      lat: 10.7242,
      lng: 106.6115,
      source: 'Cửa ngõ miền Tây',
      pump_status: 'Đang mở van tiêu thoát nước'
    }
  ],
  danang: [
    {
      name: 'Đường Mẹ Suốt ("Rốn ngập Mẹ Suốt", Liên Chiểu)',
      lat: 16.0592,
      lng: 108.1583,
      source: 'Vùng trũng chân đồi Mẹ Suốt',
      pump_status: 'Lực lượng chức năng đang chốt chặn cảnh báo'
    },
    {
      name: 'Nút giao Hàm Nghi - Nguyễn Văn Linh (Thanh Khê - Khe Cạn)',
      lat: 16.0615,
      lng: 108.2140,
      source: 'Rốn trũng trung tâm Đà Nẵng',
      pump_status: 'Trạm bơm Hồ Thạc Gián xả nước'
    },
    {
      name: 'Đường Tôn Đức Thắng (Trước Bến xe Trung tâm Đà Nẵng)',
      lat: 16.0595,
      lng: 108.1725,
      source: 'Vùng trũng Hòa An - Bến xe',
      pump_status: 'Trạm bơm Đa Cô đang vận hành'
    },
    {
      name: 'Khu vực Trưng Nữ Vương - Núi Thành (Hải Châu)',
      lat: 16.0515,
      lng: 108.2215,
      source: 'Trục nội thành Hải Châu',
      pump_status: 'Trạm bơm Đảo Xanh đang xả nước'
    },
    {
      name: 'Đường Hùng Vương - Lý Thái Tổ (Thanh Khê - Hải Châu)',
      lat: 16.0682,
      lng: 108.2145,
      source: 'Khu phố thương mại trung tâm',
      pump_status: 'Cống ngầm đang điều tiết'
    },
    {
      name: 'Đường Nguyễn Văn Thoại (Ngũ Hành Sơn - Gần biển)',
      lat: 16.0528,
      lng: 108.2435,
      source: 'Trục ven biển Ngũ Hành Sơn',
      pump_status: 'Cửa xả biển đang mở'
    },
    {
      name: 'Nút giao Lê Duẩn - Chi Lăng / Ông Ích Khiêm (Hải Châu)',
      lat: 16.0695,
      lng: 108.2185,
      source: 'Khu vực trung tâm Hải Châu',
      pump_status: 'Cống ngầm đang điều tiết'
    },
    {
      name: 'Khu vực Đảo Xanh - Chân cầu Trần Thị Lý',
      lat: 16.0485,
      lng: 108.2265,
      source: 'Ven sông Hàn trũng thấp',
      pump_status: 'Trạm bơm Đảo Xanh đang vận hành'
    }
  ]
};

class GoogleMapsApp {
  constructor() {
    this.currentCity = 'hanoi';
    this.citiesConfig = {
      hanoi: { name: 'Hà Nội', lat: 21.0285, lng: 105.8542, zoom: 14.2 },
      hcm: { name: 'TP. Hồ Chí Minh', lat: 10.7769, lng: 106.7008, zoom: 14.2 },
      danang: { name: 'Đà Nẵng', lat: 16.0544, lng: 108.2022, zoom: 14.2 }
    };
    this.liveData = {
      floodPoints: [],
      trafficIncidents: [],
      airQuality: {},
      airHazards: [],
      vovTrafficNews: [],
      weatherAlerts: []
    };
    // Chế độ Giả lập / Dữ liệu thật: Mặc định luôn là FALSE (Dữ liệu thật 100%)
    this.isSimulationMode = false;
    this.isAqiSimulationMode = false;
    this.simulatedFloods = []; // Danh sách các rốn ngập ngẫu nhiên đang được mô phỏng
    this.simulatedCity = null;

    this.currentVehicle = 'motorbike';
    this.currentAvoidLevel = 3; // Mặc định thích ứng: Khô ráo -> Nhanh thực tế (Mức 3), Mưa/Ngập -> An toàn (Mức 1)
    this.userSelectedAvoidLevel = false;
    this.latestWeatherStations = [];
    this.latestCityWeather = null;
    this.latestCityAirQuality = null;
    this.isDirectionsOpen = false;
    this.activeFilter = 'all';

    // Trạng thái tọa độ & địa chỉ ngõ ngách thực tế
    this.routeLocations = {
      origin: null,
      destination: null
    };
    this.routeMarkers = {
      origin: null,
      destination: null
    };
    this.searchResultMarker = null;
    this.pickingLocationType = null;
    this.autocompleteDebounce = { origin: null, dest: null };
    this.lastRouteResult = null;

    // 24/7 Cloud Sync State
    this.syncIntervalSeconds = 30; // Đếm ngược 30 giây
    this.remainingSeconds = 30;
    this.countdownTimer = null;
    this.lastWeatherSync = 0;
    this.lastSyncTime = Date.now();

    // AI Prediction State
    this.currentPredictionOffset = 0;
    this.predictionOverlay = { floodPoints: [], trafficIncidents: [] };
  }

  _isStaticCloudHost() {
    return typeof window !== 'undefined' &&
      Boolean(window.location && window.location.hostname) &&
      window.location.hostname.includes('github.io');
  }

  async _fetchWithTimeout(url, options = {}, timeoutMs = 4000) {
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

  _renderWeatherPill(city, w) {
    if (!city || !w) return;
    const pillText = document.getElementById('weather-pill-text');
    const pillDot = document.getElementById('weather-risk-dot');

    if (pillText) {
      pillText.innerHTML = `<strong>${city.name} ${w.temp}°C</strong> • Mưa: ${w.rain1h}mm • ${w.floodRisk.text}`;
    }

    const pillIcon = document.querySelector('#gm-weather-pill .weather-pill-icon');
    if (pillIcon && window.getSvgIcon) {
      const iconHtml = window.getSvgIcon(w.rain1h > 0 ? 'cloud-rain' : 'cloud-sun', 'weather-pill-icon', 18);
      pillIcon.outerHTML = iconHtml;
    }

    if (pillDot) {
      pillDot.className = 'gm-risk-dot ' + (w.floodRisk.level === 'danger' ? 'risk-danger' : (w.floodRisk.level === 'warning' ? 'risk-warning' : ''));
    }
    this._renderAqiBadge(this.latestCityAirQuality);
  }

  _getEffectiveDisplayedAqi(aqData = this.latestCityAirQuality) {
    if (!aqData) return null;
    if (this.currentPredictionOffset > 0 && Array.isArray(aqData.forecastAqi)) {
      const fAqi = aqData.forecastAqi[this.currentPredictionOffset - 1];
      if (Number.isFinite(Number(fAqi))) {
        const cat = window.weatherService?.classifyAqi?.(fAqi) || aqData.category;
        return { ...aqData, aqi: Math.round(fAqi), category: cat, isForecast: true };
      }
    }
    return aqData;
  }

  _renderAqiBadge(aqData = this.latestCityAirQuality) {
    const badge = document.getElementById('weather-aqi-badge');
    if (!badge) return;
    const eff = this._getEffectiveDisplayedAqi(aqData);
    if (!eff || !Number.isFinite(Number(eff.aqi))) {
      badge.style.display = 'none';
      return;
    }
    const cat = eff.category || window.weatherService?.classifyAqi?.(eff.aqi) || { color: '#10b981', label: 'Tốt' };
    const prefix = eff.isForecast ? `+${this.currentPredictionOffset}h ` : '';
    badge.textContent = `${prefix}AQI ${Math.round(eff.aqi)}`;
    badge.style.background = cat.color || '#10b981';
    badge.style.display = 'inline-flex';
    badge.title = `Chất lượng không khí: ${cat.label} (US AQI ${Math.round(eff.aqi)}, PM2.5 ${eff.pm25 || '--'} µg/m³)`;
  }

  async init() {
    console.log('[MoveSafe Cloud 24/7] Đang khởi động hệ thống...');

    // 1. Khởi tạo bản đồ chiếm toàn màn hình & gán sự kiện tương tác NGAY LẬP TỨC (0ms Time-to-Interactive)
    const city = this.citiesConfig[this.currentCity];
    window.mapEngine.init('map-container', [city.lat, city.lng], city.zoom);
    this.bindEvents();
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem('movesafe_dark_mode') === '1') {
        this.applyTheme(true, false);
      }
    } catch (_e) { }
    this.setupAddressAutocomplete();
    this.initQuickCommutePresets();

    // Thiết lập sẵn khóa bản đồ/thời tiết dự phòng để không bao giờ bị nghẽn khi chờ server cold-start
    const savedTomTom = typeof localStorage !== 'undefined' ? localStorage.getItem('movesafe_tomtom_key') : '';
    const savedOwm = typeof localStorage !== 'undefined' ? localStorage.getItem('movesafe_owm_key') : '';
    window.mapEngine.setTomTomKey(savedTomTom || 'dz8wjRiOa8pDrr1g9Grzk0Qnp6O6wLbF');
    if (savedOwm && window.weatherService) window.weatherService.setApiKey(savedOwm);

    // Nạp ngay trạm thời tiết & AQI đệm (0ms) nếu đã có trong localStorage/RAM trước khi gọi mạng
    if (window.weatherService) {
      if (typeof window.weatherService.getInstantAqiSnapshot === 'function') {
        const instantAq = window.weatherService.getInstantAqiSnapshot(this.currentCity);
        if (instantAq) {
          this.latestCityAirQuality = instantAq;
          this._renderAqiBadge(instantAq);
        }
      }
      if (typeof window.weatherService.getInstantStationsSnapshot === 'function') {
        const cachedStations = window.weatherService.getInstantStationsSnapshot(this.currentCity, false);
        if (Array.isArray(cachedStations) && cachedStations.length > 0) {
          this.latestWeatherStations = cachedStations;
          window.mapEngine.renderWeatherStations(cachedStations);
        }
      }
    }

    if (window.supabaseService && typeof window.supabaseService.init === 'function') {
      window.supabaseService.init();
    }

    // 2. Tải cấu hình & toàn bộ dữ liệu thời tiết / AQI / giao thông SONG SONG (không nối đuôi chờ /api/config hay /api/live-data)
    await Promise.allSettled([
      this.fetchServerConfig(),
      this.fetchLiveData(),
      this.updateWeather(),
      this.updateAirQuality(),
      this.updateWeatherStations()
    ]);

    // 3. Kích hoạt động cơ tự động đồng bộ 24/24 trên Cloud
    this.start247CloudSync();

    // 4. Tự động khôi phục lộ trình chia sẻ từ URL (nếu người dùng mở từ link chia sẻ)
    this.checkSharedRouteFromUrl();

    console.log('[MoveSafe Cloud 24/7] Đã kích hoạt hoàn tất vòng lặp cập nhật liên tục 24/24!');
  }

  async fetchServerConfig() {
    const savedTomTom = localStorage.getItem('movesafe_tomtom_key');
    const savedOwm = localStorage.getItem('movesafe_owm_key');
    const timeoutMs = this._isStaticCloudHost() ? 2000 : 4000;

    try {
      const cfgUrl = (typeof window !== 'undefined' && typeof window.getApiUrl === 'function') ? window.getApiUrl('/api/config') : '/api/config';
      const res = await this._fetchWithTimeout(cfgUrl, {}, timeoutMs);
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'success') {
          const tomtomKey = savedTomTom || data.apiKeys.tomtom;
          const owmKey = savedOwm || data.apiKeys.openweather;
          if (tomtomKey) window.mapEngine.setTomTomKey(tomtomKey);
          if (owmKey) window.weatherService.setApiKey(owmKey);
          if (data.cities) this.citiesConfig = data.cities;
          return;
        }
      }
    } catch (e) {
      console.warn('Chạy chế độ Static Web (GitHub Pages):', e.message);
    }
    // Khóa dự phòng khi chạy tĩnh trên GitHub Pages
    window.mapEngine.setTomTomKey(savedTomTom || 'dz8wjRiOa8pDrr1g9Grzk0Qnp6O6wLbF');
    if (savedOwm) window.weatherService.setApiKey(savedOwm);
  }

  async fetchLiveData() {
    // 0. Tối ưu tốc độ tải tức thì cho thiết bị: Nạp ngay từ LocalStorage để không phải chờ mạng (0ms latency)
    if (!this._hasInitialRendered) {
      try {
        const cached = localStorage.getItem('movesafe_cached_livedata');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && Array.isArray(parsed.floodPoints)) {
            parsed.floodPoints = parsed.floodPoints.filter(f => f.name !== 'Ngã tư Tràng Tiền - Hàng Bài');
            if (parsed._trafficSchemaVersion !== 2) {
              parsed.trafficIncidents = [];
            }
            this.liveData = parsed;
            this.renderAllData();
            this._hasInitialRendered = true;
          }
        }
      } catch (err) { }
    }

    // Tối ưu làm mới: Gom nhóm theo chu kỳ 30 giây để tận dụng bộ nhớ đệm HTTP
    const cacheBucket = Math.floor(Date.now() / 30000);
    const cacheBuster = `?v=${cacheBucket}`;
    let fetchedData = null;

    // 1. Tải dữ liệu (trên GitHub Pages ưu tiên nạp song song cache tĩnh để không treo chờ Render cold-start)
    if (this._isStaticCloudHost()) {
      try {
        const resStatic = await this._fetchWithTimeout('data/live_urban_cache.json' + cacheBuster, {}, 4000);
        if (resStatic.ok) {
          fetchedData = await resStatic.json();
        }
      } catch (e) { }
    } else {
      try {
        const liveUrl = (typeof window !== 'undefined' && typeof window.getApiUrl === 'function')
          ? window.getApiUrl('/api/live-data' + cacheBuster)
          : ('/api/live-data' + cacheBuster);
        const res = await this._fetchWithTimeout(liveUrl, {}, 4500);
        if (res.ok) {
          const json = await res.json();
          if (json.status === 'success' && json.data) {
            fetchedData = json.data;
          }
        }
      } catch (e) { }
    }

    // 2. Fallback tự động đọc file JSON tĩnh nếu endpoint chính chưa trả dữ liệu
    if (!fetchedData) {
      try {
        const res = await this._fetchWithTimeout('data/live_urban_cache.json' + cacheBuster, {}, 5000);
        if (res.ok) {
          fetchedData = await res.json();
        }
      } catch (e) {
        console.error('Không thể nạp dữ liệu cache:', e);
      }
    }

    if (fetchedData) {
      if (Array.isArray(fetchedData.floodPoints)) {
        fetchedData.floodPoints = fetchedData.floodPoints.filter(f => f.name !== 'Ngã tư Tràng Tiền - Hàng Bài');
      }
      fetchedData._trafficSchemaVersion = 2;
      this.liveData = fetchedData;
      this._hasInitialRendered = true;
      try {
        localStorage.setItem('movesafe_cached_livedata', JSON.stringify(fetchedData));
      } catch (e) { }

      // Hợp nhất các báo cáo người dùng đã gửi từ localStorage
      if (window.crowdsourceService && typeof window.crowdsourceService.getLocalReports === 'function') {
        const localReports = window.crowdsourceService.getLocalReports();
        if (Array.isArray(localReports) && localReports.length > 0) {
          if (!this.liveData.floodPoints) this.liveData.floodPoints = [];
          if (!this.liveData.trafficIncidents) this.liveData.trafficIncidents = [];
          if (!this.liveData.airHazards) this.liveData.airHazards = [];

          localReports.forEach(report => {
            if (report.type === 'flood') {
              if (!this.liveData.floodPoints.some(f => f.id === report.id)) {
                this.liveData.floodPoints.unshift(report);
              }
            } else if (report.type === 'air_hazard') {
              if (!this.liveData.airHazards.some(a => a.id === report.id)) {
                this.liveData.airHazards.unshift(report);
              }
            } else {
              if (!this.liveData.trafficIncidents.some(t => t.id === report.id)) {
                this.liveData.trafficIncidents.unshift(report);
              }
            }
          });
        }
      }

      if (!this.isSseConnected && Array.isArray(this.latestWeatherStations) && this.latestWeatherStations.length > 0 &&
          window.weatherService && typeof window.weatherService.computeFloodPointsFromWeather === 'function') {
        this.liveData.floodPoints = window.weatherService.computeFloodPointsFromWeather(
          this.liveData.floodPoints || [],
          this.latestWeatherStations,
          this.currentCity
        );
      }

      this.renderAllData();
      const cloudStations = fetchedData.weatherStations && fetchedData.weatherStations[this.currentCity];
      if (Array.isArray(cloudStations) && cloudStations.length > 0 &&
          (!window.mapEngine.allWeatherStations || window.mapEngine.allWeatherStations.length === 0)) {
        this.latestWeatherStations = cloudStations;
        window.mapEngine.renderWeatherStations(cloudStations);
      }
    }
  }

  // Sinh kịch bản giả lập ngập ngẫu nhiên: Vị trí ngẫu nhiên + Mức ngập ngẫu nhiên
  generateRandomSimulatedFloods(city = this.currentCity) {
    const pool = SIMULATION_FLOOD_POOLS[city] || SIMULATION_FLOOD_POOLS.hanoi;
    // Xáo trộn ngẫu nhiên thứ tự các rốn ngập trong hồ dữ liệu
    const shuffled = [...pool].sort(() => 0.5 - Math.random());

    // Chọn ngẫu nhiên từ 3 đến 6 điểm ngập
    const maxCount = Math.min(pool.length, 6);
    const minCount = Math.min(pool.length, 3);
    const count = Math.floor(Math.random() * (maxCount - minCount + 1)) + minCount;
    const selected = shuffled.slice(0, count);

    // Dải độ sâu ngập ngẫu nhiên: 15cm đến 50cm (mức ngập đô thị thực tế)
    const depths = [15, 20, 25, 30, 35, 40, 45, 50];

    const generated = selected.map((item, idx) => {
      // Random độ sâu ngập
      const depth_cm = depths[Math.floor(Math.random() * depths.length)];

      let danger_level = 'medium';
      let passable_motorbike = false;
      let passable_car = false;
      let advice = '';

      if (depth_cm < 20) {
        danger_level = 'low';
        passable_motorbike = true;
        passable_car = true;
        advice = `Kịch bản giả lập ngẫu nhiên: Ngập nhẹ ~${depth_cm}cm mép đường. Phương tiện đi chậm quan sát.`;
      } else if (depth_cm <= 30) {
        danger_level = 'medium';
        passable_motorbike = false;
        passable_car = true;
        advice = `Kịch bản giả lập ngẫu nhiên: Ngập ~${depth_cm}cm (nửa bánh xe). Xe máy nguy cơ chết máy, ô tô gầm cao đi được.`;
      } else {
        danger_level = 'critical';
        passable_motorbike = false;
        passable_car = false;
        advice = `Kịch bản giả lập ngẫu nhiên: Ngập sâu ${depth_cm}cm vượt gầm xe! Nguy cơ thủy kích ô tô xăng. Tuyệt đối rẽ vòng né ngập!`;
      }

      return {
        id: `sim-${city}-${Date.now()}-${idx + 1}`,
        name: item.name,
        city,
        lat: item.lat,
        lng: item.lng,
        depth_cm,
        danger_level,
        passable_motorbike,
        passable_car,
        isSimulated: true,
        source: `Kịch bản Giả lập Ngẫu nhiên (${item.source})`,
        pump_status: item.pump_status,
        advice,
        updated_at: new Date().toISOString()
      };
    });

    this.simulatedFloods = generated;
    this.simulatedCity = city;
    return generated;
  }

  // Lấy danh sách điểm ngập mô phỏng ngẫu nhiên
  getSimulatedFloods(city = this.currentCity) {
    if (!this.simulatedFloods || this.simulatedFloods.length === 0 || this.simulatedCity !== city) {
      this.generateRandomSimulatedFloods(city);
    }
    return this.simulatedFloods;
  }

  // Đổi kịch bản ngẫu nhiên: Xáo trộn vị trí điểm ngập và mức ngập mới tức thì
  rerollSimulation() {
    if (!this.isSimulationMode) {
      this.setSimulationMode(true);
      return;
    }
    const newFloods = this.generateRandomSimulatedFloods(this.currentCity);
    this.renderAllData();
    if (this.isDirectionsOpen) {
      this.calculateSmartRoute();
      if (this.isSimulationMode && this.lastRouteResult) {
        setTimeout(() => {
          window.aiChat?.triggerProactiveHazardAlert?.(this.lastRouteResult, this.getCurrentFloods());
        }, 800);
      }
    }
    const depths = newFloods.map(f => f.depth_cm);
    const minD = Math.min(...depths);
    const maxD = Math.max(...depths);
    const cityName = this.citiesConfig[this.currentCity] ? this.citiesConfig[this.currentCity].name : this.currentCity;
    this.showToast(`Đã đổi kịch bản ngẫu nhiên: ${newFloods.length} rốn ngập (${minD}cm - ${maxD}cm) tại ${cityName}!`, 'warning', 4500);
  }

  // Lấy toàn bộ rốn ngập hiện tại (bao gồm kịch bản mô phỏng hoặc dự báo AI nếu đang xem +1h/+2h/+3h)
  getCurrentFloods() {
    if (this.currentPredictionOffset > 0 && this.predictionOverlay) {
      return this.predictionOverlay.floodPoints || [];
    }
    let floods = (this.liveData.floodPoints || []).filter(f => f.city === this.currentCity);
    if (this.isSimulationMode) {
      const simFloods = this.getSimulatedFloods(this.currentCity);
      floods = [...simFloods, ...floods];
    }
    return floods;
  }

  // Lấy danh sách sự cố giao thông hiện tại (hoặc theo dự báo AI nếu đang xem +1h/+2h/+3h)
  getCurrentTraffics() {
    if (this.currentPredictionOffset > 0 && this.predictionOverlay) {
      return this.predictionOverlay.trafficIncidents || [];
    }
    return (this.liveData.trafficIncidents || []).filter(t => t.city === this.currentCity);
  }

  // Chuyển đổi trạng thái Chế độ Giả lập / Dữ liệu thật
  setSimulationMode(enabled, showToast = true) {
    this.isSimulationMode = !!enabled;

    if (this.isSimulationMode) {
      // Tạo kịch bản ngẫu nhiên mới mỗi lần bật
      this.generateRandomSimulatedFloods(this.currentCity);
    }

    // 1. Cập nhật các phần tử giao diện
    const chkMode = document.getElementById('chk-simulation-mode');
    const chkLayer = document.getElementById('chk-layer-simulation');
    const container = document.getElementById('mode-toggle-container');
    const badge = document.getElementById('mode-status-badge');
    const banner = document.getElementById('gm-simulation-banner');

    if (chkMode) chkMode.checked = this.isSimulationMode;
    if (chkLayer) chkLayer.checked = this.isSimulationMode;

    if (container) {
      container.classList.toggle('sim-active', this.isSimulationMode);
    }

    if (badge) {
      const modeText = badge.querySelector('.mode-text');
      if (modeText) {
        modeText.textContent = this.isSimulationMode ? 'Giả lập ngẫu nhiên' : 'Dữ liệu thật';
      }
    }

    if (banner) {
      banner.style.display = this.isSimulationMode ? 'flex' : 'none';
      const bannerText = document.getElementById('gm-sim-banner-text');
      if (bannerText && this.isSimulationMode && this.simulatedFloods.length > 0) {
        const depths = this.simulatedFloods.map(f => f.depth_cm);
        const minD = Math.min(...depths);
        const maxD = Math.max(...depths);
        bannerText.innerHTML = `<strong>Chế độ Giả lập ngẫu nhiên:</strong> Đang mô phỏng ${this.simulatedFloods.length} rốn ngập (${minD}cm - ${maxD}cm) ngẫu nhiên để thử nghiệm thuật toán né ngập.`;
      }
    }

    // 2. Đồng bộ chế độ lộ trình mặc định theo bối cảnh Giả lập / Dữ liệu thật & vẽ lại bản đồ
    this.syncSmartDefaultAvoidLevel({ force: true });
    this.renderAllData();

    // 3. Nếu bảng chỉ đường đang mở, tự động tính toán lại lộ trình né ngập
    if (this.isDirectionsOpen) {
      this.calculateSmartRoute();
    }

    // 4. Thông báo Toast chuyên nghiệp
    if (showToast) {
      if (this.isSimulationMode) {
        const depths = this.simulatedFloods.map(f => f.depth_cm);
        const minD = Math.min(...depths);
        const maxD = Math.max(...depths);
        this.showToast(`Đã bật Chế độ Giả lập ngẫu nhiên: ${this.simulatedFloods.length} rốn ngập (${minD}cm - ${maxD}cm) để thử nghiệm thuật toán né ngập!`, 'warning', 4500);
      } else {
        this.showToast('Đã chuyển về Dữ liệu thật: 100% dữ liệu thời gian thực từ TomTom và trạm khí tượng.', 'info', 4000);
      }
    }
  }

  updateStatsCounters() {
    let cityFloods = this.liveData.floodPoints.filter(f => f.city === this.currentCity);
    if (this.isSimulationMode) {
      const simFloods = this.getSimulatedFloods(this.currentCity);
      cityFloods = [...simFloods, ...cityFloods];
    }
    let cityTraffics = this.liveData.trafficIncidents.filter(t => t.city === this.currentCity);

    // Nếu đang áp dụng dự báo tương lai (+1h/+2h/+3h), hiển thị trạng thái của tương lai
    if (this.currentPredictionOffset > 0 && this.predictionOverlay) {
      cityFloods = this.predictionOverlay.floodPoints || [];
      cityTraffics = this.predictionOverlay.trafficIncidents || [];
    }

    // Cập nhật số lượng trên các chip: Chỉ đếm các điểm ngập đang hoạt động (depth > 0 và danger_level !== 'safe')
    const activeFloods = cityFloods.filter(f => f.depth_cm > 0 && f.danger_level !== 'safe');
    const floodChip = document.getElementById('chip-flood-count');
    const trafficChip = document.getElementById('chip-traffic-count');
    const setChipText = (chip, text, className) => {
      if (!chip) return;
      if (className) chip.className = className;
      const textSpan = chip.querySelector('.chip-text');
      if (textSpan) {
        textSpan.textContent = text;
      } else {
        chip.textContent = text;
      }
    };

    if (floodChip) {
      if (this.currentPredictionOffset > 0) {
        if (activeFloods.length > 0) {
          setChipText(floodChip, `Dự báo ngập (${activeFloods.length} • +${this.currentPredictionOffset}h)`, 'gm-chip gm-chip-danger active');
        } else {
          setChipText(floodChip, `Dự báo ngập (0 • +${this.currentPredictionOffset}h)`, 'gm-chip gm-chip-safe');
        }
      } else if (activeFloods.length > 0) {
        if (this.isSimulationMode) {
          setChipText(floodChip, `Rốn ngập (${activeFloods.length} - Giả lập)`, 'gm-chip gm-chip-warning active');
        } else {
          setChipText(floodChip, `Rốn ngập (${activeFloods.length})`, 'gm-chip gm-chip-danger');
        }
      } else {
        setChipText(floodChip, 'Rốn ngập (0 - Khô ráo)', 'gm-chip gm-chip-safe');
      }
    }
    if (trafficChip) {
      const activeJams = cityTraffics.filter(t => t.isJam === true);
      const roadworks = cityTraffics.filter(t => t.type === 'roadwork' || t.type === 'road_closure');

      if (this.currentPredictionOffset > 0) {
        if (activeJams.length > 0) {
          setChipText(trafficChip, `Kẹt xe (${activeJams.length} • +${this.currentPredictionOffset}h)`, 'gm-chip gm-chip-danger active');
        } else if (roadworks.length > 0) {
          setChipText(trafficChip, `Thông thoáng (+${this.currentPredictionOffset}h) • Công trường (${roadworks.length})`, 'gm-chip gm-chip-safe');
        } else {
          setChipText(trafficChip, `Thông thoáng (+${this.currentPredictionOffset}h)`, 'gm-chip gm-chip-safe');
        }
      } else if (activeJams.length > 0) {
        setChipText(trafficChip, `Kẹt xe (${activeJams.length})`, 'gm-chip gm-chip-danger');
      } else if (roadworks.length > 0) {
        setChipText(trafficChip, `Ùn tắc (0) • Công trường (${roadworks.length})`, 'gm-chip gm-chip-safe');
      } else {
        setChipText(trafficChip, 'Ùn tắc (0 - Thông thoáng)', 'gm-chip gm-chip-safe');
      }
    }
  }

  /**
   * Đồng bộ giá trị Mức tránh né hiện tại lên radio UI và huy hiệu ngữ cảnh.
   */
  setAvoidanceLevelUI(level, badgeInfo = null) {
    const parsedLevel = parseInt(level, 10);
    const normalizedLevel = [1, 2, 3].includes(parsedLevel) ? parsedLevel : 3;
    this.currentAvoidLevel = normalizedLevel;

    if (typeof document !== 'undefined') {
      document.querySelectorAll('.gm-avoidance-option').forEach(opt => {
        const lvl = parseInt(opt.getAttribute('data-level'), 10);
        const isMatch = lvl === normalizedLevel;
        opt.classList.toggle('active', isMatch);
        const radio = opt.querySelector('input[type="radio"]');
        if (radio) radio.checked = isMatch;
      });

      const badge = document.getElementById('gm-avoid-context-badge');
      if (badge && badgeInfo) {
        badge.textContent = badgeInfo.text;
        badge.classList.remove('mode-fast', 'mode-safe', 'mode-manual');
        if (badgeInfo.mode) badge.classList.add(badgeInfo.mode);
      }
    }

    return normalizedLevel;
  }

  /**
   * Xác định chế độ mặc định thích ứng theo Thời tiết & Tình trạng ngập thực tế.
   * - Khô ráo & không có rốn ngập hoạt động: Mức 3 (Nhanh thực tế - Dynamic Flow).
   * - Có điểm ngập, mưa lớn (>= 5mm/h) hoặc đang bật Giả lập: Mức 1 (An toàn hành lang lớn).
   */
  resolveSmartDefaultAvoidLevel() {
    const floods = typeof this.getCurrentFloods === 'function' ? this.getCurrentFloods() : [];
    const activeFloods = floods.filter(f => (f.depth_cm || 0) > 0 && f.danger_level !== 'safe');
    const stations = Array.isArray(this.latestWeatherStations) && this.latestWeatherStations.length > 0
      ? this.latestWeatherStations
      : ((this.liveData?.weatherStations || {})[this.currentCity] || []);
    const predOffset = Number(this.currentPredictionOffset) || 0;
    const maxStationRain = stations.reduce((max, st) => {
      const rainVal = predOffset > 0 && Array.isArray(st?.forecastRain)
        ? Number(st.forecastRain[predOffset - 1] ?? st?.rain1h ?? st?.rain ?? 0)
        : Number(st?.rain1h ?? st?.rain ?? 0);
      return Number.isFinite(rainVal) ? Math.max(max, rainVal) : max;
    }, 0);
    const cityRain = Number(this.latestCityWeather?.rain1h ?? this.latestCityWeather?.rain ?? 0);
    const hasHeavyRain = Math.max(maxStationRain, Number.isFinite(cityRain) ? cityRain : 0) >= 5;

    if (this.isSimulationMode) {
      return { level: 1, text: 'Tự động • Giả lập ngập', mode: 'mode-safe' };
    }
    if (activeFloods.length > 0) {
      return { level: 1, text: `Tự động • Có ${activeFloods.length} điểm ngập`, mode: 'mode-safe' };
    }
    if (hasHeavyRain) {
      return { level: 1, text: 'Tự động • Mưa lớn bảo vệ xe', mode: 'mode-safe' };
    }
    const isTwoWheeler = ['motorbike', 'scooter', 'ebike'].includes(this.currentVehicle);
    const aqEff = this._getEffectiveDisplayedAqi(this.latestCityAirQuality);
    const isPollutedAir = Boolean(aqEff?.category?.isPolluted || (Number(aqEff?.aqi) >= 151));
    if (isTwoWheeler && isPollutedAir) {
      return { level: 2, text: 'Tự động • Giảm phơi nhiễm bụi mịn', mode: 'mode-safe' };
    }
    return { level: 3, text: 'Tự động • Khô ráo', mode: 'mode-fast' };
  }

  /**
   * Tự động cập nhật chế độ mặc định nếu người dùng chưa tự tay chọn đè.
   * Truyền { force: true } khi bật/tắt Giả lập để reset về thích ứng tự động.
   */
  syncSmartDefaultAvoidLevel({ force = false } = {}) {
    if (force) {
      this.userSelectedAvoidLevel = false;
    }

    if (this.userSelectedAvoidLevel) {
      this.setAvoidanceLevelUI(this.currentAvoidLevel, {
        text: 'Tùy chỉnh thủ công',
        mode: 'mode-manual'
      });
      return this.currentAvoidLevel;
    }

    const decision = this.resolveSmartDefaultAvoidLevel();
    return this.setAvoidanceLevelUI(decision.level, {
      text: decision.text,
      mode: decision.mode
    });
  }

  renderAllData() {
    let cityFloods = this.liveData.floodPoints.filter(f => f.city === this.currentCity);
    let cityTraffics = this.liveData.trafficIncidents.filter(t => t.city === this.currentCity);

    // Bổ sung các điểm ngập mô phỏng nếu đang bật Chế độ Giả lập
    if (this.isSimulationMode) {
      const simFloods = this.getSimulatedFloods(this.currentCity);
      cityFloods = [...simFloods, ...cityFloods];
    }

    // Nếu đang áp dụng dự báo tương lai (+1h/+2h/+3h), thay thế bằng trạng thái tương lai (không dồn ứ các điểm quá khứ đã tan)
    if (this.currentPredictionOffset > 0 && this.predictionOverlay) {
      cityFloods = this.predictionOverlay.floodPoints || [];
      cityTraffics = this.predictionOverlay.trafficIncidents || [];
    }

    // Vẽ lên bản đồ
    window.mapEngine.renderFloodPoints(cityFloods);
    window.mapEngine.renderTrafficIncidents(cityTraffics);
    if (typeof window.mapEngine.renderAirHazards === 'function') {
      const cityAirHazards = (this.liveData.airHazards || []).filter(h => !h.city || h.city === this.currentCity);
      window.mapEngine.renderAirHazards(cityAirHazards);
    }

    this.updateStatsCounters();
    this.syncSmartDefaultAvoidLevel();
  }

  async updateAirQuality() {
    try {
      const city = this.citiesConfig[this.currentCity] || { lat: 21.0285, lng: 105.8542 };
      if (!window.weatherService || typeof window.weatherService.getAirQuality !== 'function') return null;

      const aq = await window.weatherService.getAirQuality(city.lat, city.lng, this.currentCity);
      this.latestCityAirQuality = aq;
      this._renderAqiBadge(aq);

      if (Array.isArray(this.latestWeatherStations) && this.latestWeatherStations.length > 0 &&
          typeof window.weatherService.enrichStationsWithAqi === 'function') {
        this.latestWeatherStations = window.weatherService.enrichStationsWithAqi(
          this.latestWeatherStations,
          this.currentCity,
          this.liveData?.trafficIncidents || [],
          this.liveData?.airHazards || []
        );
        window.mapEngine.renderWeatherStations(this.latestWeatherStations);
        if (typeof window.mapEngine.renderAqiOverlay === 'function') {
          window.mapEngine.renderAqiOverlay(this.latestWeatherStations, this.latestCityAirQuality);
        }
      }

      this.syncSmartDefaultAvoidLevel();
      return aq;
    } catch (err) {
      console.warn('[Cloud AQI] Lỗi cập nhật chất lượng không khí:', err.message);
      return null;
    }
  }

  setAqiLayerVisible(nextState, { showToast = true } = {}) {
    const show = Boolean(nextState);
    const chkAqi = document.getElementById('chk-layer-aqi');
    const chipAqi = document.getElementById('chip-aqi-toggle');

    if (window.weatherService && (!this.latestWeatherStations || this.latestWeatherStations.length === 0)) {
      const snap = window.weatherService.getInstantStationsSnapshot(this.currentCity, true);
      if (Array.isArray(snap) && snap.length > 0) {
        this.latestWeatherStations = window.weatherService.enrichStationsWithAqi(
          snap,
          this.currentCity,
          this.liveData?.trafficIncidents || [],
          this.liveData?.airHazards || []
        );
      }
    }

    if (show && window.mapEngine && typeof window.mapEngine.renderAqiOverlay === 'function') {
      window.mapEngine.renderAqiOverlay(this.latestWeatherStations || [], this.latestCityAirQuality);
    }
    window.mapEngine?.toggleAqiOverlay?.(show);

    if (chkAqi) chkAqi.checked = show;
    chipAqi?.classList.toggle('active', show);

    if (show) {
      if (!this.latestCityAirQuality) this.updateAirQuality();
      if (showToast) {
        const curAqi = this.latestCityAirQuality?.aqi ? ` (US AQI ${this.latestCityAirQuality.aqi})` : '';
        this.showToast(`Đã bật lớp phủ bản đồ Ô nhiễm không khí${curAqi}`, 'info', 3500);
      }
    } else if (showToast) {
      this.showToast('Đã ẩn lớp phủ Ô nhiễm không khí (AQI)', 'info', 2500);
    }
  }

  async setAqiSimulationMode(enabled, showToast = true) {
    this.isAqiSimulationMode = Boolean(enabled);
    const chk = document.getElementById('chk-layer-aqi-sim');
    if (chk) chk.checked = this.isAqiSimulationMode;

    if (window.weatherService && typeof window.weatherService.setSimulatedAirPollution === 'function') {
      window.weatherService.setSimulatedAirPollution(this.isAqiSimulationMode);
    }

    await this.updateAirQuality();
    if (this.latestWeatherStations?.length > 0 && window.weatherService?.enrichStationsWithAqi) {
      this.latestWeatherStations = window.weatherService.enrichStationsWithAqi(
        this.latestWeatherStations,
        this.currentCity,
        this.liveData?.trafficIncidents || [],
        this.liveData?.airHazards || []
      );
      window.mapEngine?.renderWeatherStations?.(this.latestWeatherStations);
      window.mapEngine?.renderAqiOverlay?.(this.latestWeatherStations, this.latestCityAirQuality);
    }
    this.syncSmartDefaultAvoidLevel({ force: !this.userSelectedAvoidLevel });

    const comfortModal = document.getElementById('modal-commute-comfort');
    if (comfortModal && comfortModal.classList.contains('open')) {
      this.openCommuteComfortModal(this._comfortTarget?.lat, this._comfortTarget?.lng, this._comfortTarget?.name);
    }
    if (this.isDirectionsOpen) {
      this.calculateSmartRoute();
    }

    if (showToast) {
      if (this.isAqiSimulationMode) {
        this.showToast('Đã bật Kịch bản Giả lập Đợt Bụi mịn Đỉnh điểm (US AQI 215 — Rất xấu)!', 'warning', 4500);
      } else {
        this.showToast('Đã khôi phục dữ liệu không khí AQI thực tế từ Open-Meteo!', 'info', 3500);
      }
    }
  }

  // Cập nhật widget thời tiết trung tâm
  async updateWeather() {
    const city = this.citiesConfig[this.currentCity];
    const w = await window.weatherService.getWeather(city.lat, city.lng, city.name);
    this.latestCityWeather = w;
    this._renderWeatherPill(city, w);
    this.syncSmartDefaultAvoidLevel();
  }

  setWardWeatherVisible(nextState, { showToast = true, flyIfZoomedOut = true } = {}) {
    const city = this.citiesConfig[this.currentCity];
    const chkWeather = document.getElementById('chk-layer-weather');
    const chip = document.getElementById('chip-weather-toggle');

    if (nextState) {
      const currentZoom = window.mapEngine.map ? window.mapEngine.map.getZoom() : 14;
      if (flyIfZoomedOut && Math.round(currentZoom) < 13 && window.mapEngine.map && city) {
        window.mapEngine.map.flyTo([city.lat, city.lng], 13.5);
      }

      if ((!window.mapEngine.allWeatherStations || window.mapEngine.allWeatherStations.length === 0) && window.weatherService) {
        const instantStations = window.weatherService.getInstantStationsSnapshot(this.currentCity, true);
        if (Array.isArray(instantStations) && instantStations.length > 0) {
          if (!Array.isArray(this.latestWeatherStations) || this.latestWeatherStations.length === 0) {
            this.latestWeatherStations = instantStations;
          }
          window.mapEngine.allWeatherStations = instantStations;
        }
      }

      window.mapEngine.toggleWeather(true);
      if (chkWeather) chkWeather.checked = true;
      chip?.classList.add('active');
      if (showToast) {
        this.showToast('Đã bật hiển thị thời tiết các phường', 'info');
      }

      const stations = window.mapEngine.allWeatherStations || [];
      const sampleTs = stations[0]?.updated_at ? new Date(stations[0].updated_at).getTime() : 0;
      const needsRefresh = stations.length === 0 || Boolean(stations[0]?.isBaseline) || (sampleTs > 0 && Date.now() - sampleTs > 2 * 60 * 1000);
      if (needsRefresh) {
        this.updateWeatherStations();
      }
    } else {
      window.mapEngine.toggleWeather(false);
      if (chkWeather) chkWeather.checked = false;
      chip?.classList.remove('active');
      if (showToast) {
        this.showToast('Đã ẩn trạm thời tiết các phường', 'info');
      }
    }
  }

  // Cập nhật và vẽ các trạm thời tiết quận huyện trực tiếp lên bản đồ
  async updateWeatherStations() {
    try {
      const stations = await window.weatherService.getMultiStationWeather(this.currentCity);
      const enrichedStations = (typeof window.weatherService.enrichStationsWithAqi === 'function')
        ? window.weatherService.enrichStationsWithAqi(
          stations,
          this.currentCity,
          this.liveData?.trafficIncidents || [],
          this.liveData?.airHazards || []
        )
        : stations;
      this.latestWeatherStations = enrichedStations;
      window.mapEngine.renderWeatherStations(enrichedStations);
      if (typeof window.mapEngine.renderAqiOverlay === 'function') {
        window.mapEngine.renderAqiOverlay(enrichedStations, this.latestCityAirQuality);
      }
      console.log(`[Cloud Weather] Đã cập nhật ${enrichedStations.length} trạm thời tiết tại ${this.currentCity}`);

      // [CLIENT HYDROLOGICAL ENGINE]: Khi không có Server SSE stream, tự suy diễn độ ngập ngay trên trình duyệt
      if (!this.isSseConnected && window.weatherService && typeof window.weatherService.computeFloodPointsFromWeather === 'function') {
        const rawFloods = this.liveData.floodPoints || [];
        const updatedFloods = window.weatherService.computeFloodPointsFromWeather(
          rawFloods,
          stations,
          this.currentCity
        );
        this.liveData.floodPoints = updatedFloods;

        // Cập nhật ngay lớp bản đồ và bảng thống kê nếu đang xem hiện tại (không bật giả lập)
        if (this.currentPredictionOffset === 0 && !this.isSimulationMode) {
          const cityFloods = updatedFloods.filter(f => f.city === this.currentCity);
          window.mapEngine.renderFloodPoints(cityFloods);
          this.updateStatsCounters();
        }
      }

      this.syncSmartDefaultAvoidLevel();

      const streetsModal = document.getElementById('modal-hanoi-streets');
      if (streetsModal && streetsModal.classList.contains('open')) {
        this.filterHanoiStreets();
      }
    } catch (err) {
      console.warn('[Cloud Weather] Không thể vẽ trạm thời tiết:', err.message);
    }
  }

  // ==================== BỘ ĐIỀU KHIỂN CẬP NHẬT 24/24 TRÊN CLOUD ====================
  start247CloudSync() {
    this.remainingSeconds = this.syncIntervalSeconds;
    this.lastWeatherSync = Date.now();
    this.lastSyncTime = Date.now();

    // 1. Thử kết nối Server-Sent Events (SSE) nếu server fullstack khả dụng
    this.connectCloudStream();

    // 2. Vòng lặp đếm ngược giây tự động cập nhật liên tục 24/24
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    this.countdownTimer = setInterval(async () => {
      this.remainingSeconds--;

      const badge = document.getElementById('badge-countdown');
      if (badge) {
        badge.textContent = `${this.remainingSeconds}s`;
      }

      if (this.remainingSeconds <= 0) {
        this.remainingSeconds = this.syncIntervalSeconds;
        await this.syncFromCloud(false);
      }
    }, 1000);

    // 3. Quản lý trạng thái đóng/mở tab (Page Visibility API)
    document.addEventListener('visibilitychange', async () => {
      if (!document.hidden) {
        const now = Date.now();
        // Nếu người dùng quay lại tab sau hơn 20s, lập tức làm mới
        if (now - this.lastSyncTime > 20000) {
          console.log('[Cloud 24/7] Người dùng kích hoạt lại tab, làm mới ngay dữ liệu...');
          await this.syncFromCloud(true);
        }
      }
    });
  }

  async syncFromCloud(isManualOrFocus = false) {
    const badge = document.getElementById('badge-countdown');
    if (badge) badge.textContent = 'Đang tải...';

    const prevCount = (this.liveData.floodPoints || []).length;

    // 1. Tải dữ liệu rốn ngập & kẹt xe mới nhất (nếu SSE đang kết nối ổn định thì không cần poll lại API)
    if (!this.isSseConnected || isManualOrFocus) {
      await this.fetchLiveData();
    }

    // 2. Làm mới radar thời tiết & chất lượng không khí mỗi 2 phút
    const now = Date.now();
    if (now - this.lastWeatherSync >= 120000 || isManualOrFocus) {
      await Promise.allSettled([
        this.updateWeather(),
        this.updateAirQuality(),
        this.updateWeatherStations()
      ]);
      this.lastWeatherSync = now;
    }

    // 3. Thông báo cho người dùng
    const currentCount = (this.liveData.floodPoints || []).length;
    if (currentCount > prevCount && prevCount > 0) {
      this.showToast('Hệ thống vừa cập nhật thêm điểm ngập mới!', 'warning');
    } else if (isManualOrFocus) {
      this.showToast('Đã đồng bộ dữ liệu thời tiết & giao thông mới nhất từ Cloud 24/7!', 'info');
    }

    this.lastSyncTime = Date.now();
  }

  connectCloudStream() {
    if (!window.EventSource) return;
    try {
      const streamUrl = (typeof window !== 'undefined' && typeof window.getApiUrl === 'function')
        ? window.getApiUrl('/api/live-stream')
        : '/api/live-stream';
      const sse = new EventSource(streamUrl);
      let isInitialConnect = true;

      sse.onopen = () => {
        isInitialConnect = false;
        this.isSseConnected = true;
      };

      sse.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload && payload.data) {
            const incoming = payload.data;
            if (Array.isArray(incoming.floodPoints)) {
              incoming.floodPoints = incoming.floodPoints.filter(f => f.name !== 'Ngã tư Tràng Tiền - Hàng Bài');
            }
            if (window.crowdsourceService && typeof window.crowdsourceService.getLocalReports === 'function') {
              const localReports = window.crowdsourceService.getLocalReports();
              if (Array.isArray(localReports) && localReports.length > 0) {
                if (!incoming.floodPoints) incoming.floodPoints = [];
                if (!incoming.trafficIncidents) incoming.trafficIncidents = [];
                if (!incoming.airHazards) incoming.airHazards = [];
                localReports.forEach(report => {
                  if (report.type === 'flood') {
                    if (!incoming.floodPoints.some(f => f.id === report.id)) incoming.floodPoints.unshift(report);
                  } else if (report.type === 'air_hazard') {
                    if (!incoming.airHazards.some(a => a.id === report.id)) incoming.airHazards.unshift(report);
                  } else {
                    if (!incoming.trafficIncidents.some(t => t.id === report.id)) incoming.trafficIncidents.unshift(report);
                  }
                });
              }
            }
            this.liveData = incoming;
            this.renderAllData();
            // Reset đếm ngược 30s khi nhận cập nhật realtime
            this.remainingSeconds = this.syncIntervalSeconds;
            // Chỉ hiển thị toast khi có gói update mới, không hiện với gói init
            if (payload.type === 'update') {
              this.showToast('Cập nhật dữ liệu thời gian thực từ Cloud Server!', 'info', 3000);
            }
          }
        } catch (e) { }
      };

      sse.onerror = () => {
        this.isSseConnected = false;
        // Trên GitHub Pages tĩnh (không có backend Node), đóng SSE sau lần đầu thất bại
        if (isInitialConnect) {
          sse.close();
        }
      };
    } catch (e) { }
  }

  showToast(message, type = 'info', durationMs = 4000) {
    const container = document.getElementById('gm-toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `gm-toast toast-${type}`;
    toast.innerHTML = `
      <span>${message}</span>
      <button style="background: none; border: none; color: #fff; opacity: 0.7; cursor: pointer; font-size: 13px; font-weight: 600; line-height: 1;">Đóng</button>
    `;

    toast.querySelector('button')?.addEventListener('click', () => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    });

    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentElement) {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        setTimeout(() => toast.remove(), 300);
      }
    }, durationMs);
  }

  setMobileActiveTab(tabName) {
    document.querySelectorAll('.mobile-nav-item').forEach(btn => {
      if (btn.getAttribute('data-tab') === tabName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  /**
   * Mở ngăn kéo điều hướng bên trái (Google Maps-style Left Slide-Out Drawer).
   */
  openNavDrawer() {
    this.toggleNavDrawer(true);
  }

  /**
   * Đóng ngăn kéo điều hướng bên trái.
   */
  closeNavDrawer() {
    this.toggleNavDrawer(false);
  }

  /**
   * Chuyển đổi trạng thái mở/đóng cho ngăn kéo điều hướng bên trái.
   * @param {boolean} [forceState]
   */
  toggleNavDrawer(forceState) {
    const drawer = document.getElementById('gm-nav-drawer');
    const backdrop = document.getElementById('gm-nav-backdrop');
    const toggleBtn = document.getElementById('btn-nav-drawer-toggle');
    if (!drawer) return;

    const nextOpen = forceState !== undefined ? Boolean(forceState) : !this.isNavDrawerOpen;
    this.isNavDrawerOpen = nextOpen;

    drawer.classList.toggle('open', nextOpen);
    drawer.setAttribute('aria-hidden', nextOpen ? 'false' : 'true');
    if (backdrop) backdrop.classList.toggle('open', nextOpen);
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    document.body.classList.toggle('nav-drawer-open', nextOpen);

    if (nextOpen) {
      requestAnimationFrame(() => {
        document.getElementById('btn-close-nav-drawer')?.focus({ preventScroll: true });
      });
    } else if (drawer.contains(document.activeElement)) {
      toggleBtn?.focus({ preventScroll: true });
    }
  }

  /**
   * Đồng bộ giao diện Sáng/Tối toàn ứng dụng và lưu tùy chọn vào localStorage.
   * @param {boolean} isDark
   * @param {boolean} [persist=true]
   */
  applyTheme(isDark, persist = true) {
    const dark = Boolean(isDark);
    document.body.classList.toggle('dark-mode', dark);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');

    const chkDark = document.getElementById('chk-drawer-darkmode');
    if (chkDark) {
      chkDark.checked = dark;
      chkDark.setAttribute('aria-checked', dark ? 'true' : 'false');
    }

    if (persist) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('movesafe_dark_mode', dark ? '1' : '0');
        }
      } catch (_e) { }
    }
  }

  /**
   * Gắn toàn bộ sự kiện cho thanh tìm kiếm tối giản và ngăn kéo điều hướng bên trái.
   */
  bindNavDrawerEvents() {
    document.getElementById('btn-nav-drawer-toggle')?.addEventListener('click', () => {
      this.toggleNavDrawer();
    });

    document.getElementById('btn-close-nav-drawer')?.addEventListener('click', () => {
      this.closeNavDrawer();
    });

    document.getElementById('gm-nav-backdrop')?.addEventListener('click', () => {
      this.closeNavDrawer();
    });

    document.getElementById('btn-quick-directions')?.addEventListener('click', () => {
      this.closeNavDrawer();
      this.toggleDirectionsPanel(true);
    });

    document.getElementById('chk-drawer-darkmode')?.addEventListener('change', (e) => {
      const dark = Boolean(e.target?.checked);
      this.applyTheme(dark, true);
      this.showToast(
        dark ? 'Đã chuyển sang Giao diện Tối' : 'Đã chuyển sang Giao diện Sáng',
        'info',
        2000
      );
    });

    document.getElementById('row-drawer-darkmode')?.addEventListener('click', (e) => {
      if (e.target?.closest?.('.gm-drawer-switch')) return;
      document.getElementById('chk-drawer-darkmode')?.click();
    });

    document.getElementById('btn-drawer-quick-report')?.addEventListener('click', () => {
      this.closeNavDrawer();
      document.getElementById('modal-report')?.classList.add('open');
    });

    document.getElementById('btn-drawer-shortcut-tip')?.addEventListener('click', () => {
      this.closeNavDrawer();
      this.showToast('Mẹo nhanh: Nhấn Alt + M để mở/đóng menu bên trái, hoặc Esc để đóng bảng.', 'info', 4200);
    });

    const drawerAutoCloseIds = new Set([
      'btn-open-directions',
      'chip-commute-comfort',
      'chip-weather-toggle',
      'chip-aqi-toggle',
      'chip-ev-nearby',
      'chip-ev-all',
      'chip-food-places',
      'chip-hanoi-streets',
      'chip-urban-insights',
      'chip-flood-count',
      'chip-traffic-count',
      'chip-sos-rescue',
      'chip-ai-trigger',
    ]);
    document.getElementById('gm-nav-drawer')?.addEventListener('click', (e) => {
      const targetBtn = e.target?.closest?.('.gm-chip, button');
      if (!targetBtn) return;
      if (targetBtn.id === 'chip-ev-stations') {
        return; // Giữ mở drawer để người dùng nhìn/chọn 2 mục con trong Trạm Sạc
      }
      const shouldAutoClose = drawerAutoCloseIds.has(targetBtn.id) ||
        (window.innerWidth <= 768 && targetBtn.classList.contains('gm-chip'));
      if (shouldAutoClose) {
        this.closeNavDrawer();
      }
    });
  }

  closeOverlaysForMobileTab(except = '') {
    if (except !== 'route' && this.isDirectionsOpen) {
      this.toggleDirectionsPanel(false);
    }
    if (except !== 'ai') {
      window.aiChat?.close();
    }
    if (except !== 'place') {
      this.closePlaceDetailsCard();
    }
    if (except !== 'ev') {
      this.closeEVStationFinderPanel();
    }
    if (except !== 'hud' && this.isCommuteHudOpen) {
      this.toggleCommuteHud(false);
    }
    this.closeNavDrawer();
    const modalIds = [
      'modal-report',
      'modal-urban-insights',
      'modal-hanoi-streets',
      'modal-commute-comfort',
      'modal-sos-rescue',
      'modal-property-score',
      'modal-ev-location-required'
    ];
    modalIds.forEach(id => {
      if (id !== except) {
        document.getElementById(id)?.classList.remove('open');
      }
    });
  }

  toggleDirectionsPanel(forceState) {
    const panel = document.getElementById('gm-directions-panel');
    const searchBox = document.getElementById('gm-search-box');
    const isMobile = window.innerWidth <= 768;

    this.isDirectionsOpen = forceState !== undefined ? forceState : !this.isDirectionsOpen;

    if (this.isDirectionsOpen) {
      this.closeNavDrawer();
      this.closePlaceDetailsCard();
      panel.classList.add('open');
      panel.classList.remove('sheet-minimized');
      if (!isMobile) {
        if (searchBox) searchBox.style.display = 'none';
      }
      this.setMobileActiveTab('route');
    } else {
      panel.classList.remove('open');
      panel.classList.remove('sheet-minimized');
      if (searchBox) searchBox.style.display = 'flex';
      this.setMobileActiveTab('explore');
    }
  }

  bindEvents() {
    this.bindNavDrawerEvents();

    // 1. Nút chỉ đường
    document.getElementById('btn-open-directions')?.addEventListener('click', () => {
      this.toggleDirectionsPanel(true);
      const originInput = document.getElementById('gm-route-origin');
      const destInput = document.getElementById('gm-route-dest');
      if (originInput?.value.trim() && destInput?.value.trim()) {
        this.calculateSmartRoute();
      }
    });

    document.getElementById('btn-close-directions')?.addEventListener('click', () => {
      this.toggleDirectionsPanel(false);
    });

    // 1b. Thanh kéo thu gọn/mở rộng Bottom Sheet trên điện thoại
    const sheetHandle = document.getElementById('directions-sheet-handle');
    if (sheetHandle) {
      sheetHandle.addEventListener('click', () => {
        const panel = document.getElementById('gm-directions-panel');
        if (panel) panel.classList.toggle('sheet-minimized');
      });

      let touchStartY = 0;
      sheetHandle.addEventListener('touchstart', (e) => {
        touchStartY = e.touches[0].clientY;
      }, { passive: true });

      sheetHandle.addEventListener('touchend', (e) => {
        const deltaY = e.changedTouches[0].clientY - touchStartY;
        const panel = document.getElementById('gm-directions-panel');
        if (!panel) return;
        if (deltaY > 35) {
          // Vuốt xuống -> thu gọn
          panel.classList.add('sheet-minimized');
        } else if (deltaY < -35) {
          // Vuốt lên -> mở rộng
          panel.classList.remove('sheet-minimized');
        }
      }, { passive: true });
    }

    // 1c. Thanh điều hướng dưới cùng cho Điện thoại (Mobile Bottom Navigation Bar)
    document.getElementById('mnav-explore')?.addEventListener('click', () => {
      this.closeOverlaysForMobileTab('');
      this.setMobileActiveTab('explore');
    });

    document.getElementById('mnav-route')?.addEventListener('click', () => {
      this.closeOverlaysForMobileTab('route');
      this.toggleDirectionsPanel(true);
      const originVal = document.getElementById('gm-route-origin')?.value?.trim();
      const destVal = document.getElementById('gm-route-dest')?.value?.trim();
      if (originVal && destVal && !this.lastRouteResult) {
        this.calculateSmartRoute();
      }
    });

    document.getElementById('mnav-report')?.addEventListener('click', () => {
      this.closeOverlaysForMobileTab('modal-report');
      document.getElementById('modal-report')?.classList.add('open');
      this.setMobileActiveTab('report');
    });

    document.getElementById('mnav-ev')?.addEventListener('click', async () => {
      this.closeOverlaysForMobileTab('ev');
      const ok = await this.locateAndFindNearestEV({ requireGPS: true });
      this.setMobileActiveTab(ok ? 'ev' : 'explore');
    });

    // Thanh thao tác nhanh Smartphone cho người đang di chuyển (Thumb-Zone)
    document.getElementById('btn-mobile-ev-near')?.addEventListener('click', () => {
      this.locateAndFindNearestEV({ requireGPS: true });
    });

    document.getElementById('btn-mobile-flex-route')?.addEventListener('click', () => {
      this.toggleDirectionsPanel(true);
      const viaRow = document.getElementById('field-row-via');
      if (viaRow) viaRow.style.display = 'flex';
      this.showToast('Chế độ lộ trình linh hoạt: Có thể thêm điểm ghé qua & đổi 7 loại xe', 'info', 3000);
    });

    document.getElementById('btn-mobile-hud-toggle')?.addEventListener('click', () => {
      this.toggleCommuteHud();
    });

    document.getElementById('btn-exit-hud')?.addEventListener('click', () => {
      this.toggleCommuteHud(false);
    });

    document.getElementById('btn-hud-find-ev')?.addEventListener('click', () => {
      this.locateAndFindNearestEV({ requireGPS: true });
    });

    document.getElementById('btn-hud-reroute')?.addEventListener('click', () => {
      if (this.routeLocations?.origin && this.routeLocations?.destination) {
        this.calculateSmartRoute();
        this.showToast('Đang cập nhật lộ trình né ngập & né tắc mới nhất...', 'info', 2500);
      } else {
        this.toggleDirectionsPanel(true);
      }
    });

    // Bảng Trạm Sạc EV & e-Scooter Thông Minh (Mục tiêu 2)
    document.getElementById('btn-close-ev-finder')?.addEventListener('click', () => {
      this.closeEVStationFinderPanel();
    });

    document.getElementById('ev-finder-filters')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.ev-filter-pill');
      if (!btn) return;
      document.querySelectorAll('.ev-filter-pill').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      this._evFinderFilter = btn.getAttribute('data-ev-filter') || 'all';
      this.renderEVFinderList();
    });

    // Nút bật/tắt ô nhập Điểm ghé qua linh hoạt (+ Ghé qua - Mục tiêu 1)
    document.getElementById('btn-toggle-via-waypoint')?.addEventListener('click', () => {
      const viaRow = document.getElementById('field-row-via');
      const viaInput = document.getElementById('gm-route-via');
      if (!viaRow) return;
      const isHidden = viaRow.style.display === 'none' || !viaRow.style.display;
      viaRow.style.display = isHidden ? 'flex' : 'none';
      if (isHidden && viaInput) {
        viaInput.focus();
      } else if (!isHidden) {
        this.clearViaWaypoint();
      }
    });

    document.getElementById('mnav-ai')?.addEventListener('click', () => {
      this.closeOverlaysForMobileTab('ai');
      window.aiChat?.toggle();
      if (window.aiChat?.isOpen) {
        this.setMobileActiveTab('ai');
      } else {
        this.setMobileActiveTab('explore');
      }
    });

    document.getElementById('mnav-insights')?.addEventListener('click', () => {
      this.closeOverlaysForMobileTab('modal-urban-insights');
      this.openUrbanInsightsModal();
      this.setMobileActiveTab('insights');
    });

    // 2. Ô tìm kiếm chính & Gợi ý địa chỉ thông minh (Autocomplete) & Nút Xóa nhanh
    const searchInput = document.getElementById('gm-search-input');
    const btnClearSearch = document.getElementById('btn-clear-search');
    const mainDropdown = document.getElementById('dropdown-main-search');
    let mainSearchDebounce = null;

    searchInput?.addEventListener('input', () => {
      const val = searchInput.value.trim();
      if (btnClearSearch) {
        btnClearSearch.style.display = val.length > 0 ? 'inline-flex' : 'none';
      }
      clearTimeout(mainSearchDebounce);
      if (val.length < 2) {
        this.renderQuickDiscoveryDropdown();
        return;
      }
      mainSearchDebounce = setTimeout(() => {
        this.renderMainSearchSuggestions(val);
      }, 240);
    });

    searchInput?.addEventListener('focus', () => {
      const val = searchInput.value.trim();
      if (val.length >= 2) {
        this.renderMainSearchSuggestions(val);
      } else {
        this.renderQuickDiscoveryDropdown();
      }
    });

    searchInput?.addEventListener('click', () => {
      const val = searchInput.value.trim();
      if (val.length < 2) {
        this.renderQuickDiscoveryDropdown();
      }
    });

    btnClearSearch?.addEventListener('click', () => {
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      btnClearSearch.style.display = 'none';
      if (mainDropdown) mainDropdown.style.display = 'none';
    });

    searchInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        if (mainDropdown) mainDropdown.style.display = 'none';
        this.handleSearch(searchInput.value.trim());
      } else if (e.key === 'Escape') {
        searchInput.value = '';
        if (btnClearSearch) btnClearSearch.style.display = 'none';
        if (mainDropdown) mainDropdown.style.display = 'none';
        searchInput.blur();
      }
    });

    document.getElementById('btn-search-trigger')?.addEventListener('click', () => {
      if (mainDropdown) mainDropdown.style.display = 'none';
      this.handleSearch(searchInput?.value.trim() || '');
    });

    document.addEventListener('click', (e) => {
      if (mainDropdown && !e.target.closest('#gm-search-box')) {
        mainDropdown.style.display = 'none';
      }
    });

    // 3. Category Chips
    document.getElementById('chip-weather-toggle')?.addEventListener('click', () => {
      this.setWardWeatherVisible(!window.mapEngine.weatherVisible, { showToast: true, flyIfZoomedOut: true });
    });

    document.getElementById('chip-aqi-toggle')?.addEventListener('click', () => {
      this.setAqiLayerVisible(!window.mapEngine.aqiVisible, { showToast: true });
    });

    document.getElementById('chip-flood-count')?.addEventListener('click', () => {
      const activeFloods = this.getCurrentFloods().filter(f => f.depth_cm > 0 && f.danger_level !== 'safe');

      if (activeFloods.length > 0) {
        // Có ngập: Bay camera đến điểm ngập sâu nhất
        const worst = [...activeFloods].sort((a, b) => (b.depth_cm || 0) - (a.depth_cm || 0))[0];
        window.mapEngine.map.flyTo([worst.lat, worst.lng], 16);
        const prefix = this.currentPredictionOffset > 0 ? `[Dự báo +${this.currentPredictionOffset}h]` : (this.isSimulationMode ? '[Kịch bản Giả lập]' : 'Cảnh báo:');
        this.showToast(`${prefix} Đang theo dõi rốn ngập sâu: ${worst.name} (${worst.depth_cm}cm)`, 'danger');
      } else {
        // Khô ráo, nước đã rút
        this.showToast(this.currentPredictionOffset > 0
          ? `AI Dự báo sau +${this.currentPredictionOffset}h: Toàn thành phố khô ráo, không có điểm ngập úng.`
          : 'Toàn thành phố hiện tại tạnh ráo! Nước tại các rốn ngập đã rút hoàn toàn, lưu thông an toàn.', 'info', 5000);
      }
    });

    document.getElementById('chip-traffic-count')?.addEventListener('click', () => {
      const cityTraffics = this.getCurrentTraffics();
      const activeJams = cityTraffics.filter(t => t.isJam === true);

      if (activeJams.length > 0) {
        window.mapEngine.map.flyTo([activeJams[0].lat, activeJams[0].lng], 15);
        this.showToast(`Điểm ùn tắc giao thông: ${activeJams[0].description}`, 'warning');
      } else {
        const roadworks = cityTraffics.filter(t => t.type === 'roadwork' || t.type === 'road_closure');
        if (roadworks.length > 0) {
          window.mapEngine.map.flyTo([roadworks[0].lat, roadworks[0].lng], 15);
          this.showToast(`Đường phố thông thoáng! Ghi nhận ${roadworks.length} điểm rào chắn thi công bảo trì (Vệ tinh TomTom v5).`, 'info', 5000);
        } else {
          this.showToast(this.currentPredictionOffset > 0
            ? `AI Dự báo sau +${this.currentPredictionOffset}h: Tuyến đường toàn thành phố thông thoáng, không có điểm kẹt xe!`
            : 'Giao thông toàn thành phố thông thoáng! Vận tốc trung bình 45-60 km/h, không có điểm kẹt xe.', 'info', 5000);
        }
      }
    });

    document.getElementById('chip-ai-trigger')?.addEventListener('click', () => {
      window.aiChat.toggle();
    });

    // 4. Chọn thành phố -> Cập nhật lại bản đồ, thời tiết trung tâm và thời tiết trạm các quận
    document.getElementById('city-select-gm')?.addEventListener('change', async (e) => {
      this.currentCity = e.target.value;
      const hanoiStreetsChip = document.getElementById('chip-hanoi-streets');
      if (hanoiStreetsChip) {
        hanoiStreetsChip.style.display = (this.currentCity === 'hanoi') ? 'flex' : 'none';
      }

      if (this.isSimulationMode) {
        this.generateRandomSimulatedFloods(this.currentCity);
      }
      const city = this.citiesConfig[this.currentCity];
      window.mapEngine.flyToCity(city);
      this.resetCityRouteDefaults();
      this.updateCommutePlacesLabel();
      this.syncSmartDefaultAvoidLevel();
      await Promise.allSettled([
        this.updateWeather(),
        this.updateAirQuality(),
        this.updateWeatherStations()
      ]);

      const chkEv = document.getElementById('chk-layer-ev');
      const chipEv = document.getElementById('chip-ev-stations');

      if ((chkEv && chkEv.checked) || (chipEv && chipEv.classList.contains('active'))) {
        if (window.mapEngine && window.mapEngine.toggleEV) {
          await window.mapEngine.toggleEV(true, true);
        }
      }

      const chipFood = document.getElementById('chip-food-places');
      if (chipFood && chipFood.classList.contains('active')) {
        const topSpots = this.getAllFoodSpots().filter(sp => !sp.city || sp.city === this.currentCity);
        if (window.mapEngine && typeof window.mapEngine.renderFoodPlaces === 'function') {
          window.mapEngine.renderFoodPlaces(topSpots.slice(0, 30));
        }
      }
      if (this.currentPredictionOffset > 0) {
        await this.applyPredictionOffset(this.currentPredictionOffset);
      } else {
        this.renderAllData();
      }
      if (this.isDirectionsOpen) {
        this.calculateSmartRoute();
      }
    });

    // 4b. Chip Xu hướng & VOV Giao thông
    document.getElementById('chip-urban-insights')?.addEventListener('click', () => {
      this.openUrbanInsightsModal();
    });

    // 4c. Cụm Trạm sạc xe điện (Mục cha + 2 mục con xổ ra khi chạm/hover, cả 3 đều bật/tắt được)
    const evDrawerGroup = document.getElementById('ev-drawer-group');
    const chipEvParent = document.getElementById('chip-ev-stations');
    const chipEvNearby = document.getElementById('chip-ev-nearby');
    const chipEvAll = document.getElementById('chip-ev-all');

    const syncEVDrawerUI = (visible, mode = 'default') => {
      const isVisible = Boolean(visible);
      if (chipEvParent) chipEvParent.classList.toggle('active', isVisible);
      if (chipEvNearby) {
        const nearbyActive = isVisible && mode === 'nearby';
        chipEvNearby.classList.toggle('active', nearbyActive);
        chipEvNearby.setAttribute('aria-pressed', String(nearbyActive));
      }
      if (chipEvAll) {
        const allActive = isVisible && mode === 'all';
        chipEvAll.classList.toggle('active', allActive);
        chipEvAll.setAttribute('aria-pressed', String(allActive));
      }
      const chkEv = document.getElementById('chk-layer-ev');
      if (chkEv) chkEv.checked = isVisible;
    };
    this.syncEVDrawerUI = syncEVDrawerUI;

    if (evDrawerGroup && chipEvParent) {
      evDrawerGroup.addEventListener('mouseenter', () => {
        evDrawerGroup.classList.add('is-open');
        chipEvParent.setAttribute('aria-expanded', 'true');
      });
      evDrawerGroup.addEventListener('mouseleave', () => {
        evDrawerGroup.classList.remove('is-open');
        chipEvParent.setAttribute('aria-expanded', 'false');
      });
    }

    chipEvParent?.addEventListener('click', async () => {
      const isNowActive = !chipEvParent.classList.contains('active');
      if (isNowActive) {
        if (window.mapEngine?.setEVDisplayMode) {
          window.mapEngine.setEVDisplayMode('default');
        }
        if (window.mapEngine?.toggleEV) {
          await window.mapEngine.toggleEV(true);
        }
        syncEVDrawerUI(true, 'default');
        const count = window.mapEngine?._evStationsData?.length || 0;
        this.showToast(`Đang hiển thị ${count || 'mạng lưới'} trạm sạc & tủ đổi pin tại ${this.getCityName(this.currentCity)}`, 'info', 2500);
      } else {
        if (window.mapEngine?.toggleEV) {
          await window.mapEngine.toggleEV(false);
        }
        this.closeEVStationFinderPanel();
        syncEVDrawerUI(false, 'default');
        this.showToast('Đã tắt lớp trạm sạc xe điện', 'info', 1800);
      }
      if (window.innerWidth <= 768 && evDrawerGroup) {
        evDrawerGroup.classList.toggle('is-open', isNowActive);
        chipEvParent.setAttribute('aria-expanded', String(isNowActive));
      }
    });

    chipEvNearby?.addEventListener('click', async () => {
      const isCurrentlyActive = chipEvNearby.classList.contains('active') && window.mapEngine?.evVisible;
      if (isCurrentlyActive) {
        if (window.mapEngine?.toggleEV) {
          await window.mapEngine.toggleEV(false);
        }
        this.closeEVStationFinderPanel();
        syncEVDrawerUI(false, 'default');
        this.showToast('Đã tắt chế độ Trạm sạc theo vị trí', 'info', 1800);
        return;
      }

      // Bắt buộc phải bật GPS / cấp quyền vị trí mới được bật "Trạm sạc theo vị trí"
      const ok = await this.locateAndFindNearestEV({ requireGPS: true });
      if (!ok) {
        syncEVDrawerUI(Boolean(window.mapEngine?.evVisible), window.mapEngine?.evDisplayMode || 'default');
      }
    });

    chipEvAll?.addEventListener('click', async () => {
      const isCurrentlyActive = chipEvAll.classList.contains('active') && window.mapEngine?.evVisible;
      if (isCurrentlyActive) {
        if (window.mapEngine?.toggleEV) {
          await window.mapEngine.toggleEV(false);
        }
        syncEVDrawerUI(false, 'default');
        this.showToast('Đã tắt chế độ Hiện toàn bộ trạm sạc', 'info', 1800);
        return;
      }

      this._evDrawerMode = 'all';
      this.closeEVStationFinderPanel();
      if (window.mapEngine?.setEVDisplayMode) {
        window.mapEngine.setEVDisplayMode('all');
      }
      if (window.mapEngine?.toggleEV) {
        await window.mapEngine.toggleEV(true);
      }
      syncEVDrawerUI(true, 'all');
      const count = window.mapEngine?._evStationsData?.length || 0;
      this.showToast(`Đang hiển thị toàn bộ ${count} trạm sạc & tủ đổi pin trên bản đồ`, 'info', 2600);
    });

    // 4c2. Chip Quán ăn & Cà phê giải trí (Bật/Tắt trực tiếp trên thanh công cụ)
    document.getElementById('chip-food-places')?.addEventListener('click', () => {
      const chip = document.getElementById('chip-food-places');
      const isNowActive = !chip.classList.contains('active');
      chip.classList.toggle('active', isNowActive);

      if (isNowActive) {
        const topSpots = this.getAllFoodSpots().filter(sp => !sp.city || sp.city === this.currentCity);
        if (window.mapEngine && typeof window.mapEngine.renderFoodPlaces === 'function') {
          window.mapEngine.renderFoodPlaces(topSpots.slice(0, 30));
        }
        this.showToast(`Đang hiển thị ${Math.min(30, topSpots.length)} điểm ăn uống, cafe & giải trí tại ${this.getCityName(this.currentCity)}`, 'info', 3000);
      } else {
        if (window.mapEngine && typeof window.mapEngine.clearFoodPlaces === 'function') {
          window.mapEngine.clearFoodPlaces();
        }
        this.showToast('Đã ẩn các điểm ăn uống & cafe', 'info', 1800);
      }
    });

    document.getElementById('btn-close-urban-insights')?.addEventListener('click', () => {
      document.getElementById('modal-urban-insights')?.classList.remove('open');
      window.aiChat?.stopSpeaking();
      if (!this.isDirectionsOpen && !window.aiChat?.isOpen) this.setMobileActiveTab('explore');
    });

    // 4d. Bảng Chỉ Số Thoải Mái Khi Đi Đường (Commute Comfort & 15P Nowcasting)
    document.getElementById('gm-weather-pill')?.addEventListener('click', () => {
      this.openCommuteComfortModal();
    });

    document.getElementById('chip-commute-comfort')?.addEventListener('click', () => {
      this.openCommuteComfortModal();
    });

    document.getElementById('btn-comfort-refresh')?.addEventListener('click', () => {
      const lat = this._comfortTarget?.lat;
      const lng = this._comfortTarget?.lng;
      const name = this._comfortTarget?.name;
      this.openCommuteComfortModal(lat, lng, name);
      this.showToast('Đang cập nhật chỉ số thoải mái & 15P Nowcasting...', 'info', 2000);
    });

    document.getElementById('btn-comfort-route')?.addEventListener('click', () => {
      document.getElementById('modal-commute-comfort')?.classList.remove('open');
      this.toggleDirectionsPanel(true);
      if (this._comfortTarget && typeof this._comfortTarget.lat === 'number') {
        this.routeToLocation(this._comfortTarget.lat, this._comfortTarget.lng, this._comfortTarget.name);
        this.showToast(`Đang tìm lộ trình râm mát & né ngập đến ${this._comfortTarget.name}!`, 'info', 3500);
      } else {
        this.showToast('Đã mở chỉ đường. Hãy chọn điểm đến để hệ thống tìm lộ trình râm mát & né ngập!', 'info', 3500);
      }
    });

    // 5. Nút tìm đường trong bảng Directions
    document.getElementById('btn-find-route-submit')?.addEventListener('click', () => {
      this.calculateSmartRoute();
    });

    // Chuyển phương tiện (Xe máy / Ô tô / Xe điện)
    document.querySelectorAll('.gm-mode-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.gm-mode-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.currentVehicle = tab.getAttribute('data-mode');

        // Tự động bật layer Trạm sạc nếu chọn xe điện
        const evLayerItem = document.getElementById('layer-item-ev');
        if (this.currentVehicle === 'ebike' || this.currentVehicle === 'ecar') {
          if (evLayerItem) evLayerItem.style.display = 'flex';
          if (window.mapEngine.setEVDisplayMode) window.mapEngine.setEVDisplayMode('default');
          if (window.mapEngine.toggleEV) {
            window.mapEngine.toggleEV(true);
            this.showToast('Đã kích hoạt lớp bản đồ Trạm sạc xe điện', 'info', 2500);
          }
          if (typeof this.syncEVDrawerUI === 'function') this.syncEVDrawerUI(true, 'default');
        } else {
          if (evLayerItem) evLayerItem.style.display = 'none';
          const chkEv = document.getElementById('chk-layer-ev');
          if (chkEv && chkEv.checked) {
            if (window.mapEngine.toggleEV) window.mapEngine.toggleEV(false);
            if (typeof this.syncEVDrawerUI === 'function') this.syncEVDrawerUI(false, 'default');
          }
        }

        this.calculateSmartRoute();
      });
    });

    // Lắng nghe thanh trượt dự báo giao thông
    const predictionSlider = document.getElementById('traffic-prediction-slider');
    if (predictionSlider) {
      predictionSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        const labels = ['Hiện tại', '+1 Giờ tới', '+2 Giờ tới', '+3 Giờ tới'];
        const labelEl = document.getElementById('prediction-time-label');
        if (labelEl) labelEl.textContent = labels[val];
        this.currentPredictionOffset = val;
      });
      predictionSlider.addEventListener('change', async (e) => {
        const val = parseInt(e.target.value, 10);
        await this.applyPredictionOffset(val);
        if (this.isDirectionsOpen) {
          this.calculateSmartRoute();
        }
      });
    }

    // 5b. Bộ chọn 3 mức độ tránh né
    document.querySelectorAll('.gm-avoidance-option').forEach(option => {
      option.addEventListener('click', () => {
        const lvl = parseInt(option.getAttribute('data-level'), 10);
        this.userSelectedAvoidLevel = true;
        this.setAvoidanceLevelUI(lvl, {
          text: 'Tùy chỉnh thủ công',
          mode: 'mode-manual'
        });

        // Tự động tính lại đường nếu panel đang mở
        if (this.isDirectionsOpen) {
          this.calculateSmartRoute();
        }
      });
    });

    // 6. Cụm nút điều khiển góc dưới bên phải
    document.getElementById('btn-gm-zoom-in')?.addEventListener('click', () => window.mapEngine.zoomIn());
    document.getElementById('btn-gm-zoom-out')?.addEventListener('click', () => window.mapEngine.zoomOut());
    document.getElementById('btn-gm-locate')?.addEventListener('click', () => {
      if (!navigator.geolocation) {
        this.showToast('Trình duyệt không hỗ trợ định vị GPS.', 'warning', 2500);
        return;
      }
      navigator.geolocation.getCurrentPosition(p => {
        if (window.mapEngine) {
          window.mapEngine._userLocation = { lat: p.coords.latitude, lng: p.coords.longitude };
          window.mapEngine.map?.flyTo([p.coords.latitude, p.coords.longitude], 16);
        }
      }, () => {
        this.showToast('Chưa bật hoặc bị từ chối quyền vị trí (GPS).', 'warning', 3000);
      });
    });

    // Bấm vào pill Cloud Live 24/7 để làm mới tức thì
    document.getElementById('gm-live-status-pill')?.addEventListener('click', () => {
      this.syncFromCloud(true);
    });

    // Nút làm mới dữ liệu từ Bot
    document.getElementById('btn-gm-bot-refresh')?.addEventListener('click', async () => {
      try {
        this.showToast('Đang kích hoạt Bot quét dữ liệu mới từ các nguồn...', 'info', 2500);
        // Gọi server crawl trước
        try {
          const refreshUrl = (typeof window !== 'undefined' && typeof window.getApiUrl === 'function')
            ? window.getApiUrl('/api/bot/refresh')
            : '/api/bot/refresh';
          const resp = await fetch(refreshUrl, { method: 'POST' });
          if (resp.status === 429) {
            const data = await resp.json().catch(() => ({}));
            this.showToast(`${data.message || 'Vui lòng đợi thêm giây lát trước khi quét lại.'}`, 'warning', 4000);
            return;
          }
        } catch (e) { }

        // Sau đó sync dữ liệu mới về giao diện
        await this.syncFromCloud(true);
      } catch (err) { }
    });

    // Menu bật tắt lớp bản đồ
    const layerMenu = document.getElementById('gm-layer-menu');
    document.getElementById('btn-gm-layers')?.addEventListener('click', () => {
      layerMenu.classList.toggle('open');
    });

    document.getElementById('chk-layer-traffic')?.addEventListener('change', (e) => {
      window.mapEngine.toggleTraffic(e.target.checked);
    });
    document.getElementById('chk-layer-flood')?.addEventListener('change', (e) => {
      window.mapEngine.toggleFloods(e.target.checked);
    });
    document.getElementById('chk-layer-weather')?.addEventListener('change', (e) => {
      this.setWardWeatherVisible(Boolean(e.target.checked), { showToast: false, flyIfZoomedOut: true });
    });
    document.getElementById('chk-layer-aqi')?.addEventListener('change', (e) => {
      this.setAqiLayerVisible(Boolean(e.target.checked), { showToast: false });
    });
    document.getElementById('chk-layer-aqi-sim')?.addEventListener('change', (e) => {
      this.setAqiSimulationMode(Boolean(e.target.checked), true);
    });
    document.getElementById('chk-sensitive-group')?.addEventListener('change', (e) => {
      if (window.weatherService && typeof window.weatherService.setSensitiveGroupMode === 'function') {
        window.weatherService.setSensitiveGroupMode(Boolean(e.target.checked));
      }
      this.syncSmartDefaultAvoidLevel();
      this.updateAirQuality();
      this.openCommuteComfortModal(this._comfortTarget?.lat, this._comfortTarget?.lng, this._comfortTarget?.name);
    });
    document.getElementById('chk-layer-satellite')?.addEventListener('change', (e) => {
      window.mapEngine.switchBaseMap(e.target.checked ? 'satellite' : 'standard');
    });
    document.getElementById('chk-layer-ev')?.addEventListener('change', (e) => {
      const checked = Boolean(e.target.checked);
      if (!checked) {
        this.closeEVStationFinderPanel();
        if (window.mapEngine?.toggleEV) window.mapEngine.toggleEV(false);
        if (typeof this.syncEVDrawerUI === 'function') this.syncEVDrawerUI(false, 'default');
      } else {
        if (window.mapEngine?.setEVDisplayMode) window.mapEngine.setEVDisplayMode('default');
        if (window.mapEngine?.toggleEV) window.mapEngine.toggleEV(true);
        if (typeof this.syncEVDrawerUI === 'function') this.syncEVDrawerUI(true, 'default');
      }
    });

    // 6b. Nút gạt Chế độ Giả lập (Simulation Mode) ở góc trên bên phải
    document.getElementById('chk-simulation-mode')?.addEventListener('change', (e) => {
      this.setSimulationMode(e.target.checked, true);
    });

    // Toggle Giả lập trong menu Lớp Bản Đồ
    document.getElementById('chk-layer-simulation')?.addEventListener('change', (e) => {
      this.setSimulationMode(e.target.checked, true);
    });

    // Bấm vào card chứa nút gạt ở góc phải trên để toggle
    document.getElementById('mode-toggle-container')?.addEventListener('click', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.classList.contains('gm-slider')) return;
      this.setSimulationMode(!this.isSimulationMode, true);
    });

    // Nút [Demo Né ngập 1-Click] trên Floating Banner
    document.getElementById('btn-demo-flood-route')?.addEventListener('click', () => {
      this.triggerOneClickFloodDemo();
    });

    // Nút [Đổi kịch bản] trên Floating Banner
    document.getElementById('btn-reroll-simulation')?.addEventListener('click', () => {
      this.rerollSimulation();
    });

    // Nút [Tắt giả lập] trên Floating Banner
    document.getElementById('btn-exit-simulation')?.addEventListener('click', () => {
      this.setSimulationMode(false, true);
    });

    // Click lên bản đồ sẽ tự động đóng AI chat, menu lớp hoặc chọn điểm đi/đến (hoặc hiện POI)
    window.mapEngine.map?.on('click', async (e) => {
      document.getElementById('gm-layer-menu')?.classList.remove('open');

      const lat = e.latlng.lat;
      const lng = e.latlng.lng;

      // 1-Click Spatial Radar Lens: Chấm Bản Đồ Hỏi AI Ngay (Đột phá 6.5)
      if (window.aiChat && window.aiChat.isPickingSpatialPoint) {
        window.aiChat.analyzePickedMapPoint(lat, lng);
        return;
      }

      // Chỉ đóng AI chat trên màn hình điện thoại/tablet nhỏ khi click bản đồ
      if (window.innerWidth < 1100 && window.aiChat && window.aiChat.isOpen) {
        window.aiChat.close();
      }

      if (this.pickingLocationType) {
        const type = this.pickingLocationType;
        this.stopPickLocationOnMap();

        this.showToast('Đang xác định ngõ ngách, địa chỉ...', 'info');

        try {
          const addrInfo = await window.geocodingService.reverseGeocode(lat, lng);
          this.selectLocation(type, {
            title: addrInfo.title,
            subtitle: addrInfo.subtitle,
            fullAddress: addrInfo.fullAddress,
            lat,
            lng
          });
          this.showToast(`Đã chọn: ${addrInfo.title}`, 'info');
        } catch (err) {
          this.selectLocation(type, {
            title: `Tọa độ [${lat.toFixed(4)}, ${lng.toFixed(4)}]`,
            subtitle: 'Vị trí trên bản đồ',
            fullAddress: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
            lat,
            lng
          });
        }
      } else {
        // Click chọn địa điểm tự do như Google Maps -> Mở Bảng thông tin địa điểm chi tiết linh hoạt theo loại địa điểm
        if (this._tempClickMarker) window.mapEngine.map.removeLayer(this._tempClickMarker);

        // 1. Quét đối chiếu nhanh với CSDL nội bộ: Ẩm thực, Trú mưa, Trạm sạc EV
        const allSpots = this.getAllFoodSpots();
        let matchedSpot = null;
        let minD = 0.035; // 35 mét (đảm bảo bắt trúng khi click vào nhãn POI/quán ăn trên bản đồ) (thu hẹp bán kính để không nuốt nhầm quán lân cận)
        for (const sp of allSpots) {
          if (sp.lat && sp.lng) {
            const d = this._calcDistanceKm(lat, lng, sp.lat, sp.lng);
            if (d < minD) {
              minD = d;
              matchedSpot = sp;
            }
          }
        }

        // Kiểm tra Trú mưa / Bãi gửi xe cao ráo
        if (!matchedSpot) {
          const shelters = this.getSafeSheltersByCity(this.currentCity);
          for (const sh of shelters) {
            if (sh.lat && sh.lng) {
              const d = this._calcDistanceKm(lat, lng, sh.lat, sh.lng);
              if (d < 0.045) { // 45 mét
                matchedSpot = {
                  isPoi: true,
                  type: 'shelter',
                  category: 'Điểm trú mưa & Cứu hộ',
                  name: sh.name,
                  subtitle: sh.address,
                  address: sh.address,
                  lat: sh.lat,
                  lng: sh.lng,
                  phone: sh.hotline || '114',
                  openingHours: 'Mở cửa 24/7 khi mưa bão ngập lụt',
                  price: null,
                  rating: 4.8,
                  reviewsCount: 45
                };
                break;
              }
            }
          }
        }

        // Kiểm tra Trạm sạc xe điện / Đổi pin
        if (!matchedSpot) {
          const evStations = (window.mapEngine && window.mapEngine._evStationsData) || [];
          for (const st of evStations) {
            if (st.lat && st.lng) {
              const d = this._calcDistanceKm(lat, lng, st.lat, st.lng);
              if (d < 0.040) { // 40 mét
                matchedSpot = {
                  isPoi: true,
                  type: 'ev',
                  category: 'Trạm sạc xe điện / Đổi pin',
                  name: st.name || 'Trạm sạc xe điện',
                  subtitle: st.address || 'Trạm sạc công cộng',
                  address: st.address || 'Hà Nội',
                  lat: st.lat,
                  lng: st.lng,
                  openingHours: 'Hoạt động 24/7',
                  price: null,
                  rating: 4.7,
                  reviewsCount: 32
                };
                break;
              }
            }
          }
        }

        if (matchedSpot) {
          const pinLat = lat; // Đóng băng ghim đỏ chuẩn xác 100% tại điểm click chuột
          const pinLng = lng;
          const icon = L.divIcon({
            className: 'gm-marker-container',
            html: `<div class="gm-route-pin pin-dest" style="cursor: pointer; box-shadow: 0 4px 14px rgba(234, 88, 12, 0.4);">•</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15]
          });
          this._tempClickMarker = L.marker([pinLat, pinLng], { icon }).addTo(window.mapEngine.map);
          this._tempClickMarker.on('click', () => this.openPlaceDetailsCard(matchedSpot));
          this.openPlaceDetailsCard(matchedSpot);
          return;
        }

        // 2. Nếu là vị trí tự do, đặt marker xoay nhẹ và gọi reverseGeocodeSmart (tự động nhận diện POI lân cận <25m hoặc Số nhà / Tuyến đường)
        this._tempClickMarker = L.marker([lat, lng], {
          icon: L.divIcon({ className: 'gm-temp-click-icon', html: '<div class="spinner"></div>' })
        }).addTo(window.mapEngine.map);

        try {
          const smartPlace = (window.geocodingService && typeof window.geocodingService.reverseGeocodeSmart === 'function')
            ? await window.geocodingService.reverseGeocodeSmart(lat, lng)
            : await window.geocodingService.reverseGeocode(lat, lng);

          // Thay thế icon spinner bằng pin đỏ Google Maps
          if (this._tempClickMarker) window.mapEngine.map.removeLayer(this._tempClickMarker);
          const icon = L.divIcon({
            className: 'gm-marker-container',
            html: `<div class="gm-route-pin pin-dest" style="cursor: pointer;">•</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15]
          });
          this._tempClickMarker = L.marker([lat, lng], { icon }).addTo(window.mapEngine.map);
          this._tempClickMarker.on('click', () => this.openPlaceDetailsCard(smartPlace));

          this.openPlaceDetailsCard(smartPlace);
        } catch (err) {
          const fallbackData = {
            name: `Tọa độ [${lat.toFixed(4)}, ${lng.toFixed(4)}]`,
            address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
            lat,
            lng,
            type: 'address',
            category: 'Địa chỉ',
            subtitle: 'Khu vực đô thị',
            plusCode: window.geocodingService ? window.geocodingService.getPlusCode(lat, lng) : `7PH7+${Math.floor(lat * 100) % 100} Hà Nội`,
            rating: null,
            reviewsCount: null,
            price: null,
            openingHours: null
          };
          this.openPlaceDetailsCard(fallbackData);
        }
      }
    });

    // 7. Modals: Báo cáo & Cài đặt
    const reportModal = document.getElementById('modal-report');
    document.getElementById('btn-gm-open-report')?.addEventListener('click', () => reportModal?.classList.add('open'));
    document.getElementById('btn-close-report')?.addEventListener('click', () => {
      reportModal?.classList.remove('open');
      if (!this.isDirectionsOpen && !window.aiChat?.isOpen) this.setMobileActiveTab('explore');
    });

    // Toggle hiển thị mực nước khi đổi loại sự cố
    document.getElementById('report-type')?.addEventListener('change', (e) => {
      const depthGroup = document.getElementById('group-report-depth');
      if (depthGroup) {
        depthGroup.style.display = (e.target.value === 'flood') ? 'block' : 'none';
      }
    });

    // Lấy vị trí GPS cho form báo cáo
    document.getElementById('btn-report-current-gps')?.addEventListener('click', () => {
      if (!navigator.geolocation) {
        this.showToast('Trình duyệt không hỗ trợ định vị GPS', 'warning');
        return;
      }
      this.showToast('Đang xác định tọa độ GPS của bạn...', 'info');
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const latInput = document.getElementById('report-lat');
        const lngInput = document.getElementById('report-lng');
        const coordDisplay = document.getElementById('report-coord-display');
        const locInput = document.getElementById('report-location-name');

        if (latInput) latInput.value = lat;
        if (lngInput) lngInput.value = lng;
        if (coordDisplay) {
          coordDisplay.textContent = `Đã ghim tọa độ GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
          coordDisplay.style.display = 'block';
        }

        // Tự động reverse geocode điền tên đường
        try {
          const addr = await window.geocodingService.reverseGeocode(lat, lng);
          if (locInput && addr && addr.title) {
            locInput.value = addr.title;
          }
        } catch (e) { }

        this.showToast('Đã lấy tọa độ GPS chính xác!', 'info');
      }, (err) => {
        this.showToast('Không thể lấy vị trí GPS: ' + err.message, 'warning');
      });
    });

    document.getElementById('form-report')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = document.querySelector('#form-report button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Đang gửi...';
      }

      try {
        const name = (document.getElementById('report-location-name')?.value || '').trim() || 'Điểm ngập';
        const depth = parseInt(document.getElementById('report-depth')?.value, 10) || 30;
        const type = document.getElementById('report-type')?.value || 'flood';

        let targetLat = parseFloat(document.getElementById('report-lat')?.value) || null;
        let targetLng = parseFloat(document.getElementById('report-lng')?.value) || null;

        // Định vị tọa độ chính xác bằng tên đường trong thành phố hiện tại nếu chưa có GPS
        if ((targetLat === null || targetLng === null) && window.geocodingService && name.length >= 2) {
          try {
            const cityCenter = this.citiesConfig[this.currentCity] || this.citiesConfig.hanoi;
            const geoMatches = await window.geocodingService.searchAddresses(name, {
              city: this.currentCity,
              center: cityCenter,
              limit: 1
            });
            if (geoMatches && geoMatches.length > 0) {
              targetLat = geoMatches[0].lat;
              targetLng = geoMatches[0].lng;
            }
          } catch (geoErr) {
            console.warn('Không thể geocode tên địa điểm báo cáo:', geoErr);
          }
        }

        // Nếu không tìm thấy qua geocoding, dùng tâm bản đồ hiện tại (không dùng jitter ngẫu nhiên)
        if (targetLat === null || targetLng === null) {
          const center = window.mapEngine.map.getCenter();
          targetLat = center.lat;
          targetLng = center.lng;
        }

        const res = await window.crowdsourceService.submitReport({
          locationName: name,
          city: this.currentCity,
          lat: targetLat,
          lng: targetLng,
          type,
          depth_cm: depth
        });

        if (res && res.success) {
          reportModal?.classList.remove('open');
          const form = document.getElementById('form-report');
          if (form) form.reset();
          if (type === 'flood' && parseInt(depth, 10) >= 20) {
            this.showToast('Đã ghim điểm ngập sâu! Đang gợi ý điểm gửi xe cao ráo & cứu hộ gần bạn nhất...', 'warning', 4500);
            setTimeout(() => {
              this.openSosRescueModal(targetLat, targetLng, name);
            }, 600);
          } else {
            this.showToast('Báo cáo của bạn đã được xác thực và ghim lên bản đồ!', 'info');
          }
        } else {
          this.showToast('Không thể gửi báo cáo: ' + (res?.message || 'Lỗi không xác định'), 'warning');
        }
      } catch (err) {
        console.error('Lỗi khi gửi báo cáo sự cố:', err);
        this.showToast('Có lỗi xảy ra khi gửi báo cáo: ' + err.message, 'danger');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Gửi Báo Cáo';
        }
      }
    });

    // 8. Modal Danh mục đường lớn & Thời tiết các phường Hà Nội
    document.getElementById('chip-hanoi-streets')?.addEventListener('click', () => {
      this.openHanoiStreetsModal();
    });

    document.getElementById('btn-close-hanoi-streets')?.addEventListener('click', () => {
      this.closeHanoiStreetsModal();
    });

    document.getElementById('modal-hanoi-streets')?.addEventListener('click', (e) => {
      if (e.target && e.target.id === 'modal-hanoi-streets') {
        this.closeHanoiStreetsModal();
      }
    });

    document.querySelectorAll('#district-filter-chips .dist-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#district-filter-chips .dist-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        this.selectedStreetsDistrict = chip.getAttribute('data-district') || 'all';
        this.filterHanoiStreets();
      });
    });

    document.getElementById('input-search-streets')?.addEventListener('input', () => {
      this.filterHanoiStreets();
    });

    document.getElementById('btn-reset-streets-filter')?.addEventListener('click', () => {
      const input = document.getElementById('input-search-streets');
      if (input) input.value = '';
      this.selectedStreetsDistrict = 'all';
      document.querySelectorAll('#district-filter-chips .dist-chip').forEach(c => {
        c.classList.toggle('active', c.getAttribute('data-district') === 'all');
      });
      this.renderHanoiStreetsCards('all', '');
    });

    // 9. Phím tắt toàn cục Escape (Đóng modal, drawer, menu và hủy thao tác)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const openModal = document.querySelector('.modal-overlay.open');
        if (openModal) {
          openModal.classList.remove('open');
          if (openModal.id === 'modal-urban-insights' && window.aiChat) {
            window.aiChat.stopSpeaking();
          }
          if (!this.isDirectionsOpen && !window.aiChat?.isOpen) this.setMobileActiveTab('explore');
          return;
        }
        if (this.isNavDrawerOpen) {
          this.closeNavDrawer();
          return;
        }
        if (window.aiChat && window.aiChat.isOpen) {
          window.aiChat.close();
          this.setMobileActiveTab('explore');
          return;
        }
        const layerMenu = document.getElementById('gm-layer-menu');
        if (layerMenu && layerMenu.classList.contains('open')) {
          layerMenu.classList.remove('open');
          return;
        }
        if (this.pickingLocationType) {
          this.stopPickLocationOnMap();
          return;
        }
        const dirPanel = document.getElementById('gm-directions-panel');
        if (dirPanel && dirPanel.classList.contains('open') && window.innerWidth <= 768) {
          this.toggleDirectionsPanel(false);
          return;
        }
      } else if (e.altKey && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        this.toggleNavDrawer();
      }
    });

    // 10. Bấm ra ngoài (Backdrop click) để đóng tất cả Modals
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.classList.remove('open');
          if (overlay.id === 'modal-urban-insights' && window.aiChat) {
            window.aiChat.stopSpeaking();
          }
          if (!this.isDirectionsOpen && !window.aiChat?.isOpen) this.setMobileActiveTab('explore');
        }
      });
    });

    // 11. Bấm ra ngoài để đóng Menu Lớp bản đồ
    document.addEventListener('pointerdown', (e) => {
      const layerMenu = document.getElementById('gm-layer-menu');
      const btnLayers = document.getElementById('btn-gm-layers');
      if (layerMenu && layerMenu.classList.contains('open')) {
        if (!layerMenu.contains(e.target) && !btnLayers?.contains(e.target)) {
          layerMenu.classList.remove('open');
        }
      }
    });
  }

  // ==================== QUẢN LÝ DANH MỤC ĐƯỜNG LỚN & PHƯỜNG HÀ NỘI ====================
  openHanoiStreetsModal() {
    const modal = document.getElementById('modal-hanoi-streets');
    if (!modal) return;
    modal.classList.add('open');
    this.selectedStreetsDistrict = 'all';
    const input = document.getElementById('input-search-streets');
    if (input) input.value = '';

    document.querySelectorAll('#district-filter-chips .dist-chip').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-district') === 'all');
    });

    this.renderHanoiStreetsCards('all', '');
  }

  closeHanoiStreetsModal() {
    const modal = document.getElementById('modal-hanoi-streets');
    if (modal) modal.classList.remove('open');
  }

  filterHanoiStreets() {
    const input = document.getElementById('input-search-streets');
    const keyword = input ? input.value.trim().toLowerCase() : '';
    this.renderHanoiStreetsCards(this.selectedStreetsDistrict || 'all', keyword);
  }

  renderHanoiStreetsCards(filterDistrict = 'all', keyword = '') {
    const container = document.getElementById('streets-cards-container');
    if (!container) return;

    const wardsData = window.HANOI_WARDS_DATA || [];
    if (!wardsData || wardsData.length === 0) {
      container.innerHTML = `
        <div style="padding: 30px; text-align: center; color: #5f6368;">
          Đang tải dữ liệu mạng lưới đường và các phường Hà Nội...
        </div>
      `;
      return;
    }

    const filtered = wardsData.filter(ward => {
      if (filterDistrict !== 'all' && ward.district !== filterDistrict) {
        return false;
      }
      if (keyword) {
        const nameMatch = ward.name.toLowerCase().includes(keyword);
        const distMatch = ward.district.toLowerCase().includes(keyword);
        const streetMatch = (ward.mainStreets || []).some(st => st.toLowerCase().includes(keyword));
        const hotspotMatch = (ward.trafficHotspots || []).some(h => h.toLowerCase().includes(keyword));
        if (!nameMatch && !distMatch && !streetMatch && !hotspotMatch) {
          return false;
        }
      }
      return true;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; padding: 40px 20px; text-align: center; color: #5f6368;">
          <div style="font-weight: 600; font-size: 15px; color: #202124;">Không tìm thấy phường hoặc tuyến đường khớp với "${keyword}"</div>
          <div style="font-size: 13px; margin-top: 4px;">Hãy thử tìm kiếm với tên đường (VD: Cầu Diễn, Hoàng Công Chất, Đức Diễn...) hoặc chọn quận khác.</div>
        </div>
      `;
      return;
    }

    const stations = (this.liveData?.weatherStations?.hanoi && this.liveData.weatherStations.hanoi.length > 0)
      ? this.liveData.weatherStations.hanoi
      : (this.latestWeatherStations || (window.mapEngine ? window.mapEngine.allWeatherStations : []) || []);
    const stationMap = new Map();
    stations.forEach(st => {
      stationMap.set(st.name, st);
    });

    let html = '';
    filtered.forEach(ward => {
      const liveWeather = stationMap.get(ward.name);
      const temp = liveWeather ? liveWeather.temp : 26;
      const desc = liveWeather ? liveWeather.description : 'Khô ráo';
      const risk = liveWeather ? (liveWeather.floodRisk || { level: 'safe', text: 'Khô ráo' }) : { level: 'safe', text: 'Khô ráo' };
      const riskBadgeClass = risk.level === 'danger' ? 'danger' : (risk.level === 'warning' ? 'warning' : 'safe');

      const streetsTags = (ward.mainStreets || []).map(st => `
        <span class="ward-card-street-tag" 
              title="Bấm để kiểm tra chi tiết tuyến đường ${st}"
              onclick="window.appState && window.appState.searchStreetFromWard('${st.replace(/'/g, "\\'")}', '${ward.name.replace(/'/g, "\\'")}')">
          ${st}
        </span>
      `).join('');

      let hotspotsHtml = '';
      if (ward.trafficHotspots && ward.trafficHotspots.length > 0) {
        hotspotsHtml = `
          <div class="ward-card-hotspots">
            <strong>Giao cắt trọng điểm:</strong> ${ward.trafficHotspots.join(' • ')}
          </div>
        `;
      }

      let floodNoteHtml = '';
      if (ward.floodVulnerability) {
        floodNoteHtml = `
          <div class="ward-card-flood">
            <strong>Lưu ý úng ngập:</strong> ${ward.floodVulnerability}
          </div>
        `;
      }

      html += `
        <div class="ward-card ${ward.isHub ? 'hub-card' : ''}">
          <div class="ward-card-header">
            <div>
              <div class="ward-card-title">
                ${ward.name}
                ${ward.isHub ? '<span style="font-size: 10px; background: #e8f0fe; color: #1a73e8; padding: 1px 6px; border-radius: 4px; font-weight: 600;">Trung tâm</span>' : ''}
              </div>
              <div class="ward-card-sub">Quận ${ward.district} • Hà Nội</div>
            </div>
            <div class="ward-weather-pill weather-pill-${riskBadgeClass}">
              <span>${temp}°C</span>
              <span>•</span>
              <span style="font-weight: 500;">${desc}</span>
              ${Number.isFinite(Number(w?.aqi)) ? `<span style="margin-left:4px; padding:1px 6px; border-radius:999px; font-size:10px; font-weight:700; background:${w.aqiColor || '#10b981'}; color:#fff;">AQI ${Math.round(w.aqi)}</span>` : ''}
            </div>
          </div>

          <div style="font-size: 11px; font-weight: 600; color: #5f6368; margin-bottom: 4px; text-transform: uppercase;">
            Các trục đường huyết mạch (${(ward.mainStreets || []).length} tuyến):
          </div>
          <div class="ward-card-streets">
            ${streetsTags}
          </div>

          ${hotspotsHtml}
          ${floodNoteHtml}

          <div class="ward-card-footer">
            <button class="btn-card-map" 
                    onclick="window.appState && window.appState.flyToWardFromCard(${ward.lat}, ${ward.lng}, '${ward.name.replace(/'/g, "\\'")}')">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polygon points="12 8 8 12 12 16 12 8"></polygon></svg>
              Bản Đồ
            </button>
            <button class="btn-card-weather" 
                    title="Xem dự báo thời tiết 15P và nhiệt độ mặt đường tại ${ward.name}"
                    onclick="window.appState && window.appState.openCommuteComfortModal(${ward.lat}, ${ward.lng}, 'Phường ${ward.name.replace(/'/g, "\\'")}')">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"></path></svg>
              Dự Báo 15P
            </button>
            <button class="btn-card-property" 
                    title="Chấm điểm an cư, nguy cơ ngập lụt và hạ tầng tại ${ward.name}"
                    onclick="window.appState && window.appState.openPropertyAnalyzerModal(${ward.lat}, ${ward.lng}, 'Phường ${ward.name.replace(/'/g, "\\'")}')">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>
              Khảo Sát An Cư
            </button>
            <button class="btn-card-route" 
                    title="Chỉ đường đến ${ward.name}"
                    onclick="window.appState && window.appState.routeToWardFromCard(${ward.lat}, ${ward.lng}, '${ward.name.replace(/'/g, "\\'")}')">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 11 22 2 13 21 11 13 3 11"></polygon></svg>
              Đến Đây
            </button>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  async flyToWardFromCard(lat, lng, wardName) {
    this.closeHanoiStreetsModal();
    if (this.currentCity !== 'hanoi') {
      this.currentCity = 'hanoi';
      const citySelect = document.getElementById('city-select-gm');
      if (citySelect) citySelect.value = 'hanoi';
      const city = this.citiesConfig['hanoi'];
      window.mapEngine.flyToCity(city);
      await this.updateWeatherStations();
    }

    window.mapEngine.map.flyTo([lat, lng], 15);
    this.showToast(`Đã chuyển góc nhìn đến ${wardName}`, 'info');

    setTimeout(() => {
      if (window.mapEngine && typeof window.mapEngine.openWardPopup === 'function') {
        window.mapEngine.openWardPopup(lat, lng);
      }
    }, 600);
  }

  askAiAboutWard(wardName, district) {
    this.closeHanoiStreetsModal();
    window.aiChat.open();
    window.aiChat.sendMessage(`Tình hình thời tiết, các trục đường lớn và điểm kẹt xe ngập úng tại ${wardName}, Quận ${district} hiện nay thế nào?`);
  }

  routeToWardFromCard(lat, lng, wardName) {
    this.closeHanoiStreetsModal();
    if (this.currentCity !== 'hanoi') {
      this.currentCity = 'hanoi';
      const citySelect = document.getElementById('city-select-gm');
      if (citySelect) citySelect.value = 'hanoi';
    }
    this.routeToLocation(lat, lng, `${wardName}, Hà Nội`);
  }

  async searchStreetFromWard(streetName, wardName) {
    this.closeHanoiStreetsModal();
    if (this.currentCity !== 'hanoi') {
      this.currentCity = 'hanoi';
      const citySelect = document.getElementById('city-select-gm');
      if (citySelect) citySelect.value = 'hanoi';
      await this.updateWeatherStations();
    }
    const ward = (window.HANOI_WARDS_DATA || []).find(w => w.name === wardName);
    if (ward && window.mapEngine?.map) {
      window.mapEngine.map.flyTo([ward.lat, ward.lng], 15, { duration: 1.0 });
    }
    const searchInput = document.getElementById('gm-search-input');
    if (searchInput) searchInput.value = `${streetName}, ${wardName}`;
    this.showToast(`Đã định vị trục đường: ${streetName} (${wardName})`, 'info', 4000);
    window.aiChat.open();
    window.aiChat.sendMessage(`Tình hình giao thông, ngập nước và lộ trình lưu thông trên đường ${streetName} qua khu vực ${wardName} như thế nào?`);
  }

  detectHotspotCoords(text) {
    if (!text) return null;
    const lower = text.toLowerCase();
    const HOTSPOTS = [
      { keys: ['ngã tư sở', 'nga tu so'], name: 'Nút giao Ngã Tư Sở', lat: 21.0015, lng: 105.8197 },
      { keys: ['cầu giấy', 'cau giay', 'xuân thủy', 'xuan thuy'], name: 'Trục Cầu Giấy - Xuân Thủy', lat: 21.0335, lng: 105.7942 },
      { keys: ['nguyễn trãi', 'nguyen trai', 'khuất duy tiến'], name: 'Nút giao Nguyễn Trãi - Khuất Duy Tiến', lat: 20.9982, lng: 105.8115 },
      { keys: ['vành đai 3', 'vanh dai 3', 'phạm hùng', 'pham hung'], name: 'Đường Vành Đai 3 - Phạm Hùng', lat: 21.0175, lng: 105.7838 },
      { keys: ['thái hà', 'thai ha', 'chùa bộc', 'chua boc'], name: 'Nút giao Thái Hà - Chùa Bộc', lat: 21.0089, lng: 105.8245 },
      { keys: ['giải phóng', 'giai phong', 'bến xe giáp bát'], name: 'Trục Giải Phóng - Bến xe Giáp Bát', lat: 20.9812, lng: 105.8423 },
      { keys: ['kim mã', 'kim ma', 'liễu giai'], name: 'Nút giao Liễu Giai - Kim Mã', lat: 21.0321, lng: 105.8127 },
      { keys: ['trần duy hưng', 'tran duy hung', 'hoàng minh giám'], name: 'Trần Duy Hưng - Trung Hòa', lat: 21.0063, lng: 105.7955 },
      { keys: ['phạm văn đồng', 'pham van dong', 'cổ nhuế'], name: 'Trục Phạm Văn Đồng - Cổ Nhuế', lat: 21.0505, lng: 105.7812 },
      { keys: ['tố hữu', 'to huu', 'lê văn lương', 'le van luong'], name: 'Trục Lê Văn Lương - Tố Hữu', lat: 20.9985, lng: 105.7925 },
      { keys: ['định công', 'dinh cong', 'hoàng mai'], name: 'Cầu Định Công - Hoàng Mai', lat: 20.9855, lng: 105.8362 },
      { keys: ['mỹ đình', 'my dinh', 'lê đức thọ'], name: 'Khu vực Sân Vận Động Mỹ Đình', lat: 21.0204, lng: 105.7639 },
      { keys: ['long biên', 'long bien', 'cổ linh'], name: 'Cổ Linh - Cầu Vĩnh Tuy', lat: 21.0268, lng: 105.8992 }
    ];

    for (const h of HOTSPOTS) {
      if (h.keys.some(k => lower.includes(k))) {
        return h;
      }
    }
    return null;
  }

  focusHotspotFromVov(lat, lng, label) {
    const modal = document.getElementById('modal-urban-insights');
    if (modal) modal.classList.remove('open');
    if (window.mapEngine && window.mapEngine.map) {
      window.mapEngine.map.flyTo([lat, lng], 16, { animate: true, duration: 1.0 });
      if (this.searchResultMarker) {
        window.mapEngine.map.removeLayer(this.searchResultMarker);
      }
      const icon = L.divIcon({
        className: 'gm-marker-container',
        html: `<div class="gm-route-pin pin-origin" style="background: #d93025; box-shadow: 0 0 14px rgba(217,48,37,0.6); display:flex; align-items:center; justify-content:center; color:#fff; font-weight:800; font-size:12px;">!</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });
      this.searchResultMarker = L.marker([lat, lng], { icon }).addTo(window.mapEngine.map);
      this.searchResultMarker.bindPopup(`
        <div style="font-family: var(--font-family); min-width: 220px; padding: 4px;">
          <div style="font-size: 11px; font-weight: 700; color: #d93025; text-transform: uppercase;">Điểm nóng VOV Giao Thông</div>
          <div style="font-weight: 700; font-size: 13.5px; color: #0f172a; margin: 4px 0;">${label}</div>
          <button onclick="window.appState && window.appState.avoidHotspotFromVov(${lat}, ${lng}, '${label.replace(/'/g, "\\'")}')" 
            style="margin-top: 6px; width: 100%; padding: 6px 10px; background: #1a73e8; color: #ffffff; border: none; border-radius: 6px; font-size: 11.5px; font-weight: 600; cursor: pointer;">
            Tìm đường tránh né điểm này
          </button>
        </div>
      `).openPopup();
      this.showToast(`Đã định vị điểm nóng VOV: ${label}`, 'warning', 4000);
    }
  }

  avoidHotspotFromVov(lat, lng, label = '') {
    const roadName = String(label || '')
      .replace(/^(?:nút giao|trục|đường|khu vực|cầu)\s+/i, '')
      .split(/[-–(,]/)[0]
      .trim();
    if (!Array.isArray(this.currentAvoidRoads)) this.currentAvoidRoads = [];
    if (roadName && !this.currentAvoidRoads.some(r => r.toLowerCase() === roadName.toLowerCase())) {
      this.currentAvoidRoads.push(roadName);
    }
    if (window.mapEngine?.map) window.mapEngine.map.closePopup();
    this.toggleDirectionsPanel(true);

    if (this.routeLocations?.origin && this.routeLocations?.destination) {
      this.showToast(`Đã thêm "${roadName || label}" vào danh sách né đường và đang tính lại lộ trình vòng tránh!`, 'info', 4000);
      this.calculateSmartRoute();
    } else {
      this.showToast(`Đã ghi nhận né "${roadName || label}". Hãy chọn Điểm đi và Điểm đến để hệ thống tìm đường vòng tránh!`, 'info', 4500);
    }
  }

  async openUrbanInsightsModal() {
    const modal = document.getElementById('modal-urban-insights');
    if (!modal) return;
    modal.classList.add('open');

    // 0. Render tóm tắt Không khí (US AQI hiện tại vs TB 3 ngày & dự báo +3h)
    const urbanAqEl = document.getElementById('urban-aqi-summary');
    if (urbanAqEl) {
      const aq = this.latestCityAirQuality || window.weatherService?.getInstantAqiSnapshot?.(this.currentCity);
      const cityName = this.citiesConfig[this.currentCity]?.name || 'Đô thị';
      if (aq && Number.isFinite(Number(aq.aqi))) {
        const aqiNow = Math.round(aq.aqi);
        const cat = aq.category || window.weatherService?.classifyAqi?.(aqiNow) || { label: 'Trung bình', color: '#eab308' };
        const avg3d = Number.isFinite(Number(aq.avg3dAqi)) ? Math.round(aq.avg3dAqi) : aqiNow;
        const fcArr = Array.isArray(aq.forecastAqi) && aq.forecastAqi.length >= 3 ? aq.forecastAqi : [aqiNow, aqiNow, aqiNow];
        urbanAqEl.innerHTML = `
          <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
            <strong style="font-size:13.5px;">Chất lượng Không khí (${cityName})</strong>
            <span style="background:${cat.color}; color:#fff; font-size:11px; font-weight:700; padding:2px 9px; border-radius:999px;">US AQI ${aqiNow} • ${cat.label}</span>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:12px; font-size:12px;">
            <span>PM2.5: <strong>${aq.pm25 || '--'} µg/m³</strong> (${aq.whoRatio || '--'}x WHO)</span>
            <span>TB 3 ngày: <strong>AQI ${avg3d}</strong></span>
            <span>Dự báo: <strong>+1h ${Math.round(fcArr[0])}</strong> → <strong>+2h ${Math.round(fcArr[1])}</strong> → <strong>+3h ${Math.round(fcArr[2])}</strong></span>
          </div>
        `;
      } else {
        urbanAqEl.textContent = `Chưa có số liệu US AQI mới nhất cho ${cityName}.`;
      }
    }

    // 1. Render tin tức VOV
    const vovContainer = document.getElementById('vov-news-list');
    if (vovContainer) {
      const news = this.liveData.vovTrafficNews || [];
      if (news.length === 0) {
        vovContainer.innerHTML = '<div style="color: #5f6368;">Hiện tại không có tin tức ùn tắc phát thanh khẩn cấp.</div>';
      } else {
        vovContainer.innerHTML = news.map(item => {
          const title = item.title || 'Tin giao thông';
          const content = item.summary || item.content || '';
          const fullText = `${title}. ${content}`;
          const hotspot = this.detectHotspotCoords(fullText);
          const mapBtn = hotspot ? `
            <button class="gm-btn-tts" 
                    style="flex-shrink: 0; margin-top: 2px; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe;"
                    onclick="window.appState && window.appState.focusHotspotFromVov(${hotspot.lat}, ${hotspot.lng}, '${hotspot.name.replace(/'/g, "\\'")}')"
                    title="Xem điểm nóng giao thông này trên bản đồ">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
              <span>Bản đồ</span>
            </button>
          ` : '';

          return `
            <div style="border-bottom: 1px solid #e8eaed; padding: 8px 0; display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;">
              <div style="flex: 1;">
                <div style="font-weight: 700; color: #202124;">${title}</div>
                <div style="color: #5f6368; font-size: 11px; margin-top: 2px;">${content}</div>
                <div style="color: #1a73e8; font-size: 10px; margin-top: 3px;">Nguồn: VOV Giao thông 91MHz</div>
              </div>
              <div style="display: flex; gap: 4px; flex-shrink: 0;">
                ${mapBtn}
                <button class="gm-btn-tts" 
                        style="flex-shrink: 0; margin-top: 2px;"
                        onclick="window.aiChat && window.aiChat.toggleSpeakText(this, decodeURIComponent('${encodeURIComponent(fullText)}'))"
                        title="Đọc bằng giọng nói tiếng Việt">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
                  <span>Đọc tin</span>
                </button>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // 2. Render biểu đồ xu hướng 7 ngày từ SupabaseService
    const chartContainer = document.getElementById('historical-trends-chart');
    if (chartContainer && window.supabaseService) {
      try {
        const hist = await window.supabaseService.getHistoricalTrends(this.currentCity, 7);
        const series = hist.timeSeries || [];
        if (series.length === 0) {
          chartContainer.innerHTML = `
            <div style="color: #5f6368; text-align: center; padding: 20px;">
              Chỉ số ùn tắc trung bình 7 ngày tại ${this.citiesConfig[this.currentCity]?.name || 'đô thị'}: <strong>Cấp độ 2.4/5.0 (Mức trung bình nhẹ)</strong><br>
              <span style="font-size: 11px;">Giờ cao điểm ghi nhận ùn ứ nhiều nhất: 07:30 - 08:45 và 17:15 - 18:30 hàng ngày.</span>
            </div>
          `;
        } else {
          chartContainer.innerHTML = `
            <div style="display: flex; align-items: flex-end; gap: 8px; height: 120px; padding-top: 10px;">
              ${series.slice(-7).map(item => {
            const lvl = item.congestion_level || 2;
            const height = Math.min(100, lvl * 20);
            const dateStr = item.recorded_at ? new Date(item.recorded_at).toLocaleDateString('vi-VN', { weekday: 'short' }) : '';
            return `
                  <div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px;">
                    <span style="font-size: 10px; font-weight: 700; color: #1a73e8;">${lvl}</span>
                    <div style="width: 100%; height: ${height}%; background: ${lvl >= 4 ? '#d93025' : (lvl >= 3 ? '#f9ab00' : '#1e8e3e')}; border-radius: 4px 4px 0 0;"></div>
                    <span style="font-size: 10px; color: #5f6368;">${dateStr}</span>
                  </div>
                `;
          }).join('')}
            </div>
          `;
        }
      } catch (e) {
        chartContainer.innerHTML = '<div style="color: #5f6368;">Chưa thể nạp chuỗi thời gian Supabase.</div>';
      }
    }
  }

  // Quy đổi chỉ số US AQI sang vị trí phần trăm tương ứng 6 phân khúc đều nhau trên thanh scale
  _calcAqiScalePercent(aqi) {
    const val = Math.max(0, Math.min(500, Number(aqi) || 0));
    const segWidth = 100 / 6;
    const brackets = [
      [0, 50],
      [51, 100],
      [101, 150],
      [151, 200],
      [201, 300],
      [301, 500]
    ];
    for (let i = 0; i < brackets.length; i++) {
      const [lo, hi] = brackets[i];
      if (val <= hi) {
        const prevHi = i === 0 ? 0 : brackets[i - 1][1];
        const ratio = Math.max(0, Math.min(1, (val - prevHi) / Math.max(1, hi - prevHi)));
        return Math.max(2, Math.min(98, Number(((i + ratio) * segWidth).toFixed(1))));
      }
    }
    return 98;
  }

  // Mở modal Chỉ số Thoải Mái Khi Đi Đường (Commute Comfort & 15P Nowcasting)
  async openCommuteComfortModal(targetLat = null, targetLng = null, targetName = null) {
    const modal = document.getElementById('modal-commute-comfort');
    if (!modal) return;
    modal.classList.add('open');

    const city = this.citiesConfig[this.currentCity] || { lat: 21.0285, lng: 105.8542, name: 'Hà Nội' };
    const lat = typeof targetLat === 'number' ? targetLat : city.lat;
    const lng = typeof targetLng === 'number' ? targetLng : city.lng;
    const cityName = targetName || city.name;
    this._comfortTarget = { lat, lng, name: cityName };

    const subTitle = document.getElementById('comfort-location-subtitle');
    if (subTitle) {
      subTitle.textContent = `Khu vực: ${cityName} • Cập nhật dữ liệu thời gian thực từ Open-Meteo`;
    }

    const scoreNum = document.getElementById('comfort-score-num');
    const statusBadge = document.getElementById('comfort-status-badge');
    const adviceQuote = document.getElementById('comfort-advice-quote');
    if (statusBadge) statusBadge.textContent = 'Đang phân tích thời tiết mặt đường...';
    if (adviceQuote) adviceQuote.textContent = 'Đang kết nối Open-Meteo và tính toán chỉ số cảm nhận nhiệt mặt đường...';

    if (!window.weatherService || typeof window.weatherService.getCommuteComfortData !== 'function') {
      if (adviceQuote) adviceQuote.textContent = 'Dịch vụ phân tích thời tiết đang khởi động, vui lòng thử lại sau.';
      return;
    }

    try {
      const data = await window.weatherService.getCommuteComfortData(lat, lng, cityName);
      if (!data) return;

      // 1. Điểm số và trạng thái
      if (scoreNum) {
        scoreNum.textContent = data.comfortScore;
        scoreNum.style.color = data.comfortThemeColor || '#10b981';
      }
      const scoreCircle = document.getElementById('comfort-score-circle');
      if (scoreCircle) {
        scoreCircle.style.borderColor = data.comfortThemeColor || '#10b981';
      }

      if (statusBadge) {
        statusBadge.textContent = data.comfortStatus;
        statusBadge.className = `comfort-status-badge ${data.comfortBadgeClass || 'cci-good'}`;
        statusBadge.style.background = data.comfortThemeColor || '#10b981';
      }

      if (adviceQuote) {
        adviceQuote.textContent = data.commuteAdvice;
      }

      // 2. 4 Thẻ chỉ số môi trường
      const elRoadFeel = document.getElementById('cm-val-roadfeel');
      const elSubRoadFeel = document.getElementById('cm-sub-roadfeel');
      if (elRoadFeel) elRoadFeel.textContent = `${data.roadRealFeel}°C`;
      if (elSubRoadFeel) elSubRoadFeel.textContent = `Nhiệt kế: ${data.temp}°C (Cảm nhận: ${data.apparentTemp}°C)`;

      const elUv = document.getElementById('cm-val-uv');
      const elSubUv = document.getElementById('cm-sub-uv');
      if (elUv) elUv.textContent = `${data.uvIndex}`;
      if (elSubUv) {
        const uvLevel = data.uvIndex >= 8 ? 'Cực gắt (Cháy rát da)' : (data.uvIndex >= 6 ? 'Cao (Cần bảo vệ)' : (data.uvIndex >= 3 ? 'Trung bình' : 'Thấp'));
        elSubUv.textContent = `Mức độ: ${uvLevel}`;
      }

      const elHumidity = document.getElementById('cm-val-humidity');
      const elSubHumidity = document.getElementById('cm-sub-humidity');
      if (elHumidity) elHumidity.textContent = `${data.humidity}%`;
      if (elSubHumidity) {
        const humLevel = data.humidity >= 85 ? 'Oi bức nồng nặc' : (data.humidity >= 70 ? 'Khá ẩm' : 'Thoáng đãng mồ hôi');
        elSubHumidity.textContent = humLevel;
      }

      const elWind = document.getElementById('cm-val-wind');
      const elSubWind = document.getElementById('cm-sub-wind');
      if (elWind) elWind.textContent = `${data.windSpeed} km/h`;
      if (elSubWind) elSubWind.textContent = `Gió giật: ${data.windGusts} km/h`;

      // 2b. Chỉ số Không khí (US AQI, PM2.5, NO2 & Hồ sơ Nhóm Nhạy Cảm)
      const aq = data.airQuality || this.latestCityAirQuality;
      const elAqi = document.getElementById('cm-val-aqi');
      const elSubAqi = document.getElementById('cm-sub-aqi');
      const elPm25 = document.getElementById('cm-val-pm25');
      const elNo2 = document.getElementById('cm-val-no2');
      const elAqiThumb = document.getElementById('cm-aqi-thumb');
      const elInvTag = document.getElementById('cm-aqi-inversion-tag');
      const chkSens = document.getElementById('chk-sensitive-group');
      if (chkSens && window.weatherService && typeof window.weatherService.isSensitiveGroupMode === 'function') {
        chkSens.checked = window.weatherService.isSensitiveGroupMode();
      }
      if (aq && Number.isFinite(Number(aq.aqi))) {
        const cat = aq.category || window.weatherService?.classifyAqi?.(aq.aqi) || { label: 'Trung bình', color: '#eab308' };
        if (elAqi) {
          elAqi.textContent = `AQI ${Math.round(aq.aqi)}`;
          elAqi.style.background = cat.color || '#10b981';
        }
        if (elSubAqi) {
          elSubAqi.textContent = `Chất lượng không khí: ${cat.label}`;
          elSubAqi.style.color = cat.color || '';
        }
        if (elPm25) {
          const whoText = aq.whoRatio ? ` (${aq.whoRatio}x WHO)` : '';
          elPm25.textContent = `${aq.pm25} µg/m³${whoText}`;
        }
        if (elNo2) {
          elNo2.textContent = `${aq.no2 || '--'} µg/m³`;
        }
        if (elAqiThumb) {
          const pct = this._calcAqiScalePercent(aq.aqi);
          elAqiThumb.style.left = `${pct}%`;
        }
        if (elInvTag) {
          elInvTag.style.display = aq.inversionRisk ? 'inline-block' : 'none';
        }
      }

      // 3. Biểu đồ diễn biến 15 phút (8 mốc trong 2 giờ tới)
      const chartContainer = document.getElementById('comfort-timeline-chart');
      if (chartContainer) {
        const timeline = data.timeline15 || [];
        if (timeline.length === 0) {
          chartContainer.innerHTML = '<div style="color: #64748b; font-size: 12px; padding: 12px; text-align: center;">Chưa có dữ liệu dự báo 15P cho vị trí này.</div>';
        } else {
          chartContainer.innerHTML = timeline.map(item => `
            <div class="comfort-chart-col">
              <div class="col-realfeel" style="color: ${item.barColor}">${item.realFeel}°</div>
              <div class="col-bar-track">
                <div class="col-bar-fill" style="height: ${Math.max(16, Math.min(100, (item.realFeel - 20) * 4))}%; background: ${item.barColor};"></div>
              </div>
              <div class="col-time">${item.relTime}</div>
              <div class="col-hour">${item.timeLabel}</div>
              <div class="col-rain ${item.rain > 0 ? 'has-rain' : ''}">${item.rain > 0 ? `${item.rain}mm` : '0mm'}</div>
              <div class="col-status">${item.roadStatus}</div>
            </div>
          `).join('');
        }
      }

      // 4. Hộp đề xuất trang bị
      const gearContainer = document.getElementById('comfort-gear-container');
      if (gearContainer) {
        const gears = data.gearList || [];
        if (gears.length === 0) {
          gearContainer.innerHTML = '<div style="color: #64748b; font-size: 12px;">Không có đề xuất đặc biệt.</div>';
        } else {
          gearContainer.innerHTML = gears.map(g => `
            <div class="gear-pill ${g.needed ? 'gear-needed' : 'gear-optional'}">
              <svg class="gear-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                ${g.needed
              ? '<polyline points="20 6 9 17 4 12"></polyline>'
              : '<circle cx="12" cy="12" r="9"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>'}
              </svg>
              <span class="gear-name">${g.name}</span>
              <span class="gear-reason">(${g.reason})</span>
            </div>
          `).join('');
        }
      }

      // 5. Gợi ý điểm dừng chân & sinh hoạt phù hợp thời tiết + không khí AQI (MoveSafe Smart Lifestyle)
      const lifestyleContainer = document.getElementById('comfort-lifestyle-container');
      if (lifestyleContainer) {
        const isRainy = (data.timeline15 || []).some(t => t.rain > 0) || (data.humidity >= 85);
        const isHot = (data.roadRealFeel >= 35);
        const isPolluted = Boolean(data.airQuality?.category?.isPolluted || (Number(data.airQuality?.aqi) >= 151));

        let lifestylePills = [];
        if (this.currentCity === 'hcm') {
          if (isRainy || isPolluted) {
            const noteSuffix = isPolluted ? 'Phòng kín điều hòa lọc khí — Tránh PM2.5' : 'Hầm cao ráo, không gian trong nhà';
            lifestylePills = [
              { title: 'TTTM & Rạp phim: Vincom Center Landmark 81', note: noteSuffix, lat: 10.7950, lng: 106.7218 },
              { title: 'Tổ hợp trong nhà: Aeon Mall Tân Phú Celadon', note: noteSuffix, lat: 10.8016, lng: 106.6175 },
              { title: 'Cafe máy lạnh: Takashimaya Saigon Centre', note: noteSuffix, lat: 10.7731, lng: 106.7011 }
            ];
          } else {
            lifestylePills = [
              { title: 'Hóng mát ven sông: Công viên Bến Bạch Đằng', note: 'Gió sông Sài Gòn thoáng mát', lat: 10.7745, lng: 106.7068 },
              { title: 'Dạo phố & Cafe: Phố đi bộ Nguyễn Huệ', note: 'Không gian trung tâm sôi động', lat: 10.7742, lng: 106.7035 },
              { title: 'Ẩm thực & Mua sắm: TTTM Crescent Mall Q.7', note: 'Hồ Bán Nguyệt thoáng đãng', lat: 10.7289, lng: 106.7185 }
            ];
          }
        } else if (this.currentCity === 'danang') {
          if (isRainy || isPolluted) {
            const noteSuffix = isPolluted ? 'Không gian kín có điều hòa lọc bụi mịn' : 'Hầm gửi xe khô ráo, trong nhà';
            lifestylePills = [
              { title: 'TTTM & Rạp phim: Vincom Plaza Ngô Quyền', note: noteSuffix, lat: 16.0718, lng: 108.2305 },
              { title: 'Tổ hợp mua sắm: Lotte Mart Đà Nẵng', note: noteSuffix, lat: 16.0345, lng: 108.2285 },
              { title: 'Cafe & Sạc xe: Indochina Riverside Bạch Đằng', note: noteSuffix, lat: 16.0695, lng: 108.2245 }
            ];
          } else {
            lifestylePills = [
              { title: 'Hóng gió biển: Bãi biển Mỹ Khê - Võ Nguyên Giáp', note: 'Cung đường biển thoáng mát', lat: 16.0598, lng: 108.2465 },
              { title: 'Dạo mát & Cafe: Cầu Rồng - Đường Bạch Đằng', note: 'Gió sông Hàn dịu mát', lat: 16.0611, lng: 108.2275 },
              { title: 'Ẩm thực đặc sản: Chợ Cồn - Hùng Vương', note: 'Thiên đường ẩm thực Đà Nẵng', lat: 16.0680, lng: 108.2145 }
            ];
          }
        } else if (isPolluted) {
          lifestylePills = [
            { title: 'TTTM phòng kín lọc khí: Lotte Mall West Lake', note: 'Không gian điều hòa kín — Tránh PM2.5', lat: 21.0762, lng: 105.8115 },
            { title: 'Tổ hợp trong nhà: Aeon Mall Long Biên', note: 'Không gian kín an toàn hô hấp', lat: 21.0268, lng: 105.8992 },
            { title: 'Cafe phòng lạnh & sạc EV: Lotte Center Liễu Giai', note: 'Lọc không khí tầng cao, tránh bụi đường', lat: 21.0321, lng: 105.8127 }
          ];
        } else if (isRainy) {
          lifestylePills = [
            { title: 'Trú mưa & Xem phim: TTTM The Garden', note: 'Hầm gửi xe cao ráo, CGV & cafe', lat: 21.0141, lng: 105.7764 },
            { title: 'Tổ hợp mua sắm hầm cao: Aeon Mall Long Biên', note: 'Bãi xe nổi không ngập', lat: 21.0268, lng: 105.8992 },
            { title: 'Cafe tránh mưa & sạc xe: Lotte Center Liễu Giai', note: 'Khu vực cốt nền cao', lat: 21.0321, lng: 105.8127 }
          ];
        } else if (isHot) {
          lifestylePills = [
            { title: 'Cafe máy lạnh tránh nắng: K-Town Mễ Trì', note: 'Không gian mát mẻ, đồ uống ngon', lat: 21.0145, lng: 105.7782 },
            { title: 'TTTM tránh nóng & sạc EV: Vincom Smart City', note: 'Điều hòa trung tâm & hầm rộng', lat: 20.9942, lng: 105.7482 },
            { title: 'Cafe máy lạnh ngắm hồ: Lotte Keangnam 72', note: 'Tầng cao thoáng đãng', lat: 21.0175, lng: 105.7838 }
          ];
        } else {
          lifestylePills = [
            { title: 'Hóng mát & Trà chanh: SVĐ Quốc Gia Mỹ Đình', note: 'Quảng trường lộng gió chiều tối', lat: 21.0204, lng: 105.7639 },
            { title: 'Cafe ngoài trời thoáng đãng: Bán đảo Quảng An', note: 'Gió hồ Tây dịu mát', lat: 21.0625, lng: 105.8285 },
            { title: 'Ẩm thực Phố Cổ: Bún chả & Phở Bát Đàn', note: 'Thời tiết lý tưởng để dạo phố', lat: 21.0345, lng: 105.8495 }
          ];
        }

        lifestyleContainer.innerHTML = lifestylePills.map(p => `
          <button type="button" class="comfort-lifestyle-pill" onclick="window.appState.routeToLocation(${p.lat}, ${p.lng}, '${p.title.replace(/'/g, "\\'")}'); document.getElementById('modal-commute-comfort')?.classList.remove('open');" title="Chỉ đường né ngập đến ${p.title}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path></svg>
            <span>${p.title}</span>
            <span style="font-size: 10.5px; color: #64748b; font-weight: 400;">(${p.note})</span>
          </button>
        `).join('');
      }
    } catch (e) {
      console.error('Lỗi hiển thị Commute Comfort modal:', e);
      if (adviceQuote) adviceQuote.textContent = 'Không thể tải dữ liệu thời tiết trực tiếp từ Open-Meteo. Vui lòng bấm "Làm mới" để thử lại.';
    }
  }

  // Đặt lại điểm lộ trình khi chuyển thành phố hoặc bắt đầu mới
  resetCityRouteDefaults() {
    this.routeLocations = {
      origin: null,
      destination: null
    };
    const originInput = document.getElementById('gm-route-origin');
    const destInput = document.getElementById('gm-route-dest');
    if (originInput) originInput.value = '';
    if (destInput) destInput.value = '';

    if (this.routeMarkers.origin && window.mapEngine?.map) {
      window.mapEngine.map.removeLayer(this.routeMarkers.origin);
      this.routeMarkers.origin = null;
    }
    if (this.routeMarkers.destination && window.mapEngine?.map) {
      window.mapEngine.map.removeLayer(this.routeMarkers.destination);
      this.routeMarkers.destination = null;
    }
    this.clearViaWaypoint(false);
    const viaRow = document.getElementById('field-row-via');
    if (viaRow) viaRow.style.display = 'none';
    this.currentAvoidRoads = [];
    if (window.mapEngine && window.mapEngine.clearRoute) {
      window.mapEngine.clearRoute();
    }
    const resultsContainer = document.getElementById('gm-route-results');
    if (resultsContainer) resultsContainer.innerHTML = '';
    const summaryContainer = document.getElementById('gm-route-summary');
    if (summaryContainer) summaryContainer.style.display = 'none';
  }

  // Thiết lập hệ thống tìm kiếm & gợi ý địa chỉ ngõ ngách chuẩn Google Maps
  setupAddressAutocomplete() {
    ['origin', 'via', 'dest'].forEach(type => {
      const input = document.getElementById(`gm-route-${type}`);
      const dropdown = document.getElementById(`dropdown-${type}`);
      const clearBtn = document.getElementById(`btn-clear-${type}`);
      if (!input || !dropdown) return;

      const updateClearBtn = () => {
        if (clearBtn) clearBtn.style.display = (input.value.trim() || type === 'via') ? 'flex' : 'none';
      };
      input.addEventListener('input', updateClearBtn);
      updateClearBtn();

      // Nút Xóa (Clear)
      clearBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (type === 'via') {
          this.clearViaWaypoint();
          const viaRow = document.getElementById('field-row-via');
          if (viaRow) viaRow.style.display = 'none';
          dropdown.style.display = 'none';
          return;
        }
        const stateKey = type === 'dest' ? 'destination' : type;
        input.value = '';
        this.routeLocations[stateKey] = null;
        if (this.routeMarkers[type]) {
          window.mapEngine.map.removeLayer(this.routeMarkers[type]);
          this.routeMarkers[type] = null;
        }
        updateClearBtn();
        dropdown.style.display = 'none';
        input.focus();
      });

      // Khi Focus: Hiện gợi ý nhanh hoặc danh sách địa chỉ
      input.addEventListener('focus', async () => {
        const val = input.value.trim();
        if (val.length >= 2) {
          await this.renderAddressSuggestions(type, val);
        } else {
          this.renderQuickActions(type);
        }
      });

      // Khi gõ phím: Debounce 450ms để giảm request thừa khi đang gõ liên tục
      input.addEventListener('input', () => {
        const val = input.value.trim();
        clearTimeout(this.autocompleteDebounce[type]);
        if (val.length < 2) {
          this.renderQuickActions(type);
          return;
        }

        dropdown.innerHTML = `
          <div style="padding: 10px 14px; font-size: 12px; color: #5f6368; display: flex; align-items: center; gap: 8px;">
            Đang tìm kiếm ngõ, ngách, địa chỉ...
          </div>
        `;
        dropdown.style.display = 'flex';

        this.autocompleteDebounce[type] = setTimeout(async () => {
          await this.renderAddressSuggestions(type, val);
        }, 450);
      });

      // Bắt phím điều hướng
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          dropdown.style.display = 'none';
        } else if (e.key === 'Enter') {
          dropdown.style.display = 'none';
          this.calculateSmartRoute();
        }
      });
    });

    // Đóng dropdown khi click ra ngoài
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#field-row-origin') && !e.target.closest('#field-row-via') && !e.target.closest('#field-row-dest')) {
        document.getElementById('dropdown-origin')?.style.setProperty('display', 'none');
        document.getElementById('dropdown-via')?.style.setProperty('display', 'none');
        document.getElementById('dropdown-dest')?.style.setProperty('display', 'none');
      }
    });

    // Nút GPS cho điểm đi
    document.getElementById('btn-gps-origin')?.addEventListener('click', async (e) => {
      e.stopPropagation();
      await this.setOriginToMyLocation();
    });

    // Nút Chọn trên bản đồ cho điểm đến
    document.getElementById('btn-pick-map-dest')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.startPickLocationOnMap('dest');
    });

    // Nút Swap (Đảo chiều)
    document.getElementById('btn-swap-route')?.addEventListener('click', () => {
      this.swapRouteLocations();
    });

    // Nút Hủy chế độ chọn trên bản đồ
    document.getElementById('btn-cancel-pick-map')?.addEventListener('click', () => {
      this.stopPickLocationOnMap();
    });
  }

  // Render các tác vụ nhanh (Vị trí hiện tại, Chọn trên bản đồ)
  renderQuickActions(type) {
    const dropdown = document.getElementById(`dropdown-${type}`);
    if (!dropdown) return;

    dropdown.innerHTML = `
      <div class="gm-suggestion-item gm-quick-action" data-action="gps">
        <div class="gm-sugg-content">
          <div class="gm-sugg-title">Vị trí của bạn</div>
          <div class="gm-sugg-subtitle">Sử dụng định vị GPS hiện tại</div>
        </div>
      </div>
      <div class="gm-suggestion-item gm-quick-action" data-action="map">
        <div class="gm-sugg-content">
          <div class="gm-sugg-title">Chọn trên bản đồ</div>
          <div class="gm-sugg-subtitle">Click vào bất kỳ điểm nào trên bản đồ</div>
        </div>
      </div>
    `;

    dropdown.querySelectorAll('.gm-suggestion-item').forEach(item => {
      item.addEventListener('click', async () => {
        const action = item.getAttribute('data-action');
        dropdown.style.display = 'none';
        if (action === 'gps') {
          if (type === 'origin') await this.setOriginToMyLocation();
          else await this.setDestToMyLocation();
        } else if (action === 'map') {
          this.startPickLocationOnMap(type);
        }
      });
    });

    dropdown.style.display = 'flex';
  }

  // Render danh sách địa chỉ tìm thấy từ Geocoding
  async renderAddressSuggestions(type, query) {
    const dropdown = document.getElementById(`dropdown-${type}`);
    if (!dropdown) return;

    const mapCenter = window.mapEngine.map ? window.mapEngine.map.getCenter() : null;
    const center = mapCenter ? { lat: mapCenter.lat, lng: mapCenter.lng } : null;

    try {
      const results = await window.geocodingService.searchAddresses(query, {
        city: this.currentCity,
        center: center,
        limit: 8,
        isAutocomplete: true
      });

      if (!results || results.length === 0) {
        dropdown.innerHTML = `
          <div style="padding: 10px 14px; font-size: 12px; color: #5f6368;">
            Không tìm thấy địa chỉ khớp với "${query}".
          </div>
          <div class="gm-suggestion-item gm-quick-action" data-action="map">
            <div class="gm-sugg-content">
              <div class="gm-sugg-title">Chọn vị trí này trên bản đồ</div>
              <div class="gm-sugg-subtitle">Click trực tiếp vào vị trí cần đến</div>
            </div>
          </div>
        `;
        dropdown.querySelector('[data-action="map"]')?.addEventListener('click', () => {
          dropdown.style.display = 'none';
          this.startPickLocationOnMap(type);
        });
        dropdown.style.display = 'flex';
        return;
      }

      let html = '';
      results.forEach((item, index) => {
        html += `
          <div class="gm-suggestion-item" data-index="${index}">
            <div class="gm-sugg-content">
              <div class="gm-sugg-title">${item.title}</div>
              <div class="gm-sugg-subtitle">${item.subtitle}</div>
            </div>
            ${item.typeName ? `<span class="gm-sugg-tag">${item.typeName}</span>` : ''}
          </div>
        `;
      });

      dropdown.innerHTML = html;
      dropdown.querySelectorAll('.gm-suggestion-item').forEach(el => {
        el.addEventListener('click', () => {
          const idx = parseInt(el.getAttribute('data-index'));
          const selected = results[idx];
          if (selected) {
            this.selectLocation(type, selected);
          }
          dropdown.style.display = 'none';
        });
      });

      dropdown.style.display = 'flex';
    } catch (e) {
      console.warn('[Autocomplete error]', e);
      dropdown.style.display = 'none';
    }
  }

  // Xử lý khi chọn một địa điểm từ gợi ý
  // --- GOOGLE MAPS POI CLICKS ---
  setRouteFromPOI(lat, lng, title, fullAddress) {
    if (this._tempClickMarker && window.mapEngine.map) {
      window.mapEngine.map.removeLayer(this._tempClickMarker);
      this._tempClickMarker = null;
    }
    this.selectLocation('origin', { lat, lng, title, subtitle: fullAddress, fullAddress });
    this.showToast('Đã đặt Điểm Đi: ' + title, 'info');
  }

  setRouteToPOI(lat, lng, title, fullAddress) {
    if (this._tempClickMarker && window.mapEngine.map) {
      window.mapEngine.map.removeLayer(this._tempClickMarker);
      this._tempClickMarker = null;
    }
    this.selectLocation('destination', { lat, lng, title, subtitle: fullAddress, fullAddress });
    this.showToast('Đã đặt Điểm Đến: ' + title, 'info');
  }

  selectLocation(type, item) {
    const inputId = type === 'destination' ? 'dest' : type;
    if (inputId === 'via') {
      const viaInput = document.getElementById('gm-route-via');
      if (viaInput) {
        viaInput.value = item.fullAddress || item.title;
        const clearViaBtn = document.getElementById('btn-clear-via');
        if (clearViaBtn) clearViaBtn.style.display = 'flex';
      }
      this.insertWaypointToRoute(item.lat, item.lng, item.title || item.fullAddress);
      return;
    }

    const stateKey = type === 'dest' ? 'destination' : type;

    const input = document.getElementById(`gm-route-${inputId}`);
    if (input) {
      input.value = item.fullAddress || item.title;
      const clearBtn = document.getElementById(`btn-clear-${inputId}`);
      if (clearBtn) clearBtn.style.display = 'flex';
    }

    this.routeLocations[stateKey] = {
      lat: item.lat,
      lng: item.lng,
      title: item.title,
      fullAddress: item.fullAddress || item.title
    };

    // Cập nhật marker A hoặc B trên bản đồ
    this.updateRouteMarker(inputId, item.lat, item.lng, item.title);

    // Di chuyển góc nhìn bản đồ
    if (this.routeLocations.origin && this.routeLocations.destination) {
      const bounds = L.latLngBounds(
        [this.routeLocations.origin.lat, this.routeLocations.origin.lng],
        [this.routeLocations.destination.lat, this.routeLocations.destination.lng]
      );
      window.mapEngine.map.fitBounds(bounds, { padding: [80, 80] });
      this.calculateSmartRoute();
    } else {
      window.mapEngine.map.flyTo([item.lat, item.lng], 15);
    }
  }

  // Cập nhật Marker A/B kéo thả được (Draggable) trên bản đồ
  updateRouteMarker(type, lat, lng, title) {
    const map = window.mapEngine.map;
    if (!map) return;

    const markerKey = (type === 'destination' || type === 'dest') ? 'dest' : 'origin';
    const stateKey = markerKey === 'dest' ? 'destination' : 'origin';

    if (this.routeMarkers[markerKey]) {
      map.removeLayer(this.routeMarkers[markerKey]);
    }

    const isOrigin = markerKey === 'origin';
    const letter = isOrigin ? 'A' : 'B';
    const pinClass = isOrigin ? 'pin-origin' : 'pin-dest';
    const label = isOrigin ? 'Điểm xuất phát (A)' : 'Điểm đến (B)';

    const icon = L.divIcon({
      className: 'gm-marker-container',
      html: `<div class="gm-route-pin ${pinClass}" title="${label}: ${title}">${letter}</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15]
    });

    const marker = L.marker([lat, lng], {
      icon,
      draggable: true,
      zIndexOffset: 1000
    }).addTo(map);

    marker.bindPopup(`
      <div style="font-family: var(--font-family); font-size: 13px;">
        <strong>${label}</strong><br>
        <span style="color: #202124;">${title}</span><br>
        <small style="color: #1a73e8;">(Kéo thả ghim để đổi vị trí)</small>
      </div>
    `);

    // Kéo thả ghim A hoặc B
    marker.on('dragend', async () => {
      const pos = marker.getLatLng();
      const addrInfo = await window.geocodingService.reverseGeocode(pos.lat, pos.lng);

      const input = document.getElementById(`gm-route-${markerKey}`);
      if (input) input.value = addrInfo.fullAddress || addrInfo.title;

      this.routeLocations[stateKey] = {
        lat: pos.lat,
        lng: pos.lng,
        title: addrInfo.title,
        fullAddress: addrInfo.fullAddress
      };

      marker.setPopupContent(`
        <div style="font-family: var(--font-family); font-size: 13px;">
          <strong>${label}</strong><br>
          <span style="color: #202124;">${addrInfo.fullAddress}</span>
        </div>
      `);

      this.calculateSmartRoute();
    });

    this.routeMarkers[markerKey] = marker;
  }

  // Bắt đầu chế độ click chọn trên bản đồ
  startPickLocationOnMap(type) {
    this.pickingLocationType = type;
    const banner = document.getElementById('gm-pick-map-banner');
    if (banner) {
      const typeText = type === 'origin' ? 'Điểm xuất phát (A)' : 'Điểm đến (B)';
      banner.querySelector('span').innerText = `Click vào điểm bất kỳ trên bản đồ để chọn ${typeText}...`;
      banner.style.display = 'flex';
    }

    const container = document.getElementById('map-container');
    if (container) container.style.cursor = 'crosshair';
    this.showToast(`Hãy nhấp chuột vào một vị trí trên bản đồ để chọn ${type === 'origin' ? 'điểm đi' : 'điểm đến'}`, 'info');
  }

  // Kết thúc chế độ click chọn trên bản đồ
  stopPickLocationOnMap() {
    this.pickingLocationType = null;
    const banner = document.getElementById('gm-pick-map-banner');
    if (banner) banner.style.display = 'none';

    const container = document.getElementById('map-container');
    if (container) container.style.cursor = '';
  }

  // Đảo ngược điểm đi và điểm đến (Swap)
  swapRouteLocations() {
    const originInput = document.getElementById('gm-route-origin');
    const destInput = document.getElementById('gm-route-dest');
    if (!originInput || !destInput) return;

    const tempVal = originInput.value;
    originInput.value = destInput.value;
    destInput.value = tempVal;

    const tempLoc = this.routeLocations.origin;
    this.routeLocations.origin = this.routeLocations.destination;
    this.routeLocations.destination = tempLoc;

    if (this.routeLocations.origin) {
      this.updateRouteMarker('origin', this.routeLocations.origin.lat, this.routeLocations.origin.lng, this.routeLocations.origin.title);
    }
    if (this.routeLocations.destination) {
      this.updateRouteMarker('dest', this.routeLocations.destination.lat, this.routeLocations.destination.lng, this.routeLocations.destination.title);
    }

    this.calculateSmartRoute();
    this.showToast('Đã đảo ngược điểm đi và điểm đến', 'info');
  }

  // Lấy vị trí GPS hiện tại cho điểm đi
  async setOriginToMyLocation() {
    this.showToast('Đang xác định vị trí của bạn qua GPS...', 'info');
    try {
      const pos = await window.geocodingService.getCurrentPosition();
      const input = document.getElementById('gm-route-origin');
      if (input) input.value = pos.title;
      this.routeLocations.origin = {
        lat: pos.lat,
        lng: pos.lng,
        title: pos.title,
        fullAddress: pos.fullAddress
      };
      this.updateRouteMarker('origin', pos.lat, pos.lng, pos.title);
      this.showToast(`Đã nhận diện vị trí: ${pos.title}`, 'info');
      if (this.routeLocations.destination) {
        this.calculateSmartRoute();
      }
    } catch (e) {
      this.showToast(`Không thể lấy GPS: ${e.message}`, 'warning');
    }
  }

  // Lấy vị trí GPS cho điểm đến
  async setDestToMyLocation() {
    this.showToast('Đang xác định vị trí của bạn qua GPS...', 'info');
    try {
      const pos = await window.geocodingService.getCurrentPosition();
      const input = document.getElementById('gm-route-dest');
      if (input) input.value = pos.title;
      this.routeLocations.destination = {
        lat: pos.lat,
        lng: pos.lng,
        title: pos.title,
        fullAddress: pos.fullAddress
      };
      this.updateRouteMarker('dest', pos.lat, pos.lng, pos.title);
      this.showToast(`Đã nhận diện vị trí: ${pos.title}`, 'info');
      if (this.routeLocations.origin) {
        this.calculateSmartRoute();
      }
    } catch (e) {
      this.showToast(`Không thể lấy GPS: ${e.message}`, 'warning');
    }
  }

  // Điều hướng nhanh đến một địa điểm tìm thấy
  routeToLocation(lat, lng, title) {
    this.toggleDirectionsPanel(true);
    const destInput = document.getElementById('gm-route-dest');
    if (destInput) destInput.value = title;
    this.routeLocations.destination = {
      lat,
      lng,
      title,
      fullAddress: title
    };
    this.updateRouteMarker('dest', lat, lng, title);
    this.calculateSmartRoute();
  }

  // Chèn điểm dừng chân (Pitstop Waypoint) vào giữa lộ trình đang mở (A -> Điểm dừng -> B)
  async insertWaypointToRoute(lat, lng, title) {
    this.toggleDirectionsPanel(true);
    if (!this.routeLocations) this.routeLocations = {};
    if (!this.routeLocations.origin && this.origin) this.routeLocations.origin = this.origin;
    if (!this.routeLocations.destination && this.destination) this.routeLocations.destination = this.destination;
    if (!this.routeLocations.origin || !this.routeLocations.destination) {
      return this.routeToLocation(lat, lng, title);
    }
    this.currentViaWaypoint = { lat: Number(lat), lng: Number(lng), title: title || 'Điểm dừng chân' };
    if (this._viaWaypointMarker && window.mapEngine?.map) {
      window.mapEngine.map.removeLayer(this._viaWaypointMarker);
      this._viaWaypointMarker = null;
    }
    if (window.mapEngine?.map && typeof L !== 'undefined') {
      const icon = L.divIcon({
        className: 'gm-marker-container',
        html: `<div class="gm-route-pin" style="background:#059669;color:#fff;border:2px solid #fff;box-shadow:0 3px 10px rgba(5,150,105,0.4);font-size:11px;font-weight:700;">P</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });
      this._viaWaypointMarker = L.marker([lat, lng], { icon }).addTo(window.mapEngine.map);
      this._viaWaypointMarker.bindPopup(`<strong>Điểm dừng chân (Pitstop):</strong><br>${title}`);
    }
    this.showToast(`Đã chèn điểm dừng chân "${title}" vào lộ trình hiện tại!`, 'info', 3500);
    await this.calculateSmartRoute();
  }

  // Phóng tới và tạo hiệu ứng sóng Radar nổi bật tại điểm ngập / kẹt xe / POI từ Chatbox
  focusAndPulseHazardOnMap(lat, lng, label = '') {
    if (!window.mapEngine || !window.mapEngine.map) return;
    const map = window.mapEngine.map;
    map.flyTo([lat, lng], 16, { duration: 0.9 });
    if (this._chatPulseMarker) {
      map.removeLayer(this._chatPulseMarker);
      this._chatPulseMarker = null;
    }
    if (typeof L !== 'undefined') {
      const pulseIcon = L.divIcon({
        className: 'gm-spatial-radar-icon',
        html: `<div class="gm-radar-ring"></div><div class="gm-radar-dot"></div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20]
      });
      this._chatPulseMarker = L.marker([lat, lng], { icon: pulseIcon }).addTo(map);
      if (label) {
        this._chatPulseMarker.bindPopup(`<strong>${label}</strong>`).openPopup();
      }
    }
  }

  // Dịch các chỉ dẫn rẽ sang tiếng Việt tự nhiên chuẩn Google Maps kèm Icon SVG tối giản
  translateStepInstruction(step) {
    const raw = (step.instruction || '').toLowerCase();
    const name = step.name || 'đoạn đường';
    let turn = 'Tiếp tục đi';
    let iconName = 'straight';

    if (raw.includes('depart')) {
      turn = 'Khởi hành từ';
      iconName = 'map-pin';
    } else if (raw.includes('arrive')) {
      turn = 'Đến điểm đích tại';
      iconName = 'flag';
    } else if (raw.includes('right')) {
      turn = 'Rẽ phải vào';
      iconName = 'turn-right';
    } else if (raw.includes('left')) {
      turn = 'Rẽ trái vào';
      iconName = 'turn-left';
    } else if (raw.includes('uturn')) {
      turn = 'Quay đầu xe trên';
      iconName = 'uturn';
    } else if (raw.includes('roundabout') || raw.includes('rotary')) {
      turn = 'Đi vào vòng xuyến rẽ vào';
      iconName = 'roundabout';
    } else if (raw.includes('fork') || raw.includes('slight')) {
      turn = 'Chếch hướng vào';
      iconName = 'fork';
    }

    const distText = step.distance > 1000
      ? `${(step.distance / 1000).toFixed(1)} km`
      : `${Math.round(step.distance)} m`;

    const icon = window.getSvgIcon ? window.getSvgIcon(iconName, `step-icon-svg step-${iconName}`, 16) : '•';

    return {
      text: `${turn} <strong>${name}</strong>`,
      dist: distText,
      icon
    };
  }

  // Bật/tắt xem danh sách chi tiết các ngõ ngách
  toggleRouteSteps(index) {
    const el = document.getElementById(`steps-list-${index}`);
    if (el) {
      const isHidden = el.style.display === 'none';
      el.style.display = isHidden ? 'flex' : 'none';
    }
  }

  // Khám phá nhanh 1-chạm khi ô tìm kiếm chưa nhập
  renderQuickDiscoveryDropdown() {
    const dropdown = document.getElementById('dropdown-main-search');
    if (!dropdown) return;
    const evTotal = ((window.mapEngine && window.mapEngine._evStationsData) || window.MOVE_SAFE_EV_STATIONS || []).length || 228;

    dropdown.innerHTML = `
      <div class="gm-quick-discovery-panel">
        <div class="gm-quick-discovery-header">
          <span>Khám phá nhanh MoveSafe VN</span>
          <span style="font-size: 10.5px; font-weight: 600; color: #1a73e8; background: #e8f0fe; padding: 1px 6px; border-radius: 4px;">1-Chạm</span>
        </div>
        <div class="gm-quick-discovery-grid">
          <div class="gm-quick-discovery-card" data-action="ev" title="Xem ${evTotal} trạm sạc xe điện & đổi pin VinFast/Selex">
            <div class="gm-qd-icon" style="background: #f0fdf4; color: #16a34a;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
            </div>
            <div class="gm-qd-text">
              <div class="gm-qd-title">Trạm sạc VinFast & EV</div>
              <div class="gm-qd-desc">${evTotal} trạm sạc & đổi pin</div>
            </div>
          </div>

          <div class="gm-quick-discovery-card" data-action="comfort" title="Kiểm tra cảm nhận nhiệt mặt đường & dự báo mưa 15P">
            <div class="gm-qd-icon" style="background: #eff6ff; color: #2563eb;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"></path></svg>
            </div>
            <div class="gm-qd-text">
              <div class="gm-qd-title">Thời tiết 15P Mặt đường</div>
              <div class="gm-qd-desc">Nhiệt độ, UV & mưa tức thời</div>
            </div>
          </div>

          <div class="gm-quick-discovery-card" data-action="shelter" title="Tìm điểm đỗ xe cao ráo tránh thủy kích & cứu hộ SOS">
            <div class="gm-qd-icon" style="background: #fef2f2; color: #dc2626;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            </div>
            <div class="gm-qd-text">
              <div class="gm-qd-title">Cứu hộ SOS & Điểm trú</div>
              <div class="gm-qd-desc">Ga Metro, TTTM cao ráo</div>
            </div>
          </div>

          <div class="gm-quick-discovery-card" data-action="food" title="Đề xuất quán ăn, cafe ngon, điểm giải trí tránh ngập">
            <div class="gm-qd-icon" style="background: #fff7ed; color: #ea580c;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path><line x1="6" y1="1" x2="6" y2="4"></line><line x1="10" y1="1" x2="10" y2="4"></line><line x1="14" y1="1" x2="14" y2="4"></line></svg>
            </div>
            <div class="gm-qd-text">
              <div class="gm-qd-title">Ẩm thực & Giải trí</div>
              <div class="gm-qd-desc">45 tụ điểm nổi tiếng</div>
            </div>
          </div>

          <div class="gm-quick-discovery-card" data-action="property" title="Đánh giá cao độ cốt nền, ngập lụt & tiện ích khu trọ/nhà ở">
            <div class="gm-qd-icon" style="background: #f5f3ff; color: #7c3aed;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
            </div>
            <div class="gm-qd-text">
              <div class="gm-qd-title">Chấm điểm An cư & Trọ</div>
              <div class="gm-qd-desc">Độ cao DEM & ngập lụt</div>
            </div>
          </div>

          <div class="gm-quick-discovery-card" data-action="commute" title="Mở bảng chỉ đường tìm lộ trình né ngập thông minh">
            <div class="gm-qd-icon" style="background: #ecfeff; color: #0891b2;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="3 11 22 2 13 21 11 13 3 11"></polygon></svg>
            </div>
            <div class="gm-qd-text">
              <div class="gm-qd-title">Lộ trình Đi làm / Về nhà</div>
              <div class="gm-qd-desc">Né ngập thông minh 1-chạm</div>
            </div>
          </div>
        </div>
      </div>
    `;

    dropdown.style.display = 'block';

    dropdown.querySelectorAll('.gm-quick-discovery-card').forEach(card => {
      card.addEventListener('click', () => {
        const action = card.getAttribute('data-action');
        dropdown.style.display = 'none';

        if (action === 'ev') {
          if (window.mapEngine && window.mapEngine.toggleEV) {
            window.mapEngine.toggleEV(true);
          }
          const chipEv = document.getElementById('chip-ev-stations');
          if (chipEv) chipEv.classList.add('active');
          const chkEv = document.getElementById('chk-layer-ev');
          if (chkEv) chkEv.checked = true;
          this.showToast('Đã kích hoạt mạng lưới 153 trạm sạc & đổi pin trên bản đồ', 'info', 3500);
        } else if (action === 'comfort') {
          this.openCommuteComfortModal();
        } else if (action === 'shelter') {
          this.openSosRescueModal();
        } else if (action === 'food') {
          const topSpots = this.getAllFoodSpots().slice(0, 10);
          if (window.mapEngine && typeof window.mapEngine.renderFoodPlaces === 'function') {
            window.mapEngine.renderFoodPlaces(topSpots);
          }
          this.showToast(`Đã ghim ${topSpots.length} địa điểm ẩm thực & giải trí tiêu biểu lên bản đồ`, 'info', 3500);
        } else if (action === 'property') {
          const cityCenter = this.citiesConfig[this.currentCity] || this.citiesConfig.hanoi;
          this.openPropertyAnalyzerModal(cityCenter.lat, cityCenter.lng, cityCenter.name);
        } else if (action === 'commute') {
          this.toggleDirectionsPanel(true);
          this.showToast('Hãy nhập điểm đi và đến để tìm lộ trình an toàn nhất!', 'info', 3000);
        }
      });
    });
  }

  // Hiển thị gợi ý tự động cho ô tìm kiếm chính (Địa điểm, Phường/Đường, Quán ăn, Trạm sạc)
  async renderMainSearchSuggestions(query) {
    const dropdown = document.getElementById('dropdown-main-search');
    if (!dropdown) return;

    const clean = (query || '').trim();
    if (clean.length < 2) {
      this.renderQuickDiscoveryDropdown();
      return;
    }

    const lower = clean.toLowerCase();
    const suggestions = [];

    // 1. Gợi ý nếu người dùng đang hỏi ẩm thực / vui chơi
    if (window.FOOD_ENTERTAINMENT_DATA && window.FOOD_ENTERTAINMENT_DATA.isFoodOrFun(clean)) {
      suggestions.push({
        type: 'ai-food',
        title: `Gợi ý ăn uống & vui chơi: "${clean}"`,
        subtitle: 'Trợ lý AI đề xuất quán nổi tiếng + Ghim vị trí lên bản đồ',
        query: clean
      });
    }

    // 2. Gợi ý các quán ăn / điểm vui chơi khớp tên trực tiếp từ toàn bộ CSDL (hỗ trợ sửa lỗi chính tả & không dấu)
    const allFoodSpots = this.getAllFoodSpots();
    const cleanNorm = (window.geocodingService ? window.geocodingService.normalizeVietnameseQuery(clean) : clean).toLowerCase();
    const cleanNoAccent = window.geocodingService ? window.geocodingService.removeAccents(cleanNorm) : cleanNorm;
    for (const spot of allFoodSpots) {
      if (spot.city && spot.city !== this.currentCity) continue;
      const spNameNorm = (spot.name || '').toLowerCase();
      const spNameNoAccent = window.geocodingService ? window.geocodingService.removeAccents(spNameNorm) : spNameNorm;
      const spAddrNoAccent = window.geocodingService ? window.geocodingService.removeAccents((spot.address || '').toLowerCase()) : (spot.address || '').toLowerCase();
      if (
        spNameNoAccent.includes(cleanNoAccent) ||
        cleanNoAccent.includes(spNameNoAccent) ||
        spAddrNoAccent.includes(cleanNoAccent) ||
        (spot.specialty && window.geocodingService && window.geocodingService.removeAccents(spot.specialty.toLowerCase()).includes(cleanNoAccent))
      ) {
        suggestions.push({
          type: 'spot',
          title: spot.name,
          subtitle: `${spot.address} • ${spot.price || spot.specialty || 'Điểm ẩm thực'}`,
          lat: spot.lat,
          lng: spot.lng
        });
        if (suggestions.length >= 4) break;
      }
    }

    // 2b. Gợi ý Trạm sạc Xe điện & Tìm kiếm trạm sạc theo ngữ cảnh địa lý ("trạm sạc quanh chợ xuân mai", "trạm sạc gần đây")
    const allEV = (window.mapEngine && window.mapEngine._evStationsData) || window.MOVE_SAFE_EV_STATIONS || [];
    const evIntent = typeof this.parseEVSearchIntent === 'function' ? this.parseEVSearchIntent(clean) : { isEVIntent: false };
    const isEVQuery = evIntent.isEVIntent || lower.includes('sạc') || lower.includes('sac') || lower.includes('vinfast') || lower.includes('selex') || lower.includes('đổi pin') || lower.includes('doi pin') || lower.includes('ev');

    if (evIntent.isEVIntent && evIntent.anchorText && this.geocoder) {
      const anchor = await this.resolveEVAnchorLocation(evIntent.anchorText);
      if (anchor) {
        const rankedEV = this.rankEVStationsAround(anchor.lat, anchor.lng, { limit: 6, radiusKm: 12 });
        if (rankedEV.length > 0) {
          suggestions.push({
            type: 'ev-search-all',
            title: `Trạm sạc quanh "${anchor.title}" (${rankedEV.length} trạm an toàn)`,
            subtitle: `Tâm neo: ${anchor.lat.toFixed(4)}, ${anchor.lng.toFixed(4)} • Gần nhất ${(rankedEV[0]._distKm * 1000).toFixed(0)}m`,
            lat: anchor.lat,
            lng: anchor.lng,
            query: clean
          });
          for (const st of rankedEV.slice(0, 5)) {
            const distLabel = st._distKm < 1 ? `${Math.round(st._distKm * 1000)}m` : `${st._distKm.toFixed(2)}km`;
            const floodTag = st._floodDanger ? ' • Cẩn trọng ngập' : ' • An toàn ngập';
            suggestions.push({
              type: 'ev',
              title: st.name,
              subtitle: `Cách ${anchor.title} ${distLabel}${floodTag} • ${st.operator || 'EV'} (${st.maxPowerKw || 60}kW)`,
              lat: st.lat,
              lng: st.lng,
              stationId: st.id
            });
          }
        }
      }
    } else if (isEVQuery || lower.length >= 3) {
      for (const st of allEV) {
        if (st.city && st.city !== this.currentCity) continue;
        const nameLower = (st.name || '').toLowerCase();
        const addrLower = (st.address || '').toLowerCase();
        const opLower = (st.operator || '').toLowerCase();
        if (isEVQuery || nameLower.includes(lower) || addrLower.includes(lower) || opLower.includes(lower)) {
          suggestions.push({
            type: 'ev',
            title: st.name,
            subtitle: `${st.address} • ${st.operator || 'EV'} (${st.maxPowerKw || 60}kW)`,
            lat: st.lat,
            lng: st.lng,
            stationId: st.id
          });
          if (suggestions.length >= 5) break;
        }
      }
    }

    // 3. Gợi ý Phường / Tuyến đường lớn Hà Nội
    if (this.currentCity === 'hanoi' && window.HANOI_WARDS_DATA) {
      for (const w of window.HANOI_WARDS_DATA) {
        if (w.name.toLowerCase().includes(lower) || (w.district && w.district.toLowerCase().includes(lower))) {
          suggestions.push({
            type: 'ward',
            title: `${w.name} (${w.district})`,
            subtitle: `Các trục chính: ${(w.mainStreets || []).slice(0, 3).join(', ')}`,
            lat: w.lat,
            lng: w.lng,
            wardName: w.name
          });
        } else {
          const matchedSt = (w.mainStreets || []).find(s => s.toLowerCase().includes(lower));
          if (matchedSt) {
            suggestions.push({
              type: 'street',
              title: `${matchedSt} — ${w.name}`,
              subtitle: `Quận/Huyện: ${w.district} • Chạm để xem khu vực`,
              lat: w.lat,
              lng: w.lng,
              wardName: w.name
            });
          }
        }
        if (suggestions.length >= 6) break;
      }
    }

    // 4. Gợi ý từ bộ máy Geocoding (Địa danh, Trạm sạc, Điểm ngập, OSM)
    if (window.geocodingService && suggestions.length < 7) {
      try {
        const cityCenter = this.citiesConfig[this.currentCity] || this.citiesConfig.hanoi;
        const geoMatches = await window.geocodingService.searchAddresses(clean, {
          city: this.currentCity,
          center: cityCenter,
          limit: 5
        });
        for (const m of (geoMatches || [])) {
          if (!suggestions.some(s => s.title === m.title)) {
            suggestions.push({
              type: m.source || 'place',
              title: m.title,
              subtitle: m.subtitle || 'Địa điểm trên bản đồ',
              lat: m.lat,
              lng: m.lng
            });
          }
          if (suggestions.length >= 7) break;
        }
      } catch (e) {
        // Ignore geocoding errors in autocomplete
      }
    }

    if (suggestions.length === 0) {
      dropdown.style.display = 'none';
      return;
    }

    dropdown.innerHTML = suggestions.map((item, idx) => {
      const iconSvg = item.type === 'ai-food'
        ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2"><path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/></svg>`
        : item.type === 'ev'
          ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2.3"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`
          : item.type === 'spot'
            ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/></svg>`
            : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1a73e8" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;

      const routeBtn = (item.lat && item.lng)
        ? `<button type="button" class="gm-sug-route-btn" data-idx="${idx}" title="Chỉ đường an toàn đến đây" style="margin-left:auto; padding:4px 8px; border-radius:6px; border:1px solid #dbeafe; background:#eff6ff; color:#1d4ed8; font-size:11px; font-weight:600; cursor:pointer; flex-shrink:0;">Chỉ đường</button>`
        : '';

      return `
        <div class="gm-autocomplete-item" data-idx="${idx}" style="display:flex; align-items:center; gap:10px;">
          <div class="gm-item-icon" style="flex-shrink:0;">${iconSvg}</div>
          <div class="gm-item-info" style="flex:1; min-width:0;">
            <div class="gm-item-title" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${item.title}</div>
            <div class="gm-item-subtitle" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${item.subtitle}</div>
          </div>
          ${routeBtn}
        </div>
      `;
    }).join('');

    dropdown.style.display = 'block';

    // Gắn sự kiện click cho từng dòng gợi ý
    dropdown.querySelectorAll('.gm-autocomplete-item').forEach(el => {
      const idx = parseInt(el.getAttribute('data-idx'), 10);
      const item = suggestions[idx];
      if (!item) return;

      const routeBtn = el.querySelector('.gm-sug-route-btn');
      if (routeBtn) {
        routeBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          dropdown.style.display = 'none';
          const mainInput = document.getElementById('gm-search-input');
          if (mainInput) mainInput.value = item.title;
          this.routeToLocation(item.lat, item.lng, item.title);
        });
      }

      el.addEventListener('click', () => {
        dropdown.style.display = 'none';
        const mainInput = document.getElementById('gm-search-input');
        if (mainInput) mainInput.value = item.title;

        if (item.type === 'ai-food') {
          window.aiChat.open();
          window.aiChat.sendMessage(item.query);
          return;
        }
        if (item.type === 'ev-search-all') {
          this.executeEVContextualSearch(item.query || clean);
          return;
        }
        if (item.type === 'ev') {
          if (window.mapEngine && window.mapEngine.toggleEV) {
            window.mapEngine.toggleEV(true);
          }
          if (window.mapEngine && typeof window.mapEngine.focusEVStation === 'function') {
            window.mapEngine.focusEVStation(item.stationId || item.title);
          } else if (item.lat && item.lng) {
            window.mapEngine.map.flyTo([item.lat, item.lng], 16, { duration: 1.0 });
          }
          this.showToast(`Đã định vị trạm sạc: ${item.title}`, 'info');
          return;
        }
        if (item.type === 'spot' || item.spotData) {
          const spotInfo = item.spotData || item;
          if (window.mapEngine && typeof window.mapEngine.renderFoodPlaces === 'function') {
            window.mapEngine.renderFoodPlaces([spotInfo], spotInfo.lat, spotInfo.lng);
          }
          this.openPlaceDetailsCard(spotInfo);
          this.showToast(`Đã định vị địa điểm: ${spotInfo.name || item.title}`, 'info');
          return;
        }
        if (item.wardName) {
          this.flyToWardFromCard(item.lat, item.lng, item.wardName);
          return;
        }
        if (item.lat && item.lng) {
          window.mapEngine.map.flyTo([item.lat, item.lng], 16, { duration: 1.0 });
          if (this.searchResultMarker) {
            window.mapEngine.map.removeLayer(this.searchResultMarker);
          }
          const icon = L.divIcon({
            className: 'gm-marker-container',
            html: `<div class="gm-route-pin pin-dest" style="cursor: pointer;">•</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15]
          });
          this.searchResultMarker = L.marker([item.lat, item.lng], { icon }).addTo(window.mapEngine.map);
          const placeData = item.spotData || {
            name: item.title,
            address: item.subtitle || item.fullAddress || `${item.lat.toFixed(5)}, ${item.lng.toFixed(5)}`,
            lat: item.lat,
            lng: item.lng,
            category: item.typeName || 'Địa điểm',
            vibe: item.subtitle || '',
            rating: 4.5,
            reviewsCount: 16,
            plusCode: `3P3P+${Math.floor(Math.abs(item.lat) * 100) % 100}${Math.floor(Math.abs(item.lng) * 100) % 100} ${item.subtitle || ''}`.trim(),
            openingHours: 'Mở cửa cả ngày (24/7)'
          };
          this.searchResultMarker.on('click', () => this.openPlaceDetailsCard(placeData));
          this.openPlaceDetailsCard(placeData);
        }
      });
    });
  }

  // Xử lý tìm kiếm thông minh từ ô tìm kiếm chính
  async handleSearch(query) {
    if (!query) return;
    const lower = query.toLowerCase();
    const mainDropdown = document.getElementById('dropdown-main-search');
    if (mainDropdown) mainDropdown.style.display = 'none';

    // 0. Nếu hỏi lộ trình rõ ràng "từ A đến/ra/vào/về/lên/xuống B" -> ưu tiên xử lý ngay
    const parsedRoute = (window.aiChat && typeof window.aiChat.parseRouteQuery === 'function')
      ? window.aiChat.parseRouteQuery(query)
      : null;

    const targetDest = parsedRoute ? (parsedRoute.destination || parsedRoute.dest) : null;
    if (parsedRoute && parsedRoute.origin && targetDest) {
      const avoidList = (Array.isArray(parsedRoute.avoidRoads) && parsedRoute.avoidRoads.length > 0)
        ? parsedRoute.avoidRoads
        : (parsedRoute.avoidRoad ? [parsedRoute.avoidRoad] : []);
      await this.triggerChatRoute(
        parsedRoute.origin,
        targetDest,
        parsedRoute.requestedAvoidLevel ?? null,
        parsedRoute.timeOffsetHours || 0,
        avoidList
      );
      return;
    }

    // 0b. Nếu hỏi tìm trạm sạc theo ngữ cảnh địa lý hoặc GPS ("trạm sạc quanh chợ xuân mai", "trạm sạc gần đây")
    if (typeof this.parseEVSearchIntent === 'function') {
      const evIntent = this.parseEVSearchIntent(query);
      if (evIntent.isEVIntent) {
        await this.executeEVContextualSearch(query, evIntent);
        return;
      }
    }

    // 0a. Nếu người dùng tìm kiếm trực tiếp một địa điểm ẩm thực / POI cụ thể trong CSDL (ví dụ: Bunenu Minh Khai, Phở Thìn, CGV, Sà Bì Chưởng...)
    const allSpots = this.getAllFoodSpots();
    const queryClean = window.geocodingService ? window.geocodingService.normalizeVietnameseQuery(lower) : lower;
    const queryNorm = window.geocodingService ? window.geocodingService.removeAccents(queryClean) : queryClean;
    const directSpot = allSpots.find(sp => {
      const spNameClean = (sp.name || '').toLowerCase();
      const spNameNorm = window.geocodingService ? window.geocodingService.removeAccents(spNameClean) : spNameClean;
      return queryNorm.includes(spNameNorm) || spNameNorm.includes(queryNorm) || (queryNorm.length >= 6 && spNameNorm.includes(queryNorm));
    });
    if (directSpot) {
      if (window.mapEngine && typeof window.mapEngine.renderFoodPlaces === 'function') {
        window.mapEngine.renderFoodPlaces([directSpot], directSpot.lat, directSpot.lng);
      }
      this.openPlaceDetailsCard(directSpot);
      this.showToast(`Đã định vị: ${directSpot.name}`, 'info');
      return;
    }

    // 0b. Nếu là câu hỏi ẩm thực / vui chơi dạng khám phá tự nhiên (quán nào ngon, ăn gì, chơi gì, ở đâu, tắc không...) -> mở AI Chat & ghim bản đồ
    const isExploratoryFood = /(quán\s+nào|ăn\s+gì|chơi\s+gì|uống\s+gì|ở\s+đâu\s+ngon|gợi\s+ý|quanh\s+đây|gần\s+đây|tìm\s+quán)/i.test(lower);
    const isNaturalQuestion = /(có\s+.*(không|ko|k\b|chưa)|quán\s+nào|ăn\s+gì|chơi\s+gì|ở\s+đâu\s+ngon|đi\s+đường\s+nào|tắc\s+không|ngập\s+không|\?)/i.test(lower);
    if (isExploratoryFood || isNaturalQuestion) {
      window.aiChat.open();
      window.aiChat.sendMessage(query);
      return;
    }

    // 1. Tìm kiếm rốn ngập trong dữ liệu hiện hành (chỉ khớp tên đường cụ thể, không cắt 8 ký tự đầu gây khớp nhầm)
    const matchedFlood = this.getCurrentFloods().find(f => {
      const baseName = f.name.split('(')[0].toLowerCase().replace(/^(phố|đường|ngã tư|nút giao|kđt)\s+/i, '').trim();
      return baseName.length >= 4 && lower.includes(baseName);
    });
    if (matchedFlood) {
      window.mapEngine.map.flyTo([matchedFlood.lat, matchedFlood.lng], 16);
      if (matchedFlood.depth_cm > 0 && matchedFlood.danger_level !== 'safe') {
        this.showToast(`Rốn ngập: ${matchedFlood.name} (${matchedFlood.depth_cm}cm)`, 'danger');
      } else {
        this.showToast(`Trạm đo ${matchedFlood.name}: Hiện tại khô ráo (0cm ngập)`, 'info');
      }
      return;
    }

    // 1b. Nếu người dùng gõ đích danh tên Phường/Xã trong danh mục 76 Phường Hà Nội (ví dụ: "Phường Tây Tựu", "Phường Dịch Vọng Hậu", "Tây Tựu")
    const isSpecificAddressOrPoi = /\b(số|sn|ngõ|ngách|hẻm|kiệt|đh|đại học|bv|bệnh viện|bx|bến xe|chợ|tttm|vincom|aeon|lotte|chung cư|tòa nhà|cầu|hồ|sân bay|ga)\b|\d+/i.test(lower);
    if (!isSpecificAddressOrPoi && window.HANOI_WARDS_DATA && window.HANOI_WARDS_DATA.length > 0) {
      const noAccentLower = window.geocodingService ? window.geocodingService.removeAccents(lower) : lower;
      const cleanQuery = noAccentLower.replace(/^(duong|pho|phuong|xa|quoc lo)\s+/i, '').trim();

      let targetWard = window.HANOI_WARDS_DATA.find(w => {
        const wNorm = window.geocodingService ? window.geocodingService.removeAccents(w.name) : w.name.toLowerCase();
        const rawWName = wNorm.replace(/^(phuong|xa)\s+/i, '').trim();
        return noAccentLower === wNorm || noAccentLower === rawWName || (lower.startsWith('phường ') && rawWName.includes(cleanQuery));
      });

      if (targetWard) {
        if (this.currentCity !== 'hanoi') {
          this.currentCity = 'hanoi';
          const citySelect = document.getElementById('city-select-gm');
          if (citySelect) citySelect.value = 'hanoi';
          await this.updateWeatherStations();
        }
        this.flyToWardFromCard(targetWard.lat, targetWard.lng, targetWard.name);
        const streetInfo = ` • Các đường lớn: ${(targetWard.mainStreets || []).slice(0, 3).join(', ')}`;
        this.showToast(`${targetWard.name} (${targetWard.district})${streetInfo}`, 'info', 5000);
        return;
      }
    }

    // 2. Tìm kiếm địa chỉ chính xác Đa tầng (TomTom Commercial + Esri ArcGIS + CSDL Nội bộ + Photon/Nominatim + Lùi cấp địa chỉ)
    try {
      const cityCenter = this.citiesConfig[this.currentCity] || this.citiesConfig.hanoi;
      const matches = await window.geocodingService.searchAddresses(query, {
        city: this.currentCity,
        center: cityCenter,
        limit: 5
      });

      if (matches && matches.length > 0) {
        const top = matches[0];
        window.mapEngine.map.flyTo([top.lat, top.lng], 16, { duration: 1.0 });

        if (this.searchResultMarker) {
          window.mapEngine.map.removeLayer(this.searchResultMarker);
        }

        const icon = L.divIcon({
          className: 'gm-marker-container',
          html: `<div class="gm-route-pin pin-dest" style="cursor: pointer;">•</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15]
        });

        const safeTitle = (top.title || query).replace(/'/g, "\\'");
        this.searchResultMarker = L.marker([top.lat, top.lng], { icon }).addTo(window.mapEngine.map);

        const placeData = top.spotData || {
          name: top.title,
          address: top.subtitle || top.fullAddress || `${top.lat.toFixed(5)}, ${top.lng.toFixed(5)}`,
          lat: top.lat,
          lng: top.lng,
          category: top.typeName || 'Địa điểm',
          vibe: top.subtitle || '',
          rating: 4.5,
          reviewsCount: 16,
          plusCode: `3P3P+${Math.floor(Math.abs(top.lat) * 100) % 100}${Math.floor(Math.abs(top.lng) * 100) % 100} ${top.subtitle || ''}`.trim(),
          openingHours: 'Mở cửa cả ngày (24/7)'
        };
        this.searchResultMarker.on('click', () => this.openPlaceDetailsCard(placeData));
        this.openPlaceDetailsCard(placeData);

        this.showToast(`Đã định vị: ${top.title} (${top.subtitle || ''})`, 'info', 3500);
        return;
      }
    } catch (e) {
      console.warn('Search geocoding error:', e);
    }

    // 4. Nếu là câu hỏi khác -> mở trợ lý AI
    window.aiChat.open();
    window.aiChat.sendMessage(query);
  }

  // Kích hoạt tìm đường tự động từ Trợ lý AI (không cần gõ tay thủ công, hỗ trợ né đường giả định)
  async triggerChatRoute(originStr, destStr, avoidLevel = null, timeOffsetHours = 0, avoidRoads = []) {
    this._shouldAnnounceRouteVoice = true;
    this.currentAvoidRoads = Array.isArray(avoidRoads) ? avoidRoads : (avoidRoads ? [avoidRoads] : []);
    this.toggleDirectionsPanel(true);
    const originInput = document.getElementById('gm-route-origin');
    const destInput = document.getElementById('gm-route-dest');
    if (originInput) originInput.value = originStr;
    if (destInput) destInput.value = destStr;

    if (timeOffsetHours > 0) {
      const clampedOffset = Math.min(3, Math.max(0, Math.round(timeOffsetHours)));
      const predictionSlider = document.getElementById('traffic-prediction-slider');
      const labelEl = document.getElementById('prediction-time-label');
      const labels = ['Hiện tại', '+1 Giờ tới', '+2 Giờ tới', '+3 Giờ tới'];
      if (predictionSlider) predictionSlider.value = clampedOffset;
      if (labelEl) labelEl.textContent = labels[clampedOffset];
      await this.applyPredictionOffset(clampedOffset);
    }

    const hasExplicitAvoidLevel = avoidLevel !== null && avoidLevel !== undefined;
    if (hasExplicitAvoidLevel) {
      this.setAvoidanceLevelUI(avoidLevel, {
        text: 'Theo đề xuất AI',
        mode: 'mode-manual'
      });
    } else {
      this.syncSmartDefaultAvoidLevel();
    }

    const timeNote = timeOffsetHours > 0 ? ` (Dự báo +${timeOffsetHours}h tới)` : '';
    const avoidNote = (this.currentAvoidRoads && this.currentAvoidRoads.length > 0)
      ? ` (Né đường: ${this.currentAvoidRoads.join(', ')})`
      : '';
    this.showToast(`Tự động vẽ lộ trình: ${originStr} đến ${destStr}${avoidNote}${timeNote}`, 'info', 4500);

    const cityCenter = this.citiesConfig[this.currentCity] || this.citiesConfig.hanoi;
    const [origMatches, destMatches] = await Promise.all([
      window.geocodingService.searchAddresses(originStr, { city: this.currentCity, center: cityCenter, limit: 1 }),
      window.geocodingService.searchAddresses(destStr, { city: this.currentCity, center: cityCenter, limit: 1 })
    ]);

    if (origMatches && origMatches.length > 0) this.routeLocations.origin = origMatches[0];
    else this.routeLocations.origin = { title: originStr, fullAddress: originStr, lat: cityCenter.lat, lng: cityCenter.lng };

    if (destMatches && destMatches.length > 0) this.routeLocations.destination = destMatches[0];
    else this.routeLocations.destination = { title: destStr, fullAddress: destStr, lat: cityCenter.lat, lng: cityCenter.lng };

    await this.calculateSmartRoute({ skipSmartSync: hasExplicitAvoidLevel });
  }

  // Áp dụng độ lệch dự báo AI tương lai (+1h, +2h, +3h) lên bản đồ & tự động tính lại lộ trình
  async applyPredictionOffset(offset) {
    this.currentPredictionOffset = offset;
    if (offset > 0) {
      try {
        let aiFloods = [];
        let aiTraffics = [];
        let apiSucceeded = false;

        // 1. Thử lấy từ API Dự báo Tương lai (/api/predictions) của Backend
        try {
          const predUrl = (typeof window !== 'undefined' && typeof window.getApiUrl === 'function')
            ? window.getApiUrl(`/api/predictions?city=${this.currentCity}&offset=${offset}`)
            : `/api/predictions?city=${this.currentCity}&offset=${offset}`;
          const res = await fetch(predUrl);
          if (res.ok) {
            const data = await res.json();
            if (data && data.status === 'success') {
              const hasNodeSchema = Array.isArray(data.floodPoints) || Array.isArray(data.trafficIncidents);
              if (hasNodeSchema) {
                apiSucceeded = true;
                aiFloods = data.floodPoints || [];
                aiTraffics = data.trafficIncidents || [];
              }
            }
          }
        } catch { }

        // 2. Nội suy Spatio-Temporal cho chế độ Giả lập hoặc dự phòng Client khi Offline
        const decayFactor = Math.max(0.35, 1 - offset * 0.22);
        const buildDecayedFloods = (list, useLinearDrainage = false) => (list || []).map(f => {
          const currDepth = f.depth_cm || 0;
          const newDepth = useLinearDrainage
            ? Math.max(0, Math.round(currDepth - 12 * offset))
            : Math.max(0, Math.round(currDepth * decayFactor));
          return {
            ...f,
            depth_cm: newDepth,
            danger_level: newDepth >= 30 ? 'critical' : (newDepth >= 15 ? 'medium' : 'low'),
            passable_motorbike: newDepth < 20,
            passable_car: newDepth < 30,
            name: String(f.name || '').startsWith('[DỰ BÁO') ? f.name : `[DỰ BÁO +${offset}h] ${f.name}`,
            advice: newDepth > 0
              ? `Dự báo sau +${offset}h mức nước giảm còn ~${newDepth}cm do trạm bơm đang vận hành.`
              : `Dự báo sau +${offset}h nước đã rút hết, mặt đường khô ráo.`
          };
        }).filter(f => f.depth_cm >= 10);

        if (this.isSimulationMode) {
          const simDecayed = buildDecayedFloods(this.getSimulatedFloods(this.currentCity), false);
          simDecayed.forEach(sf => {
            if (!aiFloods.some(existing => existing.id === sf.id || existing.name === sf.name)) {
              aiFloods.push(sf);
            }
          });
        }

        if (!apiSucceeded && aiFloods.length === 0 && aiTraffics.length === 0) {
          const baseFloods = (this.liveData.floodPoints || []).filter(f => f.city === this.currentCity);
          aiFloods = buildDecayedFloods(baseFloods, true);

          const baseTraffics = (this.liveData.trafficIncidents || []).filter(t => t.city === this.currentCity);
          aiTraffics = baseTraffics.filter((t, idx) => t.type === 'roadwork' || t.type === 'road_closure' || (idx % (offset + 1) === 0));
        }

        this.predictionOverlay = { floodPoints: aiFloods, trafficIncidents: aiTraffics };
        this.renderAllData();
        const effAq = this._getEffectiveDisplayedAqi(this.latestCityAirQuality);
        this._renderAqiBadge(this.latestCityAirQuality);
        if (window.mapEngine && typeof window.mapEngine.renderAqiOverlay === 'function' && Array.isArray(this.latestWeatherStations)) {
          const forecastStations = this.latestWeatherStations.map(st => {
            const fAqi = Array.isArray(st.forecastAqi) ? st.forecastAqi[offset - 1] : null;
            if (Number.isFinite(Number(fAqi))) {
              const cat = window.weatherService?.classifyAqi?.(fAqi) || {};
              return { ...st, aqi: Math.round(fAqi), aqiColor: cat.color || st.aqiColor, aqiLabel: cat.label || st.aqiLabel };
            }
            return st;
          });
          window.mapEngine.renderAqiOverlay(forecastStations, effAq);
        }

        if (aiFloods.length > 0) {
          this.showToast(`Dự báo +${offset}h tới: Ghi nhận ${aiFloods.length} điểm ngập còn tồn đọng. Đã cập nhật bản đồ & lộ trình!`, 'warning', 3800);
        } else {
          this.showToast(`Dự báo +${offset}h tới: Nước rút an toàn, giao thông thông thoáng hơn!`, 'info', 3500);
        }
      } catch (err) {
        console.warn('Lỗi khi nạp dữ liệu dự báo AI:', err);
      }
    } else {
      this.predictionOverlay = { floodPoints: [], trafficIncidents: [] };
      this.renderAllData();
      this._renderAqiBadge(this.latestCityAirQuality);
      if (window.mapEngine && typeof window.mapEngine.renderAqiOverlay === 'function' && Array.isArray(this.latestWeatherStations)) {
        window.mapEngine.renderAqiOverlay(this.latestWeatherStations, this.latestCityAirQuality);
      }
      this.showToast('Đã khôi phục dữ liệu thời gian thực hiện tại', 'info', 2500);
    }
  }

  // Tính toán lộ trình thông minh kết hợp Geocoding ngõ ngách & OSRM
  async calculateSmartRoute(options = {}) {
    if (!options?.skipSmartSync) {
      this.syncSmartDefaultAvoidLevel();
    }
    const resultsContainer = document.getElementById('gm-route-results');
    const summaryContainer = document.getElementById('gm-route-summary');

    // Hiển thị loading
    if (resultsContainer) {
      const levelConfig = window.routingService.avoidanceLevels[this.currentAvoidLevel];
      resultsContainer.innerHTML = `
        <div style="padding: 16px; text-align: center;">
          <div style="font-size: 13px; color: #5f6368; font-weight: 500;">Đang tìm đường & phân tích ngõ ngách né ngập...</div>
          <div style="font-size: 11px; color: #70757a; margin-top: 4px;">Chế độ: ${levelConfig.name}</div>
        </div>
      `;
    }
    if (summaryContainer) summaryContainer.style.display = 'none';

    // 1. Kiểm tra text trong ô input và tự động Geocode nếu cần
    const originInput = document.getElementById('gm-route-origin');
    const destInput = document.getElementById('gm-route-dest');
    const originText = originInput?.value.trim();
    const destText = destInput?.value.trim();

    if (!originText || !destText) {
      this.showToast('Vui lòng nhập đầy đủ điểm đi và điểm đến', 'warning');
      if (resultsContainer) {
        resultsContainer.innerHTML = `
          <div style="padding: 16px; text-align: center; color: #70757a; font-size: 13px;">
            Vui lòng nhập điểm đi và điểm đến để tìm kiếm lộ trình.
          </div>
        `;
      }
      return;
    }

    const cityCenter = this.citiesConfig[this.currentCity] || this.citiesConfig.hanoi;

    // Geocode điểm đi nếu chưa có hoặc text thay đổi
    if (!this.routeLocations.origin || (this.routeLocations.origin.fullAddress !== originText && this.routeLocations.origin.title !== originText)) {
      try {
        const matches = await window.geocodingService.searchAddresses(originText, {
          city: this.currentCity,
          center: cityCenter,
          limit: 1
        });
        if (matches && matches.length > 0) {
          this.routeLocations.origin = matches[0];
        }
      } catch (err) {
        console.warn('Geocoding origin error:', err);
      }
    }

    // Geocode điểm đến nếu chưa có hoặc text thay đổi
    if (!this.routeLocations.destination || (this.routeLocations.destination.fullAddress !== destText && this.routeLocations.destination.title !== destText)) {
      try {
        const matches = await window.geocodingService.searchAddresses(destText, {
          city: this.currentCity,
          center: cityCenter,
          limit: 1
        });
        if (matches && matches.length > 0) {
          this.routeLocations.destination = matches[0];
        }
      } catch (err) {
        console.warn('Geocoding dest error:', err);
      }
    }

    let origin = this.routeLocations.origin;
    let dest = this.routeLocations.destination;

    // Nếu vẫn không tìm được tọa độ
    if (!origin || !dest) {
      this.showToast('Không tìm thấy địa chỉ cụ thể. Vui lòng bấm chọn gợi ý hoặc bấm "Chọn trên bản đồ"', 'warning', 4500);
      if (resultsContainer) {
        resultsContainer.innerHTML = `
          <div style="padding: 14px; text-align: center;">
            <div style="color: #d93025; font-size: 13px; font-weight: 600;">Không xác định được địa chỉ</div>
            <div style="color: #70757a; font-size: 12px; margin-top: 4px;">Hãy chọn từ danh sách gợi ý khi gõ hoặc bấm nút Bản đồ để chọn trực tiếp trên bản đồ.</div>
          </div>
        `;
      }
      return;
    }

    // Cập nhật marker A và B trên bản đồ
    this.updateRouteMarker('origin', origin.lat, origin.lng, origin.title || originText);
    this.updateRouteMarker('dest', dest.lat, dest.lng, dest.title || destText);

    let effectiveFloods = this.liveData.floodPoints.filter(f => f.city === this.currentCity);
    let effectiveTraffic = this.liveData.trafficIncidents.filter(t => t.city === this.currentCity);

    // [CHẾ ĐỘ GIẢ LẬP]: Bổ sung các điểm ngập mô phỏng vào phân tích lộ trình nếu đang bật Giả lập
    if (this.isSimulationMode) {
      const simFloods = this.getSimulatedFloods(this.currentCity);
      effectiveFloods = [...simFloods, ...effectiveFloods];
    }

    // [DỰ BÁO TƯƠNG LAI]: Sử dụng trạng thái ngập và kẹt xe dự đoán thay vì dồn ứ các điểm quá khứ
    if (this.currentPredictionOffset > 0 && this.predictionOverlay) {
      effectiveFloods = this.predictionOverlay.floodPoints || [];
      effectiveTraffic = this.predictionOverlay.trafficIncidents || [];
    }

    try {
      const result = await window.routingService.calculateMultiRoutes({
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: dest.lat, lng: dest.lng },
        viaWaypoint: this.currentViaWaypoint || null,
        floodPoints: effectiveFloods,
        trafficIncidents: effectiveTraffic,
        vehicleType: this.currentVehicle,
        avoidLevel: this.currentAvoidLevel,
        avoidRoads: this.currentAvoidRoads || [],
        timeOffsetHours: this.currentPredictionOffset || 0,
        airQuality: this._getEffectiveDisplayedAqi(this.latestCityAirQuality),
        weatherStations: this.latestWeatherStations || [],
        airHazards: (this.liveData.airHazards || []).filter(h => !h.city || h.city === this.currentCity)
      });

      this.lastRouteResult = result;

      // Xử lý khi KHÔNG CÓ TUYẾN ĐƯỜNG ĐI ĐƯỢC CHO PHƯƠNG TIỆN
      if (result.noPassableRoute) {
        this.clearRouteLayers();

        if (summaryContainer) {
          this.renderRouteSummary(summaryContainer, result);
        }

        if (resultsContainer) {
          this.renderNoPassableCard(resultsContainer, result);
        }

        const box = document.getElementById('gm-ai-suggestion');
        if (box) box.style.display = 'none';

        this.showToast(`Không có đường đi được cho ${result.vehicleSpecs ? result.vehicleSpecs.name : 'xe'} do ngập sâu!`, 'danger', 5000);
        return;
      }

      // Vẽ các tuyến đường hợp lệ lên bản đồ
      this.displayMultiRoutes(result);

      // Render summary bar
      if (summaryContainer) {
        this.renderRouteSummary(summaryContainer, result);
      }

      // Render route cards
      if (resultsContainer) {
        this.renderRouteCards(resultsContainer, result);
      }

      // GỢI Ý THÔNG MINH TỰ ĐỘNG (Passive AI - Không tốn lượt API request)
      this.generateSmartSuggestion(result);

      // Tự động phát âm thanh tóm tắt nếu tìm đường từ giọng nói / AI
      if (this._shouldAnnounceRouteVoice && result.routes && result.routes[0]) {
        this._shouldAnnounceRouteVoice = false;
        const bestRoute = result.routes.find(r => r.isRecommended) || result.routes[0];
        const estMin = bestRoute.durationMin ?? bestRoute.estimatedMinutes ?? 15;
        const safeScore = bestRoute.rpi ?? bestRoute.safetyScore ?? 95;
        const spoken = `MoveSafe đã tìm thấy lộ trình an toàn nhất dài ${bestRoute.distanceKm} ki lô mét, thời gian dự kiến ${estMin} phút, chỉ số an toàn ${safeScore} trên 100, đã né toàn bộ các rốn ngập sâu.`;
        if (window.aiChat && typeof window.aiChat.toggleSpeakText === 'function') {
          setTimeout(() => {
            window.aiChat.toggleSpeakText(null, spoken);
          }, 500);
        }
      }

    } catch (e) {
      console.error('[Routing Error]', e);
      if (resultsContainer) {
        resultsContainer.innerHTML = `
          <div style="padding: 14px; text-align: center;">
            <div style="color: #d93025; font-size: 13px; font-weight: 600;">Lỗi tính toán tuyến đường</div>
            <div style="color: #70757a; font-size: 12px; margin-top: 4px;">${e.message}</div>
            <button onclick="window.appState.calculateSmartRoute()" 
              style="margin-top: 10px; padding: 6px 16px; background: #1a73e8; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 12px;">
              Thử lại
            </button>
          </div>
        `;
      }
    }
  }

  /**
   * GỢI Ý THÔNG MINH TỰ ĐỘNG (PASSIVE AI - KHÔNG TỐN LƯỢT API REQUEST)
   * Phân tích ngữ cảnh: thời gian, phương tiện, thời tiết, ngập, kẹt xe
   * và đưa ra lời khuyên tùy từng trường hợp cụ thể.
   * Chạy 100% logic tất định trên Client, KHÔNG gọi Gemini API.
   */
  generateSmartSuggestion(result) {
    const box = document.getElementById('gm-ai-suggestion');
    if (!box) return;

    const now = new Date();
    const vnNow = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
    let vnHour = vnNow.getHours();
    if (this.currentPredictionOffset > 0) {
      vnHour = (vnHour + this.currentPredictionOffset) % 24;
    }
    const vnMinute = vnNow.getMinutes();
    const vnDay = vnNow.getDay(); // 0 = CN, 6 = T7
    const timeStr = `${String(vnHour).padStart(2, '0')}:${String(vnMinute).padStart(2, '0')}`;
    const dayNames = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    const dayName = dayNames[vnDay];

    const vehicle = this.currentVehicle; // 'motorbike', 'scooter', 'car', 'sedan', 'suv', 'ebike', 'ecar'
    const vehicleNames = {
      motorbike: 'Xe máy',
      scooter: 'Xe tay ga',
      car: 'Ô tô',
      sedan: 'Ô tô Sedan',
      suv: 'Ô tô SUV',
      ebike: 'Xe máy điện',
      ecar: 'Ô tô điện'
    };
    const vehicleName = vehicleNames[vehicle] || 'Xe máy';
    const isTwoWheeler = (vehicle === 'motorbike' || vehicle === 'scooter' || vehicle === 'ebike');

    const routes = result.routes || [];
    const recommended = routes.find(r => r.isRecommended) || routes[0];
    if (!recommended) { box.style.display = 'none'; return; }

    // Lấy dữ liệu ngập & kẹt xe trong thành phố hiện tại (hoặc theo dự báo AI nếu đang xem tương lai)
    let cityFloods = this.liveData.floodPoints.filter(f => f.city === this.currentCity && f.depth_cm > 0 && f.danger_level !== 'safe');
    let cityJams = this.liveData.trafficIncidents.filter(t => t.city === this.currentCity && t.isJam === true);
    if (this.currentPredictionOffset > 0 && this.predictionOverlay) {
      cityFloods = (this.predictionOverlay.floodPoints || []).filter(f => f.depth_cm > 0 && f.danger_level !== 'safe');
      cityJams = (this.predictionOverlay.trafficIncidents || []).filter(t => t.isJam === true);
    }
    const routeFloods = recommended.matchedFloods || [];
    const routeTraffics = recommended.matchedTraffics || [];

    // Lấy thời tiết (ưu tiên latestWeatherStations mới nhất & xét forecastRain khi xem dự báo +1..3h)
    const weatherStations = (Array.isArray(this.latestWeatherStations) && this.latestWeatherStations.length > 0)
      ? this.latestWeatherStations
      : ((this.liveData.weatherStations || {})[this.currentCity] || []);
    const predOffset = Number(this.currentPredictionOffset) || 0;
    const maxRain = weatherStations.reduce((max, s) => {
      const r = predOffset > 0 && Array.isArray(s.forecastRain)
        ? Number(s.forecastRain[predOffset - 1] ?? s.rain1h ?? 0)
        : Number(s.rain1h ?? 0);
      return Number.isFinite(r) ? Math.max(max, r) : max;
    }, 0);
    const avgTemp = weatherStations.length > 0
      ? Math.round(weatherStations.reduce((sum, s) => sum + (s.temp || 26), 0) / weatherStations.length)
      : 26;

    // ====== PHÂN TÍCH TÌNH HUỐNG ======
    const isPeakMorning = (vnHour >= 7 && vnHour <= 9);
    const isPeakEvening = (vnHour >= 17 && vnHour <= 19);
    const isPeakHour = isPeakMorning || isPeakEvening;
    const isLateNight = (vnHour >= 22 || vnHour < 5);
    const isEarlyMorning = (vnHour >= 5 && vnHour < 7);
    const isMidday = (vnHour >= 11 && vnHour < 14);
    const isWeekend = (vnDay === 0 || vnDay === 6);
    const isRaining = maxRain >= 1.0;
    const isHeavyRain = maxRain >= 10;
    const isStormRain = maxRain >= 25;
    const hasRouteFlood = routeFloods.length > 0;
    const hasRouteJam = routeTraffics.filter(t => t.isJam).length > 0;
    const hasDeepFlood = routeFloods.some(f => f.depth_cm >= (isTwoWheeler ? 20 : 35));
    const distKm = parseFloat(recommended.distanceKm) || 5;
    const isLongTrip = distKm > 12;

    // ====== TẠO LỜI KHUYÊN CHÍNH ======
    let mainAdvice = '';
    const details = [];

    // 1. Thời điểm trong ngày
    if (isPeakMorning) {
      mainAdvice = `Đang là giờ cao điểm sáng (${timeStr}) — Lưu lượng xe rất đông trên các trục chính.`;
      if (isTwoWheeler) {
        details.push({ text: `${vehicleName} nên bật Tuyến Trục chính êm ái hoặc An toàn hành lang lớn để di chuyển ổn định, tránh kẹt cứng ở nút giao lớn.` });
      } else {
        details.push({ text: `${vehicleName} nên đi theo Tuyến An toàn hành lang lớn hoặc Trục chính êm ái để tránh bẫy ngõ hẹp khó quay đầu khi kẹt.` });
      }
    } else if (isPeakEvening) {
      mainAdvice = `Đang là giờ cao điểm chiều (${timeStr}) — Mật độ phương tiện tan tầm rất lớn.`;
      if (isTwoWheeler) {
        details.push({ text: `${vehicleName} nên chọn Tuyến Trục chính êm ái để giữ nhịp chạy đều, hạn chế kẹt xe ở các giao lộ trọng điểm.` });
      } else {
        details.push({ text: `${vehicleName} nên chọn Tuyến An toàn hành lang lớn (tránh ngõ hẹp) hoặc cân nhắc khởi hành sau 19h30.` });
      }
    } else if (isLateNight) {
      mainAdvice = `Ban đêm (${timeStr}) — Đường phố rất vắng, di chuyển thuận lợi.`;
      details.push({ text: `Lúc này mọi tuyến đều thông thoáng. Chế độ mặc định Nhanh thực tế giúp tiết kiệm thời gian nhất!` });
      details.push({ text: `Chú ý: Một số đoạn có rào chắn thi công đêm (trải thảm nhựa / sửa cống). Quan sát đèn hiệu.` });
    } else if (isEarlyMorning) {
      mainAdvice = `Đầu sáng sớm (${timeStr}) — Tầm nhìn hạn chế, đường chưa đông.`;
      details.push({ text: `Giao thông thưa thớt, bạn có thể giữ Tuyến Nhanh thực tế và bật đèn phương tiện sáng rõ.` });
    } else if (isMidday && !isWeekend) {
      mainAdvice = `Giữa trưa (${timeStr}) — Giao thông nội thành tương đối thoáng.`;
      details.push({ text: `Trời khô ráo, chế độ Nhanh thực tế hoặc Trục chính êm ái đều rất thuận tiện.` });
    } else if (isWeekend && !isPeakHour) {
      mainAdvice = `${dayName} (${timeStr}) — Cuối tuần giao thông khá dễ chịu.`;
      details.push({ text: `Cuối tuần đường ít xe, Tuyến Nhanh thực tế hoàn toàn phù hợp!` });
    } else {
      mainAdvice = `${dayName} ${timeStr} — Lưu lượng giao thông ở mức trung bình.`;
      details.push({ text: `Đường khô ráo ổn định: hệ thống tự ưu tiên Tuyến Nhanh thực tế (và sẽ tự chuyển An toàn 0cm ngập khi có mưa ngập).` });
    }

    // 2. Thời tiết & Mưa ngập
    if (isStormRain) {
      details.push({ text: `Mưa xối xả (${maxRain} mm/h)! Bắt buộc chọn Tuyến An toàn né 100% rốn ngập. ${vehicle === 'motorbike' ? 'Xe máy cực kỳ dễ chết máy bugi!' : 'Ô tô gầm thấp nguy cơ thủy kích!'}` });
    } else if (isHeavyRain) {
      details.push({ text: `Đang mưa vừa (${maxRain} mm/h). Các rốn ngập trũng bắt đầu đọng nước 15-20cm. ${vehicle === 'motorbike' ? 'Xe máy nên đi vòng tránh vùng trũng.' : 'Ô tô giữ khoảng cách, giảm tốc qua vũng.'}` });
    } else if (isRaining) {
      details.push({ text: `Mưa nhẹ rải rác (${maxRain} mm/h). Đường hơi trơn, bật đèn và giảm tốc độ.` });
    }
    if (avgTemp >= 37) {
      details.push({ text: `Nhiệt độ cao (${avgTemp}°C). Nếu đi xa hãy nghỉ giữa đường, uống nước đủ. ${vehicle === 'car' ? 'Kiểm tra nước làm mát ô tô.' : ''}` });
    }

    // 2b. Chất lượng không khí (US AQI + Nghịch nhiệt sáng sớm/đêm)
    const aqEff = this._getEffectiveDisplayedAqi(this.latestCityAirQuality);
    const aqCat = aqEff?.category || window.weatherService?.classifyAqi?.(aqEff?.aqi || 68);
    if (aqEff && Number.isFinite(Number(aqEff.aqi))) {
      const aqiVal = Math.round(aqEff.aqi);
      if (aqCat?.isPolluted || aqiVal >= 151) {
        const invHint = (isEarlyMorning || isLateNight)
          ? ' (Lưu ý hiện tượng nghịch nhiệt sáng sớm/đêm giữ bụi mịn sát mặt đất).'
          : '.';
        details.push({
          text: isTwoWheeler
            ? `Không khí mức ${aqCat?.label || 'Xấu'} (US AQI ${aqiVal}, PM2.5 ${aqEff.pm25 || '--'} µg/m³)${invHint} Đeo khẩu trang N95/KF94 và ưu tiên Trục chính êm ái ít dừng đèn đỏ.`
            : `Không khí mức ${aqCat?.label || 'Xấu'} (US AQI ${aqiVal})${invHint} Nên bật lấy gió trong (Recirculate) trong khoang xe.`
        });
      } else if (aqiVal >= 101) {
        details.push({
          text: `Không khí ở mức Kém (US AQI ${aqiVal}). Nhóm nhạy cảm nên đeo khẩu trang lọc bụi mịn.`
        });
      }
    }

    // 3. Ngập trên tuyến
    if (hasDeepFlood) {
      const worstFlood = routeFloods.sort((a, b) => b.depth_cm - a.depth_cm)[0];
      details.push({ text: `Ngập sâu ${worstFlood.depth_cm}cm tại ${worstFlood.name}. ${vehicle === 'motorbike' ? 'Xe máy KHÔNG THỂ QUA — hệ thống đã tự động bẻ hướng sang đường cao ráo!' : 'Ô tô gầm thấp nguy cơ thủy kích, chọn Tuyến An toàn!'}` });
    } else if (hasRouteFlood) {
      details.push({ text: `Có điểm ngập nhẹ trên tuyến nhưng vẫn đi được. Giảm tốc khi qua vùng nước đọng.` });
    }

    // 4. Kẹt xe trên tuyến
    if (hasRouteJam) {
      const worstJam = routeTraffics.filter(t => t.isJam).sort((a, b) => (b.delaySeconds || 0) - (a.delaySeconds || 0))[0];
      const delayMin = worstJam ? Math.round((worstJam.delaySeconds || 300) / 60) : 5;
      details.push({ text: `Ùn tắc trên tuyến (trễ ~${delayMin} phút). ${vehicle === 'motorbike' ? 'Xe máy có thể luồn lách, ảnh hưởng nhẹ.' : 'Ô tô nên chuyển sang tuyến ít tắc hơn.'}` });
    }

    // 5. Phương tiện cụ thể
    if (vehicle === 'ebike') {
      details.push({ text: `Xe máy điện: Động cơ bánh sau và khoang pin sàn rất nhạy cảm với nước. Tuyệt đối không qua rốn ngập sâu >15cm.` });
      if (isLongTrip) {
        details.push({ text: `Quãng đường ~${distKm}km: Lưu ý kiểm tra dung lượng pin còn lại trước khi xuất phát.` });
      }
    } else if (vehicle === 'ecar') {
      details.push({ text: `Ô tô điện: Bộ pin gầm xe chống nước IP67 nhưng vẫn cần tránh rốn ngập sâu trên 30cm để đảm bảo an toàn cảm biến.` });
      if (isPeakHour) {
        details.push({ text: `Giờ cao điểm: Ưu tiên điểm đỗ có sẵn trạm sạc nếu cần bổ sung năng lượng.` });
      }
    } else if (vehicle === 'motorbike') {
      if (isLongTrip) {
        details.push({ text: `Quãng đường ~${distKm}km khá dài cho xe máy. Nếu chở đồ cồng kềnh / nặng, ưu tiên tuyến ít rẽ ngoặt (Tuyến Cân bằng).` });
      }
      if (isRaining || isHeavyRain) {
        details.push({ text: `Chuẩn bị áo mưa bộ. Tránh đỗ xe ở tầng hầm khu vực trũng.` });
      }
    } else {
      if (isLongTrip) {
        details.push({ text: `Quãng đường ~${distKm}km. Ô tô nên đi trục chính rộng, hạn chế ngõ hẹp khó quay đầu.` });
      }
      if (isPeakHour) {
        details.push({ text: `Giờ cao điểm — Cân nhắc bãi đỗ xe tại điểm đến trước khi xuất phát.` });
      }
    }

    // 6. Kết luận tuyến đề xuất
    const recLabel = recommended.label || (recommended.avoidLevel === 1 ? 'An toàn hành lang lớn' : recommended.avoidLevel === 2 ? 'Trục chính êm ái' : 'Nhanh thực tế');
    details.push({ text: `<strong>Đề xuất: ${recLabel}</strong> — ${recommended.distanceKm} km, ~${recommended.durationMin} phút (${recommended.trafficDesc}).` });

    // ====== RENDER HTML ======
    const contextTags = [
      { text: `${timeStr} ${dayName}` },
      { text: vehicleName },
      { text: maxRain >= 1 ? `Mưa ${maxRain}mm` : `${avgTemp}°C Khô ráo` },
      ...(aqEff && Number.isFinite(Number(aqEff.aqi)) ? [{ text: `AQI ${Math.round(aqEff.aqi)} (${aqCat?.shortLabel || ''})` }] : []),
      { text: `${cityFloods.length} rốn ngập` },
      { text: `${cityJams.length} điểm tắc` }
    ];

    const destLoc = this.routeLocations?.destination;
    const destLat = destLoc ? Number(destLoc.lat) : (this.citiesConfig[this.currentCity]?.lat || 21.0285);
    const destLng = destLoc ? Number(destLoc.lng) : (this.citiesConfig[this.currentCity]?.lng || 105.8542);
    const safeDestName = ((destLoc && destLoc.title) || document.getElementById('gm-route-dest')?.value || 'Điểm đến').replace(/'/g, "\\'");

    let bestCleanHourOffset = 0;
    let bestCleanHourAqi = aqEff ? Math.round(aqEff.aqi) : 0;
    if (aqEff && Array.isArray(aqEff.forecastAqi) && aqEff.aqi >= 120) {
      aqEff.forecastAqi.forEach((fVal, idx) => {
        if (Number.isFinite(Number(fVal)) && fVal <= aqEff.aqi - 15 && fVal < bestCleanHourAqi) {
          bestCleanHourAqi = Math.round(fVal);
          bestCleanHourOffset = idx + 1;
        }
      });
    }

    const goldenHourBtn = ((hasRouteFlood || hasRouteJam || cityFloods.length > 0) && this.currentPredictionOffset === 0)
      ? `<button type="button" class="gm-poi-sub-btn" style="background:#fffbeb; border-color:#fcd34d; color:#92400e;" onclick="const s=document.getElementById('traffic-prediction-slider'); if(s){s.value=1; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change'));}">
           Thử lùi giờ khởi hành (+1h nước rút)
         </button>`
      : ((bestCleanHourOffset > 0 && this.currentPredictionOffset === 0)
        ? `<button type="button" class="gm-poi-sub-btn" style="background:#ecfdf5; border-color:#6ee7b7; color:#065f46;" onclick="const s=document.getElementById('traffic-prediction-slider'); if(s){s.value=${bestCleanHourOffset}; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change'));}">
             Giờ vàng sạch khí (+${bestCleanHourOffset}h: AQI ${Math.round(aqEff.aqi)} → ${bestCleanHourAqi})
           </button>`
        : '');

    box.innerHTML = `
      <div class="gm-suggestion-header">
        <span>Gợi ý thông minh</span>
        <span class="sug-badge">Tự động • Không tốn lượt</span>
      </div>
      <div class="gm-suggestion-body">
        <div class="sug-main-advice">${mainAdvice}</div>
        <ul class="sug-detail-list">
          ${details.map(d => `<li><span>•</span><span>${d.text}</span></li>`).join('')}
        </ul>
        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">
          <button type="button" class="gm-poi-sub-btn" style="background:#eff6ff; border-color:#bfdbfe; color:#1d4ed8;" onclick="window.appState.openCommuteComfortModal(${destLat}, ${destLng}, '${safeDestName}')">
            Dự báo 15P & Nhiệt mặt đường
          </button>
          <button type="button" class="gm-poi-sub-btn" style="background:#ecfdf5; border-color:#a7f3d0; color:#065f46;" onclick="window.appState.openPropertyAnalyzerModal(${destLat}, ${destLng}, '${safeDestName}')">
            Chấm điểm An cư Điểm đến
          </button>
          ${goldenHourBtn}
        </div>
      </div>
      <div class="gm-suggestion-context">
        ${contextTags.map(t => `<span class="ctx-tag">${t.text}</span>`).join('')}
      </div>
      <div class="gm-suggestion-toggle" onclick="this.parentElement.querySelector('.gm-suggestion-body').style.display = this.parentElement.querySelector('.gm-suggestion-body').style.display === 'none' ? 'block' : 'none'; this.textContent = this.textContent.includes('Thu gọn') ? 'Xem gợi ý chi tiết' : 'Thu gọn'">
        Thu gọn
      </div>
    `;
    box.style.display = 'block';
  }

  // Xóa sạch các layer route trên bản đồ
  clearRouteLayers() {
    const mapEng = window.mapEngine;
    if (!mapEng || !mapEng.map) return;
    if (mapEng.layers.routeSafeOutline) {
      mapEng.map.removeLayer(mapEng.layers.routeSafeOutline);
      mapEng.layers.routeSafeOutline = null;
    }
    if (mapEng.layers.routeSafe) {
      mapEng.map.removeLayer(mapEng.layers.routeSafe);
      mapEng.layers.routeSafe = null;
    }
    if (mapEng.layers.routeDanger) {
      mapEng.map.removeLayer(mapEng.layers.routeDanger);
      mapEng.layers.routeDanger = null;
    }
    if (mapEng._extraRouteLayers) {
      mapEng._extraRouteLayers.forEach(l => mapEng.map.removeLayer(l));
    }
    mapEng._extraRouteLayers = [];

    // Xóa điểm ghim xuất phát A và điểm đến B
    if (this.routeMarkers) {
      if (this.routeMarkers.origin && mapEng.map) {
        mapEng.map.removeLayer(this.routeMarkers.origin);
        this.routeMarkers.origin = null;
      }
      if (this.routeMarkers.destination && mapEng.map) {
        mapEng.map.removeLayer(this.routeMarkers.destination);
        this.routeMarkers.destination = null;
      }
    }

    if (this._viaWaypointMarker && mapEng.map) {
      mapEng.map.removeLayer(this._viaWaypointMarker);
      this._viaWaypointMarker = null;
    }
    this.currentViaWaypoint = null;

    if (this._chatPulseMarker && mapEng.map) {
      mapEng.map.removeLayer(this._chatPulseMarker);
      this._chatPulseMarker = null;
    }
  }

  // Render thẻ cảnh báo khi KHÔNG CÓ ĐƯỜNG ĐI ĐƯỢC
  renderNoPassableCard(container, result) {
    const specs = result.vehicleSpecs || { name: 'Phương tiện của bạn', maxPassableDepth: 20, hazardRisk: 'Ngập nước chết máy' };
    const blockedFloods = result.blockedFloods || [];

    const spotsListHtml = blockedFloods.map(f => `
      <li style="margin-bottom: 6px;">
        <strong>${f.name}:</strong> Ngập sâu <strong style="color: #d93025;">${f.depth_cm}cm</strong>
        <span style="color: #70757a; font-size: 11px;"> (vượt quá giới hạn lội nước ${specs.maxPassableDepth}cm của ${specs.name})</span>
      </li>
    `).join('');

    container.innerHTML = `
      <div class="gm-impassable-card" style="margin: 12px; padding: 16px; background: #fff5f5; border: 1.5px solid #ea4335; border-radius: 10px;">
        <div style="display: flex; align-items: flex-start; gap: 10px; margin-bottom: 10px;">
          <div>
            <div style="color: #d93025; font-size: 14px; font-weight: 700; text-transform: uppercase;">
              Không có tuyến đường đi được cho ${specs.name}
            </div>
            <div style="color: #5f6368; font-size: 12px; margin-top: 2px;">
              Đặc tính kỹ thuật: Giới hạn lội nước tối đa <strong>${specs.maxPassableDepth} cm</strong>
            </div>
          </div>
        </div>

        <div style="font-size: 12px; color: #3c4043; line-height: 1.5; margin-bottom: 10px; background: #fff; padding: 10px; border-radius: 6px; border: 1px solid #fad2cf;">
          <strong>MoveSafe bảo vệ xe của bạn:</strong> Hệ thống không chỉ đường liều lĩnh qua các rốn ngập sâu vì nguy cơ cốt tử: 
          <strong style="color: #d93025;">${specs.hazardRisk}</strong>.
        </div>

        ${blockedFloods.length > 0 ? `
          <div style="font-size: 12px; font-weight: 600; color: #202124; margin-bottom: 6px;">
            Các điểm ngập sâu đang cô lập hành lang đến đích:
          </div>
          <ul style="margin: 0; padding-left: 18px; font-size: 12px; color: #3c4043;">
            ${spotsListHtml}
          </ul>
        ` : ''}

        <div style="margin-top: 12px; padding: 8px 10px; background: #e8f0fe; border-radius: 6px; font-size: 11px; color: #1a73e8; line-height: 1.4;">
          <strong>Khuyến nghị:</strong> Bạn nên tạm hoãn di chuyển 30-45 phút chờ các trạm bơm tiêu thoát nước, hoặc chuyển sang phương tiện gầm cao (SUV / bán tải) hoặc tuyến metro trên cao.
        </div>

        <div style="display: flex; gap: 8px; margin-top: 12px;">
          <button type="button" onclick="window.appState && window.appState.openSosRescueModal()" 
            style="flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; background: #dc2626; color: #ffffff; border: none; border-radius: 7px; padding: 9px 12px; font-size: 12px; font-weight: 700; cursor: pointer;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
            <span>Tìm Điểm Trú Mưa Cao Ráo & Cứu Hộ 24/7</span>
          </button>
        </div>
      </div>
    `;
  }

  // Vẽ đa tuyến đường lên bản đồ (với màu sắc & highlight theo từng chế độ)
  displayMultiRoutes(result) {
    const mapEng = window.mapEngine;

    // Xóa sạch các layer route cũ
    this.clearRouteLayers();

    if (!result || result.noPassableRoute || !result.routes || result.routes.length === 0) {
      return;
    }

    const routes = result.routes;
    const recommended = routes.find(r => r.isRecommended) || routes[0];

    // Vẽ các tuyến phụ trước (nằm phía dưới)
    routes.forEach((route, index) => {
      if (route === recommended) return;

      const lineColor = route.color || '#70757a';

      const line = L.polyline(route.polyline, {
        color: lineColor,
        weight: 5,
        opacity: 0.65,
        dashArray: '6, 8',
        interactive: true
      }).addTo(mapEng.map);

      // Cho phép click trực tiếp lên đường nét đứt trên bản đồ để chọn tuyến đó
      line.on('click', () => {
        this.selectRouteOnMap(index);
      });

      // Bind popup cho route
      line.bindPopup(`
        <div style="font-family: var(--font-family); padding: 4px;">
          <strong style="color: ${lineColor}; font-size: 13px;">${route.label}</strong><br>
          <span style="color: #202124; font-weight: 500;">${route.distanceKm} km • ~${route.durationMin} phút</span><br>
          <span style="color: #5f6368; font-size: 11px;">${route.trafficDesc}</span><br>
          <div style="margin-top: 4px; font-size: 11px; font-weight: 600; color: ${lineColor};">${route.tagText}</div>
          <button onclick="window.appState.selectRouteOnMap(${index})" 
            style="margin-top: 8px; width: 100%; padding: 5px 10px; background: ${lineColor}; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-size: 11px; font-weight: 600;">
            Chọn tuyến đường này
          </button>
        </div>
      `);

      mapEng._extraRouteLayers.push(line);
    });

    // Vẽ route recommended nổi bật nhất (nằm trên cùng)
    if (recommended) {
      mapEng.layers.routeSafeOutline = L.polyline(recommended.polyline, {
        color: '#ffffff',
        weight: 10,
        opacity: 0.95
      }).addTo(mapEng.map);

      mapEng.layers.routeSafe = L.polyline(recommended.polyline, {
        color: recommended.color || '#1e8e3e',
        weight: 6,
        opacity: 1
      }).addTo(mapEng.map);

      mapEng.layers.routeSafe.bindPopup(`
        <div style="font-family: var(--font-family); padding: 4px;">
          <strong style="color: ${recommended.color}; font-size: 13px;">${recommended.label} (Đang chọn)</strong><br>
          <span style="color: #202124; font-weight: 600;">${recommended.distanceKm} km • ~${recommended.durationMin} phút</span><br>
          <span style="font-size: 11px; color: #3c4043;">${recommended.trafficDesc}</span><br>
          <div style="margin-top: 4px; font-size: 11px; color: ${recommended.color}; font-weight: 700;">${recommended.tagText}</div>
        </div>
      `);

      mapEng.map.fitBounds(mapEng.layers.routeSafe.getBounds(), { padding: [60, 60] });
    }

    if (window.aiChat && typeof window.aiChat.updateDynamicQuickPrompts === 'function') {
      window.aiChat.updateDynamicQuickPrompts();
    }
  }

  getCoordDistanceMeters(lat1, lon1, lat2, lon2) {
    const R = 6371e3;
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) *
      Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  getNearbyEVStationsForRoute(routeCoords, maxStations = 3) {
    const allStations = (window.mapEngine && window.mapEngine._evStationsData) || window.MOVE_SAFE_EV_STATIONS || [];
    const cityStations = allStations.filter(s => !s.city || s.city === this.currentCity);
    if (!cityStations.length || !routeCoords || !routeCoords.length) return [];

    const sampleStep = Math.max(1, Math.floor(routeCoords.length / 30));
    const sampledPoints = [];
    for (let i = 0; i < routeCoords.length; i += sampleStep) {
      sampledPoints.push(routeCoords[i]);
    }
    sampledPoints.push(routeCoords[routeCoords.length - 1]);

    const results = [];
    cityStations.forEach(st => {
      if (typeof st.lat !== 'number' || typeof st.lng !== 'number') return;
      let minDist = Infinity;
      for (let p of sampledPoints) {
        const d = this.getCoordDistanceMeters(p[0], p[1], st.lat, st.lng);
        if (d < minDist) minDist = d;
      }
      if (minDist <= 3000) {
        results.push({
          ...st,
          routeDistMeters: Math.round(minDist)
        });
      }
    });

    results.sort((a, b) => a.routeDistMeters - b.routeDistMeters);
    return results.slice(0, maxStations);
  }

  // Render summary bar
  renderRouteSummary(container, result) {
    if (result.noPassableRoute) {
      container.innerHTML = `
        <div style="display: flex; align-items: center; width: 100%; gap: 8px;">
          <span class="gm-summary-badge" style="background: #d93025; color: #fff;">
            Không thể đi
          </span>
          <span class="gm-summary-text" style="color: #d93025; font-weight: 600;">
            ${result.message}
          </span>
        </div>
      `;
      container.style.display = 'flex';
      return;
    }

    const { routes, vehicleSpecs, blockedRoutes } = result;
    const recommended = routes.find(r => r.isRecommended) || routes[0];
    const fastestRoute = routes.find(r => r.avoidLevel === 3) || routes[0];

    let badgeClass = 'badge-safe';
    if (recommended.avoidLevel === 2) badgeClass = 'badge-warning';
    if (recommended.avoidLevel === 3) badgeClass = 'badge-safe';

    let diffHtml = '';
    if (recommended.avoidLevel !== 3 && recommended.durationMin > fastestRoute.durationMin) {
      const diff = Math.round(recommended.durationMin - fastestRoute.durationMin);
      diffHtml = `
        <div style="font-size: 12px; color: #1e8e3e; margin-top: 6px; font-weight: 500; display: flex; align-items: center; gap: 4px;">
          Lộ trình này chậm hơn ${diff} phút nhưng đảm bảo an toàn kỹ thuật cho ${vehicleSpecs ? vehicleSpecs.name : 'xe'}.
        </div>
      `;
    }

    let avoidedNotice = '';
    if (this.currentAvoidRoads && this.currentAvoidRoads.length > 0) {
      avoidedNotice = `
        <div style="font-size: 11px; color: #92400e; margin-top: 6px; padding: 5px 8px; background: #fef3c7; border: 1px solid #fde68a; border-radius: 4px; display: flex; align-items: center; gap: 4px;">
          <strong>Chế độ giả định:</strong> Đã tự động vạch đường vòng né hoàn toàn tuyến đường cấm <strong>${this.currentAvoidRoads.join(', ')}</strong>.
        </div>
      `;
    } else if (blockedRoutes && blockedRoutes.length > 0) {
      const b = blockedRoutes[0];
      avoidedNotice = `
        <div style="font-size: 11px; color: #137333; margin-top: 6px; padding: 5px 8px; background: #e6f4ea; border-radius: 4px; display: flex; align-items: center; gap: 4px;">
          <strong>Đã tự động né ngập:</strong> Trục ngắn nhất (${b.distanceKm} km) bị loại bỏ vì ${b.reason}.
        </div>
      `;
    }

    let evSuggestionsHtml = '';
    const routeCoords = recommended.polyline || recommended.coordinates;
    if ((this.currentVehicle === 'ecar' || this.currentVehicle === 'ebike') && routeCoords && routeCoords.length > 0) {
      const nearbyEVs = this.getNearbyEVStationsForRoute(routeCoords);
      if (nearbyEVs.length > 0) {
        const estBattery = Math.max(1, Math.round(recommended.distanceKm * 0.42));
        evSuggestionsHtml = `
          <div class="ev-route-suggestions">
            <div class="ev-route-header">
              <div class="ev-route-title">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                </svg>
                <span>Trạm sạc dọc lộ trình (${nearbyEVs.length} trạm tiện đường)</span>
              </div>
              <span class="ev-battery-tag">Tiêu thụ ước tính: ~${estBattery}% pin (${recommended.distanceKm} km)</span>
            </div>
            <div class="ev-stations-inline-list">
              ${nearbyEVs.map(st => `
                <div class="ev-station-inline-card" onclick="window.mapEngine && window.mapEngine.focusEVStation('${st.id}')" title="Bấm để xem vị trí trên bản đồ">
                  <div class="ev-station-info">
                    <div class="ev-station-name">${st.name}</div>
                    <div class="ev-station-meta">
                      <span class="ev-meta-power">${st.maxPowerKw ? st.maxPowerKw + 'kW' : 'Đổi pin'}</span>
                      <span class="ev-meta-dist">Cách tuyến ~${st.routeDistMeters < 1000 ? st.routeDistMeters + 'm' : (st.routeDistMeters / 1000).toFixed(1) + 'km'}</span>
                      <span class="ev-meta-op">${st.operator || 'VinFast'}</span>
                    </div>
                  </div>
                  <button class="ev-btn-view" type="button">Xem trạm</button>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      }
    }

    let pitStopsBarHtml = '';
    if (routeCoords && routeCoords.length > 0) {
      pitStopsBarHtml = this.renderAlongRoutePitStopsHtml(routeCoords);
    }

    container.innerHTML = `
      <div style="display: flex; flex-direction: column; width: 100%;">
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="gm-summary-badge ${badgeClass}" style="background: ${recommended.color}; color: #fff;">
              Mức ${recommended.avoidLevel}: ${recommended.label}
            </span>
            <span class="gm-summary-text">${recommended.trafficDesc}</span>
          </div>
          ${vehicleSpecs ? `
            <span style="font-size: 11px; padding: 2px 8px; background: #f1f3f4; border-radius: 12px; color: #3c4043; font-weight: 600;" title="Ngưỡng an toàn kỹ thuật của ${vehicleSpecs.name}">
              ${vehicleSpecs.name} (Ngưỡng lội: ${vehicleSpecs.maxPassableDepth}cm)
            </span>
          ` : ''}
        </div>
        ${avoidedNotice}
        ${diffHtml}
        ${pitStopsBarHtml}
        ${evSuggestionsHtml}
      </div>
    `;
    container.style.display = 'flex';
  }

  // Render route cards phong cách Google Maps kèm thanh phân loại tắc đường trực quan & ngõ ngách
  renderRouteCards(container, result) {
    const { routes, vehicleSpecs, blockedRoutes } = result;
    let html = '';

    routes.forEach((route, index) => {
      let cardClass = '';
      let labelClass = '';
      let timeClass = '';

      if (route.avoidLevel === 1) {
        cardClass = route.isRecommended ? 'selected-safe' : 'alt-card';
        labelClass = 'gm-route-label-safe';
        timeClass = 'gm-time-safe';
      } else if (route.avoidLevel === 2) {
        cardClass = route.isRecommended ? 'selected-balanced' : 'alt-card';
        labelClass = 'gm-route-label-warning';
        timeClass = 'gm-time-warning';
      } else {
        cardClass = route.isRecommended ? 'selected-fastest' : 'alt-card';
        labelClass = 'gm-route-label-fastest';
        timeClass = 'gm-time-fastest';
      }

      // Render danh sách cảnh báo nếu có
      let warningsHtml = '';
      if (route.warnings && route.warnings.length > 0) {
        const warningItems = route.warnings.slice(0, 3).map(w => {
          const dotClass = w.hazardType === 'flood' ? 'dot-flood' : 'dot-traffic';
          const label = w.hazardType === 'flood'
            ? `Nước nông ${w.depth_cm}cm - ${w.name} (Đi an toàn)`
            : `${w.description || w.categoryName || 'Ùn tắc'}`;
          return `<div class="gm-warning-item"><span class="warn-dot ${dotClass}"></span> ${label}</div>`;
        }).join('');

        const moreCount = route.warnings.length - 3;
        warningsHtml = `
          <div class="gm-route-warnings">
            ${warningItems}
            ${moreCount > 0 ? `<div class="gm-warning-item" style="color: #70757a;">+ ${moreCount} điểm khác</div>` : ''}
          </div>
        `;
      }

      // Tính phần trăm thời gian thêm so với đường ngắn nhất
      const shortest = routes.reduce((min, r) => r.durationMin < min.durationMin ? r : min, routes[0]);
      const timeDiff = route.durationMin - shortest.durationMin;
      const timeDiffText = timeDiff > 0 ? `<span style="font-size: 11px; color: #70757a; font-weight: 400;"> (+${timeDiff} phút)</span>` : '';

      // Thanh đánh giá mức độ kẹt xe & ngập nước
      const freeFlow = route.freeFlowPercent !== undefined ? route.freeFlowPercent : 100;
      const moderate = route.moderatePercent !== undefined ? route.moderatePercent : 0;
      const severe = route.severePercent !== undefined ? route.severePercent : 0;
      const jam = route.jamPercent !== undefined ? route.jamPercent : (moderate + severe);

      // Render chi tiết từng bước đi / ngõ ngách (Itinerary)
      let stepsHtml = '';
      if (route.steps && route.steps.length > 0) {
        const stepItems = route.steps.map((s, sIdx) => {
          const trans = this.translateStepInstruction(s);
          return `
            <div class="gm-step-item clickable-step" title="Nhấp để định vị và nghe đọc bước rẽ này" onclick="event.stopPropagation(); window.appState.previewRouteStep(${index}, ${sIdx})">
              <span class="gm-step-icon">${trans.icon}</span>
              <div class="gm-step-info">
                <div class="gm-step-instruction">${trans.text}</div>
                <div class="gm-step-distance">${trans.dist}</div>
              </div>
            </div>
          `;
        }).join('');

        stepsHtml = `
          <div class="gm-route-steps-toggle" onclick="event.stopPropagation(); window.appState.toggleRouteSteps(${index})">
            Chi tiết lộ trình & các ngõ ngách (${route.steps.length} bước) ▾
          </div>
          <div class="gm-route-steps-list" id="steps-list-${index}" style="display: none;">
            ${stepItems}
          </div>
        `;
      }

      // Huy hiệu RPI (Độ tin cậy thời gian thực tế)
      let rpiHtml = '';
      if (route.rpi !== undefined) {
        const rpiClass = route.rpi >= 85 ? 'gm-rpi-high' : (route.rpi >= 65 ? 'gm-rpi-med' : 'gm-rpi-low');
        const rpiIcon = route.rpi >= 85 ? '' : (route.rpi >= 65 ? '~ ' : '! ');
        rpiHtml = `<span class="gm-route-rpi-badge ${rpiClass}" title="Độ tin cậy lộ trình: ${route.rpi}% (xác suất đến đúng giờ dự kiến)">${rpiIcon}Tin cậy ${route.rpi}%</span>`;
      }

      // Thẻ tốc độ thực tế dòng xe & độ trễ
      let speedTagHtml = '';
      if (route.realAvgSpeedKmh) {
        const delayStr = route.delayMin > 0 ? ` • Trễ +${route.delayMin}p do tắc` : ' • Lưu thông đều';
        speedTagHtml = `
          <div class="gm-route-speed-tag">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            Tốc độ thực tế: <strong>~${route.realAvgSpeedKmh} km/h</strong>${delayStr}
          </div>
        `;
      }

      // Cảnh báo nút thắt cổ chai
      let bottleneckHtml = '';
      if (route.bottleneckWarnings && route.bottleneckWarnings.length > 0) {
        bottleneckHtml = `
          <div class="gm-bottleneck-tag">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            Nút thắt cổ chai: ${route.bottleneckWarnings.slice(0, 2).join(', ')}
          </div>
        `;
      }

      // Cảnh báo bẫy ngõ hẹp cho ô tô
      let alleyTrapHtml = '';
      if (route.hasAlleyTrap) {
        alleyTrapHtml = `
          <div class="gm-alley-warning-tag">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            Đoạn ngõ hẹp (${route.alleyDistanceMeters}m) • Ô tô khó quay đầu
          </div>
        `;
      }

      html += `
        <div class="gm-route-card ${cardClass}" data-route-index="${index}" onclick="window.appState.selectRouteOnMap(${index})">
          <div class="gm-route-header-row" style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 5px;">
            <div class="gm-route-label ${labelClass}" style="color: ${route.color}; margin-bottom: 0;">
              <span>${route.label}</span>
            </div>
            <div class="gm-route-header-badges" style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
              ${route.isRecommended ? `<span class="gm-badge-selected" style="background: ${route.color}; color: #ffffff; font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.3px;">Đang chọn</span>` : ''}
              ${rpiHtml}
            </div>
          </div>
          <div class="gm-route-time ${timeClass}">
            <span style="color: ${route.color};">~${route.durationMin} phút${timeDiffText}</span>
            <span style="font-size: 13px; font-weight: normal; color: #5f6368;">(${route.distanceKm} km)</span>
          </div>
          ${speedTagHtml}
          <div class="gm-route-meta" style="font-size: 12px; color: #3c4043; margin-top: 3px;">${route.trafficDesc}</div>
          ${bottleneckHtml}
          ${alleyTrapHtml}

          <!-- Huy hiệu kiểm định kỹ thuật phương tiện -->
          <div style="font-size: 11px; color: #137333; font-weight: 600; margin-top: 4px; display: flex; align-items: center; gap: 4px;">
            <span>•</span> Tuyến xe ĐI ĐƯỢC an toàn (${vehicleSpecs ? vehicleSpecs.name : 'Phương tiện'})
          </div>
          
          <!-- Phân loại mức độ tắc đường trực quan (Traffic Congestion Mini-Bar) -->
          <div class="gm-traffic-bar-container">
            <div class="gm-traffic-bar-header">
              <span class="gm-traffic-bar-title">Đánh giá lưu thông:</span>
              <span class="gm-traffic-bar-ratio" style="color: ${route.color};">
                ${jam === 0 ? '100% Thông thoáng' : `${freeFlow}% thoáng • ${jam}% kẹt`}
              </span>
            </div>
            <div class="gm-traffic-bar">
              <div class="gm-traffic-bar-segment seg-green" style="width: ${freeFlow}%;" title="Thông thoáng: ${freeFlow}%"></div>
              ${moderate > 0 ? `<div class="gm-traffic-bar-segment seg-yellow" style="width: ${moderate}%;" title="Đông nhẹ: ${moderate}%"></div>` : ''}
              ${severe > 0 ? `<div class="gm-traffic-bar-segment seg-red" style="width: ${severe}%;" title="Kẹt cứng: ${severe}%"></div>` : ''}
            </div>
            <div class="gm-traffic-legend">
              <span><span class="gm-traffic-legend-dot dot-green"></span> Thoáng (${freeFlow}%)</span>
              <span><span class="gm-traffic-legend-dot dot-yellow"></span> Đông vừa (${moderate}%)</span>
              <span><span class="gm-traffic-legend-dot dot-red"></span> Kẹt xe (${severe}%)</span>
            </div>
          </div>

          <div class="gm-route-tag ${route.tagClass}" style="margin-top: 6px;">${route.tagText}</div>
          ${(route.airExposure && (route.airExposure.isHighExposure || route.airExposure.aqi >= 101)) ? `
            <div class="gm-route-air-banner ${route.airExposure.isHighExposure ? 'air-severe' : ''}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9.59 4.59A2 2 0 1 1 11 8H2"/><path d="M15.73 7.73A2.5 2.5 0 1 1 19.5 12H2"/></svg>
              <span>AQI tuyến ~<strong>${route.airExposure.aqi}</strong>: ${route.airExposure.advice}</span>
            </div>
          ` : ''}
          ${this.renderTripEconomicsHtml(route, routes, blockedRoutes)}
          ${warningsHtml}

          <!-- Cụm nút Dẫn đường Giọng nói (Turn-by-Turn) & Chia sẻ Link Lộ trình An toàn -->
          <div class="gm-route-card-actions">
            <button type="button" class="gm-btn-voice-nav" onclick="event.stopPropagation(); window.appState.startVoiceNavigation(${index}, this)" title="Phóng to lộ trình và đọc hướng dẫn từng bước bằng giọng nói tiếng Việt">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>
              <span>Bắt đầu dẫn đường (Giọng nói)</span>
            </button>
            <button type="button" class="gm-btn-share-route" onclick="event.stopPropagation(); window.appState.shareSafeRoute(${index})" title="Sao chép link lộ trình an toàn này để gửi cho người thân hoặc đồng nghiệp">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
              <span>Chia sẻ lộ trình</span>
            </button>
          </div>

          ${stepsHtml}
        </div>
      `;
    });

    // Phần hiển thị các trục đường đã được MoveSafe chủ động né tránh để bảo vệ xe
    if (blockedRoutes && blockedRoutes.length > 0) {
      html += `
        <div style="margin: 12px 0 6px 0; padding: 10px 12px; background: #fff8e1; border: 1px dashed #f9ab00; border-radius: 8px;">
          <div style="font-size: 12px; font-weight: 700; color: #b06000; display: flex; align-items: center; justify-content: space-between; cursor: pointer;"
               onclick="const d = this.nextElementSibling; d.style.display = d.style.display === 'none' ? 'block' : 'none';">
            <span>MoveSafe đã chủ động loại bỏ ${blockedRoutes.length} trục đường ngập sâu</span>
            <span style="font-size: 11px;">Chi tiết ▾</span>
          </div>
          <div style="display: none; margin-top: 8px; font-size: 11px; color: #5f6368; line-height: 1.4;">
            <p style="margin: 0 0 6px 0;">Hệ thống không chỉ đường qua các trục này do vượt quá ngưỡng an toàn kỹ thuật của ${vehicleSpecs ? vehicleSpecs.name : 'xe'}:</p>
            <ul style="margin: 0; padding-left: 16px;">
              ${blockedRoutes.map(b => `
                <li style="margin-bottom: 4px;">
                  <strong>Tuyến ${b.distanceKm} km:</strong> ${b.reason} — 
                  <span style="color: #d93025; font-weight: 600;">${vehicleSpecs ? vehicleSpecs.hazardRisk : 'Nguy hiểm'}</span>
                </li>
              `).join('')}
            </ul>
          </div>
        </div>
      `;
    }

    container.innerHTML = html;
  }

  // Khi người dùng click vào route card -> highlight tuyến đó trên bản đồ & đồng bộ radio button
  selectRouteOnMap(routeIndex) {
    if (!this.lastRouteResult || !this.lastRouteResult.routes) return;
    const routes = this.lastRouteResult.routes;
    const selectedRoute = routes[routeIndex];
    if (!selectedRoute) return;

    // Đồng bộ mức độ tránh né và radio button trong UI
    const prevAvoidLevel = this.currentAvoidLevel;
    const targetAvoidLevel = (Array.isArray(selectedRoute.mergedLevels) && selectedRoute.mergedLevels.includes(this.currentAvoidLevel))
      ? this.currentAvoidLevel
      : selectedRoute.avoidLevel;
    if (targetAvoidLevel !== prevAvoidLevel) {
      this.userSelectedAvoidLevel = true;
      this.setAvoidanceLevelUI(targetAvoidLevel, {
        text: 'Tùy chỉnh thủ công',
        mode: 'mode-manual'
      });
    } else {
      this.setAvoidanceLevelUI(targetAvoidLevel);
    }

    // Cập nhật isRecommended trên tất cả các route
    routes.forEach((r, i) => {
      r.isRecommended = (i === routeIndex);
    });

    // Render lại danh sách cards để đổi trạng thái active
    const resultsContainer = document.getElementById('gm-route-results');
    if (resultsContainer) {
      this.renderRouteCards(resultsContainer, this.lastRouteResult);
    }

    // Vẽ lại tuyến trên map
    this.displayMultiRoutes(this.lastRouteResult);

    // Cập nhật summary
    const summaryContainer = document.getElementById('gm-route-summary');
    if (summaryContainer) {
      this.renderRouteSummary(summaryContainer, this.lastRouteResult);
    }
  }

  // =========================================================================
  // 13. 4 TÍNH NĂNG MỚI: QUICK COMMUTE, SHARE ROUTE, VOICE NAV, SOS RESCUE
  // =========================================================================

  initQuickCommutePresets() {
    this.updateCommutePlacesLabel();

    document.getElementById('btn-commute-go-work')?.addEventListener('click', () => {
      this.triggerQuickCommute('work');
    });

    document.getElementById('btn-commute-go-home')?.addEventListener('click', () => {
      this.triggerQuickCommute('home');
    });

    document.getElementById('btn-save-commute-places')?.addEventListener('click', () => {
      this.saveCurrentCommutePlaces();
    });

    document.getElementById('btn-directions-sos')?.addEventListener('click', () => {
      this.openSosRescueModal();
    });

    document.getElementById('chip-sos-rescue')?.addEventListener('click', () => {
      this.openSosRescueModal();
    });

    document.getElementById('btn-close-sos-rescue')?.addEventListener('click', () => {
      document.getElementById('modal-sos-rescue')?.classList.remove('open');
    });

    document.getElementById('btn-sos-copy-gps')?.addEventListener('click', () => {
      this.copySosGpsLocation();
    });
  }

  getCommutePresets() {
    const city = this.currentCity || 'hanoi';
    const defaults = {
      hanoi: {
        home: { name: 'Nhà (KĐT Cầu Giấy, Hà Nội)', lat: 21.0285, lng: 105.7820 },
        work: { name: 'Cơ quan (Hồ Hoàn Kiếm, Hà Nội)', lat: 21.0285, lng: 105.8542 }
      },
      hcm: {
        home: { name: 'Nhà (Thảo Điền, TP. Thủ Đức)', lat: 10.8030, lng: 106.7365 },
        work: { name: 'Cơ quan (Chợ Bến Thành, Quận 1)', lat: 10.7725, lng: 106.6980 }
      },
      danang: {
        home: { name: 'Nhà (Hải Châu, Đà Nẵng)', lat: 16.0471, lng: 108.2198 },
        work: { name: 'Cơ quan (Cầu Rồng, Sơn Trà)', lat: 16.0611, lng: 108.2274 }
      }
    };

    try {
      const saved = JSON.parse(localStorage.getItem('movesafe_commute_presets_v1') || '{}');
      if (saved[city] && saved[city].home && saved[city].work) {
        return saved[city];
      }
    } catch (e) {
      // ignore storage errors
    }
    return defaults[city] || defaults.hanoi;
  }

  updateCommutePlacesLabel() {
    const labelEl = document.getElementById('gm-qc-places-label');
    if (!labelEl) return;
    const presets = this.getCommutePresets();
    const shortHome = presets.home.name.length > 26 ? presets.home.name.slice(0, 26) + '...' : presets.home.name;
    const shortWork = presets.work.name.length > 26 ? presets.work.name.slice(0, 26) + '...' : presets.work.name;
    labelEl.innerHTML = `<strong>Nhà:</strong> ${shortHome} &nbsp;↔&nbsp; <strong>Cơ quan:</strong> ${shortWork}`;
  }

  saveCurrentCommutePlaces() {
    const originInput = document.getElementById('gm-route-origin');
    const destInput = document.getElementById('gm-route-dest');
    if (!originInput || !destInput) return;

    const oName = originInput.value.trim();
    const dName = destInput.value.trim();
    const oLoc = this.routeLocations?.origin;
    const dLoc = this.routeLocations?.destination;
    const oLat = oLoc ? Number(oLoc.lat) : parseFloat(originInput.dataset.lat);
    const oLng = oLoc ? Number(oLoc.lng) : parseFloat(originInput.dataset.lng);
    const dLat = dLoc ? Number(dLoc.lat) : parseFloat(destInput.dataset.lat);
    const dLng = dLoc ? Number(dLoc.lng) : parseFloat(destInput.dataset.lng);

    if (!oName || !dName || isNaN(oLat) || isNaN(oLng) || isNaN(dLat) || isNaN(dLng)) {
      this.showToast('Hãy chọn Điểm đi (Nhà) và Điểm đến (Cơ quan) hợp lệ trước khi lưu!', 'warning', 3000);
      return;
    }

    const city = this.currentCity || 'hanoi';
    try {
      const saved = JSON.parse(localStorage.getItem('movesafe_commute_presets_v1') || '{}');
      saved[city] = {
        home: { name: oName, lat: oLat, lng: oLng },
        work: { name: dName, lat: dLat, lng: dLng }
      };
      localStorage.setItem('movesafe_commute_presets_v1', JSON.stringify(saved));
      localStorage.setItem('movesafe_commute_presets', JSON.stringify({ home: { title: oName, lat: oLat, lng: oLng }, work: { title: dName, lat: dLat, lng: dLng } }));
      if (window.aiChat && window.aiChat.sessionMemory) {
        window.aiChat.sessionMemory.homePlace = oName;
        window.aiChat.sessionMemory.workPlace = dName;
        window.aiChat.updateMemoryBarUI?.();
      }
      this.updateCommutePlacesLabel();
      this.showToast(`Đã lưu lộ trình cố định: Nhà (${oName}) ↔ Cơ quan (${dName})`, 'success', 3500);
    } catch (e) {
      this.showToast('Không thể lưu vào trình duyệt', 'error', 2000);
    }
  }

  triggerQuickCommute(direction = 'work') {
    const presets = this.getCommutePresets();
    const originInput = document.getElementById('gm-route-origin');
    const destInput = document.getElementById('gm-route-dest');
    if (!originInput || !destInput) return;

    const btnWork = document.getElementById('btn-commute-go-work');
    const btnHome = document.getElementById('btn-commute-go-home');
    btnWork?.classList.toggle('active', direction === 'work');
    btnHome?.classList.toggle('active', direction === 'home');

    const fromPlace = direction === 'work' ? presets.home : presets.work;
    const toPlace = direction === 'work' ? presets.work : presets.home;

    originInput.value = fromPlace.name;
    originInput.dataset.lat = fromPlace.lat;
    originInput.dataset.lng = fromPlace.lng;
    this.routeLocations.origin = { title: fromPlace.name, fullAddress: fromPlace.name, lat: fromPlace.lat, lng: fromPlace.lng };

    destInput.value = toPlace.name;
    destInput.dataset.lat = toPlace.lat;
    destInput.dataset.lng = toPlace.lng;
    this.routeLocations.destination = { title: toPlace.name, fullAddress: toPlace.name, lat: toPlace.lat, lng: toPlace.lng };

    const label = direction === 'work' ? 'Đi làm / Đi học (Nhà → Cơ quan)' : 'Về nhà ngay (Cơ quan → Nhà)';
    this.showToast(`Đang phân tích lộ trình an toàn 1-chạm: ${label}...`, 'info', 2800);
    this.calculateSmartRoute();
  }

  // --- CHIA SẺ LỘ TRÌNH AN TOÀN QUA LINK ---
  shareSafeRoute(routeIndex = 0) {
    const originInput = document.getElementById('gm-route-origin');
    const destInput = document.getElementById('gm-route-dest');
    if (!originInput || !destInput) return;

    const oLoc = this.routeLocations?.origin;
    const dLoc = this.routeLocations?.destination;

    const params = new URLSearchParams();
    params.set('city', this.currentCity || 'hanoi');
    params.set('fromName', originInput.value || 'Điểm đi');
    params.set('fromLat', String(oLoc?.lat || originInput.dataset.lat || ''));
    params.set('fromLng', String(oLoc?.lng || originInput.dataset.lng || ''));
    params.set('toName', destInput.value || 'Điểm đến');
    params.set('toLat', String(dLoc?.lat || destInput.dataset.lat || ''));
    params.set('toLng', String(dLoc?.lng || destInput.dataset.lng || ''));
    params.set('veh', this.currentVehicle || 'motorbike');
    params.set('avoid', String(this.currentAvoidLevel || 1));
    params.set('offset', String(this.currentPredictionOffset || 0));
    params.set('sim', this.isSimulationMode ? '1' : '0');
    if (this.isAqiSimulationMode) params.set('aqiSim', '1');
    params.set('rIdx', String(routeIndex || 0));

    const shareUrl = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({}, '', shareUrl);

    const route = this.lastRouteResult?.routes?.[routeIndex];
    const safetyScore = route ? (route.rpi ?? route.safetyScore ?? 95) : 95;
    const aqShare = this._getEffectiveDisplayedAqi(this.latestCityAirQuality);
    const aqNote = (aqShare && aqShare.aqi >= 101) ? ` | AQI ${Math.round(aqShare.aqi)} (${aqShare.category?.label || ''})` : '';
    const shareSummary = `[MoveSafe VN] Lộ trình an toàn (${safetyScore}/100${aqNote}): ${originInput.value} → ${destInput.value}. Xem bản đồ né ngập & kẹt xe: ${shareUrl}`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareUrl).then(() => {
        this.showToast('Đã sao chép Link lộ trình an toàn (kèm kịch bản ngập & dự báo) vào bộ nhớ tạm!', 'success', 4000);
      }).catch(() => {
        prompt('Sao chép link lộ trình an toàn bên dưới:', shareSummary);
      });
    } else {
      prompt('Sao chép link lộ trình an toàn bên dưới:', shareSummary);
    }
  }

  checkSharedRouteFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromLat = parseFloat(params.get('fromLat'));
      const fromLng = parseFloat(params.get('fromLng'));
      const toLat = parseFloat(params.get('toLat'));
      const toLng = parseFloat(params.get('toLng'));

      if (isNaN(fromLat) || isNaN(fromLng) || isNaN(toLat) || isNaN(toLng)) return;

      const city = params.get('city');
      if (city && ['hanoi', 'hcm', 'danang'].includes(city) && city !== this.currentCity) {
        this.currentCity = city;
        const citySelect = document.getElementById('city-select-gm');
        if (citySelect) citySelect.value = city;
        window.mapEngine.flyToCity(this.citiesConfig[city] || city);
      }

      if (params.get('sim') === '1') {
        this.setSimulationMode(true, false);
      }
      if (params.get('aqiSim') === '1') {
        this.setAqiSimulationMode(true, false);
      }

      const veh = params.get('veh');
      if (veh) {
        this.currentVehicle = veh;
        document.querySelectorAll('.gm-mode-tab, .gm-veh-btn').forEach(b => {
          const modeVal = b.getAttribute('data-mode') || b.dataset.vehicle;
          b.classList.toggle('active', modeVal === veh);
        });
      }

      const avoid = parseInt(params.get('avoid'), 10);
      if (!isNaN(avoid) && [1, 2, 3].includes(avoid)) {
        this.userSelectedAvoidLevel = true;
        this.setAvoidanceLevelUI(avoid, {
          text: 'Theo liên kết chia sẻ',
          mode: 'mode-manual'
        });
      }

      const offset = parseInt(params.get('offset'), 10);
      const fromName = params.get('fromName') || 'Điểm xuất phát đã chia sẻ';
      const toName = params.get('toName') || 'Điểm đến đã chia sẻ';
      const originInput = document.getElementById('gm-route-origin');
      const destInput = document.getElementById('gm-route-dest');
      if (originInput && destInput) {
        originInput.value = fromName;
        originInput.dataset.lat = String(fromLat);
        originInput.dataset.lng = String(fromLng);
        this.routeLocations.origin = { title: fromName, fullAddress: fromName, lat: fromLat, lng: fromLng };

        destInput.value = toName;
        destInput.dataset.lat = String(toLat);
        destInput.dataset.lng = String(toLng);
        this.routeLocations.destination = { title: toName, fullAddress: toName, lat: toLat, lng: toLng };

        setTimeout(async () => {
          this.toggleDirectionsPanel(true);
          if (!isNaN(offset) && offset > 0) {
            const slider = document.getElementById('traffic-prediction-slider');
            const labelEl = document.getElementById('prediction-time-label');
            const labels = ['Hiện tại', '+1 Giờ tới', '+2 Giờ tới', '+3 Giờ tới'];
            if (slider) slider.value = offset;
            if (labelEl) labelEl.textContent = labels[offset] || 'Hiện tại';
            await this.applyPredictionOffset(offset);
          }
          this.showToast('Đã tải lộ trình an toàn được chia sẻ qua liên kết!', 'info', 3500);
          this.calculateSmartRoute();
        }, 500);
      }
    } catch (e) {
      console.warn('Không thể đọc lộ trình từ URL:', e);
    }
  }

  // --- CHẾ ĐỘ DẪN ĐƯỜNG TỪNG BƯỚC BẰNG GIỌNG NÓI (VOICE NAVIGATION) ---
  startVoiceNavigation(routeIndex = 0, btnEl = null) {
    if (!this.lastRouteResult || !this.lastRouteResult.routes) return;
    const route = this.lastRouteResult.routes[routeIndex];
    if (!route) return;

    this.selectRouteOnMap(routeIndex);

    // Mở danh sách các bước đi của thẻ này
    const cardEl = document.querySelector(`.gm-route-card[data-route-index="${routeIndex}"]`);
    if (cardEl) {
      const stepsEl = cardEl.querySelector('.gm-route-steps-list, .gm-route-steps');
      if (stepsEl) stepsEl.style.display = 'block';
    }

    const poly = route.polyline || route.geometry || [];
    // Phóng bản đồ tới điểm xuất phát
    if (poly.length > 0 && window.mapEngine && window.mapEngine.map) {
      window.mapEngine.map.flyTo(poly[0], 15, { duration: 1.0 });
    }

    const originName = document.getElementById('gm-route-origin')?.value || 'Điểm xuất phát';
    const destName = document.getElementById('gm-route-dest')?.value || 'Điểm đến';
    const firstSteps = (route.steps || []).slice(0, 3).map(s => {
      const transObj = this.translateStepInstruction ? this.translateStepInstruction(s) : null;
      const stepTitle = (transObj && typeof transObj === 'object') ? transObj.text : (transObj || s.instruction || 'Đi thẳng');
      const distStr = s.distance >= 1000 ? `${(s.distance / 1000).toFixed(1)} ki lô mét` : `${Math.round(s.distance || 0)} mét`;
      return `${stepTitle}${s.distance > 0 ? ` trong ${distStr}` : ''}`;
    }).join('. Tiếp theo, ');

    const floodCount = (route.floodsOnRoute ? route.floodsOnRoute.length : route.floodRiskCount) || 0;
    const floodNotice = floodCount > 0
      ? `Chú ý có ${floodCount} điểm nước nông trên tuyến.`
      : `Tuyến đường hoàn toàn khô ráo, không qua điểm ngập.`;

    const estMin = route.durationMin ?? route.estimatedMinutes ?? 15;
    const safeScore = route.rpi ?? route.safetyScore ?? 95;
    const aqVoice = this._getEffectiveDisplayedAqi(this.latestCityAirQuality);
    const isAirBad = Boolean(route.airExposure?.isHighExposure || aqVoice?.category?.isPolluted);
    const isTwoWheelerVoice = ['motorbike', 'scooter', 'ebike'].includes(this.currentVehicle);
    const airVoiceNote = isAirBad
      ? (isTwoWheelerVoice
        ? ` Lưu ý chất lượng không khí đang ở mức xấu, AQI khoảng ${route.airExposure?.aqi || aqVoice?.aqi || 160}, bạn nhớ đeo khẩu trang lọc bụi mịn.`
        : ` Lưu ý không khí bên ngoài đang ô nhiễm bụi mịn, bạn nên bật chế độ lấy gió trong xe.`)
      : '';
    const voiceScript = `Bắt đầu dẫn đường lộ trình ${route.label} từ ${originName} đến ${destName}. Tổng quãng đường ${route.distanceKm} ki lô mét, thời gian dự kiến ${estMin} phút, chỉ số an toàn ${safeScore} trên 100. ${floodNotice}${airVoiceNote} Hướng dẫn chặng đầu: ${firstSteps}. Bạn có thể bấm vào từng chặng bên dưới để nghe đọc chi tiết.`;

    this.showToast(`Đang phát giọng nói dẫn đường: ${route.label} (${route.distanceKm} km)`, 'info', 4000);

    if (window.aiChat && typeof window.aiChat.toggleSpeakText === 'function') {
      const targetBtn = btnEl || cardEl?.querySelector('.gm-btn-voice-nav');
      window.aiChat.toggleSpeakText(targetBtn, voiceScript);
    }
  }

  previewRouteStep(routeIndex, stepIndex) {
    const route = this.lastRouteResult?.routes?.[routeIndex];
    if (!route || !route.steps || !route.steps[stepIndex]) return;
    const step = route.steps[stepIndex];

    // Highlight step item
    document.querySelectorAll('.gm-step-item.active-voice-step').forEach(el => el.classList.remove('active-voice-step'));
    const cardEl = document.querySelector(`.gm-route-card[data-route-index="${routeIndex}"]`);
    const stepEls = cardEl?.querySelectorAll('.gm-step-item');
    if (stepEls && stepEls[stepIndex]) {
      stepEls[stepIndex].classList.add('active-voice-step');
    }

    // Ước lượng vị trí bước đi dọc theo polyline của route để flyTo
    const poly = route.polyline || route.geometry || [];
    let stepCoord = null;
    if (poly.length > 1 && window.mapEngine && window.mapEngine.map) {
      const ratio = stepIndex / Math.max(1, route.steps.length - 1);
      const geoIdx = Math.min(poly.length - 1, Math.floor(ratio * poly.length));
      stepCoord = poly[geoIdx];
      if (stepCoord) {
        window.mapEngine.map.flyTo(stepCoord, 16, { duration: 0.8 });
      }
    }

    // Kiểm tra an toàn: quét điểm ngập hoặc ùn tắc trong bán kính 250m quanh chặng này
    let warningVoice = '';
    if (stepCoord) {
      const sLat = stepCoord[0];
      const sLng = stepCoord[1];
      const floods = this.getCurrentFloods ? this.getCurrentFloods() : (this.liveData.floodPoints || []).filter(f => f.city === this.currentCity);
      const traffics = this.getCurrentTraffics ? this.getCurrentTraffics() : (this.liveData.trafficIncidents || []).filter(t => t.city === this.currentCity);

      const nearbyFlood = floods.find(f => (f.depth_cm || 0) > 0 && this._calcDistanceKm(sLat, sLng, f.lat, f.lng) <= 0.25);
      const nearbyJam = traffics.find(t => (t.isJam || t.type === 'accident' || t.type === 'road_closure') && this._calcDistanceKm(sLat, sLng, t.lat, t.lng) <= 0.25);

      if (nearbyFlood) {
        warningVoice = ` Cảnh báo: Cách khoảng 200 mét phía trước có điểm ngập sâu ${nearbyFlood.depth_cm || 20} xăng ti mét tại ${nearbyFlood.name}. Bạn hãy đi chậm hoặc rẽ theo chỉ dẫn an toàn.`;
      } else if (nearbyJam) {
        warningVoice = ` Chú ý: Phía trước có điểm ùn tắc giao thông, hãy chú ý quan sát và giữ khoảng cách an toàn.`;
      }
    }

    const transObj = this.translateStepInstruction ? this.translateStepInstruction(step) : null;
    const stepTitle = (transObj && transObj.text) ? transObj.text : (typeof transObj === 'string' ? transObj : (step.instruction || 'Đi thẳng'));
    const distStr = step.distance >= 1000 ? `${(step.distance / 1000).toFixed(1)} ki lô mét` : `${Math.round(step.distance || 0)} mét`;
    const textToSpeak = `Chặng ${stepIndex + 1}: ${stepTitle}${step.distance > 0 ? `, đi tiếp ${distStr}` : ''}.${warningVoice}`;
    this.showToast(textToSpeak, warningVoice ? 'warning' : 'info', 3500);
    if (window.aiChat && typeof window.aiChat.toggleSpeakText === 'function') {
      window.aiChat.toggleSpeakText(null, textToSpeak);
    }
  }

  // --- CỨU HỘ THỦY KÍCH & ĐIỂM TRÚ MƯA CAO RÁO (SOS & SAFE SHELTER) ---
  getSafeSheltersByCity(city) {
    const db = {
      hanoi: [
        { name: 'Ga Metro Cát Linh (Nhà ga trên cao Tầng 2-3)', address: '167 Hào Nam, Đống Đa, Hà Nội', lat: 21.0282, lng: 105.8268, elevation: '+14.5m (Tuyệt đối không ngập)', capacity: 'Gửi xe máy & Trú mưa 24/7', phone: '02438565656', type: 'metro' },
        { name: 'Ga Metro Cầu Giấy - ĐH Giao Thông Vận Tải', address: 'Nút giao Cầu Giấy - Kim Mã, Ba Đình', lat: 21.0292, lng: 105.8025, elevation: '+12.0m (Sảnh cao ráo)', capacity: 'Bãi gửi xe cao + Sảnh chờ có mái che', phone: '02437663311', type: 'metro' },
        { name: 'TTTM Lotte Center Hà Nội (Bãi đỗ xe nổi & Sảnh cao)', address: '54 Liễu Giai, Ba Đình, Hà Nội', lat: 21.0321, lng: 105.8127, elevation: '+9.5m (Hệ thống bơm chống ngập kép)', capacity: 'Ô tô, Xe máy, Trạm sạc EV', phone: '02433332500', type: 'mall' },
        { name: 'TTTM Aeon Mall Long Biên (Bãi đỗ xe nổi Tầng 2-3)', address: '27 Cổ Linh, Long Biên, Hà Nội', lat: 21.0268, lng: 105.8992, elevation: '+11.0m (Đường dốc lên tầng nổi)', capacity: 'Sức chứa >1.500 ô tô & xe máy', phone: '02432693000', type: 'mall' },
        { name: 'Vincom Center Trần Duy Hưng (Khu vực đỗ xe có đập chắn ngập)', address: '119 Trần Duy Hưng, Cầu Giấy, Hà Nội', lat: 21.0063, lng: 105.7955, elevation: '+8.2m (Có vách ngăn chống tràn)', capacity: 'Ô tô, Xe máy, Sạc VinFast', phone: '02439749999', type: 'mall' }
      ],
      hcm: [
        { name: 'Ga Metro Tân Cảng - Tuyến Metro Số 1 (Trên cao)', address: 'Chân cầu Sài Gòn, Bình Thạnh, TP.HCM', lat: 10.7985, lng: 106.7225, elevation: '+15.0m (Bãi giữ xe trên cao)', capacity: 'Giữ xe máy chống ngập + Trú mưa', phone: '02838221111', type: 'metro' },
        { name: 'Ga Metro Thảo Điền (Bãi xe kết nối cầu bộ hành)', address: 'Xa lộ Hà Nội, Thảo Điền, TP. Thủ Đức', lat: 10.8035, lng: 106.7355, elevation: '+13.5m (Cao hơn đỉnh triều cường)', capacity: 'Cứu hộ trú mưa cho người đi đường', phone: '02838221112', type: 'metro' },
        { name: 'TTTM Giga Mall Thủ Đức (Bãi xe nổi & Sảnh cao)', address: '240 Phạm Văn Đồng, Hiệp Bình Chánh, Thủ Đức', lat: 10.8278, lng: 106.7215, elevation: '+10.5m (Cốt nền cao ráo)', capacity: 'Ô tô, Xe máy, Trạm sạc EV', phone: '02871003838', type: 'mall' },
        { name: 'TTTM Crescent Mall Quận 7 (Nhà xe nổi nhiều tầng)', address: '101 Tôn Dật Tiên, Tân Phú, Quận 7', lat: 10.7289, lng: 106.7186, elevation: '+12.0m (Nhà để xe nổi an toàn)', capacity: 'Tránh triều cường Huỳnh Tấn Phát / Nguyễn Thị Thập', phone: '02854133333', type: 'mall' },
        { name: 'Diamond Plaza Quận 1 (Khu vực trung tâm cốt nền cao)', address: '34 Lê Duẩn, Bến Nghé, Quận 1', lat: 10.7812, lng: 106.6989, elevation: '+9.8m (Khu vực lịch sử không ngập)', capacity: 'Ô tô, Xe máy, Trú mưa an toàn', phone: '02838225500', type: 'mall' }
      ],
      danang: [
        { name: 'TTTM Vincom Plaza Ngô Quyền (Bãi đỗ xe cao ráo)', address: '910A Ngô Quyền, Sơn Trà, Đà Nẵng', lat: 16.0715, lng: 108.2305, elevation: '+9.5m (An toàn mưa lớn)', capacity: 'Ô tô, Xe máy, Trạm sạc EV', phone: '02363996688', type: 'mall' },
        { name: 'Sân vận động Hòa Xuân / Khu vực Đảo Xanh (Cốt nền cao)', address: 'Hòa Xuân, Cẩm Lệ, Đà Nẵng', lat: 16.0125, lng: 108.2155, elevation: '+10.0m (Bãi đỗ xe rộng chống ngập)', capacity: 'Điểm tập kết cứu hộ ô tô khi mưa bão', phone: '02363822333', type: 'shelter' },
        { name: 'Nhà ga T2 Sân bay Quốc tế Đà Nẵng (Nhà để xe nổi)', address: 'Duy Tân, Hải Châu, Đà Nẵng', lat: 16.0538, lng: 108.2045, elevation: '+12.5m (Nhà xe nổi 2 tầng)', capacity: 'Sức chứa lớn cho Ô tô & Xe máy', phone: '02363539555', type: 'metro' },
        { name: 'Lotte Mart Đà Nẵng (Bãi đỗ xe ngoài trời cốt cao)', address: '06 Nại Nam, Hòa Cường Bắc, Hải Châu', lat: 16.0389, lng: 108.2289, elevation: '+9.0m (Thoát nước trực tiếp sông Hàn)', capacity: 'Ô tô, Xe máy, Trú mưa 24/7', phone: '02363611999', type: 'mall' }
      ]
    };
    return db[city] || db.hanoi;
  }

  getRescueHotlinesByCity(city) {
    const common = [
      { name: 'Tổng đài Cứu hộ Giao thông & Cứu nạn Khẩn cấp Toàn quốc', desc: 'Cảnh sát PCCC & Cứu nạn cứu hộ (Mắc kẹt trong vùng ngập sâu, cây đổ)', phone: '114', badge: 'Khẩn cấp 24/7' },
      { name: 'Cứu hộ Kỹ thuật & Kéo xe Thủy kích VinFast / Xe điện 24/7', desc: 'Hỗ trợ cẩu kéo xe điện & ô tô chết máy do ngập nước về xưởng an toàn', phone: '1900232389', badge: 'Hỗ trợ EV & Ô tô' }
    ];
    const byCity = {
      hanoi: [
        { name: 'Đội Cứu hộ Giao thông 116 Hà Nội (Cẩu kéo Ô tô ngập nước)', desc: 'Trực chiến tại Cầu Giấy, Nguyễn Xiển, Giải Phóng, Long Biên', phone: '0909116116', badge: 'Có mặt sau 15p' },
        { name: 'Đội Cứu hộ Xe máy Chết máy & Thủy kích lưu động Hà Nội', desc: 'Sửa bugi, hút nước pô, thay dầu tại chỗ hoặc chở xe qua vùng ngập', phone: '0988116116', badge: 'Cứu hộ Xe máy' },
        { name: 'Đường dây nóng Công ty Thoát nước Hà Nội (Báo mất nắp cống / Ngập sâu)', desc: 'Ứng trực mở đập tràn và cắm biển cảnh báo hố ga nguy hiểm', phone: '02439746225', badge: 'Trực ban Mưa bão' }
      ],
      hcm: [
        { name: 'Cứu hộ Giao thông Sài Gòn 116 (Kéo xe ngập triều cường)', desc: 'Chuyên ứng cứu Nguyễn Hữu Cảnh, Huỳnh Tấn Phát, Thảo Điền, Quốc lộ 13', phone: '0934116116', badge: 'Trực chiến 24/7' },
        { name: 'Đội Hiệp sĩ & Cứu hộ Xe máy lưu động TP.HCM', desc: 'Hỗ trợ kích bình, xử lý xe tay ga vào nước nồi & chết máy ban đêm', phone: '0906116116', badge: 'Cứu hộ Xe máy' },
        { name: 'Trung tâm Chống ngập & Hạ tầng Kỹ thuật TP.HCM', desc: 'Tiếp nhận điểm ngập mới, hố sụt và sự cố cây xanh ngã đổ', phone: '02839102126', badge: 'Trực ban Đô thị' }
      ],
      danang: [
        { name: 'Cứu hộ Ô tô & Thủy kích Đà Nẵng 24/7 (116 Miền Trung)', desc: 'Xe sàn trượt chuyên dụng cứu hộ ngập lụt Hải Châu, Thanh Khê, Liên Chiểu', phone: '0905116116', badge: 'Có mặt sau 15p' },
        { name: 'Đội Cứu hộ Xe máy Lưu động Đà Nẵng (SOS Mưa bão)', desc: 'Hỗ trợ sửa xe chết máy do ngập nước tại chỗ', phone: '0935116116', badge: 'Cứu hộ Xe máy' },
        { name: 'Tổng đài Dịch vụ Công & Phòng chống Thiên tai Đà Nẵng (1022)', desc: 'Cập nhật rào chắn ngập lụt, hầm chui Điện Biên Phủ, Nguyễn Tri Phương', phone: '02361022', badge: 'Tổng đài 1022' }
      ]
    };
    return [...(byCity[city] || byCity.hanoi), ...common];
  }

  getCityName(cityKey = this.currentCity) {
    const map = {
      hanoi: 'Hà Nội',
      hcm: 'TP. Hồ Chí Minh',
      danang: 'Đà Nẵng'
    };
    return map[cityKey] || this.citiesConfig?.[cityKey]?.name || 'Hà Nội';
  }

  openSosRescueModal(targetLat = null, targetLng = null, targetName = null) {
    const modal = document.getElementById('modal-sos-rescue');
    if (!modal) return;

    // Lưu tọa độ tham chiếu để tính khoảng cách đến điểm trú mưa gần nhất
    if (targetLat && targetLng) {
      this._sosRefLocation = { lat: Number(targetLat), lng: Number(targetLng), name: targetName || 'Điểm ngập đang chọn' };
    } else if (this.userLocation && this.userLocation.lat) {
      this._sosRefLocation = { lat: this.userLocation.lat, lng: this.userLocation.lng, name: 'Vị trí GPS của bạn' };
    } else if (this.routeLocations?.origin?.lat) {
      this._sosRefLocation = { lat: Number(this.routeLocations.origin.lat), lng: Number(this.routeLocations.origin.lng), name: this.routeLocations.origin.title || 'Điểm xuất phát' };
    } else {
      const originInput = document.getElementById('gm-route-origin');
      const oLat = parseFloat(originInput?.dataset?.lat);
      const oLng = parseFloat(originInput?.dataset?.lng);
      if (!isNaN(oLat) && !isNaN(oLng)) {
        this._sosRefLocation = { lat: oLat, lng: oLng, name: originInput.value || 'Điểm xuất phát' };
      } else {
        const center = window.mapEngine?.map?.getCenter();
        this._sosRefLocation = {
          lat: center ? center.lat : 21.0285,
          lng: center ? center.lng : 105.8542,
          name: `Trung tâm ${this.getCityName(this.currentCity)}`
        };
      }
    }

    const subtitleEl = document.getElementById('sos-location-subtitle') || document.getElementById('sos-modal-subtitle');
    if (subtitleEl) {
      subtitleEl.textContent = `Đang sắp xếp theo khoảng cách gần nhất từ: ${this._sosRefLocation.name}`;
    }

    modal.classList.add('open');
    this.switchSosTab('shelters');
  }

  switchSosTab(tabName = 'shelters') {
    this._currentSosTab = tabName;
    document.querySelectorAll('.sos-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.sosTab === tabName);
    });
    this.renderSosContent(tabName);
  }

  _calcDistanceKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  renderSosContent(tabName = 'shelters') {
    const bodyEl = document.getElementById('sos-modal-content') || document.getElementById('sos-modal-body');
    if (!bodyEl) return;

    const ref = this._sosRefLocation || { lat: 21.0285, lng: 105.8542, name: 'Vị trí hiện tại' };

    if (tabName === 'shelters') {
      const allEV = (window.mapEngine && window.mapEngine._evStationsData) || window.MOVE_SAFE_EV_STATIONS || [];
      const shelters = this.getSafeSheltersByCity(this.currentCity).map((s, idx) => {
        const distKm = this._calcDistanceKm(ref.lat, ref.lng, s.lat, s.lng);
        const hasEV = (s.capacity && s.capacity.toLowerCase().includes('sạc')) ||
          allEV.some(ev => this._calcDistanceKm(s.lat, s.lng, ev.lat, ev.lng) <= 0.6);
        return { ...s, originalIdx: idx, distKm, hasEV };
      }).sort((a, b) => a.distKm - b.distKm);

      this._sortedSheltersCache = shelters;

      bodyEl.innerHTML = `
        <div class="sos-shelters-grid">
          ${shelters.map((s, idx) => `
            <div class="sos-shelter-card">
              <div class="sos-shelter-info">
                <h4>
                  ${idx === 0 ? '<span class="sos-shelter-badge" style="background:#dcfce7;color:#15803d;">GẦN NHẤT</span>' : ''}
                  ${s.name}
                  <span class="sos-shelter-badge">Cách ${s.distKm.toFixed(1)} km</span>
                  ${s.hasEV ? '<span class="sos-shelter-badge" style="background:#f0fdf4;color:#059669;border:1px solid #a7f3d0;">Có Trạm sạc EV</span>' : ''}
                </h4>
                <div class="sos-shelter-meta">
                  <span>Cốt nền: <strong>${s.elevation}</strong></span>
                  <span>•</span>
                  <span>${s.capacity}</span>
                  <span>•</span>
                  <span>Đ/c: ${s.address}</span>
                </div>
              </div>
              <div class="sos-shelter-actions">
                <button class="sos-btn-action" onclick="window.appState.viewShelterOnMap(${idx})">Xem bản đồ</button>
                <button class="sos-btn-action primary" onclick="window.appState.routeToShelter(${idx})">Chỉ đường trú ngay</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (tabName === 'hotlines') {
      const hotlines = this.getRescueHotlinesByCity(this.currentCity);
      bodyEl.innerHTML = `
        <div class="sos-hotline-grid">
          ${hotlines.map(h => `
            <div class="sos-hotline-card">
              <div class="sos-hotline-info">
                <h4>${h.name} <span class="sos-shelter-badge">${h.badge}</span></h4>
                <p>${h.desc}</p>
              </div>
              <a href="tel:${h.phone}" class="sos-call-btn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                Gọi ${h.phone}
              </a>
            </div>
          `).join('')}
        </div>
      `;
    } else {
      bodyEl.innerHTML = `
        <div class="sos-guide-grid">
          <div class="sos-guide-card">
            <h4>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              1. Ô tô & Xe máy Chết máy Giữa Vùng Ngập (Quy tắc Vàng)
            </h4>
            <ul>
              <li><strong>TUYỆT ĐỐI KHÔNG ĐỀ NỔ LẠI (KHÔNG KHỞI ĐỘNG LẠI):</strong> Nước đã tràn vào cổ hút gió hoặc ống xả, việc cố đề nổ sẽ làm cong tay biên, vỡ lốc máy (Thủy kích) khiến chi phí sửa chữa tăng gấp 10–30 lần.</li>
              <li><strong>Rút chìa khóa / Tắt nguồn điện ngay:</strong> Đẩy xe lên vỉa hè cao ráo hoặc bấm sang tab <em>"Điểm Gửi Xe & Trú Mưa Cao Ráo"</em> để tìm bãi đỗ trên cao gần nhất.</li>
              <li><strong>Với Xe tay ga:</strong> Nước rất dễ vào lốc nồi và hộp số (dầu láp chuyển màu cà phê sữa). Cần thay dầu máy & dầu láp ngay sau khi thoát ngập.</li>
            </ul>
          </div>
          <div class="sos-guide-card">
            <h4>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2.2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
              2. Xe Điện (EV / Xe máy điện) Đi Qua Vùng Ngập
            </h4>
            <ul>
              <li><strong>Chuẩn kháng nước IP67 chỉ chịu được ngâm tĩnh tạm thời:</strong> Khi di chuyển nhanh, áp lực sóng nước và sóng từ xe tải ngược chiều có thể phá vỡ gioăng bảo vệ pin & mô-tơ.</li>
              <li><strong>Nếu bắt buộc phải đi qua vùng nước xấp xỉ 20–25cm:</strong> Tắt điều hòa (với ô tô), giữ đều chân ga ở tốc độ thấp (dưới 10–15 km/h), không giảm ga đột ngột.</li>
              <li><strong>Không cắm sạc ngay sau khi lội nước:</strong> Hãy để cổng sạc và gầm pin khô ráo hoàn toàn hoặc kiểm tra cách điện trước khi kết nối trụ sạc nhanh DC.</li>
            </ul>
          </div>
        </div>
      `;
    }
  }

  viewShelterOnMap(sortedIdx) {
    const shelter = this._sortedSheltersCache?.[sortedIdx];
    if (!shelter) return;
    document.getElementById('modal-sos-rescue')?.classList.remove('open');
    if (window.mapEngine && typeof window.mapEngine.focusShelterOnMap === 'function') {
      window.mapEngine.focusShelterOnMap(shelter);
    }
  }

  routeToShelter(sortedIdx) {
    const shelter = this._sortedSheltersCache?.[sortedIdx];
    if (!shelter) return;

    document.getElementById('modal-sos-rescue')?.classList.remove('open');
    this.toggleDirectionsPanel(true);

    const originInput = document.getElementById('gm-route-origin');
    const destInput = document.getElementById('gm-route-dest');
    if (originInput && destInput) {
      if (this._sosRefLocation) {
        originInput.value = this._sosRefLocation.name;
        originInput.dataset.lat = String(this._sosRefLocation.lat);
        originInput.dataset.lng = String(this._sosRefLocation.lng);
        this.routeLocations.origin = {
          title: this._sosRefLocation.name,
          fullAddress: this._sosRefLocation.name,
          lat: this._sosRefLocation.lat,
          lng: this._sosRefLocation.lng
        };
      }
      destInput.value = shelter.name;
      destInput.dataset.lat = String(shelter.lat);
      destInput.dataset.lng = String(shelter.lng);
      this.routeLocations.destination = {
        title: shelter.name,
        fullAddress: shelter.address || shelter.name,
        lat: shelter.lat,
        lng: shelter.lng
      };

      this.showToast(`Đang tìm đường an toàn nhất tới điểm trú mưa: ${shelter.name}`, 'success', 3500);
      this.calculateSmartRoute();
    }
  }

  copySosGpsLocation() {
    const ref = this._sosRefLocation || { lat: 21.0285, lng: 105.8542, name: 'Vị trí hiện tại' };
    const text = `[SOS CỨU HỘ THỦY KÍCH - MOVESAFE VN] Tôi đang cần hỗ trợ tại: ${ref.name} (Tọa độ GPS: ${ref.lat.toFixed(5)}, ${ref.lng.toFixed(5)}) - Bản đồ: https://www.google.com/maps?q=${ref.lat},${ref.lng}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        this.showToast('Đã sao chép Tọa độ GPS Cứu hộ! Hãy dán gửi cho Đội cứu hộ hoặc người thân.', 'success', 4000);
      }).catch(() => {
        prompt('Sao chép tọa độ GPS cứu hộ:', text);
      });
    } else {
      prompt('Sao chép tọa độ GPS cứu hộ:', text);
    }
  }

  // =========================================================================
  // 14. ĐỢT 1: BỘ TÍNH KINH TẾ CHUYẾN ĐI, ĐIỂM DỪNG DỌC TUYẾN, CHẤM ĐIỂM AN CƯ & DEMO 1-CLICK
  // =========================================================================

  /**
   * Mục 1: Bộ Tính toán Kinh tế Chuyến đi & Tiền Tự Bảo Vệ Ví khỏi Thủy kích (Trip Economics Engine)
   */
  renderTripEconomicsHtml(route, allRoutes = [], blockedRoutes = []) {
    const distKm = parseFloat(route.distanceKm) || 1;
    const delayMin = Number(route.delayMin) || 0;
    const veh = this.currentVehicle || 'motorbike';

    // Định mức chi phí cơ bản (VNĐ/km) + hệ số đốt nhiên liệu khi dừng chờ kẹt xe (VNĐ/phút trễ)
    const rates = {
      motorbike: { perKm: 480, perDelayMin: 110, label: 'xăng', evAltPerKm: 95, evAltLabel: 'Xe máy điện' },
      scooter: { perKm: 520, perDelayMin: 120, label: 'xăng', evAltPerKm: 95, evAltLabel: 'Xe máy điện' },
      ebike: { perKm: 95, perDelayMin: 18, label: 'điện', gasAltPerKm: 480, gasAltLabel: 'Xe máy xăng' },
      car: { perKm: 1950, perDelayMin: 420, label: 'xăng', evAltPerKm: 560, evAltLabel: 'Ô tô điện' },
      sedan: { perKm: 1850, perDelayMin: 390, label: 'xăng', evAltPerKm: 560, evAltLabel: 'Ô tô điện' },
      suv: { perKm: 2350, perDelayMin: 490, label: 'xăng', evAltPerKm: 560, evAltLabel: 'Ô tô điện' },
      ecar: { perKm: 560, perDelayMin: 85, label: 'điện', gasAltPerKm: 1950, gasAltLabel: 'Ô tô xăng' }
    };
    const cfg = rates[veh] || rates.motorbike;
    const ecoScore = typeof route.ecoScore === 'number' ? route.ecoScore : 82;
    const ecoFactor = Math.max(0.90, Math.min(1.12, 1 + (80 - ecoScore) * 0.0035));
    const floodDragVnd = (route.cautionFloodCount || 0) * 350 + (route.safeFloodCount || 0) * 120;
    const totalCost = Math.max(100, Math.round((distKm * cfg.perKm * ecoFactor + delayMin * cfg.perDelayMin + floodDragVnd) / 100) * 100);
    const fmt = (n) => n.toLocaleString('vi-VN') + 'đ';

    let compareBadge = '';
    const curAq = this._getEffectiveDisplayedAqi(this.latestCityAirQuality);
    const isDirtyAir = Boolean(curAq?.category?.isPolluted || (Number(curAq?.aqi) >= 151));
    const co2Grams = typeof route.co2Grams === 'number'
      ? route.co2Grams
      : (['ebike', 'ecar'].includes(veh) ? 0 : Math.round(distKm * (['car', 'sedan', 'suv'].includes(veh) ? 165 : 64) + delayMin * 8));

    if (cfg.evAltPerKm) {
      const evCost = Math.max(100, Math.round((distKm * cfg.evAltPerKm * ecoFactor + delayMin * 25 + floodDragVnd * 0.3) / 100) * 100);
      const savePct = Math.round((1 - evCost / totalCost) * 100);
      const airBonusText = isDirtyAir && co2Grams > 0 ? ` • Giảm ~${co2Grams}g khí thải ngày bụi mịn` : '';
      compareBadge = `<span class="gm-econ-ev-compare" title="So sánh chi phí và phát thải khi chuyển sang xe điện">Đi ${cfg.evAltLabel}: ~${fmt(evCost)} (Tiết kiệm ${savePct}%${airBonusText})</span>`;
    } else if (cfg.gasAltPerKm) {
      const gasCost = Math.round((distKm * cfg.gasAltPerKm * ecoFactor + delayMin * 150 + floodDragVnd) / 100) * 100;
      const savedVnd = Math.max(100, gasCost - totalCost);
      compareBadge = `<span class="gm-econ-ev-compare">Rẻ hơn ${cfg.gasAltLabel} ~${fmt(savedVnd)} • 0g khí thải trực tiếp</span>`;
    }

    const co2Badge = co2Grams > 0
      ? `<span class="gm-econ-co2-badge" title="Lượng CO₂ ước tính theo quãng đường & thời gian chờ kẹt xe">~${co2Grams}g CO₂</span>`
      : `<span class="gm-econ-co2-badge" style="color:#065f46; background:#ecfdf5;">0g khí thải</span>`;

    // Kiểm tra xem lộ trình này có giúp né ngập / bảo vệ ví khỏi thủy kích hay không
    const activeFloods = this.getCurrentFloods().filter(f => f.depth_cm > 0 && f.danger_level !== 'safe');
    let shieldHtml = '';
    if ((blockedRoutes && blockedRoutes.length > 0) || (activeFloods.length > 0 && (!route.warnings || !route.warnings.some(w => w.hazardType === 'flood')))) {
      const riskSavedText = ['car', 'sedan', 'suv', 'ecar'].includes(veh)
        ? '15 – 40 triệu đ (Rủi ro thủy kích / ngập gầm ô tô)'
        : '150.000đ – 500.000đ (Rủi ro chết máy, thay dầu láp & bugi)';
      shieldHtml = `
        <div class="gm-econ-shield-row">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m9 12 2 2 4-4"></path></svg>
          <span>Bảo vệ ví: Tránh thiệt hại ${riskSavedText}</span>
        </div>
      `;
    }

    return `
      <div class="gm-trip-econ-box">
        <div class="gm-trip-econ-row">
          <span class="gm-econ-cost-badge">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
            Chi phí nhiên liệu: ~${fmt(totalCost)} ${cfg.label}${delayMin > 0 ? ` (Gồm hao phí kẹt xe +${delayMin}p)` : ''}
          </span>
          ${co2Badge}
          ${compareBadge}
        </div>
        ${shieldHtml}
      </div>
    `;
  }

  /**
   * Helper chuẩn hóa danh mục địa điểm ăn uống, giải trí từ CSDL
   */
  getAllFoodSpots() {
    const result = [];
    const fe = window.FOOD_ENTERTAINMENT_DATA;
    if (!fe) return result;

    if (fe.AREAS_GUIDE) {
      Object.entries(fe.AREAS_GUIDE).forEach(([key, area]) => {
        const areaCity = (key === 'hcm') ? 'hcm' : (key === 'danang' ? 'danang' : 'hanoi');
        if (Array.isArray(area.spots)) {
          area.spots.forEach(sp => {
            result.push({
              ...sp,
              name: sp.name,
              address: sp.address || area.title || '',
              lat: sp.lat || area.lat,
              lng: sp.lng || area.lng,
              feature: sp.feature || sp.vibe || '',
              specialty: sp.feature || sp.vibe || '',
              price: sp.price || '',
              city: areaCity,
              areaTitle: area.title || ''
            });
          });
        }
      });
    }

    if (Array.isArray(fe.areas)) {
      fe.areas.forEach(area => {
        const spots = [...(area.spots || []), ...(area.places || []), ...(area.food || []), ...(area.entertainment || [])];
        spots.forEach(sp => {
          result.push({
            ...sp,
            name: sp.name,
            address: sp.address || area.areaName || '',
            lat: sp.lat || area.lat,
            lng: sp.lng || area.lng,
            feature: sp.feature || sp.specialty || '',
            specialty: sp.specialty || sp.feature || '',
            price: sp.price || '',
            city: area.city || 'hanoi',
            areaTitle: area.areaName || ''
          });
        });
      });
    }

    return result;
  }

  /**
   * Tìm và ghim các quán cafe, ăn uống giải trí gần trạm sạc xe điện trong lúc chờ sạc
   */
  showNearbyFoodForEV(lat, lng, name) {
    const allSpots = this.getAllFoodSpots().filter(sp => !sp.city || sp.city === this.currentCity);
    if (allSpots.length === 0) {
      this.showToast('Chưa có dữ liệu địa điểm ẩm thực quanh trạm sạc này.', 'info');
      return;
    }

    const sorted = allSpots.map(sp => {
      const distKm = this._calcDistanceKm(lat, lng, sp.lat, sp.lng);
      return { ...sp, distKm };
    }).sort((a, b) => a.distKm - b.distKm);

    const closest = sorted.slice(0, 5);
    if (window.mapEngine && typeof window.mapEngine.renderFoodPlaces === 'function') {
      window.mapEngine.renderFoodPlaces(closest, lat, lng);
    }
    this.showToast(`Đã tìm thấy ${closest.length} điểm ăn uống, cafe nghỉ ngơi gần trạm sạc ${name}!`, 'info', 4000);
  }

  /**
   * Mục 2: Quét Điểm Dừng Sát Lộ Trình Nhất (Zero-Detour Smart Pit-Stop: Trạm sạc EV, Điểm Trú mưa, Ẩm thực sát tuyến)
   */
  renderAlongRoutePitStopsHtml(routeCoords) {
    if (!routeCoords || routeCoords.length < 2) return '';

    const sampleStep = Math.max(1, Math.floor(routeCoords.length / 25));
    const sampled = [];
    for (let i = 0; i < routeCoords.length; i += sampleStep) {
      sampled.push(routeCoords[i]);
    }
    sampled.push(routeCoords[routeCoords.length - 1]);

    const minDistToRouteM = (lat, lng) => {
      let minD = Infinity;
      for (const p of sampled) {
        const d = this.getCoordDistanceMeters(p[0], p[1], lat, lng);
        if (d < minD) minD = d;
      }
      return Math.round(minD);
    };

    // 1. Tìm Trạm sạc EV sát lộ trình nhất
    const allEV = (window.mapEngine && window.mapEngine._evStationsData) || window.MOVE_SAFE_EV_STATIONS || [];
    const cityEV = allEV.filter(s => (!s.city || s.city === this.currentCity) && Number.isFinite(s.lat) && Number.isFinite(s.lng));
    let closestEV = null;
    for (const s of cityEV) {
      const d = minDistToRouteM(s.lat, s.lng);
      if (!closestEV || d < closestEV.distM) {
        closestEV = { ...s, distM: d };
      }
    }

    // 2. Tìm Điểm Trú mưa Cao ráo sát lộ trình nhất
    const shelters = this.getSafeSheltersByCity(this.currentCity);
    let closestShelter = null;
    shelters.forEach((sh, idx) => {
      const d = minDistToRouteM(sh.lat, sh.lng);
      if (!closestShelter || d < closestShelter.distM) {
        closestShelter = { ...sh, idx, distM: d };
      }
    });

    // 3. Tìm Điểm Ẩm thực / TTTM sát lộ trình nhất
    let closestFood = null;
    const allFood = this.getAllFoodSpots();
    for (const sp of allFood) {
      if (sp.city && sp.city !== this.currentCity) continue;
      if (!Number.isFinite(sp.lat) || !Number.isFinite(sp.lng)) continue;
      const d = minDistToRouteM(sp.lat, sp.lng);
      if (!closestFood || d < closestFood.distM) {
        closestFood = { name: sp.name, lat: sp.lat, lng: sp.lng, specialty: sp.specialty || sp.feature, distM: d };
      }
    }

    this._lastPitStops = { closestEV, closestShelter, closestFood };
    const chips = [];

    if (closestEV && closestEV.distM <= 2500) {
      const dLabel = closestEV.distM < 1000 ? `${closestEV.distM}m` : `${(closestEV.distM / 1000).toFixed(1)}km`;
      chips.push(`
        <button type="button" class="gm-pitstop-chip" onclick="window.appState.focusPitStopOnMap('ev')" title="Trạm sạc EV nằm sát lộ trình nhất (${closestEV.name})">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.3"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
          <span>Sạc EV sát tuyến: ${closestEV.name.slice(0, 22)} (${dLabel})</span>
        </button>
      `);
    }

    if (closestShelter && closestShelter.distM <= 3500) {
      const dLabel = closestShelter.distM < 1000 ? `${closestShelter.distM}m` : `${(closestShelter.distM / 1000).toFixed(1)}km`;
      chips.push(`
        <button type="button" class="gm-pitstop-chip" onclick="window.appState.focusPitStopOnMap('shelter')" title="Điểm gửi xe & trú mưa cao ráo sát tuyến đường này (${closestShelter.name})">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.3"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
          <span>Trú mưa cao ráo: ${closestShelter.name.slice(0, 22)} (${dLabel})</span>
        </button>
      `);
    }

    if (closestFood && closestFood.distM <= 2000) {
      const dLabel = closestFood.distM < 1000 ? `${closestFood.distM}m` : `${(closestFood.distM / 1000).toFixed(1)}km`;
      chips.push(`
        <button type="button" class="gm-pitstop-chip" onclick="window.appState.focusPitStopOnMap('food')" title="Điểm dừng ăn uống / TTTM ngay dọc đường đi (${closestFood.name})">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ea580c" stroke-width="2.3"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path></svg>
          <span>Dừng nghỉ dọc đường: ${closestFood.name.slice(0, 20)} (${dLabel})</span>
        </button>
      `);
    }

    if (chips.length === 0) return '';

    return `
      <div class="gm-pitstop-bar">
        <div class="gm-pitstop-title">
          <span>Điểm dừng tiện đường sát lộ trình (Không cần đi vòng xa):</span>
        </div>
        <div class="gm-pitstop-chips">
          ${chips.join('')}
        </div>
      </div>
    `;
  }

  focusPitStopOnMap(type) {
    const ps = this._lastPitStops || {};
    if (type === 'ev' && ps.closestEV) {
      if (window.mapEngine && window.mapEngine.focusEVStation && ps.closestEV.id) {
        window.mapEngine.focusEVStation(ps.closestEV.id);
      } else if (window.mapEngine?.map) {
        window.mapEngine.map.flyTo([ps.closestEV.lat, ps.closestEV.lng], 16);
      }
      this.showToast(`Trạm sạc tiện đường: ${ps.closestEV.name} (Cách lộ trình ${ps.closestEV.distM}m)`, 'info', 3500);
    } else if (type === 'shelter' && ps.closestShelter) {
      if (window.mapEngine && typeof window.mapEngine.focusShelterOnMap === 'function') {
        window.mapEngine.focusShelterOnMap(ps.closestShelter);
      }
      this.showToast(`Điểm trú mưa cao ráo sát tuyến: ${ps.closestShelter.name}`, 'info', 3500);
    } else if (type === 'food' && ps.closestFood) {
      if (window.mapEngine?.map) {
        window.mapEngine.map.flyTo([ps.closestFood.lat, ps.closestFood.lng], 16);
      }
      this.showToast(`Điểm dừng nghỉ dọc tuyến: ${ps.closestFood.name} (${ps.closestFood.specialty || ''})`, 'info', 3500);
    }
  }

  /**
   * Bảng Thông tin Chi tiết Địa điểm chuẩn Google Maps (Place Details Card / Sheet)
   */
  openPlaceDetailsCard(data) {
    const card = document.getElementById('gm-place-card');
    if (!card) return;

    // Đóng panel chỉ đường nếu đang mở để tránh đè giao diện
    const dirPanel = document.getElementById('gm-directions-panel');
    if (dirPanel) dirPanel.classList.remove('open');

    // Đóng AI Drawer nếu đang mở trên màn hình vừa/nhỏ để tránh hai khung lớn đè lên nhau và che khuất bản đồ
    if (window.innerWidth < 1280 && window.aiChat && window.aiChat.isOpen) {
      window.aiChat.close();
    }

    // Đóng ngăn kéo điều hướng nếu đang mở và đánh dấu place-card-open trên body
    this.closeNavDrawer();
    document.body.classList.add('place-card-open');

    const titleEl = document.getElementById('gm-place-title');
    const subtitleEl = document.getElementById('gm-place-subtitle');
    const imgEl = document.getElementById('gm-place-img');
    const badgeCategory = document.getElementById('gm-place-badge-category');
    const ratingNum = document.getElementById('gm-place-rating-num');
    const starsEl = document.getElementById('gm-place-stars');
    const reviewsCount = document.getElementById('gm-place-reviews-count');
    const priceRange = document.getElementById('gm-place-price-range');
    const addressEl = document.getElementById('gm-place-address');
    const pluscodeEl = document.getElementById('gm-place-pluscode');
    const hoursEl = document.getElementById('gm-place-hours');
    const priceDetail = document.getElementById('gm-place-price-detail');
    const phoneLink = document.getElementById('gm-place-phone-link');
    const floodHead = document.querySelector('#gm-place-flood-box .gm-place-flood-head span');
    const floodDesc = document.getElementById('gm-place-flood-desc');
    const gmapsBtn = document.getElementById('btn-open-google-maps');

    const lat = Number(data.lat);
    const lng = Number(data.lng);
    const name = data.name || data.title || 'Địa điểm đã chọn';

    // Xác định phân loại địa điểm để hiển thị giao diện linh hoạt
    const isCompanyOrOffice = (data.category && /(văn phòng|công ty|tòa nhà|tập đoàn|doanh nghiệp|chi nhánh|store|cửa hàng)/i.test(data.category))
      || (data.type === 'company' || data.type === 'office' || data.type === 'shop');

    const isFood = !isCompanyOrOffice && (
      (data.category && /(nhà hàng|quán ăn|quán cà phê|quán nước|ẩm thực|buffet|cafe|cà phê|tiệm bánh|tiệm trà|phở|bún|bánh mì|lẩu|nướng|cơm|kem|cháo|món việt|món hàn|món nhật|món trung)/i.test(data.category))
      || (data.type === 'restaurant' || data.type === 'cafe')
      || (data.feature && /(ăn uống|món ăn|nem|thịt|nướng|lẩu|cafe|ẩm thực|nước dùng)/i.test(data.feature))
      || (data.name && /(quán|nhà hàng|buffet|cà phê|cafe|phở|bún|ẩm thực|lẩu|nướng|cơm|kem|cháo|bánh mì)/i.test(data.name))
    );

    const isPoi = !!data.isPoi || isFood || !!data.rating || !!data.openingHours || (data.type && data.type !== 'address' && data.type !== 'street' && data.type !== 'alley');
    const isStreet = data.type === 'street' || (data.category && /(phố|đường|quốc lộ|đại lộ|cầu|nút giao)/i.test(data.category));
    const isAddressOrStreet = !isPoi && (data.type === 'address' || data.type === 'alley' || isStreet);

    if (titleEl) titleEl.textContent = name;
    if (subtitleEl) subtitleEl.textContent = data.subtitle || data.vibe || (isAddressOrStreet ? 'Vị trí địa chỉ đô thị' : 'Khu vực hoạt động & dịch vụ');

    // Hiển thị các cơ sở / quán xá lân cận khác (Nearby Candidate Chips) nếu có
    const candRow = document.getElementById('gm-place-candidates-row');
    if (candRow) {
      if (Array.isArray(data.nearbyCandidates) && data.nearbyCandidates.length > 0) {
        candRow.style.display = 'flex';
        candRow.innerHTML = `<div class="gm-nearby-candidates-label">Địa điểm lân cận:</div>` +
          data.nearbyCandidates.map(c => `
            <button type="button" class="gm-cand-chip" data-title="${c.title}" data-lat="${c.lat}" data-lng="${c.lng}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              <span>${c.title}</span>
            </button>
          `).join('');
        candRow.querySelectorAll('.gm-cand-chip').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const cTitle = btn.getAttribute('data-title');
            const cLat = parseFloat(btn.getAttribute('data-lat'));
            const cLng = parseFloat(btn.getAttribute('data-lng'));
            const candObj = data.nearbyCandidates.find(c => c.title === cTitle) || { title: cTitle, lat: cLat, lng: cLng };
            this.openPlaceDetailsCard({
              ...candObj,
              name: candObj.title,
              isPoi: true,
              type: 'restaurant',
              category: candObj.category || 'Quán ăn / Nhà hàng'
            });
          });
        });
      } else {
        candRow.style.display = 'none';
        candRow.innerHTML = '';
      }
    }

    // Huy hiệu danh mục (Badge Category) linh hoạt theo từng loại
    let catLabel = data.category || data.typeName;
    if (/(viettel|fpt|vinaphone|mobifone|thế giới di động|điện thoại|viễn thông)/i.test(name)) {
      catLabel = 'Cửa hàng / Dịch vụ viễn thông';
    }
    if (!catLabel || catLabel === 'Địa điểm công cộng') {
      if (data.type === 'embassy' || data.type === 'government') catLabel = 'Đại sứ quán / Ngoại giao';
      else if (data.type === 'hospital' || data.type === 'health') catLabel = 'Bệnh viện / Cơ sở y tế';
      else if (data.type === 'university' || data.type === 'school') catLabel = 'Trường đại học / Học viện';
      else if (data.type === 'park' || data.type === 'zoo') catLabel = 'Công viên / Khu vui chơi';
      else if (data.type === 'transit' || data.type === 'metro') catLabel = 'Nhà ga / Tuyến Metro';
      else if (data.type === 'hotel') catLabel = 'Khách sạn / Lưu trú';
      else if (data.type === 'shop' || data.type === 'mall') catLabel = 'Trung tâm mua sắm / Cửa hàng';
      else if (data.type === 'shelter') catLabel = 'Điểm trú mưa & Cứu hộ';
      else if (data.type === 'ev') catLabel = 'Trạm sạc xe điện / Đổi pin';
      else if (isStreet) catLabel = 'Tuyến đường';
      else if (data.type === 'alley') catLabel = 'Ngõ / Ngách';
      else if (isFood) catLabel = 'Nhà hàng / Quán ăn';
      else if (isAddressOrStreet) catLabel = 'Địa chỉ';
      else catLabel = 'Địa điểm';
    }
    if (badgeCategory) badgeCategory.textContent = catLabel;

    // Đồng bộ địa điểm vừa xem vào trí nhớ không gian của AI (Spatial Entity Graph)
    if (window.aiChat && window.aiChat.sessionMemory) {
      window.aiChat.sessionMemory.lastInspectedPlace = {
        name,
        lat,
        lng,
        address: data.address || data.fullAddress || '',
        category: catLabel
      };
      if (typeof window.aiChat.updateMemoryBarUI === 'function') {
        window.aiChat.updateMemoryBarUI();
      }
    }

    // Banner ảnh thực tế theo thể loại
    if (imgEl) {
      if (data.image) {
        imgEl.src = data.image;
      } else if (isFood) {
        imgEl.src = 'https://images.unsplash.com/photo-1544025162-d76694265947?w=720&auto=format&fit=crop&q=80';
      } else if (data.type === 'embassy' || data.type === 'government') {
        imgEl.src = 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=720&auto=format&fit=crop&q=80';
      } else if (data.type === 'hospital' || data.type === 'health') {
        imgEl.src = 'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?w=720&auto=format&fit=crop&q=80';
      } else if (data.type === 'university' || data.type === 'school') {
        imgEl.src = 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=720&auto=format&fit=crop&q=80';
      } else if (data.type === 'park' || data.type === 'zoo') {
        imgEl.src = 'https://images.unsplash.com/photo-1519331379826-f10be5486c6f?w=720&auto=format&fit=crop&q=80';
      } else if (data.type === 'transit' || data.type === 'metro') {
        imgEl.src = 'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?w=720&auto=format&fit=crop&q=80';
      } else if (data.type === 'hotel') {
        imgEl.src = 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=720&auto=format&fit=crop&q=80';
      } else if (isCompanyOrOffice || data.type === 'company') {
        imgEl.src = 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=720&auto=format&fit=crop&q=80';
      } else if (data.type === 'shop' || data.type === 'mall') {
        if (/(công nghệ|điện thoại|viettel|fpt|laptop|điện tử)/i.test(name + ' ' + (data.category || ''))) {
          imgEl.src = 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?w=720&auto=format&fit=crop&q=80';
        } else if (/(nội thất|kính|gỗ|xây dựng)/i.test(name + ' ' + (data.category || ''))) {
          imgEl.src = 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?w=720&auto=format&fit=crop&q=80';
        } else {
          imgEl.src = 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=720&auto=format&fit=crop&q=80';
        }
      } else if (data.type === 'shelter' || data.type === 'ev') {
        imgEl.src = 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=720&auto=format&fit=crop&q=80';
      } else if (isStreet) {
        imgEl.src = 'https://images.unsplash.com/photo-1477959858617-67f30bc75b82?w=720&auto=format&fit=crop&q=80';
      } else {
        imgEl.src = 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=720&auto=format&fit=crop&q=80';
      }
    }

    // Đánh giá sao & Giá: CHỈ HIỂN THỊ KHI CÓ ĐÁNH GIÁ THỰC HOẶC LÀ QUÁN ĂN / POI
    const ratingRow = document.getElementById('gm-place-rating-row');
    const dotEl = document.querySelector('.gm-place-rating-row .gm-place-dot');
    if (isAddressOrStreet || (!data.rating && !isFood)) {
      if (ratingRow) ratingRow.style.display = 'none';
    } else {
      if (ratingRow) ratingRow.style.display = 'flex';
      const rating = data.rating ? Number(data.rating) : 4.5;
      if (ratingNum) ratingNum.textContent = rating.toFixed(1);
      if (starsEl) {
        const fullStars = Math.floor(rating);
        starsEl.textContent = '★'.repeat(fullStars) + (rating % 1 >= 0.5 ? '★' : '☆') + '☆'.repeat(Math.max(0, 4 - fullStars));
      }
      if (reviewsCount) reviewsCount.textContent = `(${data.reviewsCount || (isFood ? 28 : 120)})`;
      if (data.price && isFood) {
        if (dotEl) dotEl.style.display = 'inline';
        if (priceRange) {
          priceRange.style.display = 'inline';
          priceRange.textContent = data.price;
        }
      } else {
        if (dotEl) dotEl.style.display = 'none';
        if (priceRange) priceRange.style.display = 'none';
      }
    }

    // Tùy chọn dịch vụ (Ăn tại chỗ · Đồ ăn mang đi): CHỈ HIỂN THỊ CHO ẨM THỰC
    const servicesRow = document.getElementById('gm-place-services');
    if (servicesRow) {
      servicesRow.style.display = isFood ? 'flex' : 'none';
    }

    // Địa chỉ & Plus Code chuẩn Google
    const fullAddr = data.address || data.fullAddress || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    if (addressEl) addressEl.textContent = fullAddr;
    if (pluscodeEl) {
      const genPlusCode = (window.geocodingService && typeof window.geocodingService.getPlusCode === 'function')
        ? window.geocodingService.getPlusCode(lat, lng, fullAddr)
        : `7PH7+${Math.floor(lat * 100) % 100} Hà Nội`;
      pluscodeEl.textContent = data.plusCode || genPlusCode;
    }

    // Giờ mở cửa: CHỈ HIỂN THỊ CHO POI / QUÁN ĂN / DOANH NGHIỆP CÓ GIỜ HOẠT ĐỘNG
    const hoursItem = document.getElementById('gm-place-hours-item');
    if (hoursItem) {
      if (isAddressOrStreet || (!data.openingHours && !isFood && !data.isPoi)) {
        hoursItem.style.display = 'none';
      } else {
        hoursItem.style.display = 'flex';
        if (hoursEl) hoursEl.textContent = data.openingHours ? `• ${data.openingHours}` : '• Đóng cửa vào 22:30';
      }
    }

    // Mức giá chi tiết: CHỈ HIỂN THỊ KHI CÓ GIÁ
    const priceRow = document.getElementById('gm-place-price-item');
    if (priceRow) {
      if (data.price && isFood) {
        priceRow.style.display = 'flex';
        if (priceDetail) priceDetail.textContent = data.price.includes('/người') ? data.price : `${data.price}/người`;
      } else {
        priceRow.style.display = 'none';
      }
    }

    // Số điện thoại: CHỈ HIỂN THỊ KHI CÓ SỐ THẬT
    const phoneRow = document.getElementById('gm-place-phone-item');
    if (phoneRow) {
      if (data.phone) {
        phoneRow.style.display = 'flex';
        if (phoneLink) {
          phoneLink.textContent = data.phone;
          phoneLink.href = `tel:${data.phone.replace(/\s+/g, '')}`;
        }
      } else {
        phoneRow.style.display = 'none';
      }
    }

    // Nút liên kết Google Maps chính thức
    if (gmapsBtn) {
      const q = encodeURIComponent(`${name} ${data.address || ''}`.trim());
      gmapsBtn.href = `https://www.google.com/maps/search/?api=1&query=${q || `${lat},${lng}`}`;
    }

    // Đánh giá thủy văn MoveSafe
    const targetCity = lat > 18.0 ? 'hanoi' : (lat > 14.0 ? 'danang' : 'hcm');
    const pools = (typeof SIMULATION_FLOOD_POOLS !== 'undefined' && SIMULATION_FLOOD_POOLS[targetCity]) || [];
    let nearestDistKm = 999;
    let nearestPoolName = '';
    for (const p of pools) {
      const d = this._calcDistanceKm(lat, lng, p.lat, p.lng);
      if (d < nearestDistKm) {
        nearestDistKm = d;
        nearestPoolName = p.name;
      }
    }
    const distM = Math.round(nearestDistKm * 1000);
    const nearestWardSt = (this.latestWeatherStations || []).reduce((best, st) => {
      if (!Number.isFinite(st?.lat) || !Number.isFinite(st?.aqi)) return best;
      const d = this._calcDistanceKm(lat, lng, st.lat, st.lng);
      return (!best || d < best.distKm) ? { ...st, distKm: d } : best;
    }, null);
    const localAq = nearestWardSt || this.latestCityAirQuality;
    const airSnippet = localAq && Number.isFinite(Number(localAq.aqi))
      ? ` Không khí khu vực: US AQI ${Math.round(localAq.aqi)} (${localAq.aqiLabel || localAq.category?.label || ''}, PM2.5 ${localAq.pm25 || '--'} µg/m³).`
      : '';
    if (distM < 400) {
      if (floodHead) floodHead.textContent = 'Cảnh báo thủy văn & không khí MoveSafe';
      if (floodDesc) floodDesc.textContent = `Cách rốn ngập ${nearestPoolName} chỉ ${distM}m. Khi có mưa lớn >50mm, cần chú ý đường vào và đỗ xe cao ráo.${airSnippet}`;
    } else {
      if (floodHead) floodHead.textContent = 'Đánh giá thủy văn & không khí MoveSafe';
      if (floodDesc) floodDesc.textContent = `Cách rốn ngập gần nhất ${(distM / 1000).toFixed(1)} km (${nearestPoolName || 'Khu vực an toàn'}). Tuyến đường cao ráo, lưu thông thuận tiện.${airSnippet}`;
    }

    // Gán sự kiện nút tròn hành động
    const askAiBtn = document.getElementById('btn-place-ask-ai');
    if (askAiBtn) {
      askAiBtn.onclick = () => {
        if (window.aiChat) {
          window.aiChat.open();
          window.aiChat.analyzeSpecificPlace(lat, lng, name, data.address || '');
        }
      };
    }

    const routeBtn = document.getElementById('btn-place-route');
    if (routeBtn) {
      routeBtn.onclick = () => {
        this.closePlaceDetailsCard();
        this.routeToLocation(lat, lng, name);
      };
    }

    const floodBtn = document.getElementById('btn-place-flood-score');
    if (floodBtn) {
      floodBtn.onclick = () => {
        this.openPropertyAnalyzerModal(lat, lng, name);
      };
    }

    const saveBtn = document.getElementById('btn-place-save');
    if (saveBtn) {
      saveBtn.onclick = () => {
        this.showToast(`Đã lưu "${name}" vào danh sách yêu thích!`, 'info', 3000);
      };
    }

    const nearbyBtn = document.getElementById('btn-place-nearby');
    if (nearbyBtn) {
      nearbyBtn.onclick = () => {
        this.closePlaceDetailsCard();
        this.showToast(`Đang quét trạm sạc & tiện ích lân cận quanh ${name}...`, 'info', 3000);
        this.executeEVContextualSearch(`trạm sạc quanh ${name}`, {
          isEVIntent: true,
          isNearbyGPS: false,
          anchorText: name,
          rawQuery: `trạm sạc quanh ${name}`
        });
      };
    }

    const shareBtn = document.getElementById('btn-place-share');
    if (shareBtn) {
      shareBtn.onclick = () => {
        const shareText = `MoveSafe VN - ${name}\nĐịa chỉ: ${data.address || ''}\nTọa độ: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        if (navigator.clipboard) {
          navigator.clipboard.writeText(shareText);
          this.showToast('Đã sao chép thông tin chia sẻ địa điểm!', 'info', 2500);
        }
      };
    }

    card.classList.add('open');
    card.style.display = 'flex';

    if (window.mapEngine?.map) {
      window.mapEngine.map.flyTo([lat, lng], 16, { duration: 0.8 });
    }
  }

  closeDirections() {
    this.toggleDirectionsPanel(false);
    this.clearRouteLayers();
    const searchBox = document.getElementById('gm-search-box');
    if (searchBox) searchBox.style.display = 'flex';
  }

  closePlaceDetailsCard() {
    const card = document.getElementById('gm-place-card');
    if (card) {
      card.classList.remove('open');
      card.style.display = 'none';
    }
    document.body.classList.remove('place-card-open');
  }

  /**
   * Mục 3: Chấm điểm An Cư & Khảo sát Thuê Trọ / Mặt bằng Chống ngập (6 nguồn dữ liệu + Open-Meteo DEM Elevation API)
   */
  async openPropertyAnalyzerModal(lat, lng, title = 'Vị trí đang khảo sát') {
    const modal = document.getElementById('modal-property-score');
    const bodyEl = document.getElementById('prop-score-body');
    const subEl = document.getElementById('prop-score-subtitle');
    if (!modal || !bodyEl) return;

    const targetLat = Number(lat) || (this.citiesConfig[this.currentCity]?.lat || 21.0285);
    const targetLng = Number(lng) || (this.citiesConfig[this.currentCity]?.lng || 105.8542);
    const targetName = title || `Tọa độ [${targetLat.toFixed(4)}, ${targetLng.toFixed(4)}]`;

    // Tự động nhận diện đô thị từ vĩ độ thực tế của tọa độ
    const targetCity = targetLat > 18.0 ? 'hanoi' : (targetLat > 14.0 ? 'danang' : 'hcm');

    if (subEl) {
      subEl.textContent = `Đang phân tích địa hình vệ tinh & 6 lớp hạ tầng tại: ${targetName} (${targetLat.toFixed(4)}, ${targetLng.toFixed(4)})`;
    }

    const routeHereBtn = document.getElementById('btn-prop-route-here');
    if (routeHereBtn) {
      routeHereBtn.onclick = () => {
        modal.classList.remove('open');
        this.routeToLocation(targetLat, targetLng, targetName);
      };
    }

    bodyEl.innerHTML = `
      <div style="padding: 24px; text-align: center; color: #047857; font-weight: 600;">
        Đang đo cốt nền vệ tinh NASA/Open-Meteo và quét dữ liệu rốn ngập lịch sử quanh bán kính 1.5km...
      </div>
    `;
    modal.classList.add('open');

    // 1. Lấy song song độ cao địa hình vệ tinh (DEM) & chất lượng không khí 3 ngày gần nhất (Open-Meteo)
    let elevationM = targetCity === 'hcm' ? 4.5 : (targetCity === 'danang' ? 7.5 : 9.5);
    let propAqData = this.latestCityAirQuality || { aqi: 72, pm25: 22, avg3dAqi: 72, avg3dPm25: 22 };
    try {
      const aqPromise = (window.weatherService && typeof window.weatherService.getAirQuality === 'function')
        ? window.weatherService.getAirQuality(targetLat, targetLng, targetCity)
        : Promise.resolve(propAqData);
      const [elSettled, aqSettled] = await Promise.allSettled([
        this._fetchWithTimeout(`https://api.open-meteo.com/v1/elevation?latitude=${targetLat}&longitude=${targetLng}`, {}, 4500),
        aqPromise
      ]);
      if (elSettled.status === 'fulfilled' && elSettled.value.ok) {
        const elData = await elSettled.value.json();
        if (Array.isArray(elData.elevation) && typeof elData.elevation[0] === 'number') {
          elevationM = elData.elevation[0];
        }
      }
      if (aqSettled.status === 'fulfilled' && aqSettled.value) {
        propAqData = aqSettled.value;
      }
    } catch { }

    // 2. Quét toàn diện các rốn ngập lịch sử (SIMULATION_FLOOD_POOLS) & cảm biến đo đạc (liveData.floodPoints)
    const histPoolTarget = (typeof SIMULATION_FLOOD_POOLS !== 'undefined' && SIMULATION_FLOOD_POOLS[targetCity]) || [];
    const histPoolCurrent = (typeof SIMULATION_FLOOD_POOLS !== 'undefined' && SIMULATION_FLOOD_POOLS[this.currentCity]) || [];
    const liveFloods = (this.liveData.floodPoints || []);
    const allFloodSpots = [...histPoolTarget, ...histPoolCurrent, ...liveFloods];

    let nearestFlood = null;
    let floodWithin800m = 0;
    const seenFloodNames = new Set();
    for (const f of allFloodSpots) {
      if (!Number.isFinite(f.lat) || !Number.isFinite(f.lng)) continue;
      const dKm = this._calcDistanceKm(targetLat, targetLng, f.lat, f.lng);
      if (dKm <= 0.85 && !seenFloodNames.has(f.name)) {
        floodWithin800m++;
        seenFloodNames.add(f.name);
      }
      if (!nearestFlood || dKm < nearestFlood.distKm) {
        nearestFlood = { name: f.name, distKm: dKm, depth: f.depth_cm || 35, source: f.source };
      }
    }

    // Chấm điểm Chống ngập & Cốt nền (Tối đa 40 điểm)
    let floodScore = 40;
    const minDistM = nearestFlood ? Math.round(nearestFlood.distKm * 1000) : 3000;
    const isElevated = (targetCity === 'hanoi' && elevationM >= 14) ||
      (targetCity === 'hcm' && elevationM >= 6) ||
      (targetCity === 'danang' && elevationM >= 12);
    const isVeryLow = (targetCity === 'hanoi' && elevationM < 9.5) ||
      (targetCity === 'hcm' && elevationM < 3.5) ||
      (targetCity === 'danang' && elevationM < 5.0);

    if (minDistM < 350) {
      // Vùng tâm lòng chảo rốn ngập nguy cơ ngập sâu trực diện
      floodScore -= 32;
    } else if (minDistM < 600) {
      if (isElevated) {
        // Địa hình gò đồi/cốt cao hơn rốn ngập lân cận
        floodScore -= 8;
      } else {
        // Vùng trũng sát mép rốn ngập
        floodScore -= 22;
      }
    } else if (minDistM < 1000) {
      if (isElevated) {
        floodScore -= 3;
      } else {
        floodScore -= 12;
      }
    } else if (minDistM < 1600) {
      floodScore -= (isElevated ? 0 : 5);
    } else if (minDistM < 2500) {
      floodScore -= (isElevated ? 0 : 2);
    }

    if (floodWithin800m >= 2 && !isElevated) {
      floodScore -= 4;
    }

    // Điểm thưởng/phạt cốt nền địa hình DEM
    if (minDistM >= 1000) {
      if (isElevated) floodScore = Math.min(40, floodScore + 3);
    }
    if (isVeryLow) {
      floodScore -= 6;
    }

    floodScore = Math.max(5, Math.min(40, floodScore));
    // Tái cân bằng Trụ cột 1 về thang tối đa 35đ (Tổng 5 trụ cột = 100đ)
    const floodScore35 = Math.max(4, Math.min(35, Math.round((floodScore / 40) * 35)));

    // 3. Điểm nghẽn Giao thông & Công trường trong bán kính 1.2km (Tái cân bằng tối đa 20đ)
    const cityTraffics = (this.liveData.trafficIncidents || []).filter(t => !t.city || t.city === targetCity || t.city === this.currentCity);
    let jamsNear = 0;
    let worksNear = 0;
    for (const t of cityTraffics) {
      if (!Number.isFinite(t.lat) || !Number.isFinite(t.lng)) continue;
      const dKm = this._calcDistanceKm(targetLat, targetLng, t.lat, t.lng);
      if (dKm <= 1.2) {
        if (t.isJam) jamsNear++;
        else if (t.type === 'roadwork' || t.type === 'road_closure') worksNear++;
      }
    }
    const mobilityScore25 = Math.max(8, Math.min(25, 25 - jamsNear * 4 - worksNear * 3));
    const mobilityScore = Math.max(6, Math.min(20, Math.round((mobilityScore25 / 25) * 20)));

    // 4. Mật độ Trạm sạc EV & Điểm Trú mưa Cao ráo trong bán kính 1.5km (Tái cân bằng tối đa 15đ)
    const allEV = (window.mapEngine && window.mapEngine._evStationsData) || window.MOVE_SAFE_EV_STATIONS || [];
    const evNearCount = allEV.filter(s => (!s.city || s.city === targetCity || s.city === this.currentCity) && this._calcDistanceKm(targetLat, targetLng, s.lat, s.lng) <= 1.5).length;
    const sheltersNear = this.getSafeSheltersByCity(targetCity).filter(s => this._calcDistanceKm(targetLat, targetLng, s.lat, s.lng) <= 2.5);
    const infraScore20 = Math.min(20, 10 + Math.min(6, evNearCount * 2) + Math.min(4, sheltersNear.length * 2));
    const infraScore = Math.max(7, Math.min(15, Math.round((infraScore20 / 20) * 15)));

    // 5. Mật độ Tiện ích Đời sống (Ẩm thực/TTTM) & Tiếp cận Đường lớn trong 1.8km (Tối đa 15đ)
    const foodNearCount = this.getAllFoodSpots().filter(sp => {
      return (!sp.city || sp.city === targetCity || sp.city === this.currentCity) && this._calcDistanceKm(targetLat, targetLng, sp.lat, sp.lng) <= 1.8;
    }).length;
    const lifestyleScore = Math.min(15, 8 + Math.min(7, foodNearCount));

    // 6. Trụ cột 5 (MỚI): Chất lượng Không khí dài hạn (TB 3 ngày gần nhất + mật độ kẹt xe lân cận) - Tối đa 15đ
    const stableAqi = Math.round(Number(propAqData?.avg3dAqi || propAqData?.aqi || 72));
    const stablePm25 = Number((propAqData?.avg3dPm25 || propAqData?.pm25 || 22).toFixed(1));
    let airScore = 15;
    if (stableAqi > 175) airScore = 3;
    else if (stableAqi > 140) airScore = 5;
    else if (stableAqi > 110) airScore = 8;
    else if (stableAqi > 80) airScore = 11;
    else if (stableAqi > 50) airScore = 13;
    airScore = Math.max(2, Math.min(15, airScore - Math.min(3, jamsNear)));
    const airCatProp = (window.weatherService?.classifyAqi?.(stableAqi)) || { label: 'Trung bình', color: '#eab308' };

    let totalScore = Math.round(floodScore35 + mobilityScore + infraScore + lifestyleScore + airScore);

    // KHỐNG CHẾ TRẦN ĐIỂM NGẬP (Hard Ceilings):
    // Khu vực nằm trong lòng chảo rốn ngập lịch sử không thể được xếp Hạng A hoặc B cao
    if (minDistM < 350) {
      totalScore = Math.min(totalScore, 54); // Tuyệt đối HẠNG C (Rốn ngập sâu)
    } else if (minDistM < 600 && !isElevated) {
      totalScore = Math.min(totalScore, 63); // Tối đa HẠNG C / B thấp
    } else if (minDistM < 1000 && isVeryLow) {
      totalScore = Math.min(totalScore, 72); // Tối đa HẠNG B
    }

    let grade = 'A+';
    let gradeColor = '#059669';
    let verdict = 'Khu vực An cư & Kinh doanh Lý tưởng (Cao ráo, hạ tầng đồng bộ)';
    if (totalScore < 60) {
      grade = 'C';
      gradeColor = '#dc2626';
      verdict = 'Khu vực Trũng Sâu / Rốn Ngập Lịch Sử — Cảnh báo ngập úng tầng 1 khi mưa to';
    } else if (totalScore < 75) {
      grade = 'B';
      gradeColor = '#d97706';
      verdict = 'Khu vực Khá — Tiện ích tốt nhưng cần lưu ý đường sá xung quanh khi mưa lớn';
    } else if (totalScore < 88) {
      grade = 'A';
      gradeColor = '#0d9488';
      verdict = 'Khu vực Tốt — Thoát nước ổn định, thuận tiện đi làm & sinh hoạt';
    }

    // Đánh giá chi tiết thực địa chuyên sâu theo từng điểm nóng
    let rentalAdvice = '';
    const isTrieuKhuc = /triều khúc|tân triều/i.test(targetName) || /triều khúc|tân triều/i.test(nearestFlood?.name || '');
    const isThaoDien = /thảo điền|quốc hương/i.test(targetName) || /thảo điền|quốc hương/i.test(nearestFlood?.name || '');
    const isMeSuot = /mẹ suốt/i.test(targetName) || /mẹ suốt/i.test(nearestFlood?.name || '');
    const isPhungKhoang = /phùng khoang/i.test(targetName) || /phùng khoang/i.test(nearestFlood?.name || '');
    const isBuiXuongTrach = /bùi xương trạch|định công/i.test(targetName) || /bùi xương trạch|định công/i.test(nearestFlood?.name || '');

    if (minDistM < 450 || (minDistM < 700 && !isElevated)) {
      if (isTrieuKhuc) {
        rentalAdvice = `
          <strong style="color: #dc2626;">CẢNH BÁO ĐẶC BIỆT RỐN NGẬP ("Vịnh Triều Khúc"):</strong> Vị trí này nằm ngay trong tâm lòng chảo trũng sâu khét tiếng của khu vực Triều Khúc - Tân Triều (cách rốn ngập chỉ <strong>${minDistM}m</strong>).
          Nơi đây hệ thống cống nhỏ và trũng sâu so với trục Nguyễn Trãi, mỗi khi mưa rào >50mm là biến thành "biển nước" ngập từ <strong>40cm đến trên 70cm</strong>, nước tràn vào nhà và cô lập ngõ ngách nhiều ngày.<br>
          <strong style="color: #0f172a;">Khuyến nghị sống còn khi thuê trọ / mặt bằng:</strong> Tuyệt đối tránh phòng trọ tầng 1 nếu nền nhà không cao hơn mặt ngõ tối thiểu 50cm; kiểm tra ngấn nước chân tường và bắt buộc phải có phương án gửi xe máy/ô tô ở bãi cao ráo phía ngoài đường lớn.
        `;
      } else if (isThaoDien) {
        rentalAdvice = `
          <strong style="color: #dc2626;">CẢNH BÁO RỐN NGẬP & TRIỀU CƯỜNG (Bán đảo Thảo Điền):</strong> Vị trí này nằm sát rốn ngập <em>${nearestFlood?.name}</em> (cách <strong>${minDistM}m</strong>).
          Khu vực chịu tác động kép của triều cường sông Sài Gòn và mưa lớn, thường xuyên ngập sâu 30-50cm làm chết máy xe và tê liệt giao thông.<br>
          <strong style="color: #0f172a;">Khuyến nghị:</strong> Tránh các mặt bằng trệt không có đê bao van ngăn triều và kiểm tra lịch triều cường rằm/mùng một hàng tháng.
        `;
      } else if (isMeSuot) {
        rentalAdvice = `
          <strong style="color: #dc2626;">CẢNH BÁO RỐN NGẬP LỊCH SỬ (Đường Mẹ Suốt, Đà Nẵng):</strong> Vị trí này nằm trong vùng trũng nguy hiểm chân đồi Mẹ Suốt (cách rốn ngập <strong>${minDistM}m</strong>).
          Khi mưa bão lớn, nước dồn từ đồi xuống không kịp thoát ra kênh, độ ngập có thể lên tới <strong>0.8m - 1.5m</strong>.<br>
          <strong style="color: #0f172a;">Khuyến nghị:</strong> Không thuê phòng trọ cấp 4 hoặc tầng 1 không có gác lửng kiên cố thoát hiểm khi mùa mưa lũ đến.
        `;
      } else {
        rentalAdvice = `
          <strong style="color: #dc2626;">CẢNH BÁO RỐN NGẬP TRỌNG ĐIỂM (${nearestFlood?.name}):</strong> Vị trí này nằm sát rốn ngập úng lịch sử (cách chỉ <strong>${minDistM}m</strong>).
          Khi có mưa dông đô thị kéo dài, nước thoát chậm và có nguy cơ ngập sâu 25-50cm mép đường và ngõ trũng.<br>
          <strong style="color: #0f172a;">Khuyến nghị:</strong> Kiểm tra kỹ ngấn nước ố trên tường tầng 1, ưu tiên nhà có bậc tam cấp cao và hỏi rõ hàng xóm xung quanh về tình trạng ngập hầm xe.
        `;
      }
    } else if (minDistM < 1100 && !isElevated) {
      rentalAdvice = `
        <strong style="color: #d97706;">LƯU Ý VÙNG ẢNH HƯỞNG RỐN TRŨNG:</strong> Vị trí nằm cách rốn ngập <em>${nearestFlood?.name}</em> khoảng <strong>${minDistM}m</strong>.
        Mặt bằng tại đây có thể cao hơn lòng chảo rốn ngập, tuy nhiên các ngả đường ra vào chính rất dễ bị chia cắt hoặc ùn tắc cục bộ khi có mưa lớn >50mm. Cần khảo sát kỹ lộ trình kết nối ra trục đường lớn.
      `;
    } else {
      rentalAdvice = `
        <strong style="color: #059669;">Đánh giá thực địa tốt:</strong> Vị trí nằm cách xa các rốn ngập lịch sử trọng điểm (gần nhất là <em>${nearestFlood?.name || 'Khu vực an toàn'}</em> cách <strong>${(minDistM / 1000).toFixed(2)} km</strong>), cốt nền vệ tinh đạt <strong>+${elevationM}m</strong>.
        Bán kính 1.5km có sẵn <strong>${evNearCount} trạm sạc EV</strong> và <strong>${foodNearCount} điểm dịch vụ ẩm thực/tiện ích</strong> — Rất an tâm để an cư lâu dài hoặc kinh doanh mặt bằng.
      `;
    }

    this._lastPropertyEvaluation = {
      targetName,
      targetLat,
      targetLng,
      totalScore,
      grade,
      verdict,
      elevationM,
      minDistM,
      nearestFloodName: nearestFlood ? nearestFlood.name : 'Không có',
      floodScore: floodScore35,
      mobilityScore,
      infraScore,
      lifestyleScore,
      airScore,
      stableAqi,
      stablePm25,
      evNearCount,
      sheltersNearCount: sheltersNear.length,
      foodNearCount
    };

    if (typeof window !== 'undefined' && window.moveSafeLogger) {
      window.moveSafeLogger.log({
        category: 'property',
        title: `Chấm điểm An cư 5 Trụ cột & Không khí: ${targetName}`,
        source: 'js/app.js :: evaluatePropertyScore()',
        durationMs: 45,
        status: totalScore >= 75 ? 'success' : 'warning',
        input: {
          targetName,
          lat: targetLat,
          lng: targetLng,
          city: targetCity,
          satelliteElevationM: elevationM,
          avg3dAqi: stableAqi,
          avg3dPm25: stablePm25,
          totalFloodSpotsScanned: allFloodSpots.length,
          nearestFloodSpot: nearestFlood ? { name: nearestFlood.name, distM: minDistM } : null
        },
        steps: [
          {
            stepName: 'Trụ cột 1: Chống ngập & Cốt nền DEM vệ tinh (Tối đa 35đ)',
            formulaOrRule: `minDistM=${minDistM}m, elevation=+${elevationM}m (isElevated=${isElevated}, isVeryLow=${isVeryLow})`,
            detail: `Đạt ${floodScore35}/35 điểm (có ${floodWithin800m} điểm ngập trong 850m).`,
            metrics: { floodScore: floodScore35, minDistM, elevationM, floodWithin800m }
          },
          {
            stepName: 'Trụ cột 2: Giao thông & Công trường 1.2km (Tối đa 20đ)',
            formulaOrRule: 'scaled from 25 - jamsNear*4 - worksNear*3',
            detail: `Ghi nhận ${jamsNear} điểm kẹt xe, ${worksNear} công trường -> ${mobilityScore}/20 điểm.`,
            metrics: { mobilityScore, jamsNear, worksNear }
          },
          {
            stepName: 'Trụ cột 3: Hạ tầng EV 1.5km & Điểm trú mưa 2.5km (Tối đa 15đ)',
            formulaOrRule: 'scaled EV + high-ground shelters',
            detail: `Có ${evNearCount} trạm sạc EV và ${sheltersNear.length} điểm gửi xe cao ráo -> ${infraScore}/15 điểm.`,
            metrics: { infraScore, evNearCount, sheltersNear: sheltersNear.length }
          },
          {
            stepName: 'Trụ cột 4: Tiện ích Ẩm thực/TTTM 1.8km (Tối đa 15đ)',
            formulaOrRule: 'min(15, 8 + min(7, foodNearCount))',
            detail: `Có ${foodNearCount} điểm dịch vụ xung quanh -> ${lifestyleScore}/15 điểm.`,
            metrics: { lifestyleScore, foodNearCount }
          },
          {
            stepName: 'Trụ cột 5: Chất lượng Không khí TB 3 ngày & Thoáng khí (Tối đa 15đ)',
            formulaOrRule: 'tier(avg3dAqi) - min(3, jamsNear)',
            detail: `US AQI TB 3 ngày ~${stableAqi} (PM2.5 ${stablePm25} µg/m³) -> ${airScore}/15 điểm.`,
            metrics: { airScore, stableAqi, stablePm25 }
          },
          {
            stepName: 'Bước 6: Áp dụng Trần điểm cứng (Hard Ceilings)',
            formulaOrRule: '<350m: max 54 | <600m & !elevated: max 63 | <1000m & veryLow: max 72',
            detail: `Tổng hợp cuối cùng: ${totalScore}/100 (Hạng ${grade}).`
          }
        ],
        output: this._lastPropertyEvaluation
      });
    }

    this._lastPropertyReportText = `[PHIẾU KHẢO SÁT AN CƯ & MẶT BẰNG - MOVESAFE VN]\n- Địa điểm: ${targetName} (${targetLat.toFixed(5)}, ${targetLng.toFixed(5)})\n- Tổng điểm: ${totalScore}/100 (Hạng ${grade} - ${verdict})\n- Cốt nền vệ tinh: +${elevationM}m | Không khí TB 3 ngày: US AQI ${stableAqi} (${airCatProp.label})\n- Khoảng cách tới rốn ngập lịch sử gần nhất: ${minDistM}m (${nearestFlood?.name || 'Không có'})\n- Bán kính 1.5km: ${evNearCount} Trạm sạc EV, ${sheltersNear.length} Điểm gửi xe cao ráo, ${foodNearCount} Tiện ích ẩm thực/TTTM.`;

    bodyEl.innerHTML = `
      <div class="prop-score-hero">
        <div class="prop-score-circle" style="background: ${gradeColor};">
          <span class="prop-score-num">${totalScore}</span>
          <span class="prop-score-grade">HẠNG ${grade}</span>
        </div>
        <div>
          <div style="font-size: 15px; font-weight: 800; color: #0f172a; margin-bottom: 4px;">${targetName}</div>
          <div style="font-size: 13px; font-weight: 700; color: ${gradeColor}; margin-bottom: 4px;">${verdict}</div>
          <div style="font-size: 12px; color: #475569;">
            Cốt nền vệ tinh (DEM NASA): <strong>+${elevationM}m</strong> • Cách rốn ngập gần nhất: <strong>${minDistM < 1000 ? minDistM + 'm' : (minDistM / 1000).toFixed(2) + ' km'}</strong>
          </div>
        </div>
      </div>

      <div class="prop-score-grid">
        <div class="prop-metric-card">
          <div class="prop-metric-head">
            <span>1. An toàn Chống ngập & Cốt nền</span>
            <span class="prop-metric-pts">${floodScore35}/35 đ</span>
          </div>
          <div class="prop-metric-desc">
            Độ cao địa hình đạt <strong>+${elevationM}m</strong>. Rốn ngập lịch sử gần nhất là <em>${nearestFlood ? nearestFlood.name : 'Không có'}</em> (cách <strong>${minDistM}m</strong>).
          </div>
        </div>

        <div class="prop-metric-card">
          <div class="prop-metric-head">
            <span>2. Độ Thông thoáng Giao thông</span>
            <span class="prop-metric-pts">${mobilityScore}/20 đ</span>
          </div>
          <div class="prop-metric-desc">
            Quét bán kính 1.2km hiện có <strong>${jamsNear} điểm ùn tắc</strong> và <strong>${worksNear} công trường/rào chắn</strong>. Kết nối thuận lợi ra trục đường chính.
          </div>
        </div>

        <div class="prop-metric-card">
          <div class="prop-metric-head">
            <span>3. Hạ tầng Trạm sạc EV & Trú mưa</span>
            <span class="prop-metric-pts">${infraScore}/15 đ</span>
          </div>
          <div class="prop-metric-desc">
            Bán kính 1.5km có <strong>${evNearCount} trạm sạc/đổi pin xe điện</strong> và <strong>${sheltersNear.length} bãi đỗ xe cao ráo</strong>.
          </div>
        </div>

        <div class="prop-metric-card">
          <div class="prop-metric-head">
            <span>4. Tiện ích Đời sống & Kinh doanh</span>
            <span class="prop-metric-pts">${lifestyleScore}/15 đ</span>
          </div>
          <div class="prop-metric-desc">
            Ghi nhận <strong>${foodNearCount} điểm ẩm thực, TTTM, giải trí</strong> lân cận. Đáp ứng tốt nhu cầu sinh hoạt hoặc lưu lượng khách vãng lai.
          </div>
        </div>

        <div class="prop-metric-card" style="grid-column: 1 / -1;">
          <div class="prop-metric-head">
            <span>5. Chất lượng Không khí & Độ thoáng (TB 3 ngày)</span>
            <span class="prop-metric-pts" style="color:${airCatProp.color};">${airScore}/15 đ</span>
          </div>
          <div class="prop-metric-desc">
            Chỉ số không khí nền 3 ngày đạt <strong style="color:${airCatProp.color};">US AQI ${stableAqi} (${airCatProp.label})</strong>, PM2.5 trung bình <strong>${stablePm25} µg/m³</strong>${jamsNear > 0 ? `, có điều chỉnh giảm nhẹ do ${jamsNear} điểm ùn ứ lân cận` : ''}.
          </div>
        </div>
      </div>

      <div class="prop-advice-box">
        ${rentalAdvice}
      </div>
    `;
  }

  copyPropertyScoreReport() {
    const text = this._lastPropertyReportText || 'Phiếu khảo sát An cư MoveSafe VN';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        this.showToast('Đã sao chép Phiếu Khảo Sát An Cư! Bạn có thể dán vào ghi chú để so sánh các nhà trọ/mặt bằng.', 'success', 4000);
      }).catch(() => {
        prompt('Sao chép phiếu khảo sát:', text);
      });
    } else {
      prompt('Sao chép phiếu khảo sát:', text);
    }
  }

  /**
   * Mục 13: Mở form Báo cáo Cộng đồng và tự động điền sẵn tọa độ + tên đường vừa click trên bản đồ
   */
  openReportAtPOI(lat, lng, title) {
    if (this._tempClickMarker && window.mapEngine?.map) {
      window.mapEngine.map.closePopup();
    }
    const reportModal = document.getElementById('modal-report');
    const locInput = document.getElementById('report-location-name');
    const latInput = document.getElementById('report-lat');
    const lngInput = document.getElementById('report-lng');
    const coordDisplay = document.getElementById('report-coord-display');

    if (locInput) locInput.value = title || '';
    if (latInput) latInput.value = lat;
    if (lngInput) lngInput.value = lng;
    if (coordDisplay) {
      coordDisplay.textContent = `Đã ghim tọa độ từ bản đồ: ${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
      coordDisplay.style.display = 'block';
    }
    reportModal?.classList.add('open');
    this.showToast(`Đã điền sẵn vị trí "${title}" vào biểu mẫu báo cáo!`, 'info', 3000);
  }

  /**
   * Mục 15: Nút "Demo Né ngập 1-Click" ngay trên Thanh Giả lập (#gm-simulation-banner)
   * Tự động lấy rốn ngập sâu nhất đang giả lập, tạo Điểm Đi (A) và Điểm Đến (B) ở 2 đầu rốn ngập để trình diễn thuật toán
   */
  async triggerOneClickFloodDemo() {
    if (!this.isSimulationMode) {
      this.setSimulationMode(true, false);
    }
    const simFloods = this.getSimulatedFloods(this.currentCity);
    if (!simFloods || simFloods.length === 0) return;

    // Chọn rốn ngập sâu nhất (đảm bảo >= 35cm để cả xe máy & ô tô đều phải bẻ lái né ngập)
    const deepest = simFloods.reduce((max, f) => (f.depth_cm > max.depth_cm ? f : max), simFloods[0]);
    if (deepest.depth_cm < 35) {
      deepest.depth_cm = 42;
      deepest.danger_level = 'critical';
      deepest.passable_motorbike = false;
      deepest.passable_car = false;
      this.renderAllData();
    }

    // Đặt Điểm đi (A) và Điểm đến (B) cách rốn ngập ~900m ở hai phía đối diện để tuyến ngắn nhất cắt ngang qua rốn ngập
    const deltaLat = 0.0065;
    const deltaLng = 0.0065;
    const originLat = Number((deepest.lat - deltaLat).toFixed(5));
    const originLng = Number((deepest.lng - deltaLng).toFixed(5));
    const destLat = Number((deepest.lat + deltaLat).toFixed(5));
    const destLng = Number((deepest.lng + deltaLng).toFixed(5));

    const shortFloodName = deepest.name.split('(')[0].trim();
    const originTitle = `Điểm xuất phát A (Trước ${shortFloodName})`;
    const destTitle = `Điểm đích B (Sau ${shortFloodName})`;

    this.toggleDirectionsPanel(true);

    const originInput = document.getElementById('gm-route-origin');
    const destInput = document.getElementById('gm-route-dest');
    if (originInput && destInput) {
      originInput.value = originTitle;
      originInput.dataset.lat = String(originLat);
      originInput.dataset.lng = String(originLng);
      this.routeLocations.origin = { title: originTitle, fullAddress: originTitle, lat: originLat, lng: originLng };

      destInput.value = destTitle;
      destInput.dataset.lat = String(destLat);
      destInput.dataset.lng = String(destLng);
      this.routeLocations.destination = { title: destTitle, fullAddress: destTitle, lat: destLat, lng: destLng };
    }

    this.showToast(`Đang trình diễn Demo Né ngập qua "${shortFloodName}" (Ngập sâu ${deepest.depth_cm}cm)...`, 'warning', 4500);
    await this.calculateSmartRoute();
  }

  // ==================== GVHD UPGRADE: VIA WAYPOINT, SMART EV SEARCH & COMMUTE HUD ====================

  clearViaWaypoint(recalculate = true) {
    const viaInput = document.getElementById('gm-route-via');
    const clearBtn = document.getElementById('btn-clear-via');
    if (viaInput) viaInput.value = '';
    if (clearBtn) clearBtn.style.display = 'none';
    if (this._viaWaypointMarker && window.mapEngine?.map) {
      window.mapEngine.map.removeLayer(this._viaWaypointMarker);
      this._viaWaypointMarker = null;
    }
    this.currentViaWaypoint = null;
    if (recalculate && this.routeLocations?.origin && this.routeLocations?.destination) {
      this.calculateSmartRoute();
    }
  }

  /**
   * Nhận diện ý định tìm trạm sạc theo ngữ cảnh địa lý ("trạm sạc quanh chợ xuân mai")
   * hoặc theo GPS hiện tại ("trạm sạc gần đây")
   */
  parseEVSearchIntent(rawQuery = '') {
    const clean = String(rawQuery || '').trim().normalize('NFC');
    const lower = clean.toLowerCase();
    const noAcc = this.geocoder && typeof this.geocoder.removeAccents === 'function'
      ? this.geocoder.removeAccents(lower)
      : lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

    const hasEVKeyword = /(tram sac|diem sac|cho sac|sac xe|sac dien|pin xe|doi pin|vinfast|selex|eboost|\bev\b|e-scooter|escooter)/.test(noAcc);
    if (!hasEVKeyword) {
      return { isEVIntent: false, isNearbyGPS: false, anchorText: '' };
    }

    const isNearbyGPS = /(gan day|gan toi|quanh day|xung quanh toi|gan nhat|o dau gan)/.test(noAcc);

    let anchorText = '';
    const relMatch = clean.match(/(?:quanh|gần|gan|ở|tai|tại|khu vực|khu vuc|cạnh|canh|ngay|vùng|vung|around|near)\s+(.+)$/i);
    if (relMatch && relMatch[1]) {
      const candidate = relMatch[1].trim().replace(/^["']|["']$/g, '');
      const candNoAcc = (this.geocoder?.removeAccents ? this.geocoder.removeAccents(candidate.toLowerCase()) : candidate.toLowerCase());
      if (!/^(day|toi|minh|ban|vi tri nay|hien tai)$/.test(candNoAcc)) {
        anchorText = candidate;
      }
    }

    if (!anchorText && !isNearbyGPS) {
      const stripped = noAcc
        .replace(/^(tim|tim kiem|kiem|tra|co|nhung|cac|danh sach)?\s*/i, '')
        .replace(/(tram sac|diem sac|cho sac|sac xe dien|sac o to dien|sac xe may dien|xe dien|doi pin|vinfast|selex|eboost|o to|xe may|gan|quanh|khu vuc|tai|o)\s*/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (stripped.length >= 3) {
        anchorText = stripped;
      }
    }

    return {
      isEVIntent: true,
      isNearbyGPS: isNearbyGPS || !anchorText,
      anchorText,
      rawQuery: clean
    };
  }

  async resolveEVAnchorLocation(anchorText) {
    if (!anchorText) return null;
    if (this.geocoder && typeof this.geocoder.searchLocalIndex === 'function') {
      const localMatches = this.geocoder.searchLocalIndex(anchorText, this.currentCity || 'hanoi', null, 5);
      const nonEv = localMatches.find(m => m.type !== 'ev') || localMatches[0];
      if (nonEv && Number.isFinite(nonEv.lat) && Number.isFinite(nonEv.lng)) {
        return {
          title: nonEv.title || anchorText,
          subtitle: nonEv.fullAddress || nonEv.subtitle || anchorText,
          lat: nonEv.lat,
          lng: nonEv.lng,
          source: nonEv.source || 'local-index'
        };
      }
    }
    if (this.geocoder && typeof this.geocoder.searchAddresses === 'function') {
      const remote = await this.geocoder.searchAddresses(anchorText, {
        city: this.currentCity || 'hanoi',
        limit: 5
      });
      if (Array.isArray(remote) && remote.length > 0) {
        const best = remote.find(m => m.type !== 'ev') || remote[0];
        return {
          title: best.title || anchorText,
          subtitle: best.fullAddress || best.subtitle || anchorText,
          lat: best.lat,
          lng: best.lng,
          source: best.source || 'multi-engine-geocoder'
        };
      }
    }
    return null;
  }

  rankEVStationsAround(lat, lng, options = {}) {
    const {
      radiusKm = 15,
      limit = 15,
      filterType = 'all'
    } = options;

    const mapEV = (window.mapEngine && Array.isArray(window.mapEngine.evStations) && window.mapEngine.evStations.length > 0)
      ? window.mapEngine.evStations
      : ((window.mapEngine && window.mapEngine._evStationsData) || []);
    const allEV = mapEV.length > 0 ? mapEV : (window.MOVE_SAFE_EV_STATIONS || []);
    const floods = (typeof this.getCurrentFloods === 'function' ? this.getCurrentFloods() : []) ||
      (window.mapEngine && window.mapEngine._lastFloodPoints) || window.currentFloodPoints || [];

    const enriched = [];
    for (const st of allEV) {
      if (!Number.isFinite(st.lat) || !Number.isFinite(st.lng)) continue;
      const distKm = this._calcDistanceKm(lat, lng, st.lat, st.lng);
      if (distKm > radiusKm) continue;

      const isPureSwap = st.stationKind === 'battery_swap' || (
        st.stationKind !== 'charging' &&
        (st.maxPowerKw || 0) <= 15 &&
        !(Array.isArray(st.connectors) && st.connectors.some(c => /ccs|type\s*2|chademo/i.test(String(c?.type || '')))) &&
        (st.supportsBatterySwap === true || /selex|tủ đổi pin|trạm đổi pin|trạm tđp/i.test(`${st.name} ${st.operator}`))
      );
      const isEscooter = Boolean(
        isPureSwap ||
        st.supportsEscooter ||
        st.supportsBatterySwap ||
        (Array.isArray(st.vehicleTypes) && st.vehicleTypes.some(v => v === 'ebike' || v === 'escooter')) ||
        /selex|e-scooter|xe máy điện|đổi pin/i.test(`${st.name} ${st.operator} ${JSON.stringify(st.connectors || '')}`)
      );
      const hasExplicitTypes = Array.isArray(st.vehicleTypes) && st.vehicleTypes.length > 0;
      const isPureEscooterOnly = isPureSwap || (isEscooter && (
        (hasExplicitTypes && !st.vehicleTypes.includes('ecar')) ||
        (!hasExplicitTypes && (st.maxPowerKw || 0) <= 15 && /selex|e-scooter|xe máy điện|đổi pin/i.test(`${st.name} ${st.operator}`))
      ));
      const isEcar = !isPureEscooterOnly && (
        st.stationKind === 'charging' ||
        !hasExplicitTypes ||
        st.vehicleTypes.includes('ecar') ||
        (st.maxPowerKw || 0) >= 20
      );
      const isFast = !isPureSwap && ((st.maxPowerKw || 0) >= 60 || Boolean(st.isFastCharge));

      if (filterType === 'ecar' && !isEcar) continue;
      if (filterType === 'escooter' && !isEscooter) continue;
      if (filterType === 'fast' && !isFast) continue;

      const nearbyFlood = floods.find(f => (f.depth_cm || 0) >= 15 && this._calcDistanceKm(st.lat, st.lng, f.lat, f.lng) <= 0.25);
      const distScore = Math.max(0, 100 - distKm * 6);
      const floodPenalty = nearbyFlood ? 30 : 0;
      const confidencePct = Math.min(99.5, Math.max(85, Number((98.2 - distKm * 0.45 - (nearbyFlood ? 4 : 0)).toFixed(1))));

      enriched.push({
        ...st,
        _distKm: distKm,
        _isEscooter: isEscooter,
        _isEcar: isEcar,
        _isFast: isFast,
        _floodDanger: Boolean(nearbyFlood),
        _floodDepthCm: nearbyFlood ? nearbyFlood.depth_cm : 0,
        _score: distScore - floodPenalty,
        _confidencePct: confidencePct
      });
    }

    const trusted = enriched.filter(s => s.geoQuality !== 'needs_review');
    const finalPool = trusted.length >= 5 ? trusted : enriched;
    finalPool.sort((a, b) => {
      const qa = a.geoQuality === 'needs_review' ? 1 : 0;
      const qb = b.geoQuality === 'needs_review' ? 1 : 0;
      return qa - qb || a._distKm - b._distKm || b._score - a._score;
    });
    return finalPool.slice(0, limit);
  }

  async executeEVContextualSearch(rawQuery, preParsedIntent = null) {
    const startTime = performance.now();
    const intent = preParsedIntent || this.parseEVSearchIntent(rawQuery);
    let anchor = null;

    if (intent.anchorText) {
      anchor = await this.resolveEVAnchorLocation(intent.anchorText);
    }

    if (!anchor) {
      const gpsLatLng = window.mapEngine && window.mapEngine._userLocation;
      if (gpsLatLng && Number.isFinite(gpsLatLng.lat) && Number.isFinite(gpsLatLng.lng)) {
        anchor = {
          title: 'Vị trí GPS hiện tại của bạn',
          subtitle: `${gpsLatLng.lat.toFixed(5)}, ${gpsLatLng.lng.toFixed(5)}`,
          lat: gpsLatLng.lat,
          lng: gpsLatLng.lng,
          source: 'gps-device'
        };
      } else if (!intent.requireGPS && this.routeLocations?.origin && Number.isFinite(this.routeLocations.origin.lat)) {
        anchor = {
          title: this.routeLocations.origin.title || 'Điểm xuất phát hiện tại',
          subtitle: this.routeLocations.origin.fullAddress || '',
          lat: this.routeLocations.origin.lat,
          lng: this.routeLocations.origin.lng,
          source: 'route-origin'
        };
      } else if (!intent.requireGPS && window.mapEngine?.map) {
        const c = window.mapEngine.map.getCenter();
        anchor = {
          title: 'Trung tâm bản đồ đang xem',
          subtitle: `${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}`,
          lat: c.lat,
          lng: c.lng,
          source: 'map-center'
        };
      }
    }

    if (!anchor) {
      if (intent.requireGPS) {
        this.openEVLocationRequiredModal('unavailable');
      } else {
        this.showToast('Chưa xác định được tọa độ tâm tìm kiếm trạm sạc.', 'warning', 3500);
      }
      return [];
    }

    const results = this.rankEVStationsAround(anchor.lat, anchor.lng, { radiusKm: 18, limit: 20 });
    this._evFinderContext = { anchor, query: rawQuery, results };

    if (window.mapEngine) {
      if (typeof window.mapEngine.setEVDisplayMode === 'function') {
        window.mapEngine.setEVDisplayMode('nearby', { lat: anchor.lat, lng: anchor.lng, radiusKm: 2.5, maxMarkers: 20 });
      }
      if (typeof window.mapEngine.toggleEV === 'function') {
        await window.mapEngine.toggleEV(true, false);
      }
    }
    if (typeof this.syncEVDrawerUI === 'function') {
      this.syncEVDrawerUI(true, 'nearby');
    }
    if (window.mapEngine?.map) {
      window.mapEngine.map.flyTo([anchor.lat, anchor.lng], results.length && results[0]._distKm <= 2 ? 14 : 13, { duration: 0.9 });
    }

    this.openEVStationFinderPanel(anchor, results, rawQuery);

    if (window.moveSafeLogger && typeof window.moveSafeLogger.log === 'function') {
      window.moveSafeLogger.log({
        category: 'ev',
        title: `Tìm trạm sạc quanh "${anchor.title}" (${results.length} trạm đạt chuẩn)`,
        source: `app.js :: executeEVContextualSearch (${anchor.source})`,
        durationMs: Math.round(performance.now() - startTime),
        input: {
          query: rawQuery,
          anchorName: anchor.title,
          anchorCoords: { lat: anchor.lat, lng: anchor.lng },
          source: anchor.source
        },
        steps: [
          {
            stepName: '1. Phân tích ý định & Neo địa danh',
            formulaOrRule: 'parseEVSearchIntent + resolveEVAnchorLocation',
            detail: `Trích xuất cụm neo "${intent.anchorText || 'GPS/Hiện tại'}" -> (${anchor.lat.toFixed(4)}, ${anchor.lng.toFixed(4)})`
          },
          {
            stepName: '2. Tính khoảng cách Haversine & Rà soát ngập 250m',
            formulaOrRule: 'Haversine(d) + FloodBuffer(250m, depth >= 15cm)',
            detail: `Quét toàn bộ kho ${((window.mapEngine && window.mapEngine._evStationsData) || window.MOVE_SAFE_EV_STATIONS || []).length || 171} trạm EV/e-Scooter, xếp hạng tăng dần theo cự ly thực`
          }
        ],
        output: {
          matchedCount: results.length,
          nearestStation: results[0] ? `${results[0].name} (${(results[0]._distKm * 1000).toFixed(0)}m)` : null,
          precisionEstimate: results.length ? `${results[0]._confidencePct}%` : '0%'
        }
      });
    }

    return results;
  }

  openEVStationFinderPanel(anchor, stations, queryText = '') {
    const drawer = document.getElementById('gm-ev-finder-drawer');
    const titleEl = document.getElementById('ev-finder-title');
    const subEl = document.getElementById('ev-finder-subtitle');
    if (!drawer) return;

    this._evFinderContext = { anchor, results: stations, query: queryText };
    if (titleEl) {
      titleEl.textContent = `Trạm sạc quanh ${anchor?.title || 'vị trí của bạn'}`.normalize('NFC');
    }
    if (subEl) {
      const topDist = stations[0]
        ? (stations[0]._distKm < 1 ? `${Math.round(stations[0]._distKm * 1000)}m` : `${stations[0]._distKm.toFixed(1)}km`)
        : '—';
      subEl.textContent = `${stations.length} trạm EV & e-Scooter • Gần nhất ${topDist} • Kiểm định ngập 250m`.normalize('NFC');
    }

    drawer.style.display = 'flex';
    this.renderEVFinderList();
  }

  renderEVFinderList() {
    const listEl = document.getElementById('ev-finder-list');
    if (!listEl || !this._evFinderContext) return;
    const { anchor } = this._evFinderContext;
    const filter = this._evFinderFilter || 'all';

    const stations = this.rankEVStationsAround(anchor.lat, anchor.lng, {
      radiusKm: 20,
      limit: 20,
      filterType: filter
    });

    if (!stations.length) {
      listEl.innerHTML = `
        <div class="ev-station-card">
          <div class="ev-card-name">Chưa có trạm phù hợp bộ lọc trong bán kính 20km</div>
          <div class="ev-card-addr">Hãy chuyển sang bộ lọc "Tất cả trạm" để xem cả trạm Ô tô điện và tủ đổi pin Xe máy điện.</div>
        </div>`;
      return;
    }

    listEl.innerHTML = stations.map(st => {
      const distText = st._distKm < 1 ? `${Math.round(st._distKm * 1000)} m` : `${st._distKm.toFixed(2)} km`;
      const floodBadge = st._floodDanger
        ? `<span class="ev-tag warn">Cần lưu ý ngập (${st._floodDepthCm}cm)</span>`
        : `<span class="ev-tag safe">An toàn ngập 250m</span>`;
      const typeTag = st.stationKind === 'battery_swap'
        ? '<span class="ev-tag">Tủ đổi pin xe máy điện</span>'
        : (st._isEscooter && st._isEcar
          ? (st.supportsBatterySwap ? '<span class="ev-tag">Ô tô EV + Đổi pin</span>' : '<span class="ev-tag">Ô tô EV + e-Scooter</span>')
          : (st._isEscooter ? '<span class="ev-tag">Xe máy điện / Đổi pin</span>' : '<span class="ev-tag">Ô tô điện EV</span>'));
      const availInfo = (window.mapEngine && typeof window.mapEngine.estimateEVPortAvailability === 'function')
        ? window.mapEngine.estimateEVPortAvailability(st)
        : { available: Math.max(1, Math.floor((st.totalPoints || 2) / 2)), total: Math.max(1, st.totalPoints || 2) };
      const availTag = `<span class="ev-tag">Trống ~${availInfo.available}/${availInfo.total} trụ (Mô phỏng)</span>`;
      const safeName = String(st.name || '').replace(/'/g, "\\'");

      return `
        <article class="ev-station-card">
          <div class="ev-card-top">
            <div class="ev-card-name">${st.name}</div>
            <span class="ev-card-dist">${distText}</span>
          </div>
          <div class="ev-card-addr">${st.address || ''}</div>
          <div class="ev-card-tags">
            <span class="ev-tag power">${st.maxPowerKw || 60} kW • ${st.operator || 'EV'}</span>
            ${typeTag}
            ${availTag}
            ${floodBadge}
          </div>
          <div class="ev-card-actions">
            <button type="button" class="ev-card-btn primary" onclick="window.appState.routeToLocation(${st.lat}, ${st.lng}, '${safeName}'); window.appState.closeEVStationFinderPanel();">Đi thẳng tới đây</button>
            <button type="button" class="ev-card-btn via" onclick="window.appState.insertWaypointToRoute(${st.lat}, ${st.lng}, '${safeName}'); window.appState.closeEVStationFinderPanel();">+ Ghé sạc giữa đường</button>
          </div>
        </article>`;
    }).join('');
  }

  closeEVStationFinderPanel() {
    const drawer = document.getElementById('gm-ev-finder-drawer');
    if (drawer) drawer.style.display = 'none';
  }

  toggleCommuteHud(forceState = null) {
    const hud = document.getElementById('gm-commute-hud');
    if (!hud) return;
    const isVisible = hud.style.display !== 'none';
    const nextVisible = forceState !== null ? Boolean(forceState) : !isVisible;
    hud.style.display = nextVisible ? 'block' : 'none';
    if (nextVisible) {
      const instr = document.getElementById('hud-next-instruction');
      const meta = document.getElementById('hud-route-meta');
      if (instr && this.routeLocations?.destination) {
        instr.textContent = `Đang dẫn đường tới: ${this.routeLocations.destination.title || 'Điểm đến'}`;
      }
      if (meta) {
        const hudAq = this._getEffectiveDisplayedAqi(this.latestCityAirQuality);
        const aqHudStr = (hudAq && hudAq.aqi >= 101) ? ` • AQI ${Math.round(hudAq.aqi)}` : '';
        meta.textContent = this.currentViaWaypoint
          ? `Có ghé qua: ${this.currentViaWaypoint.title} • Giám sát ngập 24/7${aqHudStr}`
          : `Giám sát ngập & an toàn 24/7${aqHudStr}`;
      }
      this.showToast('Đã bật Chế độ Di chuyển Rảnh tay (HUD) cho Smartphone', 'info', 2500);
    }
  }

  closeEVLocationRequiredModal() {
    const modal = document.getElementById('modal-ev-location-required');
    if (modal) modal.classList.remove('open');
  }

  openEVLocationRequiredModal(reason = 'denied') {
    const modal = document.getElementById('modal-ev-location-required');
    const msgEl = document.getElementById('ev-loc-req-message');
    if (msgEl) {
      const reasonMessages = {
        denied: 'Quyền truy cập vị trí trên trình duyệt đang tắt hoặc bị từ chối. Hãy bật quyền Vị trí cho trang web để sử dụng "Trạm sạc theo vị trí".',
        unavailable: 'Không thể lấy vị trí GPS (dịch vụ Vị trí trên thiết bị có thể đang tắt). Hãy bật Vị trí rồi thử lại.',
        timeout: 'Hết thời gian chờ tín hiệu GPS. Hãy kiểm tra Vị trí trên thiết bị đang bật và thử lại.',
        unsupported: 'Trình duyệt hiện tại không hỗ trợ định vị GPS.'
      };
      msgEl.textContent = reasonMessages[reason] || reasonMessages.denied;
    }

    if (!modal) {
      this.showToast('Vui lòng bật vị trí (GPS) trên trình duyệt/thiết bị để mở "Trạm sạc theo vị trí".', 'warning', 4000);
      return;
    }

    if (!this._evLocModalBound) {
      this._evLocModalBound = true;
      document.getElementById('btn-ev-loc-req-close')?.addEventListener('click', () => this.closeEVLocationRequiredModal());
      document.getElementById('btn-ev-loc-req-x')?.addEventListener('click', () => this.closeEVLocationRequiredModal());
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closeEVLocationRequiredModal();
      });
      document.getElementById('btn-ev-loc-req-retry')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const labelSpan = btn.querySelector('span');
        const oldLabel = labelSpan ? labelSpan.textContent : '';
        btn.disabled = true;
        if (labelSpan) labelSpan.textContent = 'Đang kiểm tra vị trí...';
        try {
          const ok = await this.locateAndFindNearestEV({ requireGPS: true, fromModal: true });
          if (ok) {
            this.closeEVLocationRequiredModal();
          }
        } finally {
          btn.disabled = false;
          if (labelSpan && oldLabel) labelSpan.textContent = oldLabel;
        }
      });
    }

    modal.classList.add('open');
  }

  async locateAndFindNearestEV(options = {}) {
    const { requireGPS = false } = options || {};

    if (requireGPS && navigator.permissions && typeof navigator.permissions.query === 'function') {
      try {
        const perm = await navigator.permissions.query({ name: 'geolocation' });
        if (perm.state === 'denied') {
          if (window.mapEngine) window.mapEngine._userLocation = null;
          this.openEVLocationRequiredModal('denied');
          return false;
        }
      } catch (_e) { }
    }

    if (!navigator.geolocation) {
      if (requireGPS) {
        if (window.mapEngine) window.mapEngine._userLocation = null;
        this.openEVLocationRequiredModal('unsupported');
        return false;
      }
      await this.executeEVContextualSearch('trạm sạc gần đây');
      return true;
    }

    this.showToast('Đang xác định vị trí GPS của bạn...', 'info', 2000);
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          if (window.mapEngine) {
            window.mapEngine._userLocation = { lat, lng };
          }
          this.closeEVLocationRequiredModal();
          await this.executeEVContextualSearch('trạm sạc gần đây', {
            isEVIntent: true,
            isNearbyGPS: true,
            requireGPS,
            anchorText: '',
            rawQuery: 'trạm sạc gần đây'
          });
          resolve(true);
        },
        async (err) => {
          if (requireGPS) {
            if (window.mapEngine) window.mapEngine._userLocation = null;
            const reason = err?.code === 1 ? 'denied' : (err?.code === 3 ? 'timeout' : 'unavailable');
            this.openEVLocationRequiredModal(reason);
            resolve(false);
            return;
          }
          await this.executeEVContextualSearch('trạm sạc gần đây');
          resolve(true);
        },
        { enableHighAccuracy: true, timeout: 4500, maximumAge: requireGPS ? 0 : 15000 }
      );
    });
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    window.appState = new GoogleMapsApp();
    window.appState.init();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GoogleMapsApp };
}
