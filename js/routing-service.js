/**
 * RoutingService - Thuật toán định tuyến giao thông thông minh xét Đặc tính Kỹ thuật & Nguy cơ của từng Phương tiện
 * Sử dụng OSRM Routing Engine kết hợp bộ phân tích chướng ngại vật thời gian thực TomTom & HSDC MoveSafe
 * 
 * NGUYÊN TẮC CỐT LÕI:
 * 1. KHÔNG chỉ đường qua điểm ngập sâu rồi gắn nhãn cảnh báo cho người dùng đi!
 * 2. Xét ĐẶC TÍNH KỸ THUẬT & NGƯỠNG AN TOÀN của từng phương tiện (Xe máy xăng, Xe máy điện, Ô tô xăng, Ô tô điện).
 * 3. Điểm ngập vượt ngưỡng kỹ thuật = VẬT CẢN BẤT KHẢ DỤNG -> Tự động tính toán tuyến đường vòng (Bypass Detour).
 * 4. Cả 3 chế độ (An toàn, Cân bằng, Nhanh nhất) PHẢI LÀ CÁC TUYẾN ĐI ĐƯỢC:
 *    - Tuyến 1 (An toàn tuyệt đối): Ưu tiên 100% Khô ráo (0cm ngập) & né kẹt xe tối đa.
 *    - Tuyến 2 (Cân bằng thông minh): Tối ưu hài hòa giữa thời gian di chuyển và mức độ an toàn.
 *    - Tuyến 3 (Nhanh nhất): Tuyến có thời gian di chuyển ngắn nhất TRONG SỐ CÁC TUYẾN XE ĐI ĐƯỢC HỢP LỆ.
 */

class RoutingService {
  constructor() {
    this.osrmBaseUrl = 'https://router.project-osrm.org/route/v1/driving';

    // Bảng thông số kỹ thuật & ngưỡng an toàn thực tế theo từng phương tiện
    this.vehicleSpecs = {
      motorbike: {
        type: 'motorbike',
        name: 'Xe máy xăng',
        icon: '',
        maxPassableDepth: 20, // cm - Quá 20cm là ngập ống pô, ướt bugi gây chết máy giữa dòng
        safeDepth: 10,        // cm - Nước nông dưới mép lốp, hoàn toàn an toàn
        corridorBuffer: 110,  // m - Bán kính ảnh hưởng rốn ngập (chuẩn đường phố đô thị VN)
        detourOffsets: [450, 750, 1100], // Các mức cự ly lệch tìm đường tránh (m)
        hazardRisk: 'Chết máy do nước vào ống xả và ướt bugi',
        allowAlleys: true,
        speedFactor: 1.15,
        airExposureFactor: 1.0,
        co2GramsPerKm: 62
      },
      ebike: {
        type: 'ebike',
        name: 'Xe máy điện',
        icon: '',
        maxPassableDepth: 20, // cm - Khoang pin sàn & controller IC ngập nước gây chập hoặc ngắt an toàn
        safeDepth: 10,        // cm
        corridorBuffer: 110,
        detourOffsets: [450, 750, 1100],
        hazardRisk: 'Chập mạch IC điều khiển & ngắt an toàn pin xe điện',
        allowAlleys: true,
        speedFactor: 1.1,
        airExposureFactor: 1.0,
        co2GramsPerKm: 0
      },
      car: {
        type: 'car',
        name: 'Ô tô xăng',
        icon: '',
        maxPassableDepth: 25, // cm - Mép hút gió sedan/hatchback, nguy cơ THỦY KÍCH phá hủy tay biên & vỡ lốc máy
        safeDepth: 15,        // cm - Nước dưới nửa bánh xe, an toàn cho gầm sedan
        corridorBuffer: 130,
        detourOffsets: [650, 1000, 1400],
        hazardRisk: 'Nguy cơ THỦY KÍCH phá hủy tay biên & vỡ lốc máy',
        allowAlleys: false,
        speedFactor: 0.95,
        airExposureFactor: 0.25,
        co2GramsPerKm: 165
      },
      ecar: {
        type: 'ecar',
        name: 'Ô tô điện',
        icon: '',
        maxPassableDepth: 30, // cm - Khối pin IP67 nhưng ngập sâu > 30cm sinh lực đẩy bồng bềnh mất lái & ngắt rơ-le cao áp
        safeDepth: 15,        // cm
        corridorBuffer: 130,
        detourOffsets: [650, 1000, 1400],
        hazardRisk: 'Mất lái trôi xe do bồng bềnh & ngắt an toàn pin cao áp',
        allowAlleys: false,
        speedFactor: 0.95,
        airExposureFactor: 0.25,
        co2GramsPerKm: 0
      },
      scooter: {
        type: 'scooter',
        name: 'Xe tay ga',
        icon: '',
        maxPassableDepth: 18, // cm - Hốc gió nồi CVT & pô xe tay ga thấp, quá 18cm dễ hút nước trượt dây curoa & chết máy
        safeDepth: 10,
        corridorBuffer: 115,
        detourOffsets: [450, 750, 1100],
        hazardRisk: 'Ngập bộ nồi CVT & hút nước vào lọc gió gây chết máy',
        allowAlleys: true,
        speedFactor: 1.12,
        airExposureFactor: 1.0,
        co2GramsPerKm: 68
      },
      sedan: {
        type: 'sedan',
        name: 'Ô tô Sedan gầm thấp',
        icon: '',
        maxPassableDepth: 22, // cm - Cổ hút gió sedan thấp, quá 22cm sóng nước ngược dễ tràn vào buồng đốt gây thủy kích
        safeDepth: 12,
        corridorBuffer: 130,
        detourOffsets: [650, 1000, 1400],
        hazardRisk: 'Nguy cơ THỦY KÍCH cao do cổ hút gió gầm thấp',
        allowAlleys: false,
        speedFactor: 0.95,
        airExposureFactor: 0.25,
        co2GramsPerKm: 155
      },
      suv: {
        type: 'suv',
        name: 'Ô tô SUV / Bán tải gầm cao',
        icon: '',
        maxPassableDepth: 35, // cm - Khoảng sáng gầm cao hơn sedan nhưng quá 35cm vẫn nguy hiểm cho hệ thống điện & vi sai
        safeDepth: 20,
        corridorBuffer: 125,
        detourOffsets: [600, 950, 1300],
        hazardRisk: 'Ngập sâu quá 35cm gây mất bám đường & hư hại cảm biến gầm',
        allowAlleys: false,
        speedFactor: 0.98,
        airExposureFactor: 0.25,
        co2GramsPerKm: 195
      }
    };

    // Cấu hình 3 mức độ tránh né
    this.avoidanceLevels = {
      1: {
        name: 'An toàn tuyệt đối',
        icon: '',
        description: 'Tuyến khô ráo 100% (0cm ngập) & né kẹt xe tối đa',
        color: '#1e8e3e'
      },
      2: {
        name: 'Cân bằng thông minh',
        icon: '',
        description: 'Đi được nước nông an toàn, né ngập sâu & kẹt cứng để tối ưu cự ly',
        color: '#f9ab00'
      },
      3: {
        name: 'Nhanh nhất (Tuyến đi được)',
        icon: '',
        description: 'Tuyến ngắn nhất & nhanh nhất trong số các đường xe đi được an toàn',
        color: '#1a73e8'
      }
    };

    // Bộ nhớ đệm Route Cache (TTL 3 phút) giảm tải OSRM
    this.routeCache = new Map();
  }

  // Tính khoảng cách giữa 2 tọa độ (Haversine formula - mét)
  getDistanceMeters(lat1, lon1, lat2, lon2) {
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

  // Tính khoảng cách ngắn nhất từ điểm P(pLat, pLng) tới đoạn thẳng nối A(lat1, lng1) - B(lat2, lng2) (mét)
  getPointToSegmentDistanceMeters(pLat, pLng, lat1, lng1, lat2, lng2) {
    const dx = lat2 - lat1;
    const dy = lng2 - lng1;
    if (dx === 0 && dy === 0) {
      return this.getDistanceMeters(pLat, pLng, lat1, lng1);
    }
    const t = Math.max(0, Math.min(1, ((pLat - lat1) * dx + (pLng - lng1) * dy) / (dx * dx + dy * dy)));
    const projLat = lat1 + t * dx;
    const projLng = lng1 + t * dy;
    return this.getDistanceMeters(pLat, pLng, projLat, projLng);
  }

  // Kiểm tra quy định giao thông đường bộ Việt Nam theo loại phương tiện
  checkVehicleRoadRestrictions(route, vehicleType) {
    if (!route.steps || route.steps.length === 0) return { allowed: true };

    const isTwoWheeler = (vehicleType === 'motorbike' || vehicleType === 'ebike' || vehicleType === 'scooter');
    const isFourWheeler = (vehicleType === 'car' || vehicleType === 'ecar' || vehicleType === 'sedan' || vehicleType === 'suv');

    // Các tuyến cao tốc cấm hoàn toàn xe 2 bánh tại VN
    const expresswayKeywords = [
      'vành đai 3 trên cao', 'vanh dai 3 tren cao',
      'đại lộ thăng long (làn cao tốc)', 'cao tốc', 'expressway',
      'cầu vượt thanh trì', 'long thành - dầu giây', 'trung lương'
    ];

    for (const step of route.steps) {
      const stepName = (step.name || '').toLowerCase();
      if (isTwoWheeler) {
        for (const kw of expresswayKeywords) {
          if (stepName.includes(kw)) {
            return {
              allowed: false,
              violation: `Đoạn "${step.name}" là đường cao tốc cấm xe 2 bánh`
            };
          }
        }
      }
      if (isFourWheeler) {
        // Cảnh báo nếu ô tô vào ngõ/ngách quá nhỏ
        if (stepName.includes('ngõ ') || stepName.includes('ngách ') || stepName.includes('hẻm ')) {
          route.alleyWarning = true;
        }
      }
    }

    return { allowed: true };
  }

  // Gọi OSRM lấy tọa độ đường đi (có cache và timeout chống treo)
  async fetchOsrmRoute(waypoints) {
    const coordsStr = waypoints.map(w => `${w[0].toFixed(5)},${w[1].toFixed(5)}`).join(';');
    const cacheKey = coordsStr;

    const cached = this.routeCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp < 180000)) {
      return cached.data;
    }

    const url = `${this.osrmBaseUrl}/${coordsStr}?overview=full&geometries=geojson&steps=true&alternatives=true`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);

    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error('Không thể kết nối máy chủ định tuyến OSRM');
      const data = await res.json();
      if (!data.routes || data.routes.length === 0) throw new Error('Không tìm thấy đường đi');

      const mapped = data.routes.map(route => ({
        distanceKm: (route.distance / 1000).toFixed(1),
        distanceMeters: route.distance,
        durationMin: Math.round(route.duration / 60),
        durationSeconds: route.duration,
        polyline: route.geometry.coordinates.map(c => [c[1], c[0]]),
        steps: Array.isArray(route.legs)
          ? route.legs.flatMap(leg => (leg.steps || []).map(s => ({
            instruction: s.maneuver.type + ' ' + (s.name || ''),
            distance: s.distance,
            name: s.name || ''
          })))
          : []
      }));

      // Giới hạn bộ đệm LRU tối đa 60 lộ trình chống rò rỉ RAM
      if (this.routeCache.size >= 60) {
        const oldestKey = this.routeCache.keys().next().value;
        if (oldestKey) this.routeCache.delete(oldestKey);
      }

      this.routeCache.set(cacheKey, { timestamp: Date.now(), data: mapped });
      return mapped;
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
  }

  // Lọc loại bỏ các tuyến đường bị trùng lặp hình học
  filterDistinctRoutes(routes) {
    const distinct = [];
    for (const r of routes) {
      const isDuplicate = distinct.some(d => {
        const distDiff = Math.abs(d.distanceMeters - r.distanceMeters);
        if (distDiff < 100) {
          const mid1 = d.polyline[Math.floor(d.polyline.length / 2)];
          const mid2 = r.polyline[Math.floor(r.polyline.length / 2)];
          if (mid1 && mid2) {
            const midDist = this.getDistanceMeters(mid1[0], mid1[1], mid2[0], mid2[1]);
            if (midDist < 250) return true;
          }
        }
        return false;
      });

      if (!isDuplicate) {
        distinct.push(r);
      }
    }
    return distinct;
  }

  // Phát hiện tuyến đường có quay đầu (backtracking / U-turn)
  detectBacktracking(polyline, originLat, originLng, destLat, destLng) {
    if (!polyline || polyline.length < 10) return false;
    const directDist = this.getDistanceMeters(originLat, originLng, destLat, destLng);
    if (directDist < 1000) return false;

    const sampleStep = Math.max(1, Math.floor(polyline.length / 50));
    let minDistSoFar = Infinity;
    const backtrackThreshold = Math.max(1500, directDist * 0.25);

    for (let i = 0; i < polyline.length; i += sampleStep) {
      const pt = polyline[i];
      const currentDist = this.getDistanceMeters(pt[0], pt[1], destLat, destLng);

      if (currentDist < minDistSoFar) {
        minDistSoFar = currentDist;
      }

      if (currentDist > minDistSoFar + backtrackThreshold) {
        return true;
      }
    }
    return false;
  }

  // Kiểm tra tuyến đường có quá dài so với đường thẳng không (vòng quá mức)
  isExcessiveDetour(route, directDistMeters, maxRatio = 2.2) {
    if (directDistMeters > 0 && route.distanceMeters > directDistMeters * maxRatio) {
      return true;
    }
    return false;
  }

  isSameHazard(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.id !== undefined && b.id !== undefined && a.id !== null && b.id !== null) {
      return String(a.id) === String(b.id);
    }
    return a.lat === b.lat && a.lng === b.lng && (a.name || a.description || '') === (b.name || b.description || '');
  }

  /**
   * Phân loại chướng ngại vật theo đặc tính kỹ thuật của phương tiện
   */
  classifyHazards(floodPoints, trafficIncidents, vehicleType) {
    const specs = this.vehicleSpecs[vehicleType] || this.vehicleSpecs.motorbike;

    // Rốn ngập vượt quá giới hạn an toàn kỹ thuật -> VẬT CẢN BẤT KHẢ DỤNG (BLOCKED)
    const blockedFloods = floodPoints.filter(f =>
      f.depth_cm >= specs.maxPassableDepth && f.danger_level !== 'safe'
    );

    // Rốn ngập trong vùng cảnh báo (nước tương đối sâu nhưng dưới ngưỡng tử thần)
    const cautionFloods = floodPoints.filter(f =>
      f.depth_cm > specs.safeDepth && f.depth_cm < specs.maxPassableDepth && f.danger_level !== 'safe'
    );

    // Vũng nước nông an toàn (dưới nửa bánh xe / gầm xe)
    const safeFloods = floodPoints.filter(f =>
      f.depth_cm > 0 && f.depth_cm <= specs.safeDepth && f.danger_level !== 'safe'
    );

    // Điểm đóng đường do thi công hoặc kẹt cứng bất động >= 30 phút
    const blockedTraffics = trafficIncidents.filter(t =>
      t.type === 'road_closure' || (t.isJam && t.delaySeconds >= 1800)
    );

    return { specs, blockedFloods, cautionFloods, safeFloods, blockedTraffics };
  }

  /**
   * Kiểm tra xem tuyến đường có cắt qua bất kỳ điểm ngập BẤT KHẢ DỤNG nào không
   * Tối ưu hóa bằng Bounding Box pre-filter để giảm 95% phép tính lượng giác Haversine
   */
  checkRoutePassability(polyline, blockedFloods, blockedTraffics, corridorBuffer) {
    const blockedBy = [];
    if (blockedFloods.length === 0 && blockedTraffics.length === 0) {
      return { isPassable: true, blockedBy };
    }

    const degMargin = 0.006; // ~660m bao phủ cả đoạn thẳng dài giữa 2 đỉnh OSRM
    let cumulativeMeters = 0;

    for (let i = 0; i < polyline.length; i++) {
      const pt = polyline[i];
      const pLat = pt[0];
      const pLng = pt[1];
      if (i > 0) {
        cumulativeMeters += this.getDistanceMeters(polyline[i - 1][0], polyline[i - 1][1], pLat, pLng);
      }
      const nextPt = (i + 1 < polyline.length) ? polyline[i + 1] : null;
      const minLat = nextPt ? Math.min(pLat, nextPt[0]) : pLat;
      const maxLat = nextPt ? Math.max(pLat, nextPt[0]) : pLat;
      const minLng = nextPt ? Math.min(pLng, nextPt[1]) : pLng;
      const maxLng = nextPt ? Math.max(pLng, nextPt[1]) : pLng;

      for (let j = 0; j < blockedFloods.length; j++) {
        const f = blockedFloods[j];
        if (f.lat < minLat - degMargin || f.lat > maxLat + degMargin) continue;
        if (f.lng < minLng - degMargin || f.lng > maxLng + degMargin) continue;

        const d = nextPt
          ? this.getPointToSegmentDistanceMeters(f.lat, f.lng, pLat, pLng, nextPt[0], nextPt[1])
          : this.getDistanceMeters(pLat, pLng, f.lat, f.lng);
        const radius = f.radius || corridorBuffer;
        if (d <= radius && !blockedBy.some(b => this.isSameHazard(b, f))) {
          let segProgressMeters = 0;
          if (nextPt) {
            const segDist = this.getDistanceMeters(pLat, pLng, nextPt[0], nextPt[1]);
            const dLatSeg = nextPt[0] - pLat;
            const dLngSeg = nextPt[1] - pLng;
            const segLenSq = (dLatSeg * dLatSeg) + (dLngSeg * dLngSeg);
            if (segLenSq > 0) {
              const u = Math.max(0, Math.min(1, ((f.lat - pLat) * dLatSeg + (f.lng - pLng) * dLngSeg) / segLenSq));
              segProgressMeters = segDist * u;
            }
          }
          const hazardAtMeters = cumulativeMeters + segProgressMeters;
          blockedBy.push({
            ...f,
            hazardType: 'blocked_flood',
            distanceToRoute: Math.round(d),
            cumulativeMeters: Math.round(hazardAtMeters),
            atKm: Number((hazardAtMeters / 1000).toFixed(1)),
            etaMinutes: Math.max(1, Math.round((hazardAtMeters / 1000) / 22 * 60))
          });
        }
      }

      for (let k = 0; k < blockedTraffics.length; k++) {
        const t = blockedTraffics[k];
        if (t.lat < minLat - 0.004 || t.lat > maxLat + 0.004) continue;
        if (t.lng < minLng - 0.004 || t.lng > maxLng + 0.004) continue;

        const d = nextPt
          ? this.getPointToSegmentDistanceMeters(t.lat, t.lng, pLat, pLng, nextPt[0], nextPt[1])
          : this.getDistanceMeters(pLat, pLng, t.lat, t.lng);
        if (d <= 150 && !blockedBy.some(b => this.isSameHazard(b, t))) {
          let segProgressMeters = 0;
          if (nextPt) {
            const segDist = this.getDistanceMeters(pLat, pLng, nextPt[0], nextPt[1]);
            const dLatSeg = nextPt[0] - pLat;
            const dLngSeg = nextPt[1] - pLng;
            const segLenSq = (dLatSeg * dLatSeg) + (dLngSeg * dLngSeg);
            if (segLenSq > 0) {
              const u = Math.max(0, Math.min(1, ((t.lat - pLat) * dLatSeg + (t.lng - pLng) * dLngSeg) / segLenSq));
              segProgressMeters = segDist * u;
            }
          }
          const hazardAtMeters = cumulativeMeters + segProgressMeters;
          blockedBy.push({
            ...t,
            hazardType: 'blocked_traffic',
            distanceToRoute: Math.round(d),
            cumulativeMeters: Math.round(hazardAtMeters),
            atKm: Number((hazardAtMeters / 1000).toFixed(1)),
            etaMinutes: Math.max(1, Math.round((hazardAtMeters / 1000) / 22 * 60))
          });
        }
      }
    }

    return {
      isPassable: blockedBy.length === 0,
      blockedBy
    };
  }

  buildDetourOsrmCoords(origin, destination, wp, viaWaypoint = null) {
    const hasValidVia = Boolean(viaWaypoint && typeof viaWaypoint.lat === 'number' && typeof viaWaypoint.lng === 'number');
    if (!hasValidVia) {
      return [
        [origin.lng, origin.lat],
        [wp.lng, wp.lat],
        [destination.lng, destination.lat]
      ];
    }
    const leg1Detour =
      this.getDistanceMeters(origin.lat, origin.lng, wp.lat, wp.lng) +
      this.getDistanceMeters(wp.lat, wp.lng, viaWaypoint.lat, viaWaypoint.lng) -
      this.getDistanceMeters(origin.lat, origin.lng, viaWaypoint.lat, viaWaypoint.lng);
    const leg2Detour =
      this.getDistanceMeters(viaWaypoint.lat, viaWaypoint.lng, wp.lat, wp.lng) +
      this.getDistanceMeters(wp.lat, wp.lng, destination.lat, destination.lng) -
      this.getDistanceMeters(viaWaypoint.lat, viaWaypoint.lng, destination.lat, destination.lng);
    if (leg1Detour <= leg2Detour) {
      return [
        [origin.lng, origin.lat],
        [wp.lng, wp.lat],
        [viaWaypoint.lng, viaWaypoint.lat],
        [destination.lng, destination.lat]
      ];
    }
    return [
      [origin.lng, origin.lat],
      [viaWaypoint.lng, viaWaypoint.lat],
      [wp.lng, wp.lat],
      [destination.lng, destination.lat]
    ];
  }

  /**
   * Sinh các tọa độ Waypoint né ngập động xung quanh các chướng ngại vật bị chặn
   */
  generateDetourWaypoints(origin, destination, hazardsToAvoid, specs, customOffsets = null) {
    const dLat = destination.lat - origin.lat;
    const dLng = destination.lng - origin.lng;
    const len = Math.hypot(dLat, dLng);
    if (len === 0) return [];

    // Pháp tuyến vuông góc với hướng A→B
    const perpLat = -(dLng / len);
    const perpLng = (dLat / len);

    const waypoints = [];
    const offsets = (Array.isArray(customOffsets) && customOffsets.length > 0)
      ? customOffsets
      : specs.detourOffsets;

    // 1. Waypoint né hai bên của từng rốn ngập cần tránh
    hazardsToAvoid.forEach(bf => {
      offsets.forEach(offM => {
        const offDeg = offM / 111000;
        waypoints.push({ lat: bf.lat + perpLat * offDeg, lng: bf.lng + perpLng * offDeg });
        waypoints.push({ lat: bf.lat - perpLat * offDeg, lng: bf.lng - perpLng * offDeg });
      });
    });

    // 2. Waypoints hành lang song song tại 40% và 60% cự ly
    offsets.forEach(offM => {
      const offDeg = offM / 111000;
      waypoints.push({ lat: origin.lat + dLat * 0.4 + perpLat * offDeg, lng: origin.lng + dLng * 0.4 + perpLng * offDeg });
      waypoints.push({ lat: origin.lat + dLat * 0.4 - perpLat * offDeg, lng: origin.lng + dLng * 0.4 - perpLng * offDeg });
      waypoints.push({ lat: origin.lat + dLat * 0.6 + perpLat * offDeg, lng: origin.lng + dLng * 0.6 + perpLng * offDeg });
      waypoints.push({ lat: origin.lat + dLat * 0.6 - perpLat * offDeg, lng: origin.lng + dLng * 0.6 - perpLng * offDeg });
    });

    // Lọc loại bỏ waypoint quá sát nhau (< 200m)
    const uniqueWps = [];
    waypoints.forEach(wp => {
      const isClose = uniqueWps.some(u => this.getDistanceMeters(u.lat, u.lng, wp.lat, wp.lng) < 200);
      if (!isClose) uniqueWps.push(wp);
    });

    return uniqueWps;
  }

  /**
   * Đánh giá chi tiết lưu thông & điểm ngập nhẹ trên từng tuyến ĐI ĐƯỢC
   * Tích hợp:
   * 1. Mô hình phi tuyến tính BPR (Bureau of Public Roads) đánh giá suy giảm dòng xe
   * 2. Bộ lọc bẫy ngõ hẹp đô thị (Anti-Alley Trap)
   * 3. Chỉ số ổn định lộ trình (Route Predictability Index - RPI)
   * 4. Điểm êm ái & Tiết kiệm năng lượng (Eco-Smooth Score)
   */
  evaluatePassableRoute(route, cautionFloods, safeFloods, trafficIncidents, specs, timeOffsetHours = null) {
    const polyline = Array.isArray(route.polyline) ? route.polyline : [];
    const totalPoints = polyline.length;
    let affectedPoints = 0;
    let cumulativeMeters = 0;
    let measuredMeters = 0;
    let severeMeters = 0;
    let moderateMeters = 0;

    const matchedFloods = [];
    const matchedTraffics = [];
    const allShallowFloods = [...(cautionFloods || []), ...(safeFloods || [])];
    const degLimit = 0.0035; // ~380m

    for (let i = 0; i < totalPoints; i++) {
      const pt = polyline[i];
      const pLat = pt[0];
      const pLng = pt[1];
      const nextPt = (i + 1 < totalPoints) ? polyline[i + 1] : null;
      const segDist = nextPt ? this.getDistanceMeters(pLat, pLng, nextPt[0], nextPt[1]) : 0;
      if (i > 0) {
        cumulativeMeters += this.getDistanceMeters(polyline[i - 1][0], polyline[i - 1][1], pLat, pLng);
      }
      if (nextPt) {
        measuredMeters += segDist;
      }

      const minLat = nextPt ? Math.min(pLat, nextPt[0]) : pLat;
      const maxLat = nextPt ? Math.max(pLat, nextPt[0]) : pLat;
      const minLng = nextPt ? Math.min(pLng, nextPt[1]) : pLng;
      const maxLng = nextPt ? Math.max(pLng, nextPt[1]) : pLng;
      let isPointCongested = false;
      let segWorstJam = 0; // 0: thoáng, 1: đông chậm, 2: kẹt nặng

      // Kẹt xe / sự cố (quét đủ toàn bộ incident trong BBox)
      for (let j = 0; j < trafficIncidents.length; j++) {
        const inc = trafficIncidents[j];
        if (inc.lat < minLat - degLimit || inc.lat > maxLat + degLimit || inc.lng < minLng - degLimit || inc.lng > maxLng + degLimit) continue;
        const dist = nextPt
          ? this.getPointToSegmentDistanceMeters(inc.lat, inc.lng, pLat, pLng, nextPt[0], nextPt[1])
          : this.getDistanceMeters(pLat, pLng, inc.lat, inc.lng);
        if (dist <= 250) {
          if (inc.isJam) {
            isPointCongested = true;
            const isSevereJam = (typeof inc.speedKmh === 'number' && inc.speedKmh < 12) || (Number(inc.delaySeconds) >= 600);
            segWorstJam = Math.max(segWorstJam, isSevereJam ? 2 : 1);
          }
          if (!matchedTraffics.some(t => this.isSameHazard(t, inc))) {
            let segProgressMeters = 0;
            if (nextPt && segDist > 0) {
              const dLatSeg = nextPt[0] - pLat;
              const dLngSeg = nextPt[1] - pLng;
              const segLenSq = (dLatSeg * dLatSeg) + (dLngSeg * dLngSeg);
              if (segLenSq > 0) {
                const u = Math.max(0, Math.min(1, ((inc.lat - pLat) * dLatSeg + (inc.lng - pLng) * dLngSeg) / segLenSq));
                segProgressMeters = segDist * u;
              }
            }
            const hazardAtMeters = cumulativeMeters + segProgressMeters;
            matchedTraffics.push({
              ...inc,
              hazardType: 'traffic',
              distanceToRoute: Math.round(dist),
              cumulativeMeters: Math.round(hazardAtMeters),
              atKm: Number((hazardAtMeters / 1000).toFixed(1)),
              etaMinutes: Math.max(1, Math.round((hazardAtMeters / 1000) / 22 * 60))
            });
          }
        }
      }

      if (nextPt && segWorstJam > 0) {
        if (segWorstJam === 2) {
          severeMeters += segDist;
        } else {
          moderateMeters += segDist;
        }
      }

      // Ngập nhẹ / ngập cảnh báo (quét đủ toàn bộ điểm ngập trong BBox)
      for (let k = 0; k < allShallowFloods.length; k++) {
        const fl = allShallowFloods[k];
        if (fl.lat < minLat - degLimit || fl.lat > maxLat + degLimit || fl.lng < minLng - degLimit || fl.lng > maxLng + degLimit) continue;
        const dist = nextPt
          ? this.getPointToSegmentDistanceMeters(fl.lat, fl.lng, pLat, pLng, nextPt[0], nextPt[1])
          : this.getDistanceMeters(pLat, pLng, fl.lat, fl.lng);
        if (dist <= (fl.radius || specs.corridorBuffer)) {
          if (!matchedFloods.some(f => this.isSameHazard(f, fl))) {
            let segProgressMeters = 0;
            if (nextPt && segDist > 0) {
              const dLatSeg = nextPt[0] - pLat;
              const dLngSeg = nextPt[1] - pLng;
              const segLenSq = (dLatSeg * dLatSeg) + (dLngSeg * dLngSeg);
              if (segLenSq > 0) {
                const u = Math.max(0, Math.min(1, ((fl.lat - pLat) * dLatSeg + (fl.lng - pLng) * dLngSeg) / segLenSq));
                segProgressMeters = segDist * u;
              }
            }
            const hazardAtMeters = cumulativeMeters + segProgressMeters;
            matchedFloods.push({
              ...fl,
              hazardType: 'flood',
              distanceToRoute: Math.round(dist),
              isSafeShallow: (Number(fl.depth_cm) <= specs.safeDepth),
              cumulativeMeters: Math.round(hazardAtMeters),
              atKm: Number((hazardAtMeters / 1000).toFixed(1)),
              etaMinutes: Math.max(1, Math.round((hazardAtMeters / 1000) / 22 * 60))
            });
          }
        }
      }

      if (isPointCongested) affectedPoints++;
    }

    const totalRouteMeters = (Number(route.distanceMeters) > 0) ? Number(route.distanceMeters) : measuredMeters;
    const severePercent = totalRouteMeters > 0
      ? Math.min(100, Math.round((severeMeters / totalRouteMeters) * 100))
      : 0;
    const moderatePercent = totalRouteMeters > 0
      ? Math.min(100 - severePercent, Math.round((moderateMeters / totalRouteMeters) * 100))
      : (totalPoints > 0 ? Math.round((affectedPoints / totalPoints) * 100) : 0);
    const jamPercent = Math.min(100, Math.max(0, severePercent + moderatePercent));
    const freeFlowPercent = Math.max(0, 100 - jamPercent);

    const severeCount = matchedTraffics.filter(t => t.isJam && ((typeof t.speedKmh === 'number' && t.speedKmh < 12) || Number(t.delaySeconds) >= 600)).length;
    const moderateCount = matchedTraffics.filter(t => t.isJam && ((typeof t.speedKmh !== 'number' && Number(t.delaySeconds) < 600) || (t.speedKmh >= 12 && t.speedKmh < 25))).length;

    const cautionFloodCount = matchedFloods.filter(f => !f.isSafeShallow).length;
    const safeFloodCount = matchedFloods.filter(f => f.isSafeShallow).length;
    const maxFloodDepthCm = matchedFloods.reduce((mx, f) => Math.max(mx, Number(f.depth_cm) || 0), 0);

    // 1. Phân tích bẫy ngõ hẹp, tỷ lệ trục chính & mật độ khúc cua (turnsPerKm)
    let alleyDistanceMeters = 0;
    let majorDistanceMeters = 0;
    let turnsCount = 0;
    const alleyKeywords = ['ngõ', 'ngách', 'hẻm', 'kiệt', 'đường bê tông', 'đường đê', 'lối đi', 'đường mòn'];
    const majorKeywords = ['đường', 'phố', 'đại lộ', 'quốc lộ', 'vành đai', 'cầu', 'hầm', 'trục'];
    const turnKeywords = ['turn', 'roundabout', 'fork', 'end of road', 'merge', 'ramp', 'rotary'];

    if (route.steps && route.steps.length > 0) {
      route.steps.forEach((s, idx) => {
        const name = (s.name || '').toLowerCase();
        const instr = (s.instruction || '').toLowerCase();
        const dist = s.distance || 0;
        if (alleyKeywords.some(kw => name.includes(kw))) {
          alleyDistanceMeters += dist;
        }
        if (majorKeywords.some(kw => name.includes(kw))) {
          majorDistanceMeters += dist;
        }
        if (idx > 0 && idx < route.steps.length - 1 && (turnKeywords.some(kw => instr.includes(kw)) || route.steps.length > 3)) {
          turnsCount++;
        }
      });
    }

    const effectiveDistMeters = totalRouteMeters > 0 ? totalRouteMeters : 1000;
    const alleyRatio = alleyDistanceMeters / effectiveDistMeters;
    const majorRatio = Math.min(1, majorDistanceMeters / effectiveDistMeters);
    const isFourWheeler = ['car', 'sedan', 'suv', 'ecar'].includes(specs.type);
    const hasAlleyTrap = isFourWheeler && (alleyDistanceMeters > 250 || alleyRatio > 0.15);

    const distanceKmNum = parseFloat(route.distanceKm) || (effectiveDistMeters / 1000);
    const turnsPerKm = distanceKmNum > 0 ? (turnsCount / distanceKmNum) : 0;

    // 2. Nhận diện khung giờ cao điểm thực tế tại đô thị Việt Nam (cộng thêm độ lệch dự báo tương lai nếu có)
    const offsetHrs = (timeOffsetHours !== null && timeOffsetHours !== undefined)
      ? (Number(timeOffsetHours) || 0)
      : ((typeof window !== 'undefined' && window.appState) ? (Number(window.appState.currentPredictionOffset) || 0) : 0);
    const now = new Date();
    const currentHour = (now.getHours() + now.getMinutes() / 60 + offsetHrs) % 24;
    const isPeakHour = (currentHour >= 7.0 && currentHour <= 8.75) || (currentHour >= 16.75 && currentHour <= 19.25);

    // 3. Mô hình BPR + Độ trễ giảm tốc lội nước (áp dụng speedFactor chỉ lên thời gian chạy thoáng)
    const baseDurationMin = Math.max(1, Math.round((route.durationSeconds || (route.durationMin * 60) || 300) / 60));
    const freeFlowDurationMin = Math.max(2, Math.round(baseDurationMin / specs.speedFactor));
    let totalBprDelayMin = 0;
    const bottleneckWarnings = [];

    matchedTraffics.forEach(t => {
      if (t.isJam || t.type === 'accident' || t.type === 'roadwork' || t.type === 'road_closure') {
        const speed = t.speedKmh || 14;
        const vcRatio = speed < 10 ? 1.1 : (speed < 18 ? 0.9 : 0.7);
        let bprDelay = Math.round(4 * 0.15 * Math.pow(vcRatio, 4) * 8);
        if (t.delaySeconds && t.delaySeconds > 0) {
          bprDelay = Math.max(bprDelay, Math.round(t.delaySeconds / 60));
        }
        if (isPeakHour) {
          bprDelay = Math.round(bprDelay * 1.35);
        }
        totalBprDelayMin += Math.min(bprDelay, 25);

        if (speed < 12 || bprDelay >= 8) {
          const bName = t.roadName || t.description || t.categoryName || 'Nút giao trọng điểm';
          if (!bottleneckWarnings.includes(bName)) {
            bottleneckWarnings.push(bName);
          }
        }
      }
    });

    if (isPeakHour && alleyRatio > 0.1) {
      totalBprDelayMin += Math.round(alleyDistanceMeters / 80);
    }

    const floodDelayMin = matchedFloods.reduce((acc, f) => {
      if (f.isSafeShallow) return acc + 1;
      const ratio = Math.min(1, (Number(f.depth_cm) || specs.safeDepth) / Math.max(1, specs.maxPassableDepth));
      return acc + Math.max(2, Math.round(ratio * 4));
    }, 0);

    const realDurationMin = Math.max(3, freeFlowDurationMin + totalBprDelayMin + floodDelayMin);
    const realAvgSpeedKmh = Math.max(6, Math.min(65, Math.round(distanceKmNum / (realDurationMin / 60))));

    // 4. Chỉ số Độ tin cậy Lộ trình (Route Predictability Index - RPI %)
    let rpi = 100 - (
      jamPercent * 0.35 +
      severeCount * 14 +
      moderateCount * 5 +
      cautionFloodCount * 22 +
      safeFloodCount * 8 +
      (hasAlleyTrap ? 20 : Math.round(alleyRatio * 12))
    );
    if (isPeakHour && (severeCount > 0 || cautionFloodCount > 0)) rpi -= 8;
    rpi = Math.max(35, Math.min(98, Math.round(rpi)));

    // 5. Điểm êm ái & Tiết kiệm năng lượng (Eco-Smooth Score / 100)
    const turnPenalty = Math.min(14, Math.round(turnsPerKm * 1.8));
    const alleyPenalty = hasAlleyTrap ? 18 : Math.min(12, Math.round(alleyRatio * 20));
    const floodDragPenalty = cautionFloodCount * 10 + safeFloodCount * 4;
    const majorBonus = majorRatio >= 0.65 ? 6 : (majorRatio >= 0.45 ? 3 : 0);
    const ecoScore = Math.max(40, Math.min(99, Math.round(
      95 - (jamPercent * 0.4) - (severeCount * 11) - turnPenalty - alleyPenalty - floodDragPenalty + majorBonus
    )));

    // Điểm bất lợi tổng hợp
    const congestionScore = (severeCount * 50) + (moderateCount * 20) + (cautionFloodCount * 45) + (safeFloodCount * 15) + (jamPercent * 1.5) + (hasAlleyTrap ? 80 : 0);

    return {
      ...route,
      durationMin: realDurationMin,
      baseDurationMin,
      delayMin: Math.max(0, realDurationMin - freeFlowDurationMin),
      floodDelayMin,
      realAvgSpeedKmh,
      rpi,
      ecoScore,
      turnsPerKm: Number(turnsPerKm.toFixed(1)),
      majorRatio: Math.round(majorRatio * 100),
      alleyDistanceMeters,
      alleyRatio: Math.round(alleyRatio * 100),
      hasAlleyTrap,
      cautionFloodCount,
      safeFloodCount,
      maxFloodDepthCm,
      bottleneckWarnings,
      isPeakHour,
      matchedFloods,
      matchedTraffics,
      warnings: [...matchedFloods, ...matchedTraffics],
      jamPercent,
      freeFlowPercent,
      moderatePercent,
      severePercent,
      severeCount,
      moderateCount,
      congestionScore
    };
  }

  evaluateRouteAirExposure(route, specs, { airQuality = null, weatherStations = [], airHazards = [] } = {}) {
    const expFactor = typeof specs?.airExposureFactor === 'number' ? specs.airExposureFactor : 1.0;
    const distKm = parseFloat(route.distanceKm) || ((route.distanceMeters || 1000) / 1000);
    const delayMin = Number(route.delayMin) || 0;
    const co2Rate = typeof specs?.co2GramsPerKm === 'number' ? specs.co2GramsPerKm : 62;
    const idleFactor = expFactor < 0.5 ? 18 : 6; // gam CO2/phút nổ máy chờ kẹt xe
    const co2Grams = co2Rate > 0 ? Math.round(distKm * co2Rate + delayMin * idleFactor) : 0;

    let routeAqi = airQuality && Number.isFinite(Number(airQuality.aqi)) ? Number(airQuality.aqi) : null;
    const poly = Array.isArray(route.polyline) ? route.polyline : [];

    if (Array.isArray(weatherStations) && weatherStations.length > 0 && poly.length > 0) {
      const samplePts = [
        poly[0],
        poly[Math.floor(poly.length * 0.5)],
        poly[poly.length - 1]
      ].filter(p => Array.isArray(p) && p.length >= 2);

      const sampledAqis = [];
      for (const pt of samplePts) {
        let bestSt = null;
        let bestDist = Infinity;
        for (const st of weatherStations) {
          if (!Number.isFinite(Number(st?.aqi))) continue;
          const d = this.getDistanceMeters(pt[0], pt[1], st.lat, st.lng);
          if (d < bestDist) {
            bestDist = d;
            bestSt = st;
          }
        }
        if (bestSt && Number.isFinite(Number(bestSt.aqi))) {
          sampledAqis.push(Number(bestSt.aqi));
        }
      }
      if (sampledAqis.length > 0) {
        routeAqi = Math.round(sampledAqis.reduce((s, v) => s + v, 0) / sampledAqis.length);
      }
    }

    let nearbyAirHazardCount = 0;
    if (Array.isArray(airHazards) && airHazards.length > 0 && poly.length > 0) {
      const step = Math.max(1, Math.floor(poly.length / 18));
      for (const haz of airHazards) {
        if (!Number.isFinite(Number(haz?.lat)) || !Number.isFinite(Number(haz?.lng))) continue;
        let hit = false;
        for (let i = 0; i < poly.length; i += step) {
          if (this.getDistanceMeters(poly[i][0], poly[i][1], Number(haz.lat), Number(haz.lng)) <= 350) {
            hit = true;
            break;
          }
        }
        if (hit) nearbyAirHazardCount++;
      }
    }

    if (routeAqi === null && nearbyAirHazardCount === 0) {
      return { airExposure: null, co2Grams };
    }

    const baseRouteAqi = routeAqi !== null ? routeAqi : 85;
    const jamPct = Number(route.jamPercent) || 0;
    const effectiveAqi = Math.min(500, Math.round(
      baseRouteAqi * (1 + Math.min(0.28, jamPct / 350)) + Math.min(70, nearbyAirHazardCount * 35)
    ));
    const durMin = Math.max(1, Number(route.durationMin) || 15);
    const exposureIndex = Math.round(effectiveAqi * (durMin / 20) * (1 + jamPct / 150) * expFactor);
    const isHighExposure = effectiveAqi >= 151 || nearbyAirHazardCount > 0;
    const advice = expFactor >= 0.8
      ? (isHighExposure
        ? 'Đeo khẩu trang lọc bụi N95/KF94, hạn chế dừng lâu tại ngã tư kẹt xe'
        : 'Chất lượng không khí chấp nhận được cho xe máy')
      : (isHighExposure
        ? 'Bật chế độ lấy gió trong (Recirculate) & lọc gió điều hòa cabin'
        : 'Khoang xe kín ít chịu ảnh hưởng bụi mịn ngoài đường');

    return {
      airExposure: {
        aqi: effectiveAqi,
        exposureIndex,
        exposureFactor: expFactor,
        nearbyAirHazardCount,
        isHighExposure,
        advice
      },
      co2Grams
    };
  }

  /**
   * Xây dựng 3 chế độ (Nhanh thực tế, An toàn hành lang lớn, Trục chính êm ái)
   * Bẻ gãy triệt để 3 nghịch lý giao thông đô thị:
   * - Nghịch lý "Nhanh nhất hóa ra chậm nhất" -> Sử dụng Dynamic Flow BPR
   * - Nghịch lý "Né ngập rơi vào bẫy ngõ hẹp" -> Tuyến Resilient Corridor cấm ngõ nhỏ
   * - Nghịch lý "Cân bằng nửa nạc nửa mỡ" -> Tuyến Major Road & Eco-Smooth tối ưu năng lượng
   */
  buildThreePassableModes(passableCandidates, activeAvoidLevel, specs, blockedRoutes, cleanAvoidRoads = []) {
    if (passableCandidates.length === 0) {
      throw new Error(`Không có tuyến đường khả dụng cho ${specs.name}`);
    }

    // Chuẩn hóa chỉ số mặc định phòng trường hợp mock test truyền thiếu field
    const normalizedCandidates = passableCandidates.map(r => {
      const floods = Array.isArray(r.matchedFloods) ? r.matchedFloods : [];
      const cautionCnt = (typeof r.cautionFloodCount === 'number')
        ? r.cautionFloodCount
        : floods.filter(f => !f.isSafeShallow && Number(f.depth_cm) > (specs.safeDepth || 10)).length;
      const safeCnt = (typeof r.safeFloodCount === 'number')
        ? r.safeFloodCount
        : Math.max(0, floods.length - cautionCnt);
      return {
        ...r,
        cautionFloodCount: cautionCnt,
        safeFloodCount: safeCnt,
        alleyRatio: r.alleyRatio ?? 0,
        majorRatio: r.majorRatio ?? 0,
        severeCount: r.severeCount ?? 0,
        rpi: r.rpi ?? 90,
        ecoScore: r.ecoScore ?? 85,
        congestionScore: r.congestionScore ?? 0,
        moderatePercent: r.moderatePercent ?? (r.jamPercent || 0),
        severePercent: r.severePercent ?? 0
      };
    });

    // 1. Tuyến 1 (Mức 3): Nhanh thực tế (Dynamic Flow)
    // Sắp xếp theo thời gian thực tế -> tránh ngập cảnh báo -> ít kẹt nặng -> quãng đường
    const sortedByFastest = [...normalizedCandidates].sort((a, b) => {
      if (a.durationMin !== b.durationMin) return a.durationMin - b.durationMin;
      if (a.cautionFloodCount !== b.cautionFloodCount) return a.cautionFloodCount - b.cautionFloodCount;
      if (a.severeCount !== b.severeCount) return a.severeCount - b.severeCount;
      return a.distanceMeters - b.distanceMeters;
    });
    const fastestRoute = sortedByFastest[0];

    const isSameRoute = (r1, r2) => {
      if (!r1 || !r2) return false;
      if (r1 === r2) return true;
      if (r1.distanceMeters === r2.distanceMeters && Math.abs(r1.durationMin - r2.durationMin) <= 1) {
        if (Array.isArray(r1.polyline) && Array.isArray(r2.polyline) && r1.polyline.length === r2.polyline.length) {
          const midIdx = Math.floor(r1.polyline.length / 2);
          const p1 = r1.polyline[midIdx];
          const p2 = r2.polyline[midIdx];
          if (p1 && p2 && Math.abs(p1[0] - p2[0]) < 0.0001 && Math.abs(p1[1] - p2[1]) < 0.0001) {
            return true;
          }
        }
      }
      return false;
    };

    // 2. Tuyến 2 (Mức 1): An toàn hành lang lớn (Resilient Corridor)
    // Ưu tiên: CẤM BẪY NGÕ HẸP -> 0 ngập cảnh báo -> 0 nước nông -> ít kẹt cứng -> RPI cao -> hành lang lớn
    const sortedBySafety = [...normalizedCandidates].sort((a, b) => {
      const trapDiff = (a.hasAlleyTrap ? 1 : 0) - (b.hasAlleyTrap ? 1 : 0);
      if (trapDiff !== 0) return trapDiff;

      const cautionDiff = a.cautionFloodCount - b.cautionFloodCount;
      if (cautionDiff !== 0) return cautionDiff;

      const safeFloodDiff = a.safeFloodCount - b.safeFloodCount;
      if (safeFloodDiff !== 0) return safeFloodDiff;

      const floodDiff = a.matchedFloods.length - b.matchedFloods.length;
      if (floodDiff !== 0) return floodDiff;

      if (a.severeCount !== b.severeCount) return a.severeCount - b.severeCount;

      if (Math.abs(a.rpi - b.rpi) >= 4) return b.rpi - a.rpi;

      const alleyDiff = a.alleyRatio - b.alleyRatio;
      if (Math.abs(alleyDiff) > 10) return alleyDiff;

      return a.durationMin - b.durationMin;
    });

    // Chỉ chọn tuyến khác fastestRoute làm An toàn khi tuyến đó an toàn tương đương hoặc tốt hơn bestSafe (không hạ RPI / tăng ngõ hẹp)
    const bestSafe = sortedBySafety[0];
    let safeRoute = sortedBySafety.find(r => !isSameRoute(r, fastestRoute) &&
      Boolean(r.hasAlleyTrap) === Boolean(bestSafe.hasAlleyTrap) &&
      r.cautionFloodCount === bestSafe.cautionFloodCount &&
      r.matchedFloods.length === bestSafe.matchedFloods.length &&
      r.severeCount <= bestSafe.severeCount &&
      r.rpi >= bestSafe.rpi &&
      r.alleyRatio <= bestSafe.alleyRatio &&
      r.durationMin <= bestSafe.durationMin * 1.25
    );
    if (!safeRoute) {
      safeRoute = bestSafe;
    }

    // 3. Tuyến 3 (Mức 2): Trục chính êm ái (Major Road & Eco-Smooth)
    // Hàm mục tiêu kết hợp: EcoScore + Tỷ lệ trục chính - Phạt thời gian chậm - Phạt ngập & kẹt (+ tie-breaker giảm phơi nhiễm bụi mịn khi AQI xấu)
    const minDur = fastestRoute.durationMin || 1;
    const getBalancedUtility = (r) => {
      const airPenalty = (r.airExposure && r.airExposure.aqi >= 151 && (specs.airExposureFactor || 0) >= 0.8 && r.matchedFloods.length === 0)
        ? Math.min(6, (r.airExposure.exposureIndex || 0) * 0.02)
        : 0;
      return r.ecoScore * 1.6 +
        r.majorRatio * 0.25 -
        Math.max(0, r.durationMin - minDur) * 2.5 -
        r.cautionFloodCount * 18 -
        r.matchedFloods.length * 8 -
        r.congestionScore * 0.25 -
        r.alleyRatio * 0.35 -
        airPenalty;
    };

    const maxBalancedDur = Math.max(minDur * 1.35, minDur + 5);
    const sortedByBalanced = [...normalizedCandidates].sort((a, b) => getBalancedUtility(b) - getBalancedUtility(a));
    let balancedRoute = sortedByBalanced.find(r =>
      !isSameRoute(r, fastestRoute) &&
      !isSameRoute(r, safeRoute) &&
      r.durationMin <= maxBalancedDur &&
      r.cautionFloodCount <= safeRoute.cautionFloodCount + 1 &&
      !r.hasAlleyTrap
    );
    if (!balancedRoute) {
      balancedRoute = sortedByBalanced.find(r =>
        !isSameRoute(r, safeRoute) &&
        r.durationMin <= maxBalancedDur
      ) || sortedByBalanced[0];
    }

    const safeJam = safeRoute.jamPercent;
    const safeFree = 100 - safeJam;
    const balJam = balancedRoute.jamPercent;
    const balFree = 100 - balJam;
    const fastJam = fastestRoute.jamPercent;
    const fastFree = 100 - fastJam;

    const safeFloodText = safeRoute.matchedFloods.length === 0
      ? '100% Khô ráo'
      : `${safeRoute.matchedFloods.length} đoạn nước nông`;

    // Chuẩn bị nhãn và mô tả chi tiết cho từng chế độ
    const routeSafe = {
      ...safeRoute,
      routeType: 'safe_bypass',
      label: 'An toàn hành lang lớn',
      shortLabel: 'An toàn',
      sublabel: `${safeFloodText} • Tránh bẫy ngõ hẹp • Tin cậy ${safeRoute.rpi}%`,
      tagText: safeRoute.matchedFloods.length === 0
        ? `Tin cậy ${safeRoute.rpi}% • 0% Ngập lụt`
        : `Tin cậy ${safeRoute.rpi}% • Nước nông < ${specs.safeDepth}cm`,
      tagClass: 'gm-tag-safe',
      trafficDesc: safeRoute.matchedFloods.length === 0
        ? 'Tuyến hành lang lớn cao ráo, cốt nền chuẩn, không dắt vào ngõ hẹp, độ tin cậy thời gian cao nhất'
        : 'Đi vòng qua các trục đường lớn cao ráo, chỉ dính nước nông nhẹ không ảnh hưởng máy',
      jamPercent: safeJam,
      freeFlowPercent: safeFree,
      moderatePercent: safeRoute.moderatePercent,
      severePercent: safeRoute.severePercent,
      isRecommended: (activeAvoidLevel === 1),
      color: '#1e8e3e',
      avoidLevel: 1,
      mergedLevels: [1]
    };

    const routeBalanced = {
      ...balancedRoute,
      routeType: 'balanced',
      label: 'Trục chính êm ái (Eco-Smooth)',
      shortLabel: 'Êm ái',
      sublabel: `Tốc độ đều ~${balancedRoute.realAvgSpeedKmh} km/h • Êm ái ${balancedRoute.ecoScore}/100`,
      tagText: `Êm ái ${balancedRoute.ecoScore}/100 • Tiết kiệm năng lượng`,
      tagClass: 'gm-tag-warning',
      trafficDesc: 'Ưu tiên các trục đường thẳng lớn, ít nhịp phanh dừng giật cục, tối ưu năng lượng pin & xăng',
      jamPercent: balJam,
      freeFlowPercent: balFree,
      moderatePercent: balancedRoute.moderatePercent,
      severePercent: balancedRoute.severePercent,
      isRecommended: (activeAvoidLevel === 2),
      color: '#f9ab00',
      avoidLevel: 2,
      mergedLevels: [2]
    };

    const delayText = fastestRoute.delayMin > 0 ? ` (+${fastestRoute.delayMin}p)` : '';
    const bottleneckDesc = fastestRoute.bottleneckWarnings.length > 0
      ? `Cảnh báo nút thắt: ${fastestRoute.bottleneckWarnings.slice(0, 2).join(', ')}`
      : 'Hành lang tối ưu lưu lượng thực tế';

    const routeFastest = {
      ...fastestRoute,
      routeType: 'fastest',
      label: 'Nhanh thực tế (Dynamic Flow)',
      shortLabel: 'Nhanh nhất',
      sublabel: `Tốc độ thực ~${fastestRoute.realAvgSpeedKmh} km/h • Trễ${delayText} • Tin cậy ${fastestRoute.rpi}%`,
      tagText: `Nhanh thực tế • ~${fastestRoute.realAvgSpeedKmh} km/h`,
      tagClass: 'gm-tag-fastest',
      trafficDesc: `${bottleneckDesc} (Mô hình BPR TomTom + VOV)`,
      jamPercent: fastJam,
      freeFlowPercent: fastFree,
      moderatePercent: fastestRoute.moderatePercent,
      severePercent: fastestRoute.severePercent,
      isRecommended: (activeAvoidLevel === 3),
      color: '#1a73e8',
      avoidLevel: 3,
      mergedLevels: [3]
    };

    // Kiểm tra các chế độ có trùng cùng một tuyến hình học không
    const sameSafeFast = isSameRoute(safeRoute, fastestRoute);
    const sameBalancedFast = isSameRoute(balancedRoute, fastestRoute);
    const sameSafeBalanced = isSameRoute(safeRoute, balancedRoute);

    let routes = [];

    // Trường hợp 1: Cả 3 chế độ trùng nhau -> Chỉ hiện đúng 1 chế độ đường đi nhanh nhất
    if ((sameSafeFast && sameBalancedFast) || passableCandidates.length === 1) {
      const singleFastest = {
        ...routeFastest,
        label: 'Nhanh nhất',
        shortLabel: 'Nhanh nhất',
        tagText: `Nhanh nhất • ~${fastestRoute.realAvgSpeedKmh} km/h`,
        isRecommended: true,
        avoidLevel: 3,
        mergedLevels: [3, 1, 2]
      };
      routes = [singleFastest];
    } else if (sameSafeFast) {
      // Trường hợp 2a: Nhanh trùng An toàn (Thứ tự ưu tiên: Nhanh -> An toàn)
      const mergedFastSafe = {
        ...routeFastest,
        label: 'Nhanh thực tế + An toàn hành lang lớn',
        shortLabel: 'Nhanh + An toàn',
        tagText: `Nhanh & An toàn • ~${fastestRoute.realAvgSpeedKmh} km/h`,
        mergedLevels: [3, 1],
        avoidLevel: (activeAvoidLevel === 1 || activeAvoidLevel === 3) ? activeAvoidLevel : 3,
        isRecommended: (activeAvoidLevel === 1 || activeAvoidLevel === 3)
      };
      const cardBalanced = {
        ...routeBalanced,
        mergedLevels: [2],
        isRecommended: (activeAvoidLevel === 2)
      };
      routes = (activeAvoidLevel === 2) ? [cardBalanced, mergedFastSafe] : [mergedFastSafe, cardBalanced];
    } else if (sameBalancedFast) {
      // Trường hợp 2b: Nhanh trùng Êm ái (Thứ tự ưu tiên: Nhanh -> Êm ái)
      const mergedFastBalanced = {
        ...routeFastest,
        label: 'Nhanh thực tế + Trục chính êm ái',
        shortLabel: 'Nhanh + Êm ái',
        tagText: `Nhanh & Êm ái • ~${fastestRoute.realAvgSpeedKmh} km/h`,
        mergedLevels: [3, 2],
        avoidLevel: (activeAvoidLevel === 2 || activeAvoidLevel === 3) ? activeAvoidLevel : 3,
        isRecommended: (activeAvoidLevel === 2 || activeAvoidLevel === 3)
      };
      const cardSafe = {
        ...routeSafe,
        mergedLevels: [1],
        isRecommended: (activeAvoidLevel === 1)
      };
      routes = (activeAvoidLevel === 1) ? [cardSafe, mergedFastBalanced] : [mergedFastBalanced, cardSafe];
    } else if (sameSafeBalanced) {
      // Trường hợp 2c: An toàn trùng Êm ái (Thứ tự ưu tiên: An toàn -> Êm ái)
      const mergedSafeBalanced = {
        ...routeSafe,
        label: 'An toàn hành lang lớn + Trục chính êm ái',
        shortLabel: 'An toàn + Êm ái',
        tagText: `An toàn & Êm ái • Tin cậy ${safeRoute.rpi}%`,
        mergedLevels: [1, 2],
        avoidLevel: (activeAvoidLevel === 1 || activeAvoidLevel === 2) ? activeAvoidLevel : 1,
        isRecommended: (activeAvoidLevel === 1 || activeAvoidLevel === 2)
      };
      const cardFast = {
        ...routeFastest,
        mergedLevels: [3],
        isRecommended: (activeAvoidLevel === 3)
      };
      routes = (activeAvoidLevel === 3) ? [cardFast, mergedSafeBalanced] : [mergedSafeBalanced, cardFast];
    } else {
      // Trường hợp 3: Cả 3 chế độ là 3 tuyến khác nhau
      routes = [routeSafe, routeBalanced, routeFastest];
      if (activeAvoidLevel === 2) {
        routes = [routeBalanced, routeSafe, routeFastest];
      } else if (activeAvoidLevel === 3) {
        routes = [routeFastest, routeBalanced, routeSafe];
      }
    }

    return {
      noPassableRoute: false,
      avoidLevel: activeAvoidLevel,
      vehicleSpecs: specs,
      routes,
      blockedRoutes: blockedRoutes || [],
      avoidedRoads: cleanAvoidRoads || [],
      totalHazards: fastestRoute.warnings.length,
      floodHazards: fastestRoute.matchedFloods,
      trafficHazards: fastestRoute.matchedTraffics
    };
  }

  // Tạo các tuyến dự phòng chất lượng cao khi OSRM không phản hồi hoặc ngoại tuyến
  generateFallbackRoutes(origin, destination, viaWaypoint = null) {
    const directDistMeters = this.getDistanceMeters(origin.lat, origin.lng, destination.lat, destination.lng);
    const hasValidVia = Boolean(viaWaypoint && typeof viaWaypoint.lat === 'number' && typeof viaWaypoint.lng === 'number');
    const detourBaseDistMeters = hasValidVia
      ? (this.getDistanceMeters(origin.lat, origin.lng, viaWaypoint.lat, viaWaypoint.lng) +
        this.getDistanceMeters(viaWaypoint.lat, viaWaypoint.lng, destination.lat, destination.lng))
      : directDistMeters;
    const stepsCount = Math.max(12, Math.min(30, Math.round(detourBaseDistMeters / 200)));

    // Tuyến 1: Trực diện trục chính (tôn trọng viaWaypoint nếu có)
    const directPolyline = [];
    for (let i = 0; i <= stepsCount; i++) {
      const ratio = i / stepsCount;
      if (hasValidVia) {
        if (ratio <= 0.5) {
          const u = ratio * 2;
          directPolyline.push([
            origin.lat + (viaWaypoint.lat - origin.lat) * u,
            origin.lng + (viaWaypoint.lng - origin.lng) * u
          ]);
        } else {
          const u = (ratio - 0.5) * 2;
          directPolyline.push([
            viaWaypoint.lat + (destination.lat - viaWaypoint.lat) * u,
            viaWaypoint.lng + (destination.lng - viaWaypoint.lng) * u
          ]);
        }
      } else {
        const lat = origin.lat + (destination.lat - origin.lat) * ratio;
        const lng = origin.lng + (destination.lng - origin.lng) * ratio;
        directPolyline.push([lat, lng]);
      }
    }
    const directDurationMin = Math.max(4, Math.round((detourBaseDistMeters / 1000) / 25 * 60));
    const directRoute = {
      distanceKm: (detourBaseDistMeters / 1000).toFixed(1),
      distanceMeters: Math.round(detourBaseDistMeters),
      durationMin: directDurationMin,
      durationSeconds: directDurationMin * 60,
      polyline: directPolyline,
      steps: [
        { instruction: 'Khởi hành từ ' + (origin.title || 'điểm xuất phát'), distance: Math.round(detourBaseDistMeters * 0.5), name: 'Trục đường chính' },
        { instruction: 'Đến đích ' + (destination.title || 'điểm đến'), distance: Math.round(detourBaseDistMeters * 0.5), name: 'Đích đến' }
      ]
    };

    // Tuyến 2: Uốn cong vòng cung né rốn ngập (Quadratic Detour Arc)
    const midLat = (origin.lat + destination.lat) / 2;
    const midLng = (origin.lng + destination.lng) / 2;
    const dLat = destination.lat - origin.lat;
    const dLng = destination.lng - origin.lng;
    const pLat = -dLng * 0.22;
    const pLng = dLat * 0.22;

    const detourPolyline = [];
    for (let i = 0; i <= stepsCount; i++) {
      const t = i / stepsCount;
      const lat = (1 - t) * (1 - t) * origin.lat + 2 * (1 - t) * t * (midLat + pLat) + t * t * destination.lat;
      const lng = (1 - t) * (1 - t) * origin.lng + 2 * (1 - t) * t * (midLng + pLng) + t * t * destination.lng;
      detourPolyline.push([lat, lng]);
    }
    const detourDistMeters = Math.round(detourBaseDistMeters * 1.15);
    const detourDurationMin = Math.max(5, Math.round((detourDistMeters / 1000) / 26 * 60));
    const detourRoute = {
      distanceKm: (detourDistMeters / 1000).toFixed(1),
      distanceMeters: detourDistMeters,
      durationMin: detourDurationMin,
      durationSeconds: detourDurationMin * 60,
      polyline: detourPolyline,
      steps: [
        { instruction: 'Khởi hành theo hành lang lớn cao ráo', distance: Math.round(detourDistMeters * 0.4), name: 'Hành lang lớn' },
        { instruction: 'Chuyển hướng an toàn né khu vực trũng thấp', distance: Math.round(detourDistMeters * 0.6), name: 'Đường bao cao ráo' }
      ]
    };

    return [directRoute, detourRoute];
  }

  doesRouteViolateAvoidRoads(route, cleanAvoidRoads = []) {
    if (!route || !Array.isArray(cleanAvoidRoads) || cleanAvoidRoads.length === 0) return false;
    return (route.steps || []).some(s => {
      const sName = (s.name || '').toLowerCase();
      return cleanAvoidRoads.some(ar => sName.includes(ar));
    });
  }

  doesRouteviolateAvoidRoads(route, cleanAvoidRoads = []) {
    return this.doesRouteViolateAvoidRoads(route, cleanAvoidRoads);
  }

  /**
   * THUẬT TOÁN ĐỊNH TUYẾN CHÍNH:
   * Tìm kiếm lộ trình xét Đặc tính Kỹ thuật & Nguy cơ của Phương tiện
   * Hỗ trợ cấm đường / né đường giả định (avoidRoads) theo yêu cầu tự nhiên của người dùng
   */
  async calculateMultiRoutes({ origin, destination, viaWaypoint = null, floodPoints = [], trafficIncidents = [], vehicleType = 'motorbike', avoidLevel = 1, avoidRoads = [], timeOffsetHours = null, airQuality = null, weatherStations = [], airHazards = [] }) {
    const _routeStartMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const { specs, blockedFloods, cautionFloods, safeFloods, blockedTraffics } =
      this.classifyHazards(floodPoints, trafficIncidents, vehicleType);

    const directDistMeters = this.getDistanceMeters(origin.lat, origin.lng, destination.lat, destination.lng);
    const hasValidVia = Boolean(viaWaypoint && typeof viaWaypoint.lat === 'number' && typeof viaWaypoint.lng === 'number');
    const detourBaseDistMeters = hasValidVia
      ? (this.getDistanceMeters(origin.lat, origin.lng, viaWaypoint.lat, viaWaypoint.lng) +
        this.getDistanceMeters(viaWaypoint.lat, viaWaypoint.lng, destination.lat, destination.lng))
      : directDistMeters;

    // Chuẩn hóa danh sách các tuyến đường giả định cấm / cần né
    const cleanAvoidRoads = (Array.isArray(avoidRoads) ? avoidRoads : (avoidRoads ? [avoidRoads] : []))
      .map(r => String(r || '').toLowerCase().replace(/^(?:đường|phố|tuyến)\s+/i, '').trim())
      .filter(r => r.length >= 2);

    // 1. Kiểm tra nếu điểm xuất phát hoặc điểm đến nằm ngay trong tâm rốn ngập sâu
    const originInDeepFlood = blockedFloods.find(f =>
      this.getDistanceMeters(origin.lat, origin.lng, f.lat, f.lng) <= (f.radius || specs.corridorBuffer)
    );
    const destInDeepFlood = blockedFloods.find(f =>
      this.getDistanceMeters(destination.lat, destination.lng, f.lat, f.lng) <= (f.radius || specs.corridorBuffer)
    );

    if (originInDeepFlood || destInDeepFlood) {
      const badSpot = originInDeepFlood || destInDeepFlood;
      const failRes = {
        noPassableRoute: true,
        vehicleSpecs: specs,
        vehicleType,
        avoidLevel,
        blockedFloods,
        message: `Khu vực ${originInDeepFlood ? 'xuất phát' : 'điểm đến'} (${badSpot.name}) đang ngập sâu ${badSpot.depth_cm}cm, vượt quá giới hạn an toàn ${specs.maxPassableDepth}cm của ${specs.name}.`,
        advice: `Nguy cơ: ${specs.hazardRisk}. Bạn nên tạm hoãn xuất phát hoặc đổi sang xe gầm cao / xe cứu hộ.`,
        routes: []
      };
      if (typeof window !== 'undefined' && window.moveSafeLogger) {
        window.moveSafeLogger.log({
          category: 'routing',
          title: `Định tuyến Né ngập (${specs.name}) - Tạm dừng an toàn`,
          source: 'js/routing-service.js :: calculateMultiRoutes()',
          durationMs: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - _routeStartMs,
          status: 'warning',
          input: { origin, destination, vehicleType, avoidRoads: cleanAvoidRoads, activeFloodPointsCount: floodPoints.length, activeTrafficIncidentsCount: trafficIncidents.length, directDistanceMeters: Math.round(directDistMeters) },
          steps: [
            { stepName: 'Bước 1: Phân loại Ngập theo Vật lý Phương tiện (classifyHazards)', formulaOrRule: `blocked >= ${specs.maxPassableDepth}cm | safe <= ${specs.safeDepth}cm`, detail: `Phát hiện ${blockedFloods.length} điểm ngập vượt ngưỡng cho ${specs.name}.` },
            { stepName: 'Bước 2: Kiểm tra Tâm rốn ngập tại Điểm đầu / Điểm cuối', formulaOrRule: `getDistanceMeters <= radius (${specs.corridorBuffer}m)`, detail: `${badSpot.name} đang ngập ${badSpot.depth_cm}cm > ${specs.maxPassableDepth}cm -> Ngắt sớm để bảo vệ động cơ.` }
          ],
          output: { noPassableRoute: true, message: failRes.message, advice: failRes.advice }
        });
      }
      return failRes;
    }

    // 2. Lấy tuyến trực tiếp từ OSRM (hỗ trợ chèn điểm dừng chân viaWaypoint)
    const osrmCoords = hasValidVia
      ? [
        [origin.lng, origin.lat],
        [viaWaypoint.lng, viaWaypoint.lat],
        [destination.lng, destination.lat]
      ]
      : [
        [origin.lng, origin.lat],
        [destination.lng, destination.lat]
      ];
    const directRoutes = await this.fetchOsrmRoute(osrmCoords).catch(() => []);

    // Kiểm tra sơ bộ các tuyến trực tiếp xem có tuyến nào đi được an toàn & sạch hoàn toàn không
    let directPassableCount = 0;
    let directCleanCount = 0;
    const directMatchedSevereHazards = [];
    directRoutes.forEach(r => {
      const p = this.checkRoutePassability(r.polyline, blockedFloods, blockedTraffics, specs.corridorBuffer);
      const v = this.checkVehicleRoadRestrictions(r, vehicleType);
      let hitsAvoid = false;
      if (cleanAvoidRoads.length > 0) {
        hitsAvoid = (r.steps || []).some(s => {
          const sName = (s.name || '').toLowerCase();
          return cleanAvoidRoads.some(ar => sName.includes(ar));
        });
      }
      if (p.isPassable && v.allowed && !hitsAvoid) {
        directPassableCount++;
        const evalPreview = this.evaluatePassableRoute(r, cautionFloods, safeFloods, trafficIncidents, specs, timeOffsetHours);
        const severeOnDirect = (evalPreview.matchedTraffics || []).filter(t => t.isJam && Number(t.delaySeconds) >= 450);
        if (evalPreview.matchedFloods.length === 0 && severeOnDirect.length === 0) {
          directCleanCount++;
        } else {
          evalPreview.matchedFloods.forEach(fl => {
            if (!directMatchedSevereHazards.some(h => this.isSameHazard(h, fl))) directMatchedSevereHazards.push(fl);
          });
          severeOnDirect.forEach(tr => {
            if (!directMatchedSevereHazards.some(h => this.isSameHazard(h, tr))) directMatchedSevereHazards.push(tr);
          });
        }
      }
    });

    const allRawCandidates = [...directRoutes];

    // 3. Sinh các tuyến vòng (Bypass Detours) khi thiếu tuyến khả dụng hoặc toàn bộ tuyến thẳng dính ngập nhẹ/kẹt nặng
    const hazardsForDetours = [...blockedFloods, ...cautionFloods];
    if (directCleanCount === 0 && directMatchedSevereHazards.length > 0) {
      directMatchedSevereHazards.slice(0, 3).forEach(h => {
        if (!hazardsForDetours.some(ex => this.isSameHazard(ex, h))) {
          hazardsForDetours.push(h);
        }
      });
    }

    // Nếu có đường cần né giả định, tìm tọa độ đại diện của tuyến đường đó và bổ sung chướng ngại vật để sinh đường vòng
    if (cleanAvoidRoads.length > 0) {
      let avoidCoord = null;
      // Thử tìm trong các step của direct route trước
      for (const dr of directRoutes) {
        for (let si = 0; si < (dr.steps || []).length; si++) {
          const st = dr.steps[si];
          const stName = (st.name || '').toLowerCase();
          if (cleanAvoidRoads.some(ar => stName.includes(ar))) {
            const ratio = (si + 0.5) / Math.max(1, dr.steps.length);
            const ptIdx = Math.min(dr.polyline.length - 1, Math.floor(dr.polyline.length * ratio));
            if (dr.polyline[ptIdx]) {
              avoidCoord = { lat: dr.polyline[ptIdx][0], lng: dr.polyline[ptIdx][1] };
              break;
            }
          }
        }
        if (avoidCoord) break;
      }

      // Thử tìm trong danh mục phường/đường phố Hà Nội nếu chưa có tọa độ
      if (!avoidCoord && typeof window !== 'undefined' && Array.isArray(window.HANOI_WARDS_DATA)) {
        for (const w of window.HANOI_WARDS_DATA) {
          const hasSt = (w.mainStreets || []).some(s => cleanAvoidRoads.some(ar => s.toLowerCase().includes(ar)));
          if (hasSt) {
            avoidCoord = { lat: w.lat, lng: w.lng };
            break;
          }
        }
      }

      // Nếu vẫn chưa có, lấy điểm giữa A-B làm mốc lệch
      if (!avoidCoord) {
        avoidCoord = { lat: (origin.lat + destination.lat) / 2, lng: (origin.lng + destination.lng) / 2 };
      }

      hazardsForDetours.push({
        id: 'avoid-road-simulated',
        name: `Đường cấm: ${cleanAvoidRoads.join(', ')}`,
        lat: avoidCoord.lat,
        lng: avoidCoord.lng,
        radius: 800,
        depth_cm: 99
      });
    }

    if ((directPassableCount < 2 || directCleanCount < 1) && hazardsForDetours.length > 0) {
      const customOffsets = cleanAvoidRoads.length > 0 ? [1800, 2600, 3400] : null;
      const detourWaypoints = this.generateDetourWaypoints(origin, destination, hazardsForDetours, specs, customOffsets);

      // Pha 1: Thử 4 waypoint ưu tiên cao nhất trước để tránh lỗi Rate-Limit 429 từ OSRM (giữ viaWaypoint nếu có)
      const tier1Waypoints = detourWaypoints.slice(0, 4);
      const tier1Results = await Promise.all(tier1Waypoints.map(wp =>
        this.fetchOsrmRoute(this.buildDetourOsrmCoords(origin, destination, wp, viaWaypoint)).catch(() => [])
      ));
      let foundPassableDetour = 0;
      tier1Results.forEach(res => {
        if (res && res.length > 0) {
          allRawCandidates.push(res[0]);
          const chk = this.checkRoutePassability(res[0].polyline, blockedFloods, blockedTraffics, specs.corridorBuffer);
          if (chk.isPassable && !this.doesRouteviolateAvoidRoads(res[0], cleanAvoidRoads)) {
            foundPassableDetour++;
          }
        }
      });

      // Pha 2: Chỉ khi Pha 1 chưa đủ tuyến sạch mới gọi tiếp tối đa 4 waypoint mở rộng
      if (directPassableCount + foundPassableDetour < 2 && detourWaypoints.length > 4) {
        const tier2Waypoints = detourWaypoints.slice(4, 8);
        const tier2Results = await Promise.all(tier2Waypoints.map(wp =>
          this.fetchOsrmRoute(this.buildDetourOsrmCoords(origin, destination, wp, viaWaypoint)).catch(() => [])
        ));
        tier2Results.forEach(res => {
          if (res && res.length > 0) allRawCandidates.push(res[0]);
        });
      }
    }

    if (allRawCandidates.length === 0) {
      console.warn('[RoutingService] OSRM không phản hồi, tự động kích hoạt bộ định tuyến dự phòng ngoại tuyến.');
      const fallbackRoutes = this.generateFallbackRoutes(origin, destination, viaWaypoint);
      allRawCandidates.push(...fallbackRoutes);
    }

    // 4. Bộ lọc chất lượng hình học (Trùng lặp, Quay đầu, Vòng quá mức)
    let goodCandidates = this.filterDistinctRoutes(allRawCandidates);
    if (!hasValidVia) {
      goodCandidates = goodCandidates.filter(route =>
        !this.detectBacktracking(route.polyline, origin.lat, origin.lng, destination.lat, destination.lng)
      );
    }
    goodCandidates = goodCandidates.filter(route =>
      !this.isExcessiveDetour(route, detourBaseDistMeters, cleanAvoidRoads.length > 0 ? 2.8 : 2.2)
    );

    // 5. BỘ LỌC CỐT TỬ: ĐÁNH GIÁ TÍNH KHẢ DỤNG (PASSABILITY) & QUY ĐỊNH GIAO THÔNG CHO PHƯƠNG TIỆN
    const passableCandidates = [];
    const blockedRoutes = [];

    goodCandidates.forEach(route => {
      const { isPassable, blockedBy } = this.checkRoutePassability(
        route.polyline, blockedFloods, blockedTraffics, specs.corridorBuffer
      );

      const roadRule = this.checkVehicleRoadRestrictions(route, vehicleType);

      // Kiểm tra xem tuyến đường có dính vào tuyến đường giả định cấm / cần né không
      let hitsAvoidRoad = false;
      let avoidHitName = '';
      if (cleanAvoidRoads.length > 0) {
        for (const step of (route.steps || [])) {
          const sName = (step.name || '').toLowerCase();
          for (const ar of cleanAvoidRoads) {
            if (sName.includes(ar)) {
              hitsAvoidRoad = true;
              avoidHitName = step.name || ar;
              break;
            }
          }
          if (hitsAvoidRoad) break;
        }
      }

      if (isPassable && roadRule.allowed && !hitsAvoidRoad) {
        passableCandidates.push(route);
      } else {
        let reasonText = '';
        if (hitsAvoidRoad) {
          reasonText = `Đi qua tuyến đường giả định cấm: ${avoidHitName}`;
          blockedBy.push({
            hazardType: 'avoid_road',
            description: reasonText
          });
        } else if (!roadRule.allowed) {
          reasonText = roadRule.violation;
          blockedBy.push({
            hazardType: 'vehicle_restriction',
            description: roadRule.violation
          });
        } else if (blockedBy.length > 0) {
          const firstHazard = blockedBy[0];
          reasonText = firstHazard.hazardType === 'blocked_flood'
            ? `Ngập ${firstHazard.depth_cm}cm tại ${firstHazard.name} (vượt ngưỡng ${specs.maxPassableDepth}cm của ${specs.name})`
            : `Đóng đường / kẹt cứng tại ${firstHazard.description || firstHazard.name || 'trục chính'}`;
        }
        blockedRoutes.push({
          ...route,
          blockedBy,
          reason: reasonText
        });
      }
    });

    // 6. Xử lý trường hợp KHÔNG CÓ ĐƯỜNG ĐI ĐƯỢC
    if (passableCandidates.length === 0) {
      const depths = blockedFloods.map(f => f.depth_cm);
      const minD = depths.length > 0 ? Math.min(...depths) : specs.maxPassableDepth;
      const maxD = depths.length > 0 ? Math.max(...depths) : specs.maxPassableDepth;
      const blockedResult = {
        noPassableRoute: true,
        vehicleSpecs: specs,
        vehicleType,
        avoidLevel,
        blockedFloods,
        blockedRoutes,
        message: `Không có tuyến đường khả dụng cho ${specs.name} lúc này!`,
        advice: `Tất cả các ngả đường tiếp cận đều đang ngập sâu từ ${minD}cm - ${maxD}cm (vượt quá giới hạn an toàn ${specs.maxPassableDepth}cm). Nguy cơ cao ${specs.hazardRisk.toLowerCase()}.`,
        routes: []
      };
      if (typeof window !== 'undefined' && window.moveSafeLogger) {
        window.moveSafeLogger.log({
          category: 'routing',
          title: `Định tuyến Né ngập (${specs.name}) - Toàn bộ lộ trình bị chặn`,
          source: 'js/routing-service.js :: calculateMultiRoutes()',
          durationMs: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - _routeStartMs,
          status: 'warning',
          input: { origin, destination, viaWaypoint, vehicleType, avoidRoads: cleanAvoidRoads, activeFloodPointsCount: floodPoints.length, activeTrafficIncidentsCount: trafficIncidents.length, directDistanceMeters: Math.round(directDistMeters) },
          steps: [
            { stepName: 'Bước 1: Phân loại Chướng ngại (classifyHazards)', formulaOrRule: `maxPassable=${specs.maxPassableDepth}cm, safe=${specs.safeDepth}cm`, detail: `${blockedFloods.length} ngập cấm, ${cautionFloods.length} ngập cảnh báo, ${blockedTraffics.length} điểm kẹt cứng/đóng đường.` },
            { stepName: 'Bước 2: Truy vấn OSRM & Sinh Waypoint Pháp tuyến', formulaOrRule: 'perpLat = -dLng/len; perpLng = dLat/len', detail: `OSRM trực tiếp: ${directRoutes.length} tuyến | Tổng ứng viên sau Detour Waypoints: ${allRawCandidates.length} tuyến.` },
            { stepName: 'Bước 3: Lọc Hình học & Quét Hành lang Corridor X-Ray', formulaOrRule: `detectBacktracking + isExcessiveDetour(2.2x) + buffer ${specs.corridorBuffer}m`, detail: `Sau lọc hình học còn ${goodCandidates.length} tuyến -> Tất cả ${blockedRoutes.length} tuyến đều cắt qua điểm ngập/cấm.` }
          ],
          output: { noPassableRoute: true, blockedCount: blockedRoutes.length, blockedReasons: blockedRoutes.slice(0, 5).map(b => b.reason), advice: blockedResult.advice }
        });
      }
      return blockedResult;
    }

    // 7. Đánh giá chi tiết lưu thông & nước nông + phơi nhiễm không khí trên các tuyến ĐI ĐƯỢC
    const analyzedPassableRoutes = passableCandidates.map(route => {
      const evaluated = this.evaluatePassableRoute(route, cautionFloods, safeFloods, trafficIncidents, specs, timeOffsetHours);
      const airMeta = this.evaluateRouteAirExposure(evaluated, specs, { airQuality, weatherStations, airHazards });
      return {
        ...evaluated,
        airExposure: airMeta.airExposure,
        co2Grams: airMeta.co2Grams
      };
    });

    // 8. Xây dựng 3 chế độ từ các tuyến ĐI ĐƯỢC
    const finalOutput = this.buildThreePassableModes(analyzedPassableRoutes, avoidLevel, specs, blockedRoutes, cleanAvoidRoads);

    if (typeof window !== 'undefined' && window.moveSafeLogger) {
      window.moveSafeLogger.log({
        category: 'routing',
        title: `Định tuyến Đa mục tiêu (${specs.name})`,
        source: 'js/routing-service.js :: calculateMultiRoutes()',
        durationMs: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - _routeStartMs,
        status: 'success',
        input: {
          origin,
          destination,
          viaWaypoint,
          vehicleType,
          vehicleSpecs: {
            safeDepth: specs.safeDepth,
            maxPassableDepth: specs.maxPassableDepth,
            corridorBuffer: specs.corridorBuffer,
            allowAlleys: specs.allowAlleys,
            speedFactor: specs.speedFactor
          },
          avoidRoads: cleanAvoidRoads,
          activeFloodPointsCount: floodPoints.length,
          activeTrafficIncidentsCount: trafficIncidents.length,
          directDistanceMeters: Math.round(directDistMeters)
        },
        steps: [
          {
            stepName: 'Bước 1: Phân loại Chướng ngại theo Vật lý Xe (classifyHazards)',
            formulaOrRule: `safe <= ${specs.safeDepth}cm | caution < ${specs.maxPassableDepth}cm | blocked >= ${specs.maxPassableDepth}cm`,
            detail: `Ghi nhận ${blockedFloods.length} rốn ngập cấm, ${cautionFloods.length} ngập thận trọng, ${safeFloods.length} nước nông và ${blockedTraffics.length} kẹt xe cứng.`,
            metrics: { blockedFloods: blockedFloods.length, cautionFloods: cautionFloods.length, blockedTraffics: blockedTraffics.length }
          },
          {
            stepName: 'Bước 2: Truy vấn OSRM & Sinh Waypoint Né Pháp tuyến (generateDetourWaypoints)',
            formulaOrRule: 'perpLat = -(dLng/len), perpLng = dLat/len @ 40% & 60%',
            detail: `Tuyến trực tiếp OSRM: ${directRoutes.length} (${directPassableCount} sạch). Tổng số tuyến ứng viên sau pha Detour: ${allRawCandidates.length}.`,
            metrics: { directRoutes: directRoutes.length, directPassableCount, rawCandidates: allRawCandidates.length }
          },
          {
            stepName: 'Bước 3: Lọc Hình học & Quét Hành lang Corridor X-Ray (checkRoutePassability)',
            formulaOrRule: `BBox(0.006°) + Projection u∈[0,1] <= ${specs.corridorBuffer}m | Detour <= 2.2x`,
            detail: `Sau loại đi vòng & trùng lặp còn ${goodCandidates.length} tuyến -> ${passableCandidates.length} tuyến khả dụng, ${blockedRoutes.length} tuyến bị chặn.`,
            metrics: { afterGeometryFilter: goodCandidates.length, passableCount: passableCandidates.length, blockedCount: blockedRoutes.length }
          },
          {
            stepName: 'Bước 4: Mô hình Phi tuyến BPR, Anti-Alley Trap & Chấm điểm (evaluatePassableRoute)',
            formulaOrRule: 'bprDelay = round(4*0.15*(V/C)^4*8) * (peak ? 1.35 : 1); RPI[35..98]; Eco[40..99]',
            detail: `Tính thời gian thực, kiểm tra hẻm (>250m hoặc >15% bị gắn bẫy với 4 bánh), điểm RPI & Eco-Smooth trên ${analyzedPassableRoutes.length} tuyến.`,
            metrics: analyzedPassableRoutes.slice(0, 4).map(r => ({
              distanceKm: r.distanceKm,
              durationMin: r.durationMin,
              realAvgSpeedKmh: r.realAvgSpeedKmh,
              jamPercent: r.jamPercent,
              hasAlleyTrap: r.hasAlleyTrap,
              rpi: r.rpi,
              ecoScore: r.ecoScore
            }))
          },
          {
            stepName: 'Bước 5: Tối ưu Đa mục tiêu thành 3 Chế độ (buildThreePassableModes)',
            formulaOrRule: 'Dynamic Flow (min duration) | Resilient (no alley, 0 flood, max RPI) | Eco-Smooth (max EcoScore)',
            detail: `Chọn ra ${(finalOutput.routes || []).length} phương án đại diện tốt nhất theo tiêu chí tách biệt hình học.`
          }
        ],
        output: {
          selectedRoutes: (finalOutput.routes || []).map(r => ({
            routeType: r.routeType,
            label: r.label,
            distanceKm: r.distanceKm,
            durationMin: r.durationMin,
            realAvgSpeedKmh: r.realAvgSpeedKmh,
            jamPercent: r.jamPercent,
            rpi: r.rpi,
            ecoScore: r.ecoScore,
            matchedFloodsCount: (r.matchedFloods || []).length
          })),
          blockedRoutes: blockedRoutes.slice(0, 5).map(b => ({ reason: b.reason, distanceKm: b.distanceKm }))
        }
      });
    }

    return finalOutput;
  }
}

// Khởi tạo global instance trong browser và export trong Node.js
if (typeof window !== 'undefined') {
  window.routingService = new RoutingService();
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RoutingService;
}
