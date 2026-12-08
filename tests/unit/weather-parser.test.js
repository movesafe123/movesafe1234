/**
 * ============================================================================
 * MOVESAFE VN - AUTOMATED TEST SUITE: UNIT TESTING
 * Module: Weather Parser & Meteorological Service
 * Reference Prefix: TC-WTH (Weather & Climate)
 * ============================================================================
 */

const { describe, it, beforeEach } = require('node:test');
const assert = require('assert');
const WeatherService = require('../../js/weather-service');

describe('Module TC-WTH: Weather Parser & Meteorological Services', () => {
  let weather;

  beforeEach(() => {
    weather = new WeatherService();
  });

  // TC-WTH-001: Giải mã mã WMO (World Meteorological Organization)
  it('[TC-WTH-001] WMO weather codes are parsed into accurate Vietnamese text', () => {
    // Code 0: Trời quang đãng
    assert.strictEqual(weather.getWmoDescription(0, true), 'Trời quang đãng, nắng nhẹ');
    assert.strictEqual(weather.getWmoDescription(0, false), 'Trời quang mây, tạnh ráo');

    // Code 2-3: Nhiều mây
    assert.strictEqual(weather.getWmoDescription(2, true), 'Có mây rải rác');
    assert.strictEqual(weather.getWmoDescription(3, false), 'Nhiều mây về đêm');

    // Code 51-55: Mưa phùn
    assert.strictEqual(weather.getWmoDescription(53, true), 'Mưa phùn hạt nhỏ');

    // Code 61-65: Mưa rào
    assert.strictEqual(weather.getWmoDescription(63, true), 'Mưa rào từ nhẹ đến vừa');

    // Code 80-82: Mưa to dông sét
    assert.strictEqual(weather.getWmoDescription(81, true), 'Mưa rào rất to, dông sét');

    // Code 95+: Dông sấm sét nguy hiểm
    assert.strictEqual(weather.getWmoDescription(95, true), 'Dông kèm sấm chớp nguy hiểm');
  });

  // TC-WTH-002: Chu kỳ ngày / đêm tránh hiển thị mặt trời ban đêm
  it('[TC-WTH-002] Prevents daylight sun rendering during night hours', () => {
    const dayDesc = weather.getWmoDescription(0, true);
    const nightDesc = weather.getWmoDescription(0, false);

    assert.ok(dayDesc.includes('nắng') || dayDesc.includes('quang đãng'));
    assert.ok(nightDesc.includes('về đêm') || nightDesc.includes('quang mây') || nightDesc.includes('tạnh ráo'));
    assert.strictEqual(nightDesc.includes('nắng'), false, 'Night weather must not state sunny');
  });

  // TC-WTH-003: Phân loại rủi ro ngập theo lượng mưa 1 giờ
  it('[TC-WTH-003] Flood risk calculation aligns with urban drainage capacity', () => {
    // Lượng mưa = 0mm -> An toàn, khô ráo
    const safeRisk = weather.calculateFloodRisk(0);
    assert.strictEqual(safeRisk.level, 'safe');
    assert.strictEqual(safeRisk.badgeClass, 'badge-safe');

    // Lượng mưa nhỏ < 15mm/h -> Chú ý
    const lowRisk = weather.calculateFloodRisk(8.5);
    assert.strictEqual(lowRisk.level, 'caution');

    // Lượng mưa trung bình 10 - 24mm/h -> Nguy cơ ngập vừa
    const medRisk = weather.calculateFloodRisk(15);
    assert.strictEqual(medRisk.level, 'warning');

    // Lượng mưa lớn >= 25mm/h -> Nguy cơ ngập úng nghiêm trọng
    const highRisk = weather.calculateFloodRisk(30);
    assert.strictEqual(highRisk.level, 'danger');
    assert.ok(highRisk.text.includes('Ngập sâu') || highRisk.text.includes('Nguy cơ ngập'));
  });

  // TC-WTH-004: Tính toàn vẹn của danh sách trạm quan trắc đô thị
  it('[TC-WTH-004] Presets contain rich station coordinates for Hanoi, HCM and Danang', () => {
    const presets = weather.stationPresets;
    
    assert.ok(Array.isArray(presets.hanoi), 'Hanoi presets must be an array');
    assert.ok(presets.hanoi.length >= 5, 'Hanoi must have at least 5 key ward presets');

    assert.ok(Array.isArray(presets.hcm), 'HCM presets must be an array');
    assert.strictEqual(presets.hcm.length, 10, 'HCM presets must have 10 districts');

    assert.ok(Array.isArray(presets.danang), 'Danang presets must be an array');
    assert.strictEqual(presets.danang.length, 6, 'Danang presets must have 6 districts');

    // Kiểm tra cấu trúc mỗi trạm
    const sample = presets.hcm[0];
    assert.ok(sample.id);
    assert.ok(sample.ward);
    assert.ok(typeof sample.lat === 'number' && sample.lat > 0);
    assert.ok(typeof sample.lng === 'number' && sample.lng > 0);
    assert.ok(Array.isArray(sample.mainStreets));
  });

  // TC-WTH-005: Tính toán Chỉ số Thoải Mái Khi Đi Đường (Commute Comfort & 15P Nowcasting)
  it('[TC-WTH-005] getCommuteComfortData provides Road RealFeel, CCI score, and 15P timeline', async () => {
    const data = await weather.getCommuteComfortData(21.0285, 105.8542, 'Hà Nội');
    
    assert.ok(typeof data.comfortScore === 'number' && data.comfortScore >= 0 && data.comfortScore <= 100, 'CCI Score phải từ 0 đến 100');
    assert.ok(typeof data.roadRealFeel === 'number', 'roadRealFeel phải là số');
    assert.ok(typeof data.uvIndex === 'number', 'uvIndex phải là số');
    assert.ok(typeof data.humidity === 'number', 'humidity phải là số');
    assert.ok(typeof data.windSpeed === 'number', 'windSpeed phải là số');
    assert.ok(data.comfortStatus, 'Thiếu comfortStatus');
    assert.ok(data.commuteAdvice, 'Thiếu commuteAdvice');
    assert.ok(Array.isArray(data.gearList) && data.gearList.length >= 2, 'gearList phải có ít nhất 2 trang bị');
    assert.ok(Array.isArray(data.timeline15), 'timeline15 phải là mảng');
  });

  // TC-WTH-006: Kiểm tra giao diện Modal Trải Nghiệm Thoải Mái Đi Đường trong index.html
  it('[TC-WTH-006] index.html contains Commute Comfort modal and required interactive elements', () => {
    const fs = require('fs');
    const path = require('path');
    const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');

    assert.ok(html.includes('id="modal-commute-comfort"'), 'Thiếu id modal-commute-comfort');
    assert.ok(html.includes('id="comfort-score-num"'), 'Thiếu id comfort-score-num');
    assert.ok(html.includes('id="comfort-timeline-chart"'), 'Thiếu id comfort-timeline-chart');
    assert.ok(html.includes('id="comfort-gear-container"'), 'Thiếu id comfort-gear-container');
    assert.ok(html.includes('id="btn-comfort-refresh"'), 'Thiếu id btn-comfort-refresh');
    assert.ok(html.includes('id="btn-comfort-route"'), 'Thiếu id btn-comfort-route');
    assert.ok(html.includes('id="gm-weather-pill"'), 'Thiếu id gm-weather-pill');
  });

  // TC-WTH-007: Trích xuất an toàn lượng mưa đa nguồn & Dự phòng WMO Floor Rain
  it('[TC-WTH-007] extractSafeRain accurately parses precipitation/showers and preserves tropical convective rain', () => {
    // 1. Trường hợp Open-Meteo trả về rain: 0 nhưng precipitation: 4.5 (Mưa rào đối lưu)
    const convectiveSample = { rain: 0, precipitation: 4.5, showers: 3.8, weather_code: 80 };
    assert.strictEqual(weather.extractSafeRain(convectiveSample), 4.5, 'Phải trích xuất được 4.5mm thay vì bị nuốt về 0');

    // 2. Trường hợp chỉ có showers lớn
    const showerSample = { rain: 0, precipitation: 0, showers: 8.2, weather_code: 63 };
    assert.strictEqual(weather.extractSafeRain(showerSample), 8.2, 'Phải ưu tiên giá trị showers lớn nhất');

    // 3. Dự phòng WMO Code: Dông bão nguy hiểm (code 95) nhưng cảm biến lag 0mm -> Gán ngưỡng sàn bảo vệ 15mm
    const stormLagSample = { rain: 0, precipitation: 0, showers: 0, weather_code: 95 };
    assert.strictEqual(weather.extractSafeRain(stormLagSample), 15.0, 'Mã WMO 95 dông bão phải kích hoạt ngưỡng sàn tối thiểu 15mm');

    // 4. Dự phòng WMO Code: Mưa rào rất to (code 81) nhưng cảm biến lag 0.2mm -> Gán ngưỡng sàn bảo vệ 10mm
    const heavyShowerLag = { rain: 0, precipitation: 0.2, showers: 0, weather_code: 81 };
    assert.strictEqual(weather.extractSafeRain(heavyShowerLag), 10.0, 'Mã WMO 81 mưa to phải kích hoạt ngưỡng sàn tối thiểu 10mm');

    // 5. Trời khô ráo hoàn toàn (code 0, mưa 0mm) -> Trả về 0
    const drySample = { rain: 0, precipitation: 0, showers: 0, weather_code: 0 };
    assert.strictEqual(weather.extractSafeRain(drySample), 0, 'Trời khô ráo phải trả về 0');
  });

  // TC-WTH-008: Động cơ Thủy văn Độc lập phía Client tính toán độ sâu ngập chính xác
  it('[TC-WTH-008] computeFloodPointsFromWeather calculates dynamic flood depths and hazard levels on client side', () => {
    const baseFloods = [
      {
        id: 'hsdc-01',
        name: 'Phố Nguyễn Khuyến (Khu vực trước cổng trường Lý Thường Kiệt)',
        city: 'hanoi',
        lat: 21.0268,
        lng: 105.8409,
        base_depth_cm: 35,
        depth_cm: 0,
        danger_level: 'safe'
      }
    ];

    // Trạm thời tiết ngay gần Nguyễn Khuyến có mưa to 28mm/h
    const heavyRainStations = [
      { id: 'st-01', city: 'hanoi', lat: 21.0270, lng: 105.8415, rain1h: 28 }
    ];

    const criticalResult = weather.computeFloodPointsFromWeather(baseFloods, heavyRainStations, 'hanoi');
    assert.strictEqual(criticalResult.length, 1);
    const criticalFlood = criticalResult[0];
    assert.ok(criticalFlood.depth_cm >= 30, 'Độ sâu ngập phải >= 30cm khi mưa 28mm/h');
    assert.strictEqual(criticalFlood.danger_level, 'critical', 'Trạng thái phải là critical');
    assert.strictEqual(criticalFlood.passable_motorbike, false, 'Xe máy không thể qua được');

    // Trạm thời tiết có mưa vừa 12mm/h
    const moderateRainStations = [
      { id: 'st-01', city: 'hanoi', lat: 21.0270, lng: 105.8415, rain1h: 12 }
    ];
    const mediumResult = weather.computeFloodPointsFromWeather(baseFloods, moderateRainStations, 'hanoi');
    const mediumFlood = mediumResult[0];
    assert.ok(mediumFlood.depth_cm >= 15 && mediumFlood.depth_cm <= 28, 'Mưa vừa độ sâu phải từ 15-28cm');
    assert.strictEqual(mediumFlood.danger_level, 'medium');

    // Trạm thời tiết tạnh mưa 0mm/h
    const dryStations = [
      { id: 'st-01', city: 'hanoi', lat: 21.0270, lng: 105.8415, rain1h: 0 }
    ];
    const safeResult = weather.computeFloodPointsFromWeather(baseFloods, dryStations, 'hanoi');
    const safeFlood = safeResult[0];
    assert.strictEqual(safeFlood.depth_cm, 0);
    assert.strictEqual(safeFlood.danger_level, 'safe');
    assert.strictEqual(safeFlood.passable_motorbike, true);
  });

  // TC-WTH-009: Suy luận dự báo 15P & lời khuyên khi đang mưa vs sắp mưa vs hoàng hôn
  it('[TC-WTH-009] getCommuteComfortData avoids contradictory rain advice, cools wet asphalt, and handles 15m WMO floors', async () => {
    const origFetch = global.fetch;
    try {
      // Case A: Đang mưa to (rainNow = 12mm/h) và vẫn mưa tiếp ở +15p
      global.fetch = async () => ({
        ok: true,
        json: async () => ({
          current: {
            time: '2026-07-15T14:00',
            temperature_2m: 29,
            apparent_temperature: 34,
            relative_humidity_2m: 90,
            precipitation: 12,
            rain: 12,
            showers: 0,
            weather_code: 81,
            wind_speed_10m: 15,
            wind_gusts_10m: 28,
            uv_index: 6,
            is_day: 1
          },
          hourly: { time: ['2026-07-15T14:00'], uv_index: [6] },
          minutely_15: {
            time: [
              '2026-07-15T14:00',
              '2026-07-15T14:15',
              '2026-07-15T14:30',
              '2026-07-15T14:45'
            ],
            temperature_2m: [29, 28, 28, 28],
            apparent_temperature: [34, 33, 33, 33],
            precipitation: [3.0, 2.8, 0, 0],
            rain: [3.0, 2.8, 0, 0],
            weather_code: [81, 80, 3, 3],
            wind_speed_10m: [15, 14, 10, 10]
          }
        })
      });

      const rainyData = await weather.getCommuteComfortData(21.01, 105.81, 'Hà Nội');
      assert.strictEqual(rainyData.rainNow, 12);
      assert.ok(rainyData.comfortStatus.toLowerCase().includes('mưa'), 'Trạng thái phải phản ánh đang mưa');
      assert.ok(rainyData.commuteAdvice.includes('Đang có mưa to'), 'Đang mưa to không được khuyên xuất phát sớm hoặc báo đường khô ráo');
      assert.ok(!rainyData.commuteAdvice.includes('khô ráo'), 'Không được mâu thuẫn báo khô ráo khi rainNow=12');
      assert.strictEqual(rainyData.gearList.find(g => g.id === 'raincoat').needed, true);
      assert.strictEqual(rainyData.gearList.find(g => g.id === 'sun_wear').needed, false, 'Đang mưa không đề xuất áo chống nắng');
      assert.strictEqual(rainyData.timeline15[0].realFeel, Math.round(34 - 15 * 0.08), 'Đang mưa mặt đường không cộng nhiệt bức xạ nắng');

      // Case B: Chiều muộn trời quang (17:30 -> 18:30), sắp mưa lúc +30p, qua hoàng hôn bỏ cộng nhiệt mặt đường
      weather._comfortCache = {};
      global.fetch = async () => ({
        ok: true,
        json: async () => ({
          current: {
            time: '2026-07-15T17:30',
            temperature_2m: 32,
            apparent_temperature: 35,
            relative_humidity_2m: 72,
            precipitation: 0,
            rain: 0,
            showers: 0,
            weather_code: 1,
            wind_speed_10m: 10,
            wind_gusts_10m: 15,
            uv_index: 5,
            is_day: 1
          },
          hourly: { time: ['2026-07-15T17:00'], uv_index: [5] },
          minutely_15: {
            time: [
              '2026-07-15T17:30',
              '2026-07-15T17:45',
              '2026-07-15T18:00',
              '2026-07-15T18:15'
            ],
            temperature_2m: [32, 31, 30, 29],
            apparent_temperature: [35, 34, 33, 32],
            precipitation: [0, 0, 0, 0],
            rain: [0, 0, 0, 0],
            weather_code: [1, 1, 80, 3],
            wind_speed_10m: [10, 10, 12, 10]
          }
        })
      });

      const sunsetData = await weather.getCommuteComfortData(21.02, 105.82, 'Hà Nội');
      assert.ok(sunsetData.timeline15[2].rain >= 1.3, 'Mã WMO 80 ở mốc 15p phải kích hoạt ngưỡng sàn mưa 15p');
      assert.strictEqual(sunsetData.timeline15[3].realFeel, Math.round(32 - 10 * 0.08), 'Sau 18h00 tối không còn cộng nhiệt mặt trời');
      assert.ok(sunsetData.commuteAdvice.includes('+30p'), 'Phải cảnh báo mưa bắt đầu sau +30p');
    } finally {
      global.fetch = origFetch;
    }
  });

  // TC-WTH-010: Phân loại US AQI, hiệu chỉnh vi mô (mưa rửa trôi / kẹt xe / nghịch nhiệt), Commute Comfort & Phơi nhiễm phương tiện
  it('[TC-WTH-010] AQI engine classifies 6 tiers, adjusts for rain/traffic/inversion, caps comfortScore, and differentiates route air exposure', async () => {
    // 1. 6 mức phân loại US AQI & chế độ Nhóm nhạy cảm
    assert.strictEqual(weather.classifyAqi(35, false).level, 'good');
    assert.strictEqual(weather.classifyAqi(80, false).level, 'moderate');
    assert.strictEqual(weather.classifyAqi(125, false).level, 'usg');
    assert.strictEqual(weather.classifyAqi(175, false).level, 'unhealthy');
    assert.strictEqual(weather.classifyAqi(220, false).level, 'very_unhealthy');
    assert.strictEqual(weather.classifyAqi(320, false).level, 'hazardous');

    const std125 = weather.classifyAqi(125, false);
    const sens125 = weather.classifyAqi(125, true);
    assert.strictEqual(std125.isPolluted, false);
    assert.strictEqual(sens125.isPolluted, true, 'Sensitive mode must flag AQI 125 as polluted');
    assert.strictEqual(weather.classifyAqi(160, true).isSevere, true, 'Sensitive mode must flag AQI 160 as severe');

    // 2. Micro-adjustment: mưa rửa trôi vs kẹt xe/báo cáo khói bụi + nghịch nhiệt
    const rainAdj = weather.computeMicroAdjustedAqi(150, 55, { rain1h: 12, vnHour: 14, windSpeed: 12, humidity: 85 });
    assert.ok(rainAdj.aqi < 130, `Heavy rain wet deposition should reduce AQI from 150, got ${rainAdj.aqi}`);
    const jamAdj = weather.computeMicroAdjustedAqi(100, 35, { rain1h: 0, nearbyJamCount: 2, nearbyAirHazardCount: 1, windSpeed: 3, humidity: 88, vnHour: 6 });
    assert.ok(jamAdj.aqi >= 150, `Traffic jam + air_hazard boost expected >= 150, got ${jamAdj.aqi}`);
    assert.strictEqual(jamAdj.inversionRisk, true, 'Early morning calm wind + high humidity must detect thermal inversion');

    // 3. Commute Comfort bị chặn trần khi ô nhiễm nặng dù trời mát 24°C
    const origFetch = global.fetch;
    try {
      weather.setSimulatedAirPollution(true, { aqi: 215, pm25: 148, pm10: 195, no2: 68 });
      weather._comfortCache = {};
      global.fetch = async () => ({
        ok: true,
        json: async () => ({
          current: {
            time: '2026-12-06T08:00',
            temperature_2m: 24,
            apparent_temperature: 24,
            relative_humidity_2m: 82,
            precipitation: 0,
            rain: 0,
            showers: 0,
            weather_code: 1,
            wind_speed_10m: 4,
            wind_gusts_10m: 8,
            uv_index: 3,
            is_day: 1
          },
          hourly: { time: ['2026-12-06T08:00'], uv_index: [3] },
          minutely_15: {
            time: ['2026-12-06T08:00'],
            temperature_2m: [24],
            apparent_temperature: [24],
            precipitation: [0],
            rain: [0],
            weather_code: [1],
            wind_speed_10m: [4]
          }
        })
      });

      const pollutedComfort = await weather.getCommuteComfortData(21.0285, 105.8542, 'Hà Nội');
      assert.ok(pollutedComfort.comfortScore <= 45, `AQI 215 must cap comfortScore <= 45, got ${pollutedComfort.comfortScore}`);
      const maskGear = pollutedComfort.gearList.find(g => g.id === 'mask');
      assert.ok(maskGear && maskGear.name.includes('N95') && maskGear.needed === true, 'AQI 215 must require N95/KF94 mask');
      assert.ok(!pollutedComfort.commuteAdvice.includes('lý tưởng để di chuyển hoặc đi dạo'), 'Must not recommend outdoor stroll during severe smog');
    } finally {
      weather.setSimulatedAirPollution(false);
      global.fetch = origFetch;
    }

    // 4. RoutingService phân biệt hệ số phơi nhiễm xe 2 bánh vs ô tô kín
    const RoutingService = require('../../js/routing-service');
    const router = new RoutingService();
    assert.strictEqual(router.vehicleSpecs.motorbike.airExposureFactor, 1.0);
    assert.strictEqual(router.vehicleSpecs.car.airExposureFactor, 0.25);

    const mockRoute = { distanceKm: '6.0', distanceMeters: 6000, durationMin: 20, jamPercent: 30, delayMin: 4, polyline: [[21.02, 105.84], [21.03, 105.85]] };
    const bikeExp = router.evaluateRouteAirExposure(mockRoute, router.vehicleSpecs.motorbike, { airQuality: { aqi: 180 } });
    const carExp = router.evaluateRouteAirExposure(mockRoute, router.vehicleSpecs.car, { airQuality: { aqi: 180 } });
    assert.ok(bikeExp.airExposure.exposureIndex > carExp.airExposure.exposureIndex * 3, 'Open 2-wheeler air exposure index must exceed closed car cabin');
    assert.ok(bikeExp.airExposure.advice.includes('N95'));
    assert.ok(carExp.airExposure.advice.includes('lấy gió trong'));

    // 5. Snapshot trạm cũ chưa có .aqi phải tự được làm giàu khi đọc getInstantStationsSnapshot
    weather.stationCache.danang = weather._buildBaselineStations('danang');
    const snapEnriched = weather.getInstantStationsSnapshot('danang', false);
    assert.strictEqual(snapEnriched.length, weather.stationPresets.danang.length);
    assert.ok(Number.isFinite(Number(snapEnriched[0].aqi)), 'Legacy cached station lacking .aqi must be enriched immediately');
    delete weather.stationCache.danang;
  });

  // TC-WTH-011: Ưu tiên Hà Nội (5p/lần qua 13 trạm đại diện quận -> phủ đủ 87 phường) & bảo vệ cooldown HTTP 429
  it('[TC-WTH-011] Hanoi-priority district anchor batching cuts Open-Meteo calls while keeping all 87 wards and honoring 429 cooldown', async () => {
    const hanoiStations = weather.stationPresets.hanoi;
    assert.strictEqual(hanoiStations.length, 87, 'Hà Nội phải giữ nguyên 87 phường');
    const clientAnchors = weather._selectRepresentativeStations(hanoiStations);
    assert.strictEqual(clientAnchors.length, 13, 'Chỉ gọi 13 trạm đại diện quận cho Hà Nội thay vì 87');

    // Mock fetch để kiểm chứng URL chỉ gửi 13 tọa độ nhưng trả về đủ 87 phường
    const origFetch = global.fetch;
    let capturedUrl = '';
    try {
      global.fetch = async (url) => {
        capturedUrl = String(url);
        return {
          ok: true,
          status: 200,
          json: async () => clientAnchors.map((_, i) => ({
            current: {
              time: '2026-12-08T10:00',
              temperature_2m: 25 + (i % 2),
              apparent_temperature: 26,
              relative_humidity_2m: 70,
              precipitation: 0,
              rain: 0,
              showers: 0,
              weather_code: 1,
              wind_speed_10m: 9,
              is_day: 1
            }
          }))
        };
      };
      weather._station429CooldownUntil = 0;
      const expanded = await weather.getMultiStationWeather('hanoi', { forceRefresh: true });
      const latParam = new URL(capturedUrl).searchParams.get('latitude') || '';
      assert.strictEqual(latParam.split(',').length, 13, 'Request Open-Meteo phía client chỉ được chứa 13 tọa độ đại diện');
      assert.strictEqual(expanded.length, 87, 'Kết quả ánh xạ phải trả về đủ 87 phường Hà Nội');

      // Kiểm chứng khi nhận HTTP 429 thì kích hoạt cooldown ngay lập tức
      global.fetch = async () => ({ ok: false, status: 429, json: async () => ({}) });
      await weather.getMultiStationWeather('hcm', { forceRefresh: true });
      assert.ok(weather._station429CooldownUntil > Date.now(), 'HTTP 429 phải kích hoạt _station429CooldownUntil');
    } finally {
      weather._station429CooldownUntil = 0;
      delete weather.stationCache.hanoi;
      delete weather.stationCache.hcm;
      global.fetch = origFetch;
    }

    // Kiểm chứng cấu hình ưu tiên Hà Nội & cooldown trên Server BotService
    const config = require('../../server/config');
    assert.strictEqual(config.BOT_CONFIG.WEATHER_HANOI_TTL_MS, 5 * 60 * 1000);
    assert.ok(config.BOT_CONFIG.WEATHER_OTHER_TTL_MS >= 30 * 60 * 1000);

    process.env.BOT_DISABLE_AUTO_INIT = '1';
    const botService = require('../../server/bot-service');
    const serverAnchors = botService._selectRepresentativeStations(hanoiStations);
    assert.strictEqual(serverAnchors.length, 13, 'BotService cũng chỉ gọi 13 trạm đại diện quận cho Hà Nội');

    // Kiểm chứng BotService TTL ưu tiên Hà Nội (5p) vs HCM (60p) và dừng retry khi dính 429
    const axios = require('axios');
    const origAxiosGet = axios.get;
    const origWeatherStations = botService.cachedData.weatherStations;
    const origCooldown = botService._weatherCooldownUntil;
    let axiosCalls = 0;
    try {
      botService._weatherCooldownUntil = 0;
      botService.cachedData.weatherStations = {
        hanoi: new Array(87).fill(null).map((_, idx) => ({
          id: `hn-${idx}`,
          updated_at: new Date(Date.now() - 10 * 60 * 1000).toISOString() // 10 phút trước -> quá hạn 5p của HN
        })),
        hcm: new Array(10).fill(null).map((_, idx) => ({
          id: `hcm-${idx}`,
          updated_at: new Date(Date.now() - 10 * 60 * 1000).toISOString() // 10 phút trước -> còn hạn 60p của HCM
        }))
      };
      axios.get = async (url) => {
        axiosCalls++;
        const latParam = new URL(url).searchParams.get('latitude') || '';
        assert.strictEqual(latParam.split(',').length, 13, 'BotService crawl Hà Nội chỉ được gửi 13 tọa độ đại diện');
        return {
          data: serverAnchors.map(() => ({
            current: { time: '2026-12-08T10:00', temperature_2m: 24, rain: 0, precipitation: 0, showers: 0, weather_code: 1, wind_speed_10m: 8, is_day: 1 },
            hourly: { time: ['2026-12-08T10:00'], precipitation: [0], rain: [0], showers: [0], weather_code: [1] }
          }))
        };
      };
      const hanoiFetched = await botService.crawlWeatherStations('hanoi');
      const hcmFetched = await botService.crawlWeatherStations('hcm');
      assert.strictEqual(hanoiFetched, true, 'Hà Nội quá 5 phút phải được cập nhật lại ngay');
      assert.strictEqual(hcmFetched, false, 'HCM mới 10 phút chưa tới chu kỳ 60 phút nên phải bỏ qua để nhường quota cho Hà Nội');
      assert.strictEqual(botService.cachedData.weatherStations.hanoi.length, 87, 'BotService phải mở rộng kết quả đủ 87 phường Hà Nội');

      // Kiểm chứng khi Open-Meteo trả 429 thì KHÔNG retry và bật cooldown 15 phút
      axiosCalls = 0;
      axios.get = async () => {
        axiosCalls++;
        const err = new Error('Request failed with status code 429');
        err.response = { status: 429 };
        throw err;
      };
      const rateLimited = await botService.crawlWeatherStations('hanoi', { force: true });
      assert.strictEqual(rateLimited, false);
      assert.strictEqual(axiosCalls, 1, 'Gặp 429 tuyệt đối không retry dồn dập');
      assert.ok(botService._weatherCooldownUntil > Date.now(), 'Gặp 429 phải kích hoạt _weatherCooldownUntil');
    } finally {
      axios.get = origAxiosGet;
      botService.cachedData.weatherStations = origWeatherStations;
      botService._weatherCooldownUntil = origCooldown;
    }
  });
});
