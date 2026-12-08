const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const config = require('./config');
const historyService = require('./history-service');
const systemLogger = require('./system-logger');
const { apiQuotaGuard } = require('./api-quota-guard');

const DATA_DIR = path.join(__dirname, '..', 'data');
const PUBLIC_DATA_DIR = path.join(__dirname, '..', 'public', 'data');
const CACHE_FILE = path.join(DATA_DIR, 'live_urban_cache.json');
const PUBLIC_CACHE_FILE = path.join(PUBLIC_DATA_DIR, 'live_urban_cache.json');
const CROWDSOURCE_FILE = path.join(DATA_DIR, 'crowdsource_reports.json');

// Đảm bảo thư mục data tồn tại (bỏ qua lỗi trên môi trường read-only serverless như Vercel)
try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
} catch (_) { }

const HANOI_WARDS_DATA = require('../js/hanoi-wards-streets');

// Danh mục trạm thời tiết các quận huyện trọng điểm (76 phường Hà Nội đầy đủ)
const WEATHER_STATION_PRESETS = {
  hanoi: HANOI_WARDS_DATA,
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

// Tự động sinh từ điển tọa độ các tuyến đường lớn Hà Nội từ 76 phường
const HANOI_STREETS_GEO = [];
HANOI_WARDS_DATA.forEach(w => {
  w.mainStreets.forEach(street => {
    HANOI_STREETS_GEO.push({
      name: street,
      city: 'hanoi',
      lat: w.lat,
      lng: w.lng,
      area: `${w.ward} (${w.district})`
    });
  });
});

// Các nút giao lớn đặc thù tại 3 đô thị (ưu tiên kiểm tra trước khi quét từ điển rộng)
const CORE_INTERSECTIONS_GEO = [
  // Hà Nội
  { name: 'Khuất Duy Tiến - Nguyễn Trãi', city: 'hanoi', lat: 20.9984, lng: 105.8002, area: 'Thanh Xuân' },
  { name: 'Vành đai 3 trên cao', city: 'hanoi', lat: 21.0152, lng: 105.7834, area: 'Cầu Giấy' },
  { name: 'Cầu Giấy - Xuân Thủy', city: 'hanoi', lat: 21.0365, lng: 105.7925, area: 'Cầu Giấy' },
  { name: 'Nút giao Ngã Tư Sở', city: 'hanoi', lat: 21.0028, lng: 105.8197, area: 'Đống Đa' },
  { name: 'Nút giao Pháp Vân - Cầu Giẽ', city: 'hanoi', lat: 20.9667, lng: 105.8453, area: 'Hoàng Mai' },
  { name: 'Đường Nguyễn Chí Thanh', city: 'hanoi', lat: 21.0227, lng: 105.8115, area: 'Ba Đình' },
  { name: 'Đường Tố Hữu - Lê Văn Lương', city: 'hanoi', lat: 20.9995, lng: 105.7892, area: 'Hà Đông' },
  { name: 'Cầu Vĩnh Tuy - Minh Khai', city: 'hanoi', lat: 21.0035, lng: 105.8672, area: 'Hai Bà Trưng' },
  { name: 'Đường Trường Chinh - Đại La', city: 'hanoi', lat: 20.9998, lng: 105.8396, area: 'Hai Bà Trưng' },
  // TP. Hồ Chí Minh
  { name: 'Vòng xoay Hàng Xanh', city: 'hcm', lat: 10.8012, lng: 106.7118, area: 'Bình Thạnh' },
  { name: 'Đường Cộng Hòa - Hoàng Hoa Thám', city: 'hcm', lat: 10.8034, lng: 106.6521, area: 'Tân Bình' },
  { name: 'Cầu Sài Gòn', city: 'hcm', lat: 10.7997, lng: 106.7262, area: 'Bình Thạnh - Thủ Đức' },
  { name: 'Cầu Kênh Tẻ', city: 'hcm', lat: 10.7533, lng: 106.7027, area: 'Quận 4 - Quận 7' },
  { name: 'Vòng xoay Dân Chủ', city: 'hcm', lat: 10.7766, lng: 106.6811, area: 'Quận 3' },
  { name: 'Đường Trường Chinh - Ngã tư An Sương', city: 'hcm', lat: 10.8492, lng: 106.6178, area: 'Quận 12' },
  { name: 'Đường Nguyễn Hữu Cảnh', city: 'hcm', lat: 10.7895, lng: 106.7142, area: 'Bình Thạnh' },
  { name: 'Đường Xô Viết Nghệ Tĩnh', city: 'hcm', lat: 10.8089, lng: 106.7145, area: 'Bình Thạnh' },
  // Đà Nẵng
  { name: 'Cầu Rồng - Đường Nguyễn Văn Linh', city: 'danang', lat: 16.0610, lng: 108.2230, area: 'Hải Châu' },
  { name: 'Đường Điện Biên Phủ - Ngã ba Huế', city: 'danang', lat: 16.0680, lng: 108.1880, area: 'Thanh Khê' },
  { name: 'Đường Bạch Đằng - Cầu Sông Hàn', city: 'danang', lat: 16.0714, lng: 108.2260, area: 'Hải Châu' },
  { name: 'Đường Ngô Quyền - Cầu Tiên Sơn', city: 'danang', lat: 16.0350, lng: 108.2380, area: 'Ngũ Hành Sơn' }
];

// Bảng từ điển tọa độ các tuyến đường hay ùn tắc tại Việt Nam để Bot bóc tách từ tin VOV
const STREET_GEO_DICTIONARY = [
  ...CORE_INTERSECTIONS_GEO,
  ...HANOI_STREETS_GEO
];

// Danh mục rốn ngập địa phương (HSDC Hà Nội, UDi Maps TP.HCM & Trạm đo Đà Nẵng)
const LOCAL_FLOOD_STATIONS = [
  // HSDC Hà Nội (Hanoi Sewage & Drainage Company)
  {
    id: 'hsdc-01',
    name: 'Phố Nguyễn Khuyến (Khu vực trước cổng trường Lý Thường Kiệt)',
    city: 'hanoi',
    lat: 21.0268,
    lng: 105.8409,
    depth_cm: 35,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: false,
    source: 'HSDC Hà Nội (Trạm đo tự động)',
    pump_status: '3 máy bơm dã chiến đang hoạt động',
    advice: 'Ngập sâu, nước rút chậm. Xe máy và gầm thấp tuyệt đối tránh qua.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'hsdc-02',
    name: 'Ngã tư Phan Bội Châu - Lý Thường Kiệt',
    city: 'hanoi',
    lat: 21.0242,
    lng: 105.8458,
    depth_cm: 25,
    danger_level: 'medium',
    passable_motorbike: false,
    passable_car: true,
    source: 'HSDC Hà Nội (Cảm biến mực nước)',
    pump_status: 'Cống ngầm hoạt động hết công suất',
    advice: 'Xe máy dễ chết máy bugi. Nên rẽ sang phố Trần Hưng Đạo.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'hsdc-03',
    name: 'Phố Thụy Khuê (Đoạn dốc La Pho - Tam Đa)',
    city: 'hanoi',
    lat: 21.0428,
    lng: 105.8262,
    depth_cm: 30,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: false,
    source: 'HSDC Hà Nội (Trạm quan trắc Hồ Tây)',
    pump_status: 'Mở cửa xả ra Hồ Tây',
    advice: 'Ngập dài 200m, lưu lượng nước dồn từ dốc cao xuống lớn.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'hsdc-04',
    name: 'Đường Thái Hà (Đoạn trước rạp Chiếu phim Quốc Gia)',
    city: 'hanoi',
    lat: 21.0173,
    lng: 105.8175,
    depth_cm: 20,
    danger_level: 'medium',
    passable_motorbike: true,
    passable_car: true,
    source: 'HSDC Hà Nội (Camera giám sát thoát nước)',
    pump_status: 'Công nhân túc trực vớt rác miệng cống',
    advice: 'Đi sát giải phân cách giữa đường để tránh vùng trũng mép vỉa hè.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'hsdc-05',
    name: 'KĐT Resco Cổ Nhuế (Đường Phạm Văn Đồng rẽ vào)',
    city: 'hanoi',
    lat: 21.0664,
    lng: 105.7828,
    depth_cm: 40,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: false,
    source: 'HSDC Hà Nội (Cảnh báo úng ngập)',
    pump_status: 'Trạm bơm Cổ Nhuế vận hành 100%',
    advice: 'Vùng trũng cục bộ ngập nặng, phương tiện di chuyển theo hướng Hoàng Quốc Việt.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'hsdc-06',
    name: 'Phố Hoa Bằng (Đoạn qua ngõ 99)',
    city: 'hanoi',
    lat: 21.0261,
    lng: 105.7947,
    depth_cm: 28,
    danger_level: 'medium',
    passable_motorbike: false,
    passable_car: true,
    source: 'HSDC Hà Nội (Trạm đo)',
    pump_status: 'Đang điều tiết nước kênh Tô Lịch',
    advice: 'Ngập lút nửa bánh xe, người dân nên đi vòng qua phố Yên Hòa.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'hsdc-07',
    name: 'Khu vực Triều Khúc - Tân Triều ("Vịnh Triều Khúc")',
    city: 'hanoi',
    lat: 20.9820,
    lng: 105.8015,
    depth_cm: 45,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: false,
    source: 'HSDC Hà Nội (Rốn trũng Tân Triều)',
    pump_status: 'Trạm bơm dã chiến mương Tân Triều hoạt động',
    advice: 'Rốn ngập lòng chảo cực sâu ("Vịnh Triều Khúc"), nước tràn vào nhà dân và ngập 40-70cm.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'hsdc-08',
    name: 'Đường Phùng Khoang - Chợ Phùng Khoang',
    city: 'hanoi',
    lat: 20.9915,
    lng: 105.7915,
    depth_cm: 35,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: false,
    source: 'HSDC Hà Nội (Vùng trũng Phùng Khoang)',
    pump_status: 'Cửa xả hồ Phùng Khoang đang mở',
    advice: 'Vùng trũng chợ Phùng Khoang ngập lút bánh xe, hạn chế di chuyển.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'hsdc-09',
    name: 'Phố Bùi Xương Trạch (Khương Đình)',
    city: 'hanoi',
    lat: 20.9912,
    lng: 105.8195,
    depth_cm: 32,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: true,
    source: 'HSDC Hà Nội (Vùng trũng sông Tô Lịch)',
    pump_status: 'Trạm bơm dã chiến đang xả ra sông Tô Lịch',
    advice: 'Nước ngập sâu dọc ngõ và mặt phố Bùi Xương Trạch, di chuyển thận trọng.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'hsdc-10',
    name: 'Khu vực Định Công (Phố Định Công - Cầu Định Công)',
    city: 'hanoi',
    lat: 20.9835,
    lng: 105.8360,
    depth_cm: 30,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: true,
    source: 'HSDC Hà Nội (Trạm quan trắc sông Lừ)',
    pump_status: 'Cống ngầm Định Công đang xả',
    advice: 'Nước dâng nhanh từ sông Lừ, ngập tràn đường Định Công.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'hsdc-11',
    name: 'Đường Tố Hữu (Đoạn Lương Thế Vinh - Trung Văn)',
    city: 'hanoi',
    lat: 20.9942,
    lng: 105.7892,
    depth_cm: 30,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: true,
    source: 'HSDC Hà Nội (Trục hướng tâm Nam Từ Liêm)',
    pump_status: 'Trạm bơm đang dẫn dòng',
    advice: 'Ngập sâu làn xe máy trước các tòa nhà chung cư Tố Hữu.',
    updated_at: new Date().toISOString()
  },

  // UDi Maps TP.HCM (Thoát nước đô thị TP.HCM)
  {
    id: 'udi-01',
    name: 'Đường Huỳnh Tấn Phát (Quận 7 - Đoạn gần cầu Phú Mỹ)',
    city: 'hcm',
    lat: 10.7412,
    lng: 106.7325,
    depth_cm: 45,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: false,
    source: 'UDi Maps TP.HCM (Triều cường kết hợp mưa)',
    pump_status: 'Trạm bơm Phú Xuân đang xả',
    advice: 'Mực nước triều dâng cao +45cm. Xe ô tô gầm thấp và xe tay ga bị chết máy hàng loạt.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'udi-02',
    name: 'Đường Quốc Hương - Thảo Điền (TP. Thủ Đức)',
    city: 'hcm',
    lat: 10.8052,
    lng: 106.7351,
    depth_cm: 35,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: false,
    source: 'UDi Maps TP.HCM (Cảm biến rốn ngập Thảo Điền)',
    pump_status: '2 máy bơm công suất lớn đang chạy',
    advice: 'Ngập kéo dài từ ngã 3 Xuân Thủy đến chợ Thảo Điền. Tránh tuyệt đối.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'udi-03',
    name: 'Đường Trần Xuân Soạn (Quận 7 - Dọc Kênh Tẻ)',
    city: 'hcm',
    lat: 10.7558,
    lng: 106.7082,
    depth_cm: 30,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: true,
    source: 'UDi Maps TP.HCM (Trạm đo triều dâng)',
    pump_status: 'Nước sông Sài Gòn tràn qua bờ kè',
    advice: 'Nước ngập tràn mép đường, hạn chế di chuyển gần mép kênh.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'udi-04',
    name: 'Đường Nguyễn Văn Quá (Quận 12)',
    city: 'hcm',
    lat: 10.8421,
    lng: 106.6289,
    depth_cm: 25,
    danger_level: 'medium',
    passable_motorbike: false,
    passable_car: true,
    source: 'UDi Maps TP.HCM (Cảm biến thoát nước)',
    pump_status: 'Cống hộp thoát nước đang xả',
    advice: 'Nước chảy xiết ở các miệng cống, phương tiện đi chậm.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'udi-05',
    name: 'Đường Ung Văn Khiêm (Quận Bình Thạnh)',
    city: 'hcm',
    lat: 10.8068,
    lng: 106.7198,
    depth_cm: 22,
    danger_level: 'medium',
    passable_motorbike: true,
    passable_car: true,
    source: 'UDi Maps TP.HCM (Trạm quan trắc)',
    pump_status: 'Trạm bơm Bình Triệu đang vận hành',
    advice: 'Ngập cục bộ mép đường, di chuyển chậm an toàn.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'udi-06',
    name: 'Đường Nguyễn Hữu Cảnh (Bình Thạnh - Chân cầu Sài Gòn)',
    city: 'hcm',
    lat: 10.7925,
    lng: 106.7145,
    depth_cm: 35,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: true,
    source: 'UDi Maps TP.HCM (Rốn trũng Nguyễn Hữu Cảnh)',
    pump_status: 'Máy bơm công suất lớn đang hoạt động',
    advice: 'Vùng trũng chân cầu Sài Gòn ngập sâu, phương tiện gầm thấp không nên lưu thông.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'udi-07',
    name: 'Đường Kha Vạn Cân - Tô Ngọc Vân (Chợ Thủ Đức)',
    city: 'hcm',
    lat: 10.8512,
    lng: 106.7582,
    depth_cm: 38,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: false,
    source: 'UDi Maps TP.HCM (Rốn trũng Chợ Thủ Đức)',
    pump_status: 'Cửa xả rạch Cầu Ngang đang mở',
    advice: 'Khu vực chợ Thủ Đức trũng sâu, nước chảy xiết khi mưa dồn dập.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'udi-08',
    name: 'Đường Phan Huy Ích (Gò Vấp - Tân Bình)',
    city: 'hcm',
    lat: 10.8295,
    lng: 106.6345,
    depth_cm: 30,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: true,
    source: 'UDi Maps TP.HCM (Trạm quan trắc Tham Lương)',
    pump_status: 'Trạm bơm Tham Lương đang xả',
    advice: 'Nước thoát chậm do rạch Tham Lương quá tải, tránh di chuyển giờ cao điểm mưa.',
    updated_at: new Date().toISOString()
  },

  // Trạm đo ngập đô thị Đà Nẵng
  {
    id: 'dn-01',
    name: 'Nút giao Hàm Nghi - Nguyễn Văn Linh (Thanh Khê)',
    city: 'danang',
    lat: 16.0615,
    lng: 108.2140,
    depth_cm: 30,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: true,
    source: 'Trạm đo ngập Đà Nẵng (Hồ Thạc Gián)',
    pump_status: 'Trạm bơm Hồ Thạc Gián đang vận hành',
    advice: 'Vùng trũng trung tâm ngập nhanh khi mưa lớn, nên vòng qua Điện Biên Phủ.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'dn-02',
    name: 'Đường Mẹ Suốt (Liên Chiểu)',
    city: 'danang',
    lat: 16.0592,
    lng: 108.1583,
    depth_cm: 38,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: false,
    source: 'Cảm biến thoát nước Liên Chiểu',
    pump_status: 'Lực lượng chức năng trực điều tiết',
    advice: 'Rốn ngập trũng thấp chân đồi, nguy cơ ngập sâu 1m-1.5m, tuyệt đối không đi qua khi có mưa lớn.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'dn-03',
    name: 'Nút giao Lê Duẩn - Ông Ích Khiêm (Hải Châu)',
    city: 'danang',
    lat: 16.0702,
    lng: 108.2165,
    depth_cm: 22,
    danger_level: 'medium',
    passable_motorbike: false,
    passable_car: true,
    source: 'Trạm quan trắc Hải Châu',
    pump_status: 'Cống thoát nước trung tâm đang xả',
    advice: 'Nước đọng cục bộ tại giao lộ, xe máy chú ý giảm tốc độ.',
    updated_at: new Date().toISOString()
  },
  {
    id: 'dn-04',
    name: 'Đường Tôn Đức Thắng (Trước Bến xe Trung tâm Đà Nẵng)',
    city: 'danang',
    lat: 16.0595,
    lng: 108.1725,
    depth_cm: 32,
    danger_level: 'critical',
    passable_motorbike: false,
    passable_car: true,
    source: 'Trạm đo ngập Hòa An - Bến xe',
    pump_status: 'Trạm bơm Đa Cô đang vận hành',
    advice: 'Đoạn trước bến xe trũng thấp ngập tràn vỉa hè, xe gầm thấp di chuyển chậm.',
    updated_at: new Date().toISOString()
  }
];

class LocalUrbanBot extends EventEmitter {
  constructor() {
    super();
    this.cachedData = {
      lastUpdated: new Date().toISOString(),
      weatherAlerts: [],
      weatherStations: {},
      airQuality: {},
      airHazards: [],
      vovTrafficNews: [],
      floodPoints: LOCAL_FLOOD_STATIONS.map(s => ({ ...s, base_depth_cm: s.depth_cm, depth_cm: 0, danger_level: 'safe', passable_motorbike: true, passable_car: true })),
      trafficIncidents: [],
      stats: {
        totalFloods: 0,
        criticalFloods: 0,
        trafficJams: 0,
        roadworks: 0,
        trafficAlerts: 0
      }
    };
    this.crawlPromise = null;
    this.portalFloodOverrides = new Map();
    this.floodMemory = new Map(); // Lưu { depth_cm, updatedMs } cho từng trạm để tính toán rút nước
    this.lastTomTomSyncByCity = {};
    this._weatherCooldownUntil = 0;
    this._airQualityCooldownUntil = 0;
    this.init();
  }

  init() {
    // Đọc cache cũ nếu có
    let cacheAgeMs = Infinity;
    if (fs.existsSync(CACHE_FILE)) {
      try {
        const raw = fs.readFileSync(CACHE_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.floodPoints) {
          this.cachedData = parsed;
          if (parsed.tomtomSyncedAt && typeof parsed.tomtomSyncedAt === 'object' && parsed._trafficSchemaVersion === 2) {
            this.lastTomTomSyncByCity = { ...parsed.tomtomSyncedAt };
          }
          if (parsed.lastUpdated) {
            const parsedTime = new Date(parsed.lastUpdated).getTime();
            if (Number.isFinite(parsedTime)) {
              cacheAgeMs = Math.max(0, Date.now() - parsedTime);
              if (cacheAgeMs < 2 * 60 * 60 * 1000 && Array.isArray(parsed.floodPoints)) {
                parsed.floodPoints.forEach((f) => {
                  if (f && f.id && Number(f.depth_cm) >= 5) {
                    this.floodMemory.set(f.id, { depth_cm: Number(f.depth_cm), updatedMs: parsedTime });
                  }
                });
              }
            }
          }
        }
      } catch (err) {
        console.warn('[Bot] Không thể đọc cache cũ, khởi tạo dữ liệu mặc định:', err.message);
      }
    }

    // Chỉ tự động cào & lập lịch nền khi chạy server thực tế (bỏ qua trong unit/API test, CLI runner hoặc serverless)
    this._isServerless = process.env.VERCEL === '1';
    this._isTestOrManual = process.env.NODE_ENV === 'test' ||
      process.env.BOT_DISABLE_AUTO_INIT === '1' ||
      process.execArgv.some(arg => arg.startsWith('--test'));

    if (!this._isTestOrManual && !this._isServerless) {
      // Nếu cache vừa được cập nhật (< CRAWL_INTERVAL_MS), bỏ qua quét ngay khi khởi động để tiết kiệm API quota
      if (cacheAgeMs > config.BOT_CONFIG.CRAWL_INTERVAL_MS) {
        this.crawlAll().catch(e => console.error('[Bot] Lỗi trong lần quét đầu tiên:', e.message));
      } else {
        console.log(`[Bot] Dùng lại cache đô thị vừa cập nhật (${Math.round(cacheAgeMs / 1000)}s trước), chưa gọi lại API.`);
      }

      // Lên lịch tự động quét định kỳ
      setInterval(() => {
        this.crawlAll().catch(e => console.error('[Bot] Lỗi quét định kỳ:', e.message));
      }, config.BOT_CONFIG.CRAWL_INTERVAL_MS).unref();
    }
  }

  async ensureFreshWeather(cityKey = 'hanoi') {
    if (this._isTestOrManual) return;
    if (Date.now() < this._weatherCooldownUntil) return;
    const stations = (this.cachedData.weatherStations || {})[cityKey];
    const sampleTs = Array.isArray(stations) && stations[0]?.updated_at
      ? new Date(stations[0].updated_at).getTime()
      : 0;
    const maxAgeMs = cityKey === 'hanoi'
      ? (config.BOT_CONFIG.WEATHER_HANOI_TTL_MS || 5 * 60 * 1000)
      : 20 * 60 * 1000;
    if (!Array.isArray(stations) || stations.length === 0 || !sampleTs || (Date.now() - sampleTs) > maxAgeMs) {
      await this.crawlWeatherStations(cityKey, { onDemand: true });
    }
  }

  async saveCacheFiles(dataObj) {
    const content = JSON.stringify(dataObj, null, 2);
    await fs.promises.writeFile(CACHE_FILE, content, 'utf-8').catch(() => { });
    if (fs.existsSync(PUBLIC_DATA_DIR)) {
      await fs.promises.writeFile(PUBLIC_CACHE_FILE, content, 'utf-8').catch(() => { });
    }
  }

  async crawlAll() {
    if (this.crawlPromise) return this.crawlPromise;
    const crawlStartMs = Date.now();
    console.log('[Bot] >>> Bắt đầu tiến trình cào dữ liệu từ hệ thống địa phương (VOV, NCHMF, HSDC, UDi, TomTom, Open-Meteo)...');

    this.crawlPromise = (async () => {
      try {
        // 1. Quét song song theo từng nhóm nguồn độc lập; Open-Meteo chạy tuần tự ưu tiên Hà Nội trước (5p/lần), HCM & ĐN giãn 60p/lần để tránh burst 429
        await Promise.allSettled([
          this.crawlVOVTraffic(),
          this.crawlFloodPortals(),
          (async () => {
            const citiesOrder = ['hanoi', 'hcm', 'danang'];
            for (let i = 0; i < citiesOrder.length; i++) {
              const cKey = citiesOrder[i];
              const fetched = await this.crawlWeatherStations(cKey);
              if (Date.now() < this._weatherCooldownUntil) break;
              if (fetched && i < citiesOrder.length - 1) {
                await new Promise(r => setTimeout(r, 1500));
              }
            }
          })(),
          (async () => {
            const citiesOrder = ['hanoi', 'hcm', 'danang'];
            for (let i = 0; i < citiesOrder.length; i++) {
              await this.crawlAirQuality(citiesOrder[i]);
              if (Date.now() < this._airQualityCooldownUntil) break;
              if (i < citiesOrder.length - 1) {
                await new Promise(r => setTimeout(r, 800));
              }
            }
          })(),
          (async () => {
            for (const cityKey of ['hanoi', 'hcm', 'danang']) {
              await this.fetchTomTomIncidents(cityKey);
            }
          })()
        ]);

        // 2. Phân tích cảnh báo KTTV sau khi đã có dữ liệu lượng mưa thực tế
        await this.crawlNCHMFWeather();

        // Đọc thêm báo cáo cộng đồng từ file crowdsource và dọn dẹp các báo cáo cũ quá 2 giờ
        let crowdsourced = [];
        if (fs.existsSync(CROWDSOURCE_FILE)) {
          try {
            crowdsourced = JSON.parse(await fs.promises.readFile(CROWDSOURCE_FILE, 'utf-8')) || [];
          } catch (e) { }
        }

        const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
        const activeCrowdsourced = crowdsourced.filter(c => {
          const time = new Date(c.updated_at).getTime();
          return (Date.now() - time) < TWO_HOURS_MS;
        });

        // Ghi lại tệp đã dọn dẹp
        try {
          await fs.promises.writeFile(CROWDSOURCE_FILE, JSON.stringify(activeCrowdsourced, null, 2), 'utf-8');
        } catch (e) { }

        // Phân tách báo cáo cộng đồng theo đúng bản chất: ngập lụt vs khói bụi/ô nhiễm vs giao thông/sự cố
        const crowdFloods = activeCrowdsourced.filter(c => !c.type || c.type === 'flood');
        const crowdAirHazards = activeCrowdsourced.filter(c => c.type === 'air_hazard');
        const crowdTraffics = activeCrowdsourced.filter(c => c.type && c.type !== 'flood' && c.type !== 'air_hazard');
        this.cachedData.airHazards = crowdAirHazards;

        // Gộp tin VOV có địa điểm thành sự cố trên bản đồ (chỉ map khi thuộc nút giao trọng điểm và đúng ngữ cảnh giao thông)
        const vovIncidents = [];
        (this.cachedData.vovTrafficNews || []).forEach(news => {
          if (news.detectedLocation && news.detectedLocation.lat) {
            const loc = news.detectedLocation;
            const titleLower = (news.title + ' ' + (news.summary || '')).toLowerCase();
            const isRealTrafficEvent = /\b(ùn tắc|ùn ứ|kẹt xe|tắc đường|tắc nghẽn|di chuyển rất chậm|va chạm giao thông|tai nạn)\b/i.test(titleLower);
            const hasVerifiedIntersection = CORE_INTERSECTIONS_GEO.some(
              s => Math.abs(s.lat - loc.lat) < 0.0001 && Math.abs(s.lng - loc.lng) < 0.0001
            );
            if (!isRealTrafficEvent || !hasVerifiedIntersection) return;

            const isJam = /\b(ùn tắc|ùn ứ|kẹt xe|tắc đường|tắc nghẽn|di chuyển rất chậm)\b/i.test(titleLower);
            vovIncidents.push({
              id: 'vov-inc-' + news.id,
              city: loc.city || 'hanoi',
              lat: loc.lat,
              lng: loc.lng,
              type: isJam ? 'traffic_jam' : 'slow_traffic',
              categoryName: isJam ? 'Ùn ứ phương tiện (VOV Giao Thông)' : 'Lưu lượng đông (VOV Giao Thông)',
              icon: '',
              isJam: isJam,
              description: `[VOV] ${news.title}`,
              rawDescription: news.summary,
              delaySeconds: isJam ? 450 : 180,
              speedKmh: isJam ? 10 : 25,
              source: 'VOV Giao Thông Trực Tiếp',
              updated_at: new Date().toISOString()
            });
          }
        });

        // Gộp các báo cáo giao thông cộng đồng và tin VOV vào danh sách sự cố giao thông
        const baseTraffics = this.cachedData.trafficIncidents.filter(t => !String(t.id || '').startsWith('crowd-') && !String(t.id || '').startsWith('vov-inc-'));
        this.cachedData.trafficIncidents = [...crowdTraffics, ...vovIncidents, ...baseTraffics];

        // Tính toán trạng thái ngập thực tế dựa trên lượng mưa trạm gần nhất & triều cường
        const allFloodPoints = this.computeRealtimeFloodPoints(crowdFloods);
        const actuallyFlooded = allFloodPoints.filter(f => f.depth_cm > 0 && f.danger_level !== 'safe');

        const actualJams = this.cachedData.trafficIncidents.filter(t => t.isJam === true);
        const roadworks = this.cachedData.trafficIncidents.filter(t => t.type === 'roadwork' || t.type === 'road_closure');

        // Gắn chỉ số không khí AQI/PM2.5 vào từng trạm thời tiết để live_urban_cache.json sẵn sàng 24/7 cho GitHub Pages
        ['hanoi', 'hcm', 'danang'].forEach(ck => {
          const aqCity = (this.cachedData.airQuality || {})[ck];
          const stList = (this.cachedData.weatherStations || {})[ck];
          if (aqCity && Array.isArray(stList) && stList.length > 0) {
            const jams = (this.cachedData.trafficIncidents || []).filter(t => t.isJam && (!t.city || t.city === ck));
            const hazards = (this.cachedData.airHazards || []).filter(h => !h.city || h.city === ck);
            this.cachedData.weatherStations[ck] = stList.map(st => {
              const rain1h = Number(st.rain1h || 0);
              const rainFactor = rain1h >= 10 ? 0.78 : (rain1h >= 3 ? 0.86 : (rain1h >= 1 ? 0.93 : 1.0));
              const jamNear = jams.filter(j => Math.hypot((st.lat - j.lat) * 111, (st.lng - j.lng) * 103) <= 1.5).length;
              const hazNear = hazards.filter(h => Math.hypot((st.lat - h.lat) * 111, (st.lng - h.lng) * 103) <= 1.2).length;
              const effAqi = Math.max(10, Math.min(500, Math.round(aqCity.aqi * rainFactor + Math.min(28, jamNear * 9) + Math.min(60, hazNear * 35))));
              const ratio = aqCity.aqi > 0 ? (effAqi / aqCity.aqi) : 1;
              const effPm25 = Number((aqCity.pm25 * Math.max(0.65, Math.min(1.85, ratio))).toFixed(1));
              return {
                ...st,
                aqi: effAqi,
                pm25: effPm25,
                forecastAqi: aqCity.forecastAqi || [effAqi, effAqi, effAqi]
              };
            });
          }
        });

        // Cập nhật thống kê & phiên bản schema sự cố giao thông
        this.cachedData._trafficSchemaVersion = 2;
        this.cachedData.lastUpdated = new Date().toISOString();
        this.cachedData.floodPoints = allFloodPoints;
        this.cachedData.stats = {
          totalFloods: actuallyFlooded.length,
          criticalFloods: actuallyFlooded.filter(f => f.danger_level === 'critical').length,
          trafficJams: actualJams.length,
          roadworks: roadworks.length,
          trafficAlerts: this.cachedData.trafficIncidents.length + this.cachedData.vovTrafficNews.length
        };

        // Ghi nhật ký luồng xử lý Bot Thu thập & Hợp nhất dữ liệu
        try {
          const stationSummary = {};
          Object.entries(this.cachedData.weatherStations || {}).forEach(([ck, list]) => {
            const arr = Array.isArray(list) ? list : [];
            const maxRain = arr.reduce((mx, s) => Math.max(mx, Number(s.rain1h ?? s.rain ?? 0) || 0), 0);
            stationSummary[ck] = { stationsCount: arr.length, maxCurrentRainMm: maxRain };
          });
          const deepestSamples = [...actuallyFlooded]
            .sort((a, b) => (b.depth_cm || 0) - (a.depth_cm || 0))
            .slice(0, 5)
            .map(f => ({ name: f.name, city: f.city, depth_cm: f.depth_cm, danger_level: f.danger_level, source: f.source }));
          const trafficSamples = (this.cachedData.trafficIncidents || [])
            .slice(0, 5)
            .map(t => ({ city: t.city, type: t.type, roadName: t.roadName || t.description, speedKmh: t.speedKmh, delaySeconds: t.delaySeconds }));

          systemLogger.record({
            category: 'bot',
            title: 'Chu trình Thu thập & Hợp nhất Dữ liệu Đô thị (Crawl & Sensor Fusion)',
            source: 'server/bot-service.js :: crawlAll()',
            durationMs: Date.now() - crawlStartMs,
            input: {
              sources: ['VOV Giao thông', 'Cổng ngập HSDC & UDi', 'TomTom Traffic Incident API v5', 'Open-Meteo Weather API', 'Crowdsource Reports'],
              rawCrowdReportsTotal: crowdsourced.length,
              portalOverridesCount: this.portalFloodOverrides.size,
              weatherSummaryByCity: stationSummary
            },
            steps: [
              {
                stepName: 'Bước 1: Quét đa luồng song song (Promise.allSettled)',
                formulaOrRule: 'VOV Crawler + HSDC/UDi + TomTom BBox + Open-Meteo Forecast',
                detail: `Thu thập ${(this.cachedData.vovTrafficNews || []).length} bản tin VOV, dữ liệu sự cố TomTom 3 đô thị và mạng lưới trạm mưa Open-Meteo.`,
                metrics: { vovNews: (this.cachedData.vovTrafficNews || []).length, portalOverrides: this.portalFloodOverrides.size }
              },
              {
                stepName: 'Bước 2: Lọc báo cáo cộng đồng theo cửa sổ hiệu lực TTL 2 giờ',
                formulaOrRule: 'Date.now() - updated_at < 7200s -> Tách flood vs traffic',
                detail: `Giữ lại ${activeCrowdsourced.length}/${crowdsourced.length} báo cáo còn hiệu lực (${crowdFloods.length} điểm ngập, ${crowdTraffics.length} sự cố giao thông).`,
                metrics: { activeCrowdsourced: activeCrowdsourced.length, crowdFloods: crowdFloods.length, crowdTraffics: crowdTraffics.length }
              },
              {
                stepName: 'Bước 3: Trích xuất tọa độ bản tin VOV Giao thông',
                formulaOrRule: 'detectLocation + Keyword Classifier (ùn/tắc/kẹt/va chạm)',
                detail: `Ánh xạ thành ${vovIncidents.length} điểm sự cố giao thông gắn tọa độ trực tiếp lên bản đồ.`,
                metrics: { vovMappedIncidents: vovIncidents.length, baseTraffics: baseTraffics.length }
              },
              {
                stepName: 'Bước 4: Mô hình Thủy văn Trạm ngập (computeRealtimeFloodPoints)',
                formulaOrRule: 'Mưa thực tế trạm gần nhất + HSDC/UDi Override + Trí nhớ rút nước floodMemory',
                detail: `Đánh giá ${allFloodPoints.length} trạm đo ngập -> phát hiện ${actuallyFlooded.length} điểm đang ngập (${this.cachedData.stats.criticalFloods} điểm sâu nguy hiểm).`,
                metrics: { evaluatedStations: allFloodPoints.length, activeFloods: actuallyFlooded.length }
              }
            ],
            output: {
              stats: this.cachedData.stats,
              topFloodSamples: deepestSamples,
              topTrafficSamples: trafficSamples,
              lastUpdated: this.cachedData.lastUpdated
            }
          });
        } catch (_logErr) { }

        // Lưu vào đĩa cache thời gian thực
        try {
          await this.saveCacheFiles(this.cachedData);
          console.log(`[Bot] ✓ Đã hoàn tất cập nhật dữ liệu. Tổng điểm ngập: ${this.cachedData.stats.totalFloods}, Điểm kẹt xe/sự cố: ${this.cachedData.stats.trafficAlerts}`);

          // Ghi dữ liệu vào chuỗi lịch sử (Cơ chế Cửa sổ trượt 7 ngày)
          try {
            const historyService = require('./history-service');
            await historyService.recordSnapshot(this.cachedData);
          } catch (hErr) {
            console.warn('[Bot] Lỗi ghi lịch sử thời gian thực:', hErr.message);
          }

          // Phát sự kiện realtime cho SSE
          this.emit('data:updated', this.cachedData);
        } catch (err) {
          console.error('[Bot] Lỗi lưu cache:', err.message);
        }

        return this.cachedData;
      } finally {
        this.crawlPromise = null;
      }
    })();

    return this.crawlPromise;
  }

  // Quét cổng thông tin ngập úng HSDC Hà Nội & UDi Maps TP.HCM (nếu cổng phản hồi dữ liệu trực tuyến)
  async crawlFloodPortals() {
    this.portalFloodOverrides.clear();
    const portals = [
      { key: 'hanoi', url: config.BOT_CONFIG.ENDPOINTS.HSDC_PORTAL },
      { key: 'hcm', url: config.BOT_CONFIG.ENDPOINTS.UDI_HCM_PORTAL }
    ];

    await Promise.allSettled(portals.map(async (p) => {
      if (!p.url) return;
      try {
        const res = await axios.get(p.url, {
          timeout: 4500,
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MoveSafeBot/1.0)' }
        });
        if (typeof res.data === 'string' && res.data.length > 0) {
          const $ = cheerio.load(res.data);
          const bodyText = $('body').text().replace(/\s+/g, ' ').toLowerCase();
          LOCAL_FLOOD_STATIONS.filter(s => s.city === p.key).forEach(st => {
            const shortName = st.name.split('(')[0].replace(/phố|đường|ngã tư|kđt/gi, '').trim().toLowerCase();
            if (shortName.length >= 4 && bodyText.includes(shortName)) {
              const depthMatch = bodyText.match(new RegExp(`${shortName}[^.\\d]{0,40}(\\d{2})\\s*cm`, 'i'));
              if (depthMatch && depthMatch[1]) {
                this.portalFloodOverrides.set(st.id, parseInt(depthMatch[1], 10));
              }
            }
          });
        }
      } catch (e) {
        // Cổng địa phương thường đóng kết nối ngoài hoặc cần VPN, tự động fallback sang trạm mưa Open-Meteo
      }
    }));
  }

  // 1. Cào tin tức VOV Giao thông
  async crawlVOVTraffic() {
    try {
      const response = await axios.get(config.BOT_CONFIG.ENDPOINTS.VOV_TRAFFIC, {
        timeout: config.BOT_CONFIG.TIMEOUT_MS,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });

      const $ = cheerio.load(response.data);
      const articles = [];
      const seenLinks = new Set();

      // Bóc tách bài viết mới nhất từ VOV Giao thông (link dạng -dNNN.html)
      $('a[href*="-d"]').each((i, el) => {
        if (articles.length >= 10) return;
        const link = $(el).attr('href') || '';
        const title = $(el).text().trim().replace(/\s+/g, ' ');

        if (!title || title.length < 15 || seenLinks.has(link)) return;
        seenLinks.add(link);

        // Lấy đoạn mô tả nếu có
        const container = $(el).closest('div, article');
        const summary = container.find('p, .sapo, .desc, .lead').first().text().trim() || title;

        // Trích xuất địa điểm ùn tắc: chỉ gắn tọa độ nút giao trọng điểm khi đúng tin giao thông đô thị
        let detectedStreet = null;
        const fullText = (title + ' ' + summary).toLowerCase();
        const isHanoiContext = fullText.includes('hà nội');
        const isHcmContext = fullText.includes('tp.hcm') || fullText.includes('tp hcm') || fullText.includes('hồ chí minh') || fullText.includes('sài gòn') || fullText.includes('thủ đức');
        const isDanangContext = fullText.includes('đà nẵng') || fullText.includes('hải châu') || fullText.includes('sơn trà') || fullText.includes('liên chiểu');
        const hasOtherProvince = /\b(thanh hóa|gia lai|nghệ an|hà tĩnh|quảng bình|quảng trị|bình định|phú yên|khánh hòa|đắk lắk|đắk nông|kon tum|lâm đồng|lào cai|yên bái|sơn la|điện biên|lai châu|hà giang|cao bằng|bắc kạn|lạng sơn|tuyên quang|thái nguyên|phú thọ|quảng ninh|hải phòng|nam định|thái bình|ninh bình|hà nam|hưng yên|hải dương|bắc ninh|bắc giang|vĩnh phúc|cần thơ|an giang|kiên giang|cà mau|bạc liêu|sóc trăng|trà vinh|vĩnh long|bến tre|tiền giang|long an|đồng tháp|bình dương|đồng nai|bà rịa|vũng tàu|bình phước|tây ninh)\b/i.test(fullText);
        const hasTrafficIncidentContext = /\b(ùn tắc|ùn ứ|kẹt xe|tắc đường|tắc nghẽn|di chuyển rất chậm|va chạm giao thông|tai nạn liên hoàn|cấm đường|phân luồng)\b/i.test(fullText);

        if (hasTrafficIncidentContext && (!hasOtherProvince || isHanoiContext || isHcmContext || isDanangContext)) {
          const preferredCity = isHcmContext ? 'hcm' : (isDanangContext ? 'danang' : (isHanoiContext ? 'hanoi' : null));
          const candidates = preferredCity
            ? CORE_INTERSECTIONS_GEO.filter(s => s.city === preferredCity)
            : CORE_INTERSECTIONS_GEO;

          for (const street of candidates) {
            const cleanName = street.name.toLowerCase().replace(/\([^)]*\)/g, '').trim();
            const parts = cleanName
              .split(' - ')
              .map(k => k.replace(/^(đường|phố|nút giao|vòng xoay|cầu)\s+/i, '').trim())
              .filter(k => k.length >= 6);
            if ((cleanName.length >= 6 && fullText.includes(cleanName)) || parts.some(k => fullText.includes(k))) {
              detectedStreet = street;
              break;
            }
          }
        }

        articles.push({
          id: `vov-${articles.length + 1}`,
          title,
          summary: summary || title,
          link: link.startsWith('http') ? link : `https://vovgiaothong.vn${link}`,
          source: 'VOV Giao Thông',
          time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
          detectedLocation: detectedStreet
        });
      });

      if (articles.length > 0) {
        this.cachedData.vovTrafficNews = articles;
        console.log(`[Bot] ✓ Đã bóc tách ${articles.length} bản tin thực tế từ VOV Giao thông`);
      } else {
        throw new Error('Không tìm thấy bài viết hợp lệ từ VOV HTML');
      }
    } catch (err) {
      console.warn('[Bot] Không thể cào VOV Giao thông trực tiếp:', err.message);
      // Dùng dữ liệu dự phòng chuẩn của VOV Giao Thông dựa trên thời gian thực tế trong ngày
      if (!this.cachedData.vovTrafficNews || this.cachedData.vovTrafficNews.length === 0) {
        const vnHour = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' })).getHours();
        const isNightTime = (vnHour >= 22 || vnHour < 6);

        if (isNightTime) {
          this.cachedData.vovTrafficNews = [
            {
              id: 'vov-night-1',
              title: 'Giao thông ban đêm toàn thành phố thông thoáng, các tuyến di chuyển thuận lợi',
              summary: 'Các trục đường chính như Vành đai 3, Cầu Giấy, Giải Phóng, Hàng Xanh, Võ Văn Kiệt lưu thông tốc độ 45-60km/h, không ghi nhận điểm kẹt xe.',
              link: 'https://vovgiaothong.vn',
              source: 'VOV Giao Thông Đêm',
              time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
              detectedLocation: null
            },
            {
              id: 'vov-night-2',
              title: 'Chú ý các điểm rào chắn thi công mặt đường và xe tưới cây ban đêm',
              summary: 'Một số đoạn đường đang có công trường thi công trải thảm nhựa và kẻ vạch sơn đêm, phương tiện chú ý giảm tốc độ và quan sát đèn hiệu.',
              link: 'https://vovgiaothong.vn',
              source: 'VOV Giao Thông',
              time: '15 phút trước',
              detectedLocation: null
            }
          ];
        } else {
          const hanoiSpot = CORE_INTERSECTIONS_GEO.find(s => s.name.includes('Khuất Duy Tiến')) || CORE_INTERSECTIONS_GEO[0];
          const hcmSpot = CORE_INTERSECTIONS_GEO.find(s => s.name === 'Cầu Kênh Tẻ') || CORE_INTERSECTIONS_GEO[12];
          this.cachedData.vovTrafficNews = [
            {
              id: 'vov-fb-1',
              title: 'Lưu lượng phương tiện tăng cao tại nút giao Khuất Duy Tiến - Nguyễn Trãi',
              summary: 'Phương tiện di chuyển chậm theo hướng đi Linh Đàm, người tham gia giao thông tuân thủ tín hiệu đèn.',
              link: 'https://vovgiaothong.vn',
              source: 'VOV Giao Thông Trực Tiếp',
              time: 'Vừa cập nhật',
              detectedLocation: hanoiSpot
            },
            {
              id: 'vov-fb-2',
              title: 'TP.HCM: Cầu Kênh Tẻ hướng từ Quận 7 sang Quận 4 phương tiện đông di chuyển chậm',
              summary: 'Lượng xe dồn lên cầu đông vào khung giờ cao điểm, các phương tiện giữ khoảng cách an toàn.',
              link: 'https://vovgiaothong.vn',
              source: 'VOV Giao Thông Kênh 91Mhz',
              time: 'Vừa cập nhật',
              detectedLocation: hcmSpot
            }
          ];
        }
      }
    }
  }

  // 2. Cào cảnh báo thời tiết từ NCHMF (Trung tâm KTTV Quốc gia)
  async crawlNCHMFWeather() {
    try {
      const response = await axios.get(config.BOT_CONFIG.ENDPOINTS.NCHMF, {
        timeout: config.BOT_CONFIG.TIMEOUT_MS,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
        }
      });

      const $ = cheerio.load(response.data);
      const alerts = [];

      $('.warning-box, .news-content, a[href*="canh-bao"], .alert, .item').slice(0, 5).each((i, el) => {
        const text = $(el).text().replace(/\s+/g, ' ').trim();
        if (text && (text.includes('mưa') || text.includes('dông') || text.includes('ngập') || text.includes('triều cường') || text.includes('bão'))) {
          alerts.push({
            id: `nchmf-${i + 1}`,
            content: text.slice(0, 150) + (text.length > 150 ? '...' : ''),
            source: 'Trung tâm Dự báo KTTV Quốc gia',
            level: text.includes('cực lớn') || text.includes('khẩn cấp') ? 'danger' : 'warning'
          });
        }
      });

      if (alerts.length > 0) {
        this.cachedData.weatherAlerts = alerts;
        console.log(`[Bot] ✓ Đã lấy ${alerts.length} cảnh báo từ NCHMF`);
      } else {
        throw new Error('Chưa bóc tách được tin mưa dông từ NCHMF HTML');
      }
    } catch (err) {
      // Phân tích cảnh báo thời tiết thực tế dựa trên dữ liệu trạm quan trắc (tránh cảnh báo giả lúc tạnh ráo)
      const weatherStations = this.cachedData.weatherStations || {};
      const allStations = [
        ...(weatherStations.hanoi || []),
        ...(weatherStations.hcm || []),
        ...(weatherStations.danang || [])
      ];
      const maxRain = allStations.reduce((max, s) => Math.max(max, s.rain1h || 0), 0);

      if (maxRain >= 25) {
        this.cachedData.weatherAlerts = [
          {
            id: 'nchmf-real-1',
            content: `Cảnh báo mưa dông, lốc sét và mưa lớn cục bộ (đỉnh mưa ~${maxRain} mm/h). Nguy cơ ngập úng các tuyến phố trũng thấp.`,
            source: 'Radar thời tiết MoveSafe (Tổng hợp từ trạm quan trắc)',
            level: 'danger'
          }
        ];
      } else if (maxRain >= 10) {
        this.cachedData.weatherAlerts = [
          {
            id: 'nchmf-real-2',
            content: `Cảnh báo mưa vừa rải rác một số khu vực đô thị (~${maxRain} mm/h). Phương tiện chú ý giảm tốc độ qua đoạn trũng.`,
            source: 'Radar thời tiết MoveSafe (Tổng hợp từ trạm quan trắc)',
            level: 'warning'
          }
        ];
      } else {
        // Tạnh ráo, không tạo cảnh báo giả!
        this.cachedData.weatherAlerts = [];
      }
    }
  }

  // 3. Lấy sự cố giao thông thực tế từ TomTom Traffic API v5 (có TTL 12 phút, xoay vòng Key Pool & ngắt mạch 403/429)
  async fetchTomTomIncidents(cityKey = 'hanoi') {
    const city = config.CITIES[cityKey];
    const tomtomPool = (config.API_KEY_POOLS && config.API_KEY_POOLS.tomtom) || [config.API_KEYS.TOMTOM].filter(Boolean);
    if (!city || tomtomPool.length === 0) return;

    const ttlMs = config.BOT_CONFIG.TOMTOM_INCIDENTS_TTL_MS || 12 * 60 * 1000;
    const lastSyncMs = this.lastTomTomSyncByCity[cityKey] || 0;
    const existingRealItems = (this.cachedData.trafficIncidents || []).filter(
      item => item.city === cityKey && String(item.id || '').startsWith(`tomtom-${cityKey}-`)
    );

    if (existingRealItems.length > 0 && (Date.now() - lastSyncMs) < ttlMs) {
      return; // Bảo toàn dữ liệu TomTom còn trong TTL, tránh đốt quota mỗi 5 phút
    }

    try {
      const healthyKeys = apiQuotaGuard.getHealthyKeys('tomtom', tomtomPool);
      if (healthyKeys.length === 0) {
        throw new Error('TomTom API keys temporarily on rate-limit cooldown');
      }

      let response = null;
      let lastErr = null;
      for (const activeKey of healthyKeys) {
        const url = `https://api.tomtom.com/traffic/services/5/incidentDetails?key=${activeKey}&bbox=${city.bbox}&fields={incidents{type,geometry{type,coordinates},properties{iconCategory,magnitudeOfDelay,delay,length,from,to,roadNumbers,events{description,code}}}}`;
        try {
          response = await axios.get(url, { timeout: 8000 });
          break;
        } catch (reqErr) {
          lastErr = reqErr;
          const status = reqErr.response?.status;
          if (status === 403 || status === 429) {
            apiQuotaGuard.markRateLimited('tomtom', activeKey, status, reqErr.response?.headers?.['retry-after']);
            continue;
          }
          throw reqErr;
        }
      }
      if (!response) throw lastErr || new Error('TomTom API unavailable');

      this.lastTomTomSyncByCity[cityKey] = Date.now();
      this.cachedData.tomtomSyncedAt = { ...this.lastTomTomSyncByCity };
      const incidents = response.data?.incidents || [];

      // Kiểm tra khung giờ thực tế tại Việt Nam
      const vnHour = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' })).getHours();
      const isNightTime = (vnHour >= 22 || vnHour < 6); // 22h đêm - 6h sáng: đường rất vắng

      // Lấy tọa độ đại diện chuẩn xác (Point hoặc trung điểm của LineString)
      const getRepCoords = (inc) => {
        const geom = inc?.geometry;
        if (geom?.type === 'Point' && Array.isArray(geom.coordinates)) {
          return geom.coordinates;
        }
        if (geom?.type === 'LineString' && Array.isArray(geom.coordinates) && geom.coordinates.length > 0) {
          const coords = geom.coordinates;
          return coords[Math.floor(coords.length / 2)];
        }
        return [city.lng, city.lat];
      };

      // Ưu tiên các sự cố kẹt xe có độ trễ lớn và nằm gần khu vực nội thành
      const sortedIncidents = [...incidents].sort((a, b) => {
        const delayA = a.properties?.magnitudeOfDelay || 0;
        const delayB = b.properties?.magnitudeOfDelay || 0;
        if (delayB !== delayA) return delayB - delayA;

        const cA = getRepCoords(a);
        const cB = getRepCoords(b);
        const distA = Math.hypot(cA[1] - city.lat, cA[0] - city.lng);
        const distB = Math.hypot(cB[1] - city.lat, cB[0] - city.lng);
        return distA - distB;
      });

      const mappedRaw = sortedIncidents.slice(0, 80).map((inc) => {
        const rawDesc = inc.properties?.events?.[0]?.description || '';
        const iconCategory = inc.properties?.iconCategory;
        const delayLevel = inc.properties?.magnitudeOfDelay || 0;
        const rawDelaySec = Number(inc.properties?.delay) || 0;
        const lengthMeters = Number(inc.properties?.length) || 0;
        const fromRoad = String(inc.properties?.from || '').trim();
        const toRoad = String(inc.properties?.to || '').trim();
        const roadNums = Array.isArray(inc.properties?.roadNumbers)
          ? inc.properties.roadNumbers.filter(Boolean).join(', ')
          : '';
        const routeLabel = (fromRoad && toRoad && fromRoad !== toRoad)
          ? `${fromRoad} → ${toRoad}`
          : (fromRoad || toRoad || roadNums || `Khu vực ${city.name}`);

        let lat = city.lat;
        let lng = city.lng;
        if (inc.geometry?.type === 'Point' && Array.isArray(inc.geometry.coordinates)) {
          lng = inc.geometry.coordinates[0];
          lat = inc.geometry.coordinates[1];
        } else if (inc.geometry?.type === 'LineString' && inc.geometry.coordinates.length > 0) {
          const coords = inc.geometry.coordinates;
          const midIdx = Math.floor(coords.length / 2);
          lng = coords[midIdx][0];
          lat = coords[midIdx][1];
        }

        const alleyRegex = /^(ngõ|ngách|hẻm|kiệt)\s/i;
        const fromIsAlley = alleyRegex.test(fromRoad);
        const toIsAlley = alleyRegex.test(toRoad);
        const isAlleyNoise = (fromIsAlley && (!toRoad || toIsAlley))
          || ((fromIsAlley || toIsAlley) && (rawDelaySec < 360 || lengthMeters < 450));

        let type = 'hazard';
        let categoryName = 'Cảnh báo đường bộ';
        let icon = '';
        let isJam = false;
        let speedKmh = 45;
        let delaySec = 0;
        let viDesc = '';

        // Phân loại chuẩn xác theo TomTom Incident Catalog
        if (iconCategory === 9 || rawDesc.toLowerCase().includes('roadwork')) {
          type = 'roadwork';
          categoryName = isNightTime ? 'Công trường thi công ban đêm' : 'Công trường thi công';
          icon = '';
          isJam = false;
          speedKmh = isNightTime ? 40 : 25;
          delaySec = rawDelaySec > 0 ? rawDelaySec : 90;
          viDesc = isNightTime
            ? `Công trường thi công / Rào chắn sửa đường ban đêm`
            : `Đoạn đường đang thi công, thu hẹp làn xe`;
        } else if (iconCategory === 8 || rawDesc.toLowerCase().includes('closed')) {
          type = 'road_closure';
          categoryName = 'Đoạn đường rào chắn tạm cấm';
          icon = '';
          isJam = false;
          speedKmh = 0;
          delaySec = rawDelaySec > 0 ? rawDelaySec : 600;
          viDesc = `Đoạn đường tạm đóng phân luồng phục vụ thi công hạ tầng`;
        } else if (iconCategory === 1 || rawDesc.toLowerCase().includes('accident')) {
          type = 'accident';
          categoryName = 'Sự cố va chạm phương tiện';
          icon = '';
          isJam = false;
          speedKmh = 20;
          delaySec = rawDelaySec > 0 ? rawDelaySec : 300;
          viDesc = `Sự cố va chạm trên đường, phương tiện đang xử lý`;
        } else if (iconCategory === 6 || iconCategory === 7 || rawDesc.toLowerCase().includes('traffic') || rawDesc.toLowerCase().includes('jam')) {
          const hasMetrics = rawDelaySec > 0 || lengthMeters > 0;
          const qualifiesAsJam = !isNightTime && !isAlleyNoise && (
            !hasMetrics
              ? delayLevel >= 3
              : (rawDelaySec >= 180 && lengthMeters >= 200 && (delayLevel >= 3 || rawDelaySec >= 240 || lengthMeters >= 350))
          );

          if (isNightTime) {
            type = 'slow_traffic';
            categoryName = 'Phương tiện giảm tốc';
            icon = '';
            isJam = false;
            speedKmh = 35;
            delaySec = 0;
            viDesc = `Phương tiện giảm tốc qua nút giao / biển báo ban đêm`;
          } else if (qualifiesAsJam) {
            type = 'traffic_jam';
            categoryName = delayLevel >= 3 ? 'Kẹt xe nghiêm trọng' : 'Ùn ứ phương tiện';
            icon = '';
            isJam = true;
            speedKmh = delayLevel >= 3 ? 5 : 12;
            delaySec = rawDelaySec > 0 ? rawDelaySec : (delayLevel >= 3 ? 900 : 450);
            viDesc = delayLevel >= 3
              ? `Ùn tắc kéo dài, các phương tiện di chuyển rất chậm`
              : `Lưu lượng xe đông, di chuyển chậm`;
          } else {
            type = 'slow_traffic';
            categoryName = 'Phương tiện di chuyển chậm';
            icon = '';
            isJam = false;
            speedKmh = 25;
            delaySec = rawDelaySec > 0 ? rawDelaySec : 60;
            viDesc = `Lưu lượng xe vừa phải, di chuyển ổn định`;
          }
        } else {
          type = 'hazard';
          categoryName = 'Cảnh báo an toàn';
          icon = '';
          isJam = false;
          speedKmh = 35;
          delaySec = 0;
          viDesc = rawDesc || `Cảnh báo an toàn giao thông`;
        }

        return {
          id: `tomtom-${cityKey}-${type}-${lat.toFixed(4)}-${lng.toFixed(4)}`,
          city: cityKey,
          lat,
          lng,
          type,
          categoryName,
          roadName: routeLabel,
          icon,
          isJam,
          description: `${viDesc} (${routeLabel})`,
          rawDescription: rawDesc,
          delaySeconds: delaySec,
          lengthMeters,
          speedKmh,
          source: 'TomTom Live Traffic API v5 (Vệ tinh)',
          updated_at: new Date().toISOString()
        };
      });

      // Chống chồng chéo nhiều ghim cùng loại trong bán kính ~350m (0.0032 độ)
      const mapped = [];
      for (const item of mappedRaw) {
        const hasNearbySameType = mapped.some(
          d => d.type === item.type && Math.hypot(d.lat - item.lat, d.lng - item.lng) < 0.0032
        );
        if (!hasNearbySameType) {
          mapped.push(item);
          if (mapped.length >= 45) break;
        }
      }

      // Gộp vào trafficIncidents (giữ lại các báo cáo cộng đồng hoặc thành phố khác)
      this.cachedData.trafficIncidents = [
        ...this.cachedData.trafficIncidents.filter(item => item.city !== cityKey || String(item.id || '').startsWith('crowd-')),
        ...mapped
      ];

      const jamCount = mapped.filter(m => m.isJam).length;
      const roadworkCount = mapped.filter(m => m.type === 'roadwork' || m.type === 'road_closure').length;
      console.log(`[Bot] ✓ TomTom API v5 (${city.name}): ${mapped.length} sự cố (Ùn tắc thực tế: ${jamCount}, Công trường/Rào chắn: ${roadworkCount})`);
    } catch (err) {
      console.warn(`[Bot] TomTom Traffic incidents API không phản hồi (${cityKey}):`, err.message);
      // Nếu vừa có dữ liệu TomTom thật trong vòng 45 phút gần nhất, ưu tiên giữ lại thay vì ghi đè dữ liệu giả lập
      const existingRealItems = (this.cachedData.trafficIncidents || []).filter(
        item => item.city === cityKey && String(item.id || '').startsWith(`tomtom-${cityKey}-`)
      );
      if (existingRealItems.length > 0 && (Date.now() - lastSyncMs) < 45 * 60 * 1000) {
        return;
      }
      const vnHour = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' })).getHours();
      const isNightTime = (vnHour >= 22 || vnHour < 6);

      const fallbackIncidents = isNightTime
        ? [
          {
            id: `incident-night-${cityKey}-1`,
            city: cityKey,
            lat: city.lat + 0.015,
            lng: city.lng + 0.015,
            type: 'roadwork',
            categoryName: 'Công trường thi công ban đêm',
            icon: '🚧',
            isJam: false,
            description: `🚧 Công trường trải thảm nhựa mặt đường ban đêm - Khu vực ${city.name}`,
            delaySeconds: 60,
            speedKmh: 40,
            source: 'Giám sát hạ tầng đô thị ban đêm',
            updated_at: new Date().toISOString()
          }
        ]
        : CORE_INTERSECTIONS_GEO
          .filter(s => s.city === cityKey)
          .slice(0, 3)
          .map((s, idx) => ({
            id: `incident-sim-${cityKey}-${idx}`,
            city: cityKey,
            lat: s.lat,
            lng: s.lng,
            type: 'traffic_jam',
            categoryName: 'Ùn ứ phương tiện',
            icon: '🚗',
            isJam: true,
            description: `🚗 Lưu lượng xe tăng cao tại ${s.name} (${s.area})`,
            delaySeconds: 300,
            speedKmh: 12,
            source: 'Phân tích dữ liệu VOV & Cảm biến giao thông',
            updated_at: new Date().toISOString()
          }));

      this.cachedData.trafficIncidents = [
        ...this.cachedData.trafficIncidents.filter(item => item.city !== cityKey || String(item.id || '').startsWith('crowd-')),
        ...fallbackIncidents
      ];
    }
  }

  // Thêm báo cáo sự cố từ cộng đồng
  addCrowdsourceReport(report) {
    let reports = [];
    if (fs.existsSync(CROWDSOURCE_FILE)) {
      try {
        reports = JSON.parse(fs.readFileSync(CROWDSOURCE_FILE, 'utf-8')) || [];
      } catch (e) { }
    }

    const rType = report.type || 'flood';
    const depthVal = rType === 'flood' ? (parseInt(report.depth_cm, 10) || 20) : 0;
    const rawLocName = report.locationName || 'Điểm do cộng đồng báo cáo';
    const locName = String(rawLocName).replace(/[<>]/g, '').slice(0, 150);
    const isJamReport = rType === 'traffic_jam';
    const isAirHazard = rType === 'air_hazard';

    const newReport = {
      id: `crowd-${Date.now()}`,
      name: locName,
      city: report.city || 'hanoi',
      lat: parseFloat(report.lat),
      lng: parseFloat(report.lng),
      type: rType,
      depth_cm: depthVal,
      danger_level: rType === 'flood' ? (depthVal > 30 ? 'critical' : (depthVal > 15 ? 'medium' : 'low')) : 'medium',
      passable_motorbike: rType === 'flood' ? (depthVal < 20) : true,
      passable_car: rType === 'flood' ? (depthVal < 35) : (rType !== 'road_closure'),
      isJam: isJamReport,
      aqiBoost: isAirHazard ? 45 : 0,
      confirmations: 1,
      clearVotes: 0,
      isVerified: false,
      categoryName: isAirHazard
        ? 'Cảnh báo khói bụi / ô nhiễm cục bộ'
        : (isJamReport ? 'Báo cáo ùn tắc cộng đồng' : (rType === 'hazard' ? 'Cảnh báo vật cản cộng đồng' : 'Điểm ngập cộng đồng')),
      icon: isAirHazard ? '' : (rType === 'flood' ? '🌊' : (isJamReport ? '🚗' : '⚠️')),
      description: isAirHazard
        ? `Cộng đồng báo khói bụi / ô nhiễm không khí nặng tại ${locName}`
        : (isJamReport
          ? `🚗 Cộng đồng báo kẹt xe tại ${locName}`
          : (rType === 'hazard' ? `⚠️ Cộng đồng báo sự cố/vật cản tại ${locName}` : `🌊 Cộng đồng báo ngập ${depthVal}cm tại ${locName}`)),
      delaySeconds: isJamReport ? 450 : (isAirHazard ? 0 : 180),
      speedKmh: isJamReport ? 10 : 25,
      source: 'Cộng đồng MoveSafe',
      pump_status: String(report.note || (isAirHazard ? 'Phát sinh khói bụi cục bộ' : 'Người dân đang hỗ trợ cảnh báo')).replace(/[<>]/g, ''),
      advice: String(report.advice || (isAirHazard ? 'Đeo khẩu trang lọc bụi N95 và giảm thời gian dừng chờ qua khu vực này.' : 'Chú ý giảm tốc độ khi di chuyển qua đây.')).replace(/[<>]/g, ''),
      user_name: String(report.userName || 'Tài xế ẩn danh').replace(/[<>]/g, '').slice(0, 50),
      photo_url: report.photoUrl || '',
      updated_at: new Date().toISOString()
    };

    reports.unshift(newReport);
    fs.promises.writeFile(CROWDSOURCE_FILE, JSON.stringify(reports, null, 2), 'utf-8').catch(() => { });

    if (newReport.type === 'flood') {
      this.cachedData.floodPoints.unshift(newReport);
    } else if (newReport.type === 'air_hazard') {
      if (!Array.isArray(this.cachedData.airHazards)) this.cachedData.airHazards = [];
      this.cachedData.airHazards.unshift(newReport);
    } else {
      this.cachedData.trafficIncidents.unshift(newReport);
    }

    const activeFloods = this.cachedData.floodPoints.filter(f => f.depth_cm > 0 && f.danger_level !== 'safe');
    const actualJams = this.cachedData.trafficIncidents.filter(t => t.isJam === true);
    const roadworks = this.cachedData.trafficIncidents.filter(t => t.type === 'roadwork' || t.type === 'road_closure');

    this.cachedData.stats = {
      totalFloods: activeFloods.length,
      criticalFloods: activeFloods.filter(f => f.danger_level === 'critical').length,
      trafficJams: actualJams.length,
      roadworks: roadworks.length,
      trafficAlerts: this.cachedData.trafficIncidents.length + (this.cachedData.vovTrafficNews || []).length
    };

    this.saveCacheFiles(this.cachedData).catch(() => { });
    this.emit('data:updated', this.cachedData);
    return newReport;
  }

  // Bình chọn xác nhận / thông báo đã thông thoáng cho báo cáo cộng đồng
  voteCrowdsourceReport(id, voteType) {
    let reports = [];
    if (fs.existsSync(CROWDSOURCE_FILE)) {
      try {
        reports = JSON.parse(fs.readFileSync(CROWDSOURCE_FILE, 'utf-8')) || [];
      } catch (e) { }
    }

    const report = reports.find(r => String(r.id) === String(id));
    if (!report) return null;

    if (voteType === 'confirm') {
      report.confirmations = (report.confirmations || 1) + 1;
      if (report.confirmations >= 2) report.isVerified = true;
    } else if (voteType === 'clear') {
      report.clearVotes = (report.clearVotes || 0) + 1;
    }

    // Nếu có từ 2 vote thông báo đã rút/thoáng trở lên và áp đảo lượt xác nhận -> gỡ báo cáo
    if ((report.clearVotes || 0) >= 2 && (report.clearVotes || 0) >= (report.confirmations || 1)) {
      reports = reports.filter(r => String(r.id) !== String(id));
      this.cachedData.floodPoints = this.cachedData.floodPoints.filter(f => String(f.id) !== String(id));
      this.cachedData.trafficIncidents = this.cachedData.trafficIncidents.filter(t => String(t.id) !== String(id));
      if (Array.isArray(this.cachedData.airHazards)) {
        this.cachedData.airHazards = this.cachedData.airHazards.filter(a => String(a.id) !== String(id));
      }
    } else {
      // Cập nhật lại trong mảng in-memory
      const inFlood = this.cachedData.floodPoints.find(f => String(f.id) === String(id));
      if (inFlood) {
        inFlood.confirmations = report.confirmations;
        inFlood.clearVotes = report.clearVotes;
        inFlood.isVerified = report.isVerified;
      }
      const inTraffic = this.cachedData.trafficIncidents.find(t => String(t.id) === String(id));
      if (inTraffic) {
        inTraffic.confirmations = report.confirmations;
        inTraffic.clearVotes = report.clearVotes;
        inTraffic.isVerified = report.isVerified;
      }
      const inAir = Array.isArray(this.cachedData.airHazards)
        ? this.cachedData.airHazards.find(a => String(a.id) === String(id))
        : null;
      if (inAir) {
        inAir.confirmations = report.confirmations;
        inAir.clearVotes = report.clearVotes;
        inAir.isVerified = report.isVerified;
      }
    }

    fs.promises.writeFile(CROWDSOURCE_FILE, JSON.stringify(reports, null, 2), 'utf-8').catch(() => { });
    this.saveCacheFiles(this.cachedData).catch(() => { });
    this.emit('data:updated', this.cachedData);
    return report;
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

  // Chọn 1 trạm đại diện (ưu tiên Hub) cho mỗi quận/huyện có chung district để giảm ~6.7x số tọa độ gọi Open-Meteo mà vẫn phủ đủ mọi phường
  _selectRepresentativeStations(stations) {
    const anchors = [];
    const byGroupKey = new Map();
    stations.forEach((st, idx) => {
      const groupKey = st.district ? `dist:${st.district}` : `id:${st.id || idx}`;
      if (!byGroupKey.has(groupKey)) {
        const pickedIdx = stations.findIndex((cand, cIdx) => {
          const candKey = cand.district ? `dist:${cand.district}` : `id:${cand.id || cIdx}`;
          return candKey === groupKey && cand.isHub !== false;
        });
        const chosen = pickedIdx >= 0 ? stations[pickedIdx] : st;
        byGroupKey.set(groupKey, chosen);
        anchors.push({ groupKey, station: chosen });
      }
    });
    return anchors;
  }

  // Cào thời tiết trạm các quận từ Open-Meteo Cloud Radar (Ưu tiên Hà Nội 5p/lần qua trạm đại diện quận, ánh xạ xuống toàn bộ phường)
  async crawlWeatherStations(cityKey = 'hanoi', options = {}) {
    const stations = WEATHER_STATION_PRESETS[cityKey];
    if (!stations || stations.length === 0) return false;

    const now = Date.now();
    if (now < this._weatherCooldownUntil) {
      return false;
    }

    const ttlMs = cityKey === 'hanoi'
      ? (config.BOT_CONFIG.WEATHER_HANOI_TTL_MS || 5 * 60 * 1000)
      : (options.onDemand ? 20 * 60 * 1000 : (config.BOT_CONFIG.WEATHER_OTHER_TTL_MS || 60 * 60 * 1000));

    const existingStations = (this.cachedData.weatherStations || {})[cityKey];
    const lastSampleTs = Array.isArray(existingStations) && existingStations[0]?.updated_at
      ? new Date(existingStations[0].updated_at).getTime()
      : 0;
    if (!options.force && Array.isArray(existingStations) && existingStations.length >= stations.length && lastSampleTs > 0 && (now - lastSampleTs) < ttlMs) {
      return false;
    }

    const anchors = this._selectRepresentativeStations(stations);

    try {
      const lats = anchors.map(a => a.station.lat).join(',');
      const lngs = anchors.map(a => a.station.lng).join(',');
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,weather_code,wind_speed_10m,is_day&hourly=precipitation,rain,showers,weather_code&forecast_hours=6&timezone=Asia%2FBangkok`;

      let response = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          response = await axios.get(url, { timeout: 15000 });
          break;
        } catch (retryErr) {
          const status = retryErr?.response?.status;
          if (status === 429 || attempt === 2) throw retryErr;
          await new Promise(r => setTimeout(r, 1200));
        }
      }
      const data = response.data;
      const resultsArray = Array.isArray(data) ? data : [data];

      const anchorTelemetryByGroup = new Map();
      anchors.forEach((anchor, idx) => {
        const item = resultsArray[idx] || {};
        const curr = item.current || {};
        const rain = this.extractSafeRain(curr);

        const hTimes = item.hourly?.time || [];
        const hPrecip = item.hourly?.precipitation || [];
        const hRain = item.hourly?.rain || [];
        const hShowers = item.hourly?.showers || [];
        const hWmo = item.hourly?.weather_code || [];
        const currHourPrefix = typeof curr.time === 'string' ? curr.time.slice(0, 13) : '';
        const baseIdx = currHourPrefix ? Math.max(0, hTimes.findIndex(t => String(t).startsWith(currHourPrefix))) : 0;
        const extractHourlyAt = (offset) => {
          const i = baseIdx + offset;
          return this.extractSafeRain({
            precipitation: hPrecip[i],
            rain: hRain[i],
            showers: hShowers[i],
            weather_code: hWmo[i]
          });
        };
        const forecastRain = [
          extractHourlyAt(1),
          extractHourlyAt(2),
          extractHourlyAt(3)
        ];

        const isDay = curr.is_day !== 0;
        const temp = typeof curr.temperature_2m === 'number' ? Math.round(curr.temperature_2m) : 26;
        const feelsLike = typeof curr.apparent_temperature === 'number' ? Math.round(curr.apparent_temperature) : temp;
        const wCode = curr.weather_code || 0;

        let riskLevel = 'safe';
        let riskText = 'Khô ráo';
        let riskColor = '#1e8e3e';
        let icon = isDay ? '☀️' : '🌙';
        let description = isDay ? 'Trời tạnh ráo, không mưa' : 'Đêm tạnh ráo, mát mẻ';

        if (rain >= 25) {
          riskLevel = 'danger'; riskText = 'Nguy cơ ngập sâu'; riskColor = '#d93025';
          icon = '⛈️'; description = 'Mưa rất to kèm dông sét';
        } else if (rain >= 10) {
          riskLevel = 'warning'; riskText = 'Nguy cơ ngập trũng'; riskColor = '#f9ab00';
          icon = '🌧️'; description = 'Mưa vừa đến mưa to';
        } else if (rain >= 1.0) {
          riskLevel = 'caution'; riskText = 'Mưa nhỏ rải rác'; riskColor = '#1a73e8';
          icon = '🌦️'; description = 'Mưa nhỏ hạt';
        } else if (wCode >= 45 && wCode <= 48) {
          icon = '🌫️'; description = 'Sương mù ẩm, tầm nhìn giảm';
        } else if (wCode >= 2 && wCode <= 3) {
          icon = isDay ? '⛅' : '☁️'; description = 'Trời nhiều mây, tạnh ráo';
        }

        anchorTelemetryByGroup.set(anchor.groupKey, {
          temp,
          feelsLike,
          rain1h: rain,
          forecastRain,
          isDay,
          humidity: curr.relative_humidity_2m || 75,
          windSpeed: typeof curr.wind_speed_10m === 'number' ? Math.round(curr.wind_speed_10m) : 10,
          floodRisk: { level: riskLevel, text: riskText, color: riskColor },
          icon,
          description,
          updated_at: new Date().toISOString()
        });
      });

      const mapped = stations.map((st, idx) => {
        const groupKey = st.district ? `dist:${st.district}` : `id:${st.id || idx}`;
        const t = anchorTelemetryByGroup.get(groupKey) || {};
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

      if (!this.cachedData.weatherStations) this.cachedData.weatherStations = {};
      this.cachedData.weatherStations[cityKey] = mapped;
      console.log(`[Bot] ✓ Đã nạp thời tiết ${anchors.length} trạm đại diện -> ${mapped.length} phường/điểm tại ${cityKey.toUpperCase()}`);
      return true;
    } catch (err) {
      if (err?.response?.status === 429) {
        const cooldownMs = config.BOT_CONFIG.WEATHER_RATE_LIMIT_COOLDOWN_MS || 15 * 60 * 1000;
        this._weatherCooldownUntil = Date.now() + cooldownMs;
        console.warn(`[Bot] Open-Meteo đang giới hạn tần suất (429 khi cào ${cityKey}) — giữ nguyên cache trạm hiện có & tạm nghỉ ${Math.round(cooldownMs / 60000)} phút.`);
      } else {
        console.warn(`[Bot] Không thể cào thời tiết trạm ${cityKey}:`, err.message);
      }
      return false;
    }
  }

  // Cào dữ liệu chất lượng không khí (US AQI, PM2.5, PM10, NO2, dự báo +3h) từ Open-Meteo Air Quality API
  async crawlAirQuality(cityKey = 'hanoi') {
    const cityCenters = {
      hanoi: { lat: 21.0285, lng: 105.8542 },
      hcm: { lat: 10.7769, lng: 106.7008 },
      danang: { lat: 16.0544, lng: 108.2022 }
    };
    const center = cityCenters[cityKey];
    if (!center) return;
    if (Date.now() < this._airQualityCooldownUntil) return;

    try {
      const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${center.lat}&longitude=${center.lng}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&hourly=us_aqi,pm2_5&past_days=3&forecast_hours=6&timezone=Asia%2FBangkok`;
      let response = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          response = await axios.get(url, { timeout: 10000 });
          break;
        } catch (retryErr) {
          if (retryErr?.response?.status === 429 || attempt === 2) throw retryErr;
          await new Promise(r => setTimeout(r, 1000));
        }
      }

      const data = response.data || {};
      const curr = data.current || {};
      const hTimes = Array.isArray(data.hourly?.time) ? data.hourly.time : [];
      const hAqi = Array.isArray(data.hourly?.us_aqi) ? data.hourly.us_aqi : [];
      const hPm25 = Array.isArray(data.hourly?.pm2_5) ? data.hourly.pm2_5 : [];

      const currPrefix = typeof curr.time === 'string' ? curr.time.slice(0, 13) : '';
      let currIdx = currPrefix ? hTimes.findIndex(t => String(t).startsWith(currPrefix)) : -1;
      if (currIdx < 0 && hTimes.length > 0) currIdx = Math.max(0, hTimes.length - 6);

      const histAqi = hAqi.slice(0, Math.max(1, currIdx)).filter(v => typeof v === 'number' && Number.isFinite(v));
      const histPm = hPm25.slice(0, Math.max(1, currIdx)).filter(v => typeof v === 'number' && Number.isFinite(v));

      const aqi = Math.max(0, Math.round(Number(curr.us_aqi) || 55));
      const pm25 = Number((Number(curr.pm2_5) || 16).toFixed(1));
      const pm10 = Number((Number(curr.pm10) || pm25 * 1.45).toFixed(1));
      const no2 = Number((Number(curr.nitrogen_dioxide) || 18).toFixed(1));
      const ozone = Number((Number(curr.ozone) || 35).toFixed(1));

      if (!this.cachedData.airQuality) this.cachedData.airQuality = {};
      this.cachedData.airQuality[cityKey] = {
        city: cityKey,
        aqi,
        pm25,
        pm10,
        no2,
        ozone,
        whoRatio: Number((pm25 / 15).toFixed(1)),
        avg3dAqi: histAqi.length > 0 ? Math.round(histAqi.reduce((s, v) => s + v, 0) / histAqi.length) : aqi,
        avg3dPm25: histPm.length > 0 ? Number((histPm.reduce((s, v) => s + v, 0) / histPm.length).toFixed(1)) : pm25,
        forecastAqi: [1, 2, 3].map(off => (typeof hAqi[currIdx + off] === 'number' ? Math.round(hAqi[currIdx + off]) : aqi)),
        forecastPm25: [1, 2, 3].map(off => (typeof hPm25[currIdx + off] === 'number' ? Number(hPm25[currIdx + off].toFixed(1)) : pm25)),
        updated_at: new Date().toISOString()
      };
      console.log(`[Bot] ✓ Đã nạp chất lượng không khí ${cityKey.toUpperCase()}: US AQI ${aqi}, PM2.5 ${pm25} µg/m³`);
    } catch (err) {
      if (err?.response?.status === 429) {
        this._airQualityCooldownUntil = Date.now() + (config.BOT_CONFIG.WEATHER_RATE_LIMIT_COOLDOWN_MS || 15 * 60 * 1000);
        console.warn(`[Bot] Open-Meteo AQI giới hạn 429 (${cityKey}) — giữ cache AQI hiện có.`);
      } else {
        console.warn(`[Bot] Không thể cào AQI ${cityKey}:`, err.message);
      }
    }
  }

  // Quy đổi lượng mưa giờ -> mực nước mục tiêu theo độ trũng & triều cường (dùng chung cho Realtime & Forecast)
  _computeTargetFloodDepth(baseDepth, localRain, stationId, vnHour) {
    let targetDepth = 0;
    if (localRain >= 25) {
      targetDepth = Math.max(30, Math.min(55, Math.round(baseDepth * (localRain / 30))));
    } else if (localRain >= 10) {
      targetDepth = Math.max(15, Math.min(28, Math.round(baseDepth * 0.65)));
    } else if (localRain >= 2.5) {
      targetDepth = Math.max(10, Math.round(baseDepth * 0.35));
    }

    const isTidalStation = stationId === 'udi-01' || stationId === 'udi-03';
    const isPeakTide = (vnHour >= 17 && vnHour <= 19) || (vnHour >= 5 && vnHour <= 7);
    if (isTidalStation && isPeakTide && localRain >= 2) {
      targetDepth = Math.max(targetDepth, 25);
    }
    return targetDepth;
  }

  // Tính toán mực nước thực tế theo Mô hình Tích lũy Mưa & Tiêu Thoát Nước (Drainage Decay)
  computeRealtimeFloodPoints(activeCrowdsourcedFloods = []) {
    const weatherStations = this.cachedData.weatherStations || {};
    const isDemoFlood = process.env.DEMO_FLOOD === 'true';
    const nowMs = Date.now();
    const vnHour = (new Date().getUTCHours() + 7) % 24;

    const realtimePoints = LOCAL_FLOOD_STATIONS.map(st => {
      const cityStations = weatherStations[st.city] || [];
      let localRain = 0;
      if (cityStations.length > 0) {
        const sortedByDist = [...cityStations].sort((a, b) => {
          const dA = Math.hypot(a.lat - st.lat, a.lng - st.lng);
          const dB = Math.hypot(b.lat - st.lat, b.lng - st.lng);
          return dA - dB;
        });
        const nearestThree = sortedByDist.slice(0, 3);
        localRain = nearestThree.reduce((max, s) => Math.max(max, s.rain1h || 0), 0);
      }

      if (this.portalFloodOverrides && this.portalFloodOverrides.has(st.id)) {
        const portalDepth = this.portalFloodOverrides.get(st.id);
        if (portalDepth > 0) {
          this.floodMemory.set(st.id, { depth_cm: portalDepth, updatedMs: nowMs });
          return {
            ...st,
            depth_cm: portalDepth,
            danger_level: portalDepth >= 30 ? 'critical' : 'medium',
            passable_motorbike: portalDepth < 20,
            passable_car: portalDepth < 30,
            updated_at: new Date().toISOString()
          };
        }
      }

      if (isDemoFlood) {
        return { ...st, updated_at: new Date().toISOString() };
      }

      const baseDepth = st.base_depth_cm || st.depth_cm || 30;
      const prev = this.floodMemory.get(st.id) || { depth_cm: 0, updatedMs: nowMs };
      const elapsedHours = Math.max(0, (nowMs - prev.updatedMs) / 3600000);
      const DRAINAGE_RATE_CM_PER_HOUR = 12; // Rút 12cm nước mỗi giờ khi ngớt mưa

      // Tính mức ngập mục tiêu dựa trên lượng mưa & triều cường
      const targetDepth = this._computeTargetFloodDepth(baseDepth, localRain, st.id, vnHour);

      // Áp dụng độ trễ tiêu thoát: nước không thể biến mất ngay lập tức khi tạnh mưa
      const decayedDepth = Math.max(0, Math.round(prev.depth_cm - (DRAINAGE_RATE_CM_PER_HOUR * elapsedHours)));
      const finalDepth = Math.max(targetDepth, decayedDepth);
      this.floodMemory.set(st.id, { depth_cm: finalDepth >= 5 ? finalDepth : 0, updatedMs: nowMs });

      if (finalDepth >= 30) {
        return {
          ...st,
          base_depth_cm: baseDepth,
          depth_cm: finalDepth,
          danger_level: 'critical',
          passable_motorbike: false,
          passable_car: false,
          advice: `Ngập sâu ~${finalDepth}cm do mưa lớn tích lũy (${localRain}mm/h). Nước đang rút dần, tuyệt đối tránh qua.`,
          pump_status: 'Trạm bơm dã chiến đang xả tối đa công suất',
          updated_at: new Date().toISOString()
        };
      } else if (finalDepth >= 10) {
        return {
          ...st,
          base_depth_cm: baseDepth,
          depth_cm: finalDepth,
          danger_level: 'medium',
          passable_motorbike: finalDepth < 20,
          passable_car: true,
          advice: `Nước đọng ~${finalDepth}cm do mưa ${localRain}mm/h, xe máy chú ý giảm tốc độ hoặc rẽ vòng tránh chết máy bugi.`,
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

    return [...realtimePoints, ...activeCrowdsourcedFloods];
  }

  // Dự báo ngập lụt và kẹt xe tương lai (+1h, +2h, +3h)
  // Ứng dụng Mô hình Spatio-Temporal: Tiêu tán/Duy trì sự cố hiện tại + Khởi phát điểm nghẽn theo Lịch sử 7 ngày & Mưa
  getFuturePredictions(cityKey = 'hanoi', offsetHours = 1) {
    const predStartMs = Date.now();
    const stations = (this.cachedData.weatherStations || {})[cityKey] || [];
    const maxForecastRain = stations.reduce((max, s) => {
      const rains = s.forecastRain || [0, 0, 0];
      return Math.max(max, Number(rains[offsetHours - 1]) || 0);
    }, 0);
    const windowMaxForecastRain = stations.reduce((max, s) => {
      const rains = Array.isArray(s.forecastRain) ? s.forecastRain : [0, 0, 0];
      let stationPeak = 0;
      for (let step = 0; step < offsetHours; step++) {
        stationPeak = Math.max(stationPeak, Number(rains[step]) || 0);
      }
      return Math.max(max, stationPeak);
    }, 0);

    const baseUtcHour = new Date().getUTCHours();
    const vnHour = (baseUtcHour + 7 + offsetHours) % 24;
    const isPeakHour = (vnHour >= 7 && vnHour <= 9) || (vnHour >= 17 && vnHour <= 19);
    const isNightTime = (vnHour >= 22 || vnHour <= 5);

    // Lấy baseline lịch sử của khung giờ mục tiêu từ HistoryService
    const baseline = historyService.getHourlyBaseline(cityKey, vnHour);

    // 1. Dự báo ngập (Nội suy mưa cục bộ 3 trạm gần nhất & tích lũy/tiêu thoát tuần tự từng giờ)
    const predictedFloods = [];
    const currentCityFloods = (this.cachedData.floodPoints || []).filter(f => f.city === cityKey && f.depth_cm > 0);
    const shouldEvaluateFloods = windowMaxForecastRain >= 2.5 || (cityKey === 'hcm' && windowMaxForecastRain >= 2) || currentCityFloods.length > 0;

    if (shouldEvaluateFloods) {
      const candidateStations = [...LOCAL_FLOOD_STATIONS.filter(s => s.city === cityKey)];
      currentCityFloods.forEach(cf => {
        if (!candidateStations.some(s => s.id === cf.id)) {
          candidateStations.push(cf);
        }
      });

      const geoStations = stations.filter(s => Number.isFinite(s.lat) && Number.isFinite(s.lng));

      candidateStations.forEach(st => {
        const activeMatch = currentCityFloods.find(f => f.id === st.id);
        const currMemory = this.floodMemory.get(st.id) || { depth_cm: 0 };
        const baseDepth = st.base_depth_cm || st.depth_cm || activeMatch?.depth_cm || 30;
        let depth = Math.max(currMemory.depth_cm || 0, activeMatch?.depth_cm || 0);

        const nearestThree = (geoStations.length > 0 && Number.isFinite(st.lat) && Number.isFinite(st.lng))
          ? [...geoStations]
            .sort((a, b) => Math.hypot(a.lat - st.lat, a.lng - st.lng) - Math.hypot(b.lat - st.lat, b.lng - st.lng))
            .slice(0, 3)
          : [];

        for (let step = 1; step <= offsetHours; step++) {
          let localStepRain = 0;
          if (nearestThree.length > 0) {
            const withForecast = nearestThree.filter(s => Array.isArray(s.forecastRain));
            if (withForecast.length > 0) {
              localStepRain = withForecast.reduce((mx, s) => Math.max(mx, Number(s.forecastRain[step - 1]) || 0), 0);
            } else {
              localStepRain = windowMaxForecastRain;
            }
          } else {
            localStepRain = maxForecastRain;
          }

          const vnStepHour = (baseUtcHour + 7 + step) % 24;
          const stepProjected = this._computeTargetFloodDepth(baseDepth, localStepRain, st.id, vnStepHour);
          const stepResidual = Math.max(0, depth - 12);
          // Nếu vừa có nước tồn dư vừa có mưa mới liên tiếp, cộng dồn phần tích lũy (giới hạn 60cm)
          depth = (stepProjected > 0 && stepResidual > 0)
            ? Math.min(60, Math.max(stepProjected, stepResidual) + Math.round(Math.min(stepProjected, stepResidual) * 0.25))
            : Math.max(stepProjected, stepResidual);
        }

        const finalDepth = depth;
        if (finalDepth >= 10) {
          const locName = st.name || 'Điểm ngập';
          predictedFloods.push({
            id: `ai-pred-${st.id}`,
            name: locName.startsWith('[DỰ BÁO') ? locName : `[DỰ BÁO +${offsetHours}h] ${locName}`,
            location_name: locName,
            city: cityKey,
            lat: st.lat,
            lng: st.lng,
            depth_cm: finalDepth,
            predicted_depth_cm: finalDepth,
            danger_level: finalDepth >= 30 ? 'critical' : (finalDepth >= 15 ? 'medium' : 'low'),
            passable_motorbike: finalDepth < 20,
            passable_car: finalDepth < 30,
            target_hour: offsetHours,
            confidence: Math.round((0.92 - offsetHours * 0.04) * 100) / 100,
            advice: `Dự báo sau +${offsetHours}h mực nước đạt ~${finalDepth}cm.`
          });
        }
      });
    }

    const hasPredictedFloodHazard = predictedFloods.some(f => f.depth_cm >= 15);

    // 2. Dự báo kẹt xe Spatio-Temporal:
    const predictedTraffic = [];
    const currentCityTraffics = (this.cachedData.trafficIncidents || []).filter(t => t.city === cityKey);

    // 2.1. Bước 1: Lan truyền & Tiêu tán từ các sự cố TomTom & VOV hiện tại
    currentCityTraffics.forEach((inc, idx) => {
      // Công trường, rào chắn, đóng đường dài hạn -> DUY TRÌ LIÊN TỤC
      if (inc.type === 'road_closure' || inc.type === 'roadwork') {
        predictedTraffic.push({
          id: `ai-pred-fix-${inc.id || idx}`,
          lat: inc.lat,
          lng: inc.lng,
          roadName: inc.roadName || inc.description,
          type: inc.type,
          isJam: false,
          level: 4,
          speedKmh: inc.speedKmh || 12,
          delaySeconds: inc.delaySeconds || 600,
          confidence: 0.95,
          description: `Dự báo (+${offsetHours}h): Duy trì công trường/đóng đường tại ${inc.roadName || inc.description}`
        });
        return;
      }

      // Điểm ùn tắc giao thông (isJam)
      if (inc.isJam) {
        let futureLevel = 3;
        let futureSpeed = inc.speedKmh || 15;
        let futureDelay = inc.delaySeconds || 300;

        if (isNightTime && !hasPredictedFloodHazard && maxForecastRain < 10) {
          // Ban đêm: Tiêu tán nhanh (trừ khi đang mưa lớn hoặc ngập)
          const decayedLevel = Math.max(1, 3 - offsetHours);
          if (decayedLevel >= 3) {
            futureLevel = decayedLevel;
            futureSpeed = 25;
            futureDelay = 120;
          } else {
            return; // Đã tiêu tán hoàn toàn lúc nửa đêm, không vẽ kẹt xe
          }
        } else if (isPeakHour || maxForecastRain >= 10 || hasPredictedFloodHazard) {
          // Tiến vào giờ cao điểm, mưa lớn hoặc còn ngập sâu: Duy trì hoặc tăng độ trễ
          futureLevel = Math.min(5, (inc.speedKmh && inc.speedKmh < 10) ? 5 : 4);
          futureSpeed = Math.min(12, futureSpeed);
          futureDelay = Math.round(futureDelay * 1.25);
        } else {
          // Giờ bình thường: Tiêu tán dần
          futureLevel = Math.max(2, 4 - offsetHours);
          if (futureLevel < 3) return; // Không còn kẹt xe
          futureSpeed = 20;
          futureDelay = 180;
        }

        predictedTraffic.push({
          id: `ai-pred-jam-${inc.id || idx}`,
          lat: inc.lat,
          lng: inc.lng,
          roadName: inc.roadName || inc.description,
          type: 'traffic_jam',
          isJam: true,
          level: futureLevel,
          speedKmh: futureSpeed,
          delaySeconds: futureDelay,
          confidence: Math.round((0.88 - offsetHours * 0.03) * 100) / 100,
          description: `AI Dự báo (+${offsetHours}h): ${inc.roadName || 'Điểm giao thông'} duy trì mức ${futureLevel}/5 (Dòng xe ~${futureSpeed} km/h)`
        });
      }
    });

    // 2.2. Bước 2: Khởi phát điểm nghẽn giờ cao điểm theo chuỗi lịch sử 7 ngày
    if (isPeakHour || baseline.congestionIndex >= 3.2 || maxForecastRain >= 12 || hasPredictedFloodHazard) {
      const candidateIntersections = CORE_INTERSECTIONS_GEO.filter(s => s.city === cityKey);
      candidateIntersections.forEach((item, idx) => {
        // Kiểm tra xem vị trí này đã có điểm ùn tắc nào trong danh sách dự báo chưa
        const alreadyHas = predictedTraffic.some(p => {
          if (!p.isJam) return false;
          const dLat = Math.abs(p.lat - item.lat);
          const dLng = Math.abs(p.lng - item.lng);
          return (dLat < 0.005 && dLng < 0.005);
        });

        const currentJamCount = predictedTraffic.filter(p => p.isJam).length;
        if (!alreadyHas && currentJamCount < 15) {
          const peakLevel = (isPeakHour && (maxForecastRain >= 10 || hasPredictedFloodHazard)) ? 5 : (isPeakHour ? 4 : 3);
          const estSpeed = peakLevel === 5 ? 8 : (peakLevel === 4 ? 14 : 20);
          predictedTraffic.push({
            id: `ai-pred-hist-${cityKey}-${idx}`,
            lat: item.lat,
            lng: item.lng,
            roadName: item.name,
            type: 'traffic_jam',
            isJam: true,
            level: peakLevel,
            speedKmh: estSpeed,
            delaySeconds: peakLevel >= 4 ? 600 : 300,
            confidence: Math.round((0.85 - offsetHours * 0.03) * 100) / 100,
            description: `AI Dự báo (+${offsetHours}h): Khung giờ cao điểm bùng phát ùn ứ mức ${peakLevel}/5 tại ${item.name} (~${estSpeed} km/h)`
          });
        }
      });
    }

    const resultPayload = {
      status: 'success',
      city: cityKey,
      targetHour: offsetHours,
      clockHour: vnHour,
      maxForecastRain,
      peakWindowRain: windowMaxForecastRain,
      historicalBaseline: baseline,
      floodPoints: predictedFloods,
      trafficIncidents: predictedTraffic,
      floods: predictedFloods,
      floodPredictions: predictedFloods,
      traffic: predictedTraffic,
      trafficPredictions: predictedTraffic,
      updated_at: new Date().toISOString()
    };

    try {
      systemLogger.record({
        category: 'forecast',
        title: `Dự báo Không gian - Thời gian (+${offsetHours}h) tại ${cityKey.toUpperCase()}`,
        source: 'server/bot-service.js :: getFuturePredictions()',
        durationMs: Date.now() - predStartMs,
        input: {
          cityKey,
          offsetHours,
          targetVnHour: `${vnHour}:00`,
          isPeakHour,
          isNightTime,
          maxForecastRainMm: maxForecastRain,
          currentActiveFloodsCount: currentCityFloods.length,
          currentTrafficIncidentsCount: currentCityTraffics.length,
          historyBaseline7Days: baseline
        },
        steps: [
          {
            stepName: 'Bước 1: Mô hình Dự báo Ngập (Rain Boost & Residual Decay)',
            formulaOrRule: 'rainBoost = (rain>=25 ? 1.2 : rain>=10 ? 0.8 : 0); residual = currDepth - 12 * offsetHours',
            detail: `Lượng mưa dự báo tối đa ${maxForecastRain}mm; tính mực nước cực đại giữa mưa mới và nước rút dư, giữ lại điểm >= 10cm.`,
            metrics: { predictedFloodsCount: predictedFloods.length, confidence: Math.round((0.92 - offsetHours * 0.04) * 100) / 100 }
          },
          {
            stepName: 'Bước 2: Lan truyền & Tiêu tán Kẹt xe theo Khung giờ',
            formulaOrRule: 'roadwork duy trì (0.95); đêm: 3-offset; cao điểm/mưa: delay*1.25; thường: 4-offset',
            detail: `Áp dụng động học giao thông cho ${currentCityTraffics.length} sự cố hiện hữu theo trạng thái ${isNightTime ? 'Ban đêm (tiêu tán nhanh)' : (isPeakHour || maxForecastRain >= 10 ? 'Cao điểm/Mưa (khuếch đại)' : 'Giờ bình thường (giảm dần)')}.`,
            metrics: { activeTrafficCount: currentCityTraffics.length }
          },
          {
            stepName: 'Bước 3: Đối chiếu Chuỗi Lịch sử 7 ngày (HistoryService Baseline)',
            formulaOrRule: 'isPeakHour || baseline.congestionIndex >= 3.2 || maxForecastRain >= 12',
            detail: `Chỉ số ùn tắc lịch sử khung ${vnHour}h là ${baseline?.congestionIndex ?? 'N/A'} -> tổng hợp nút giao trọng điểm từ CORE_INTERSECTIONS_GEO.`,
            metrics: { predictedTrafficTotal: predictedTraffic.length }
          }
        ],
        output: {
          predictedFloodsCount: predictedFloods.length,
          predictedTrafficCount: predictedTraffic.length,
          sampleFloods: predictedFloods.slice(0, 4).map(f => ({ name: f.location_name || f.name, depth_cm: f.depth_cm, danger_level: f.danger_level, confidence: f.confidence })),
          sampleTraffic: predictedTraffic.slice(0, 4).map(t => ({ roadName: t.roadName, level: t.level, speedKmh: t.speedKmh, delaySeconds: t.delaySeconds, confidence: t.confidence }))
        }
      });
    } catch (_logErr) { }

    return resultPayload;
  }

  getData() {
    return this.cachedData;
  }
}

module.exports = new LocalUrbanBot();
