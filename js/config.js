// 全局常量配置
// 抓取代理：跨域转发 + m3u8 分片重写，由 Cloudflare Worker 提供。
// 换代理只改这一行即可（结尾必须是 "?url="）。
const PROXY_BASE = 'https://oh-proxy.2251974998.workers.dev';
const PROXY_URL = PROXY_BASE + '/?url=';
// const HOPLAYER_URL = 'https://hoplayer.com/index.html';
const SEARCH_HISTORY_KEY = 'videoSearchHistory';
const MAX_HISTORY_ITEMS = 5;

// 密码保护配置
const PASSWORD_CONFIG = {
    localStorageKey: 'passwordVerified',  // 存储验证状态的键名
    verificationTTL: 90 * 24 * 60 * 60 * 1000,  // 验证有效期（90天，约3个月）
};

// 网站信息配置
const SITE_CONFIG = {
    name: 'LibreTV',
    url: 'https://libretv.is-an.org',
    description: '免费在线视频搜索与观看平台',
    logo: 'https://images.icon-icons.com/38/PNG/512/retrotv_5520.png',
    version: '1.0.3'
};

// API站点配置
const API_SITES = {
    // 以下 9 个源于 2026-12-13 实测可用（返回 JSON、含 m3u8 直链）
    ffzy: {
        api: 'https://api.ffzyapi.com',
        name: '非凡影视',
        detail: 'https://api.ffzyapi.com'
    },
    jyzy: {
        api: 'https://jyzyapi.com',
        name: '金鹰资源'
    },
    hhzy: {
        api: 'https://hhzyapi.com',
        name: '火狐资源'
    },
    hongniu: {
        api: 'https://www.hongniuzy2.com',
        name: '红牛资源'
    },
    guangsu: {
        api: 'https://api.guangsuapi.com',
        name: '光速资源'
    },
    huya: {
        api: 'http://www.huyaapi.com',
        name: '虎牙资源'
    },
    mdzy: {
        api: 'https://www.mdzyapi.com',
        name: '魔都资源'
    },
    zy360: {
        api: 'https://360zy.com',
        name: '360资源'
    },
    bdzy: {
        api: 'http://api.apibdzy.com',
        name: '百度资源'
    }
    // 想加源：按上面格式加一项即可，或在页面上用「自定义 API」添加。
};

// 直达站：没有标准 API、或需要手动过盾/看广告的网页视频站。
// 搜索时这类站不解析 JSON，而是生成一张「打开原站」卡片，点击后新标签打开
// searchUrl（{kw} 会替换成搜索词），验证/广告/播放由用户自己完成。
// 想加站：name 是显示名，searchUrl 里用 {kw} 占位搜索词，homeUrl 是首页。
const DIRECT_SITES = {
    '4kcz': {
        name: '厂长资源',
        searchUrl: 'https://www.4kcz.com/nimasile?q={kw}',
        homeUrl: 'https://www.4kcz.com/',
        note: '打开原站搜索，过盾/看广告后手动播放'
    },
    // 想加别的网页站就照上面格式加，例如：
    // 'xxx': { name: 'XX影视', searchUrl: 'https://xxx.com/search/{kw}', homeUrl: 'https://xxx.com/' }
};

// 默认选中的直达站
const DEFAULT_DIRECT_SITES = Object.keys(DIRECT_SITES);

// 添加聚合搜索的配置选项
const AGGREGATED_SEARCH_CONFIG = {
    enabled: true,             // 是否启用聚合搜索
    timeout: 8000,            // 单个源超时时间（毫秒）
    maxResults: 10000,          // 最大结果数量
    parallelRequests: true,   // 是否并行请求所有源
    showSourceBadges: true    // 是否显示来源徽章
};

// 抽象API请求配置
const API_CONFIG = {
    search: {
    	// 修改搜索接口为返回更多详细数据（包括视频封面、简介和播放列表）
        path: '/api.php/provide/vod/?ac=videolist&wd=',
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Accept': 'application/json'
        }
    },
    detail: {
    	// 修改详情接口也使用videolist接口，但是通过ID查询，减少请求次数
        path: '/api.php/provide/vod/?ac=videolist&ids=',
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Accept': 'application/json'
        }
    }
};

// 优化后的正则表达式模式
const M3U8_PATTERN = /\$https?:\/\/[^"'\s]+?\.m3u8/g;

// 添加自定义播放器URL
const CUSTOM_PLAYER_URL = 'player.html'; // 使用相对路径引用本地player.html

// 增加视频播放相关配置
const PLAYER_CONFIG = {
    autoplay: true,
    allowFullscreen: true,
    width: '100%',
    height: '600',
    timeout: 15000,  // 播放器加载超时时间
    filterAds: true,  // 是否启用广告过滤
    autoPlayNext: true,  // 默认启用自动连播功能
    adFilteringEnabled: true, // 默认开启分片广告过滤
    adFilteringStorage: 'adFilteringEnabled' // 存储广告过滤设置的键名
};

// 增加错误信息本地化
const ERROR_MESSAGES = {
    NETWORK_ERROR: '网络连接错误，请检查网络设置',
    TIMEOUT_ERROR: '请求超时，服务器响应时间过长',
    API_ERROR: 'API接口返回错误，请尝试更换数据源',
    PLAYER_ERROR: '播放器加载失败，请尝试其他视频源',
    UNKNOWN_ERROR: '发生未知错误，请刷新页面重试'
};

// 添加进一步安全设置
const SECURITY_CONFIG = {
    enableXSSProtection: true,  // 是否启用XSS保护
    sanitizeUrls: true,         // 是否清理URL
    maxQueryLength: 100,        // 最大搜索长度
    // allowedApiDomains 不再需要，因为所有请求都通过内部代理
};

// 添加多个自定义API源的配置
const CUSTOM_API_CONFIG = {
    separator: ',',           // 分隔符
    maxSources: 5,            // 最大允许的自定义源数量
    testTimeout: 5000,        // 测试超时时间(毫秒)
    namePrefix: 'Custom-',    // 自定义源名称前缀
    validateUrl: true,        // 验证URL格式
    cacheResults: true,       // 缓存测试结果
    cacheExpiry: 5184000000,  // 缓存过期时间(2个月)
    adultPropName: 'isAdult' // 用于标记成人内容的属性名
};

// 新增隐藏内置黄色采集站API的变量，默认为true
const HIDE_BUILTIN_ADULT_APIS = true;
