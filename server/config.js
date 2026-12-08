const fs = require('fs');
const path = require('path');
const { parseKeyPool } = require('./api-quota-guard');

// Đọc tự động file .env nếu có
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (match) {
      const key = match[1];
      let value = match[2] || '';
      value = value.trim().replace(/^['"]|['"]$/g, '');
      process.env[key] = value;
    }
  });
}

// Cấu hình trung tâm cho hệ sinh thái MoveSafe VN
const config = {
  PORT: process.env.PORT || 3000,

  // API Keys được nạp từ biến môi trường (hỗ trợ danh sách xoay vòng *_KEYS)
  API_KEYS: {
    OPENWEATHER: process.env.OPENWEATHER_KEY || '1e050d36d170249efaf439dcdb324228',
    TOMTOM: process.env.TOMTOM_KEY || 'dz8wjRiOa8pDrr1g9Grzk0Qnp6O6wLbF',
    GEMINI: process.env.GEMINI_KEY || '',
    GEMINI_BACKUP: process.env.GEMINI_KEY_BACKUP || '',
    GOOGLE_MAPS: process.env.GOOGLE_MAPS_KEY || '',
    SUPABASE_URL: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cuvleafsohxtchhgbdbk.supabase.co',
    SUPABASE_KEY: process.env.SUPABASE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_IL2L6IKBOYusIzdEGkK6PQ_QTD5OE4e',
    OPEN_CHARGE_MAP: process.env.OPEN_CHARGE_MAP_KEY || 'ef996480-7ae1-4c38-adef-acfd69ace0d6'
  },

  // Tọa độ trung tâm các đô thị trọng điểm
  CITIES: {
    hanoi: {
      name: 'Hà Nội',
      lat: 21.028511,
      lng: 105.854167,
      zoom: 13,
      bbox: '105.70,20.90,105.95,21.15'
    },
    hcm: {
      name: 'TP. Hồ Chí Minh',
      lat: 10.776889,
      lng: 106.700806,
      zoom: 13,
      bbox: '106.55,10.65,106.85,10.90'
    },
    danang: {
      name: 'Đà Nẵng',
      lat: 16.054407,
      lng: 108.202167,
      zoom: 13,
      bbox: '108.10,15.95,108.30,16.15'
    }
  },

  // Cấu hình Bot Crawler địa phương (Ưu tiên Hà Nội 5 phút/lần qua trạm đại diện quận)
  BOT_CONFIG: {
    CRAWL_INTERVAL_MS: Number(process.env.BOT_CRAWL_INTERVAL_MS) || 5 * 60 * 1000, // 5 phút quét thời tiết Hà Nội/VOV 1 lần
    WEATHER_HANOI_TTL_MS: Number(process.env.WEATHER_HANOI_TTL_MS) || 5 * 60 * 1000, // Hà Nội giữ tần suất cao 5 phút/lần
    WEATHER_OTHER_TTL_MS: Number(process.env.WEATHER_OTHER_TTL_MS) || 60 * 60 * 1000, // HCM & Đà Nẵng giãn 60 phút/lần nền (vẫn refresh on-demand khi user chọn)
    WEATHER_RATE_LIMIT_COOLDOWN_MS: Number(process.env.WEATHER_RATE_LIMIT_COOLDOWN_MS) || 15 * 60 * 1000, // Khi Open-Meteo 429 thì tạm nghỉ 15 phút
    TOMTOM_INCIDENTS_TTL_MS: Number(process.env.TOMTOM_INCIDENTS_TTL_MS) || 12 * 60 * 1000, // 12 phút mới gọi lại TomTom Incidents (giảm >58% quota/ngày)
    TIMEOUT_MS: 8000,
    ENDPOINTS: {
      VOV_TRAFFIC: 'https://vovgiaothong.vn/tin-tuc',
      NCHMF: 'https://nchmf.gov.vn',
      HSDC_PORTAL: 'http://maps.hsdc.com.vn',
      UDI_HCM_PORTAL: 'http://udimaps.com.vn'
    }
  }
};

// Danh sách key xoay vòng tự động khi 1 key chạm hạn mức 429/403
config.API_KEY_POOLS = {
  tomtom: parseKeyPool(process.env.TOMTOM_KEYS, config.API_KEYS.TOMTOM),
  openweather: parseKeyPool(process.env.OPENWEATHER_KEYS, config.API_KEYS.OPENWEATHER),
  gemini: parseKeyPool(process.env.GEMINI_KEYS, config.API_KEYS.GEMINI, config.API_KEYS.GEMINI_BACKUP),
  openchargemap: parseKeyPool(process.env.OPEN_CHARGE_MAP_KEYS, config.API_KEYS.OPEN_CHARGE_MAP)
};

module.exports = config;
