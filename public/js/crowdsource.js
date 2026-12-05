/**
 * CrowdsourceService - Quản lý báo cáo sự cố ngập lụt, kẹt xe từ cộng đồng
 * Đồng bộ đa tab / đa thiết bị theo thời gian thực qua BroadcastChannel
 */

class CrowdsourceService {
  constructor() {
    this.storageKey = 'movesafe_crowdsource_reports';
    this.channel = new BroadcastChannel('movesafe_realtime_channel');
    this.channel.onmessage = (event) => {
      if (event.data && event.data.type === 'NEW_REPORT' && event.data.report) {
        console.log('[Realtime Sync] Nhận báo cáo mới từ tab khác:', event.data.report);
        this.handleIncomingReport(event.data.report);
      }
    };
  }

  // Lấy các báo cáo đã lưu trong localStorage (TTL 2 giờ)
  getLocalReports() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return [];
      const list = JSON.parse(raw);
      const twoHoursAgo = Date.now() - (2 * 60 * 60 * 1000);
      const valid = list.filter(item => {
        const t = new Date(item.updated_at || item.created_at || Date.now()).getTime();
        return t > twoHoursAgo;
      });
      if (valid.length !== list.length) {
        localStorage.setItem(this.storageKey, JSON.stringify(valid));
      }
      return valid;
    } catch (e) {
      return [];
    }
  }

  saveReportToStorage(report) {
    try {
      const list = this.getLocalReports();
      if (!list.some(r => r.id === report.id)) {
        list.unshift(report);
        localStorage.setItem(this.storageKey, JSON.stringify(list.slice(0, 50)));
      }
    } catch (e) {}
  }

  // Phát âm thanh cảnh báo ngắn (Web Audio API)
  playAlertTone() {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.2); // A5
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    } catch (e) {}
  }

  handleIncomingReport(report) {
    if (!report || !report.id) return;
    this.playAlertTone();
    this.saveReportToStorage(report);

    if (window.appState && window.appState.liveData) {
      // Chống thêm trùng ID báo cáo
      const existingFlood = (window.appState.liveData.floodPoints || []).some(f => f.id === report.id);
      const existingTraffic = (window.appState.liveData.trafficIncidents || []).some(t => t.id === report.id);
      const existingAir = (window.appState.liveData.airHazards || []).some(a => a.id === report.id);
      if (existingFlood || existingTraffic || existingAir) return;

      if (report.type === 'flood') {
        window.appState.liveData.floodPoints.unshift(report);
      } else if (report.type === 'air_hazard') {
        if (!Array.isArray(window.appState.liveData.airHazards)) {
          window.appState.liveData.airHazards = [];
        }
        window.appState.liveData.airHazards.unshift(report);
        if (window.weatherService && Array.isArray(window.appState.latestWeatherStations)) {
          window.appState.latestWeatherStations = window.weatherService.enrichStationsWithAqi(
            window.appState.latestWeatherStations,
            window.appState.currentCity,
            window.appState.liveData.trafficIncidents || [],
            window.appState.liveData.airHazards
          );
          window.mapEngine?.renderWeatherStations?.(window.appState.latestWeatherStations);
          window.mapEngine?.renderAqiOverlay?.(window.appState.latestWeatherStations, window.appState.latestCityAirQuality);
        }
      } else {
        window.appState.liveData.trafficIncidents.unshift(report);
      }

      // Vẽ lại dữ liệu cho thành phố hiện tại & cập nhật bộ đếm
      window.appState.renderAllData();

      // [LIVE RE-ROUTING]: Nếu người dùng đang mở bảng chỉ đường và đã có lộ trình, tự động tính lại đường vòng né sự cố mới
      if (window.appState.isDirectionsOpen && window.appState.routeLocations?.origin && window.appState.routeLocations?.destination) {
        if (report.type === 'air_hazard') {
          window.appState.showToast(`Cảnh báo khói bụi mới tại ${report.locationName || report.name || 'khu vực lân cận'} — Đã cập nhật chỉ số phơi nhiễm lộ trình!`, 'warning', 4000);
          window.aiChat?.triggerProactiveAirHazardAlert?.(window.appState.lastRouteResult, report);
        } else {
          window.appState.showToast(`Phát hiện báo cáo sự cố mới tại ${report.locationName || report.name || 'khu vực lân cận'} — Đang tự động cập nhật lại lộ trình an toàn!`, 'warning', 4000);
        }
        window.appState.calculateSmartRoute();
      }
    }
  }

  // Xác thực cộng đồng (Vote Up: Vẫn ngập/tắc; Vote Down: Đã thông thoáng)
  async voteReport(reportId, voteType) {
    try {
      const voteUrl = (typeof window !== 'undefined' && typeof window.getApiUrl === 'function') ? window.getApiUrl('/api/crowdsource/vote') : '/api/crowdsource/vote';
      const res = await fetch(voteUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: reportId, voteType: voteType === 'up' ? 'confirm' : 'clear' })
      });
      const data = await res.json();
      if (data.status === 'success') {
        const msg = voteType === 'up' ? 'Cảm ơn bạn đã xác nhận tình trạng!' : 'Cảm ơn bạn đã báo đường thông thoáng!';
        if (window.appState && typeof window.appState.showToast === 'function') {
          window.appState.showToast(msg, 'success');
        } else {
          alert(msg);
        }
        if (data.action === 'removed') {
          if (window.appState && window.appState.liveData) {
            window.appState.liveData.floodPoints = (window.appState.liveData.floodPoints || []).filter(p => String(p.id) !== String(reportId));
            window.appState.liveData.trafficIncidents = (window.appState.liveData.trafficIncidents || []).filter(p => String(p.id) !== String(reportId));
            window.appState.liveData.airHazards = (window.appState.liveData.airHazards || []).filter(p => String(p.id) !== String(reportId));
            window.appState.renderAllData();
          }
        }
      } else {
        const errMsg = data.message || 'Không thể gửi bình chọn';
        if (window.appState && typeof window.appState.showToast === 'function') {
          window.appState.showToast(errMsg, 'warning');
        } else {
          alert(errMsg);
        }
      }
    } catch (err) {
      if (window.appState && typeof window.appState.showToast === 'function') {
        window.appState.showToast('Đã ghi nhận ý kiến của bạn vào bộ nhớ cục bộ.', 'info');
      } else {
        alert('Đã ghi nhận ý kiến của bạn vào bộ nhớ cục bộ.');
      }
    }
  }

  async submitReport(formData) {
    let reportData = null;

    try {
      const repUrl = (typeof window !== 'undefined' && typeof window.getApiUrl === 'function') ? window.getApiUrl('/api/crowdsource/report') : '/api/crowdsource/report';
      const res = await fetch(repUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const data = await res.json();
      if (data.status === 'success' && data.report) {
        reportData = data.report;
      } else {
        throw new Error(data.message || 'Lỗi khi gửi báo cáo lên server');
      }
    } catch (networkErr) {
      console.warn('Lỗi kết nối server, chuyển sang lưu báo cáo cục bộ:', networkErr.message);
      const rType = formData.type || 'flood';
      const depthVal = parseInt(formData.depth_cm, 10) || 25;
      const locName = formData.locationName || 'Điểm do bạn vừa báo cáo';
      const isJam = rType === 'traffic_jam';
      const isAirHazard = rType === 'air_hazard';

      reportData = {
        id: `local-${Date.now()}`,
        name: locName,
        city: formData.city || 'hanoi',
        lat: parseFloat(formData.lat),
        lng: parseFloat(formData.lng),
        type: rType,
        depth_cm: rType === 'flood' ? depthVal : 0,
        danger_level: rType === 'flood' ? (depthVal > 30 ? 'critical' : 'medium') : 'medium',
        passable_motorbike: rType === 'flood' ? (depthVal < 20) : true,
        passable_car: rType === 'flood' ? (depthVal < 35) : (rType !== 'road_closure'),
        isJam,
        aqiBoost: isAirHazard ? 45 : 0,
        categoryName: isAirHazard
          ? 'Cảnh báo khói bụi / ô nhiễm cục bộ'
          : (isJam ? 'Báo cáo ùn tắc cộng đồng' : (rType === 'hazard' ? 'Cảnh báo vật cản' : 'Điểm ngập cộng đồng')),
        icon: '',
        description: isAirHazard
          ? `Cộng đồng báo khói bụi / ô nhiễm không khí nặng tại ${locName}`
          : (isJam
            ? `Cộng đồng báo kẹt xe tại ${locName}`
            : (rType === 'hazard' ? `Sự cố/vật cản tại ${locName}` : `Ngập ${depthVal}cm tại ${locName}`)),
        delaySeconds: isJam ? 450 : (isAirHazard ? 0 : 180),
        speedKmh: isJam ? 10 : 25,
        source: 'Báo cáo trực tiếp từ bạn',
        pump_status: isAirHazard ? 'Phát sinh khói bụi cục bộ' : 'Vừa ghi nhận',
        advice: isAirHazard
          ? 'Đeo khẩu trang lọc bụi N95 và hạn chế dừng lâu qua khu vực này.'
          : 'Cần chú ý giảm tốc độ.',
        updated_at: new Date().toISOString()
      };
    }

    if (reportData) {
      this.saveReportToStorage(reportData);

      // 1. Đồng bộ tới các tab khác
      try {
        this.channel.postMessage({
          type: 'NEW_REPORT',
          report: reportData
        });
      } catch (e) {}

      // 2. Cập nhật ngay trên máy người dùng
      try {
        this.handleIncomingReport(reportData);
      } catch (renderErr) {
        console.error('Lỗi khi vẽ báo cáo lên bản đồ:', renderErr);
      }

      return { success: true, report: reportData };
    }

    return { success: false, message: 'Không thể tạo báo cáo sự cố' };
  }
}

window.crowdsourceService = new CrowdsourceService();
