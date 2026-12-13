// 浏览页逻辑：选源 → 分类 → 分页浏览资源，点击复用首页的 showDetails
(function () {
    'use strict';

    const state = {
        source: '',
        cat: '',
        page: 1,
        pagecount: 0,
        loading: false,
        reqId: 0,
        catReqId: 0
    };

    const $ = (id) => document.getElementById(id);

    // 收集内置 + 自定义源，返回 [{code, name}]
    function allSources() {
        const list = Object.keys(API_SITES).map((k) => ({ code: k, name: API_SITES[k].name }));
        (customAPIs || []).forEach((api, i) => {
            // 所有自定义源都进下拉；成人源给出可见标记，不再直接过滤掉
            const tag = api.isAdult ? '（自定义·黄色）' : '（自定义）';
            list.push({ code: 'custom_' + i, name: (api.name || '自定义源') + tag });
        });
        return list;
    }

    // 生成 /api/list 的查询参数
    function params(extra) {
        const p = new URLSearchParams();
        if (state.source.startsWith('custom_')) {
            const idx = state.source.replace('custom_', '');
            const api = getCustomApiInfo(idx);
            if (api) p.set('customApi', api.url);
            p.set('source', 'custom');
        } else {
            p.set('source', state.source);
        }
        Object.entries(extra || {}).forEach(([k, v]) => {
            if (v !== '' && v != null) p.set(k, v);
        });
        return p.toString();
    }

    function initSourceSelect() {
        const sel = $('browseSource');
        const sources = allSources();
        const prev = state.source || sel.value;
        if (!sources.length) {
            sel.innerHTML = '<option value="">没有可用资源站，请先在设置中添加</option>';
            state.source = '';
            return;
        }
        sel.innerHTML = sources.map((s) =>
            `<option value="${s.code}">${s.name}</option>`
        ).join('');
        // 尽量保留之前选中的源，否则用第一个
        const keep = sources.some((s) => s.code === prev) ? prev : sources[0].code;
        sel.value = keep;
        state.source = keep;
    }

    // 供 app.js 在自定义源增删改后调用，实时刷新下拉
    window.onCustomApisChanged = function () {
        const before = state.source;
        initSourceSelect();
        // 源列表变化后重新加载当前源
        if (state.source) { loadCats(); loadList(); }
        else {
            $('browseInfo').textContent = '请先在 ⚙ 设置中添加资源站';
            $('results').innerHTML = '';
        }
    };

    // 供 app.js 在自定义直达站增删改后调用，实时刷新快捷按钮行
    window.onCustomDirectSitesChanged = function () {
        renderDirectQuick();
    };

    // 切换资源站：重置分类与页码，重新加载
    window.browseSwitch = function () {
        state.source = $('browseSource').value;
        state.cat = '';
        state.page = 1;
        $('browseCats').innerHTML = '';
        $('browseCatWrap').classList.add('hidden');
        loadCats();
        loadList();
    };

    // 加载分类（仅渲染，因为多数源不支持 t 过滤，分类仅作展示/尝试）
    async function loadCats() {
        const wrap = $('browseCatWrap');
        const box = $('browseCats');
        box.innerHTML = '<span class="text-xs text-gray-500">分类加载中...</span>';
        wrap.classList.remove('hidden');
        const myReq = ++state.catReqId;
        try {
            const res = await fetch('/api/list?' + params({ mode: 'cats', pg: 1 }));
            const data = await res.json();
            if (myReq !== state.catReqId) return; // 已被新的分类请求取代
            const cats = data.class || [];
            if (!cats.length) {
                wrap.classList.add('hidden');
                box.innerHTML = '';
                return;
            }
            const chips = ['<button onclick="browseCat(\'\',this)" class="browse-chip active">全部</button>']
                .concat(cats.map((c) => {
                    const name = c.type_name || c.name || ('分类' + c.type_id);
                    const id = String(c.type_id);
                    return `<button onclick="browseCat('${id}',this)" class="browse-chip">${name}</button>`;
                }));
            box.innerHTML = chips.join('');
        } catch (e) {
            wrap.classList.add('hidden');
        }
    }

    // 点击分类：尝试按 t 过滤（很多源不支持，会返回空，此时不阻断分页）
    window.browseCat = function (id, btn) {
        state.cat = id;
        state.page = 1;
        document.querySelectorAll('#browseCats .browse-chip').forEach((b) => b.classList.remove('active'));
        if (btn) btn.classList.add('active');
        loadList();
    };

    // 加载当前页资源列表
    async function loadList() {
        if (state.loading || !state.source) return;
        state.loading = true;
        const myReq = ++state.reqId;
        const results = $('results');
        $('browseInfo').textContent = '加载中...';
        results.innerHTML = skeleton();

        try {
            const res = await fetch('/api/list?' + params({ mode: 'list', pg: state.page, t: state.cat }));
            const data = await res.json();
            if (myReq !== state.reqId) return;

            state.pagecount = data.pagecount || 0;
            const list = data.list || [];

            if (!list.length) {
                $('browseInfo').textContent = state.cat
                    ? '该源/分类暂无资源（部分源不支持分类筛选，可点「全部」）'
                    : '该资源站暂无数据或暂不可用，换一个站试试';
                results.innerHTML = '<div class="col-span-full text-center text-gray-500 py-16">暂无内容</div>';
            } else {
                $('browseInfo').textContent = `共 ${data.total || list.length} 部 · 每页 ${list.length} 部`;
                results.innerHTML = list.map(cardHtml).join('');
            }
            updatePager();
        } catch (e) {
            if (myReq !== state.reqId) return;
            $('browseInfo').textContent = '加载失败，请检查代理或换一个资源站';
            results.innerHTML = '<div class="col-span-full text-center text-gray-500 py-16">加载失败</div>';
            updatePager();
        } finally {
            state.loading = false;
        }
    }

    function updatePager() {
        $('browsePage').textContent = `${state.page} / ${state.pagecount || 1}`;
        const noPrev = state.page <= 1;
        const noNext = state.pagecount > 0 && state.page >= state.pagecount;
        ['browsePrevBtn', 'browsePrevBtn2'].forEach((id) => { $(id).disabled = noPrev; });
        ['browseNextBtn', 'browseNextBtn2'].forEach((id) => { $(id).disabled = noNext; });
    }

    window.browsePrev = function () {
        if (state.page > 1) { state.page--; loadList(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    };
    window.browseNext = function () {
        if (state.pagecount === 0 || state.page < state.pagecount) { state.page++; loadList(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    };

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    // 卡片：复用首页 showDetails(id, name, source)
    function cardHtml(item) {
        const id = esc(item.vod_id);
        const name = esc(item.vod_name || '未知视频');
        const src = esc(item.source_code || state.source);
        const cover = item.vod_pic && /^https?:/.test(item.vod_pic)
            ? esc(item.vod_pic)
            : '';
        const coverHtml = cover
            ? `<img src="${cover}" alt="${name}" loading="lazy" referrerpolicy="no-referrer"
                    class="w-full h-40 object-cover" onerror="this.style.display='none'">`
            : `<div class="w-full h-40 bg-gradient-to-br from-[#222] to-[#111] flex items-center justify-center text-4xl text-gray-600">▶</div>`;
        const type = item.type_name ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">${esc(item.type_name)}</span>` : '';
        const year = item.vod_year ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300">${esc(item.vod_year)}</span>` : '';
        const remark = esc((item.vod_remarks || '').toString().slice(0, 24));
        const badge = esc(item.source_name || '');

        return `<div class="bg-[#111] rounded-lg overflow-hidden cursor-pointer border border-[#222] hover:border-white transition-all hover:scale-[1.02]"
                     onclick="showDetails('${id}','${name.replace(/'/g, "\\'")}','${src}')">
                    <div class="relative">${coverHtml}
                        <span class="absolute top-1 left-1 text-[10px] px-1.5 py-0.5 rounded bg-black/70 text-gray-300">${badge}</span>
                    </div>
                    <div class="p-2.5">
                        <div class="font-medium text-sm text-white truncate" title="${name}">${name}</div>
                        <div class="flex flex-wrap gap-1 mt-1.5">${type}${year}</div>
                        <div class="text-xs text-gray-500 truncate mt-1.5">${remark || '点击进入'}</div>
                    </div>
                </div>`;
    }

    function skeleton() {
        let h = '';
        for (let i = 0; i < 8; i++) {
            h += '<div class="bg-[#111] rounded-lg overflow-hidden border border-[#222]">' +
                 '<div class="w-full h-40 bg-[#1a1a1a] animate-pulse"></div>' +
                 '<div class="p-2.5"><div class="h-4 bg-[#1a1a1a] rounded animate-pulse"></div></div></div>';
        }
        return h;
    }

    // 渲染直达站快捷入口（无 API，打开原站首页手动播放）——内置+自定义都显示
    function renderDirectQuick() {
        const box = $('directSiteQuick');
        if (!box) return;
        const all = (typeof getAllDirectSites === 'function') ? getAllDirectSites() : DIRECT_SITES;
        const keys = (typeof selectedDirectSites !== 'undefined' && selectedDirectSites.length)
            ? selectedDirectSites : Object.keys(all);
        box.innerHTML = keys.filter((k) => all[k]).map((k) =>
            `<button onclick="openDirectSite('${k}','')" title="${all[k].note || all[k].searchUrl || '打开原站'}" class="text-xs px-3 py-1.5 rounded-full bg-green-900/30 border border-green-800/60 text-green-400 hover:bg-green-800/50 transition-colors">↗ ${all[k].name}</button>`
        ).join('');
    }

    // 启动：等 app.js 的初始化跑完再填源列表
    function boot() {
        // 给 browse-chip 补样式
        const style = document.createElement('style');
        style.textContent = '.browse-chip{padding:4px 12px;font-size:12px;border-radius:9999px;background:#222;border:1px solid #333;color:#bbb;transition:all .2s}.browse-chip:hover{background:#333;color:#fff}.browse-chip.active{background:#fff;color:#000;border-color:#fff}';
        document.head.appendChild(style);
        initSourceSelect();
        renderDirectQuick();
        loadCats();
        loadList();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 50));
    } else {
        setTimeout(boot, 50);
    }
})();
