/* ============================================================
   五点伴侣 · 问卷交互
   ------------------------------------------------------------
   纯静态页面，不需要构建工具。
   数据写入通过 Supabase REST 或自定义 Webhook 完成。
   ============================================================ */

(function () {
  'use strict';

  const DATA = window.SURVEY_DATA;
  if (!DATA) {
    console.error('SURVEY_DATA 未加载：请检查 assets/data.js。');
    return;
  }

  const CONFIG = Object.assign(
    {
      backend: 'auto',
      version: '1.0.0',
      supabase: {},
      webhook: {},
      demoDelayMs: 650
    },
    window.SURVEY_CONFIG || {}
  );

  const BUDGET = Number(DATA.budget);
  const BASE_GROUPS = DATA.baseGroups;
  const TRAITS = DATA.traits;
  const BASE_GROUP_BY_KEY = new Map(BASE_GROUPS.map((group) => [group.key, group]));
  const STORAGE_RECEIPT = 'rp.receipt';
  const STORAGE_DEMO = 'rp.demo.submissions';
  const REDUCED_MOTION = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

  const state = {
    base: Object.create(null),
    traits: new Set(),
    submitting: false,
    lastRemaining: BUDGET
  };

  /* ---------- DOM ---------- */

  const $ = (id) => document.getElementById(id);

  const noticesEl = $('notices');
  const baseGroupsEl = $('baseGroups');
  const traitGridEl = $('traitGrid');
  const baseProgressEl = $('baseProgress');
  const traitProgressEl = $('traitProgress');

  const remainingEl = $('remaining');
  const mobileRemainingEl = $('mobileRemaining');
  const spentEl = $('spent');
  const capacityEl = $('capacity');
  const gainedEl = $('gained');
  const consumedEl = $('consumed');
  const budgetNumberEl = $('budgetNumber');
  const meterEl = $('meter');
  const meterFillEl = $('meterFill');
  const budgetStateEl = $('budgetState');

  const pickedCountEl = $('pickedCount');
  const pickedListEl = $('pickedList');
  const pickedEmptyEl = $('pickedEmpty');
  const mobilePickedEl = $('mobilePicked');

  const panelEl = $('panel');
  const panelToggleEl = $('panelToggle');
  const submitBtn = $('submitBtn');
  const submitLabelEl = submitBtn.querySelector('.submit-label');
  const submitNoteEl = $('submitNote');

  const modalLayerEl = $('modalLayer');
  const modalBoxEl = $('modalBox');
  const modalMarkEl = $('modalMark');
  const modalTitleEl = $('modalTitle');
  const modalBodyEl = $('modalBody');
  const modalActionsEl = $('modalActions');

  const titleBudgetEl = $('titleBudget');
  const budgetBadgeEl = $('budgetBadge');
  const ledgerBudgetEl = $('ledgerBudget');
  const watermarkBudgetEl = $('watermarkBudget');

  let modalState = { dismissible: true, lastFocused: null };

  /* ---------- 工具 ---------- */

  const HTML_ESCAPES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
  }

  function costTone(cost) {
    if (cost > 0) return 'gain';
    if (cost < 0) return 'loss';
    return 'zero';
  }

  function prettyCost(cost) {
    if (cost === 0) return '0';
    return (cost > 0 ? '+' : '−') + Math.abs(cost);
  }

  function dataCost(cost) {
    if (cost === 0) return '0';
    return (cost > 0 ? '+' : '-') + Math.abs(cost);
  }

  function costChip(cost) {
    return '<span class="cost ' + costTone(cost) + '">' + prettyCost(cost) + '</span>';
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }

    const bytes = new Uint8Array(16);
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }

    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return (
      hex.slice(0, 8) + '-' +
      hex.slice(8, 12) + '-' +
      hex.slice(12, 16) + '-' +
      hex.slice(16, 20) + '-' +
      hex.slice(20)
    );
  }

  function shortId(id) {
    return String(id || '').slice(0, 8);
  }

  function formatDateTime(timestamp) {
    try {
      return new Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(new Date(timestamp));
    } catch (error) {
      return new Date(timestamp).toLocaleString();
    }
  }

  function limitText(text, max) {
    const value = String(text == null ? '' : text).trim();
    return value.length > max ? value.slice(0, max) + '…' : value;
  }

  const storage = {
    get(key, fallback) {
      try {
        const raw = window.localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (error) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch (error) {
        /* 隐私模式下可能不可写，忽略即可 */
      }
    }
  };

  /* ---------- 后端选择 ---------- */

  function looksLikeUsableSupabaseUrl(url) {
    const value = String(url || '').trim();
    return /^https?:\/\//i.test(value) && !/supabase\.com\/dashboard/i.test(value);
  }

  function normalizeSupabaseUrl(url) {
    return String(url || '')
      .trim()
      .replace(/\/+$/, '')
      .replace(/\/rest\/v1$/i, '');
  }

  function getBackend() {
    const mode = String(CONFIG.backend || 'auto').toLowerCase();
    const supabase = CONFIG.supabase || {};
    const webhook = CONFIG.webhook || {};
    const supabaseUrl = normalizeSupabaseUrl(supabase.url);
    const supabaseKey = String(supabase.anonKey || '').trim();
    const webhookUrl = String(webhook.url || '').trim();
    const hasSupabase = Boolean(
      supabaseUrl && supabaseKey && looksLikeUsableSupabaseUrl(supabaseUrl)
    );
    const hasWebhook = Boolean(webhookUrl);

    if (mode === 'demo') {
      return { type: 'demo' };
    }

    if (mode === 'supabase') {
      return hasSupabase
        ? {
            type: 'supabase',
            url: supabaseUrl,
            anonKey: supabaseKey,
            table: supabase.table || 'survey_responses'
          }
        : { type: 'invalid', reason: 'supabase' };
    }

    if (mode === 'webhook') {
      return hasWebhook
        ? { type: 'webhook', url: webhookUrl }
        : { type: 'invalid', reason: 'webhook' };
    }

    if (hasSupabase) {
      return {
        type: 'supabase',
        url: supabaseUrl,
        anonKey: supabaseKey,
        table: supabase.table || 'survey_responses'
      };
    }

    if (hasWebhook) {
      return { type: 'webhook', url: webhookUrl };
    }

    return { type: 'demo' };
  }

  function getSupabaseSetupHint() {
    const supabase = CONFIG.supabase || {};
    const url = String(supabase.url || '').trim();
    const key = String(supabase.anonKey || '').trim();

    if (!url && key) {
      return {
        title: '数据库还差一步：Project URL',
        html:
          'publishable key 已经填好，但 <code>supabase.url</code> 还是空的。' +
          '到 Supabase 项目里点 <b>Connect</b>，或打开 <b>Project Settings → API</b>，' +
          '复制形如 <code>https://xxxx.supabase.co</code> 的 Project URL，' +
          '填进 <code>assets/config.js</code> 后刷新页面。'
      };
    }

    if (url && !key) {
      return {
        title: '数据库还差一步：publishable key',
        html:
          'Project URL 已经填好，但 <code>supabase.anonKey</code> 还是空的。' +
          '到 Supabase 项目里点 <b>Connect</b>，或打开 <b>Project Settings → API Keys</b>，' +
          '复制 publishable key，填进 <code>assets/config.js</code> 后刷新页面。'
      };
    }

    if (url && !/^https?:\/\//i.test(url)) {
      return {
        title: 'Project URL 格式不对',
        html:
          'Project URL 需要以 <code>https://</code> 开头，例如 ' +
          '<code>https://abcdefghijk.supabase.co</code>。请检查 <code>assets/config.js</code>。'
      };
    }

    if (/supabase\.com\/dashboard/i.test(url)) {
      return {
        title: '这看起来是控制台地址',
        html:
          '你现在填的是 Supabase 控制台网址，不是 Project URL。' +
          '请到项目里的 <b>Connect</b> 面板，复制以 <code>.supabase.co</code> 结尾的 Project URL。'
      };
    }

    return null;
  }

  /* ---------- 提示条 ---------- */

  function makeNotice(options) {
    const el = document.createElement('div');
    el.className = 'notice notice-' + options.tone;
    el.innerHTML =
      '<span class="notice-icon" aria-hidden="true">' + esc(options.icon) + '</span>' +
      '<div class="notice-text"><strong>' + esc(options.title) + '</strong> ' + options.html + '</div>';

    if (options.dismissible) {
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'notice-close';
      close.setAttribute('aria-label', '关闭提示');
      close.textContent = '×';
      close.addEventListener('click', () => el.remove());
      el.appendChild(close);
    }

    return el;
  }

  function renderNotices() {
    noticesEl.innerHTML = '';

    const backend = getBackend();

    if (backend.type === 'demo') {
      const setupHint = getSupabaseSetupHint();

      if (setupHint) {
        noticesEl.appendChild(
          makeNotice({
            tone: 'warn',
            icon: '!',
            title: setupHint.title,
            html: setupHint.html,
            dismissible: false
          })
        );
        submitNoteEl.textContent = '数据库配置未完成，提交只会保存在本机。';
      } else {
        noticesEl.appendChild(
          makeNotice({
            tone: 'warn',
            icon: '※',
            title: '演示模式',
            html:
              '尚未连接数据库，提交只会保存在当前浏览器。正式收集前，请在 ' +
              '<code>assets/config.js</code> 中填入 Supabase 或 Webhook 配置。',
            dismissible: false
          })
        );
        submitNoteEl.textContent = '演示模式：提交只保存在本机，不会写入数据库。';
      }
    } else if (backend.type === 'invalid') {
      noticesEl.appendChild(
        makeNotice({
          tone: 'warn',
          icon: '!',
          title: '后端配置不完整',
          html:
            '当前指定使用 ' + (backend.reason === 'supabase' ? 'Supabase' : 'Webhook') +
            '，但 ' + '<code>assets/config.js</code> 中缺少必要地址或密钥，暂时无法提交。',
          dismissible: false
        })
      );
      submitNoteEl.textContent = '后端配置不完整，请先检查 assets/config.js。';
    } else {
      submitNoteEl.textContent = '提交成功后页面会刷新并清空作答。';
    }

    const receipt = storage.get(STORAGE_RECEIPT, null);
    if (receipt && receipt.ts && Date.now() - receipt.ts < 24 * 60 * 60 * 1000) {
      const modeNote = receipt.mode === 'demo' ? '（演示模式，未写入数据库）' : '';
      noticesEl.appendChild(
        makeNotice({
          tone: 'info',
          icon: '✓',
          title: '本机已提交过',
          html:
            '上次提交：' + esc(formatDateTime(receipt.ts)) + modeNote +
            (receipt.id ? '，编号 <code>' + esc(shortId(receipt.id)) + '</code>' : '') +
            '。同一份问卷请勿重复提交；如需为他人代填，可直接继续。',
          dismissible: true
        })
      );
    }
  }

  /* ---------- 渲染问卷 ---------- */

  function renderBaseGroups() {
    baseGroupsEl.innerHTML = BASE_GROUPS.map((group) => {
      const options = group.options
        .map((option) => {
          return (
            '<label class="choice" data-option="' + esc(option.key) + '">' +
              '<input type="radio" name="base-' + esc(group.key) + '" value="' + esc(option.key) +
                '" data-group="' + esc(group.key) + '" autocomplete="off">' +
              '<span class="choice-body">' +
                '<span class="choice-top">' +
                  '<span class="choice-name">' + esc(option.name) + '</span>' +
                  costChip(option.cost) +
                '</span>' +
                '<span class="choice-desc">' + esc(option.desc) + '</span>' +
              '</span>' +
            '</label>'
          );
        })
        .join('');

      return (
        '<article class="group" id="group-' + esc(group.key) + '" data-group="' + esc(group.key) + '">' +
          '<header class="group-head">' +
            '<span class="group-index">' + esc(group.index) + '</span>' +
            '<h3 id="group-title-' + esc(group.key) + '">' + esc(group.label) + '</h3>' +
            '<span class="group-tagline">' + esc(group.tagline || '') + '</span>' +
            '<span class="group-state" data-state>必选 · 未选</span>' +
          '</header>' +
          '<div class="choices" role="radiogroup" aria-labelledby="group-title-' + esc(group.key) + '">' +
            options +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function renderTraits() {
    traitGridEl.innerHTML = TRAITS.map((trait) => {
      const image = trait.image || ('assets/images/trait-' + encodeURIComponent(trait.key) + '.svg');

      return (
        '<label class="trait" data-trait="' + esc(trait.key) + '">' +
          '<input type="checkbox" value="' + esc(trait.key) + '" autocomplete="off">' +
          '<span class="trait-media" aria-hidden="true">' +
            '<img src="' + esc(image) + '" alt="" width="192" height="256" loading="lazy" decoding="async">' +
          '</span>' +
          '<span class="trait-body">' +
            '<span class="trait-top">' +
              '<span class="trait-name-wrap">' +
                '<span class="trait-dot" aria-hidden="true"></span>' +
                '<span class="trait-name">' + esc(trait.name) + '</span>' +
              '</span>' +
              costChip(trait.cost) +
            '</span>' +
            '<span class="trait-desc">' + esc(trait.desc) + '</span>' +
            (trait.note ? '<span class="trait-note">※ ' + esc(trait.note) + '</span>' : '') +
          '</span>' +
        '</label>'
      );
    }).join('');

    traitGridEl.querySelectorAll('.trait-media img').forEach((img) => {
      img.addEventListener('error', () => {
        const media = img.closest('.trait-media');
        if (media) media.hidden = true;
      }, { once: true });
    });
  }

  /* ---------- 计分 ---------- */

  function getChosenBase(groupKey) {
    const optionKey = state.base[groupKey];
    if (!optionKey) return null;
    const group = BASE_GROUP_BY_KEY.get(groupKey);
    if (!group) return null;
    return group.options.find((option) => option.key === optionKey) || null;
  }

  function computeTotals() {
    let gained = 0;
    let spent = 0;

    const addCost = (cost) => {
      if (cost > 0) {
        gained += cost;
      } else {
        spent += -cost;
      }
    };

    BASE_GROUPS.forEach((group) => {
      const chosen = getChosenBase(group.key);
      if (chosen) addCost(chosen.cost);
    });

    TRAITS.forEach((trait) => {
      if (state.traits.has(trait.key)) addCost(trait.cost);
    });

    const capacity = BUDGET + gained;
    const remaining = capacity - spent;

    return {
      gained,
      spent,
      capacity,
      remaining,
      over: remaining < 0
    };
  }

  function getMissingBaseGroups() {
    return BASE_GROUPS.filter((group) => !getChosenBase(group.key));
  }

  /* ---------- 界面同步 ---------- */

  function syncUI() {
    let baseCount = 0;

    BASE_GROUPS.forEach((group) => {
      const chosen = getChosenBase(group.key);
      if (chosen) baseCount += 1;

      const groupEl = document.getElementById('group-' + group.key);
      if (!groupEl) return;

      groupEl.classList.toggle('is-complete', Boolean(chosen));

      const stateEl = groupEl.querySelector('[data-state]');
      if (stateEl) {
        stateEl.textContent = chosen ? '已选 · ' + chosen.name : '必选 · 未选';
      }

      groupEl.querySelectorAll('.choice').forEach((choice) => {
        const input = choice.querySelector('input');
        choice.classList.toggle('is-selected', Boolean(input && input.checked));
      });
    });

    TRAITS.forEach((trait) => {
      const traitEl = traitGridEl.querySelector('[data-trait="' + trait.key + '"]');
      if (traitEl) {
        traitEl.classList.toggle('is-selected', state.traits.has(trait.key));
      }
    });

    const baseProgressText = '<b>' + baseCount + '</b> / ' + BASE_GROUPS.length + ' 已选';
    if (baseProgressEl.innerHTML !== baseProgressText) {
      baseProgressEl.innerHTML = baseProgressText;
    }
    baseProgressEl.classList.toggle('is-complete', baseCount === BASE_GROUPS.length);

    const traitProgressText = '<b>' + state.traits.size + '</b> 项已选';
    if (traitProgressEl.innerHTML !== traitProgressText) {
      traitProgressEl.innerHTML = traitProgressText;
    }
    traitProgressEl.classList.toggle('is-complete', state.traits.size > 0);

    const totals = computeTotals();

    remainingEl.textContent = String(totals.remaining);
    mobileRemainingEl.textContent = String(totals.remaining);
    mobileRemainingEl.classList.toggle('is-negative', totals.over);
    spentEl.textContent = String(totals.spent);
    capacityEl.textContent = String(totals.capacity);
    gainedEl.textContent = '+' + totals.gained;
    consumedEl.textContent = '−' + totals.spent;

    budgetNumberEl.classList.toggle('is-negative', totals.over);

    if (totals.remaining !== state.lastRemaining) {
      state.lastRemaining = totals.remaining;
      budgetNumberEl.classList.remove('pulse');
      void budgetNumberEl.offsetWidth;
      budgetNumberEl.classList.add('pulse');
    }

    const percent = totals.capacity > 0
      ? clamp(Math.round((totals.spent / totals.capacity) * 100), 0, 100)
      : 100;

    meterFillEl.style.width = percent + '%';
    meterFillEl.classList.toggle('is-over', totals.over);
    meterEl.setAttribute('aria-valuenow', String(percent));
    meterEl.setAttribute('aria-valuetext', '已用 ' + totals.spent + ' / ' + totals.capacity + ' 点');

    budgetStateEl.classList.remove('is-over', 'is-exact');
    if (totals.over) {
      budgetStateEl.textContent = '超支 ' + Math.abs(totals.remaining) + ' 点';
      budgetStateEl.classList.add('is-over');
    } else if (totals.remaining === 0) {
      budgetStateEl.textContent = '刚好用完';
      budgetStateEl.classList.add('is-exact');
    } else {
      budgetStateEl.textContent = '还可再用 ' + totals.remaining + ' 点';
    }

    renderPicks();
  }

  function renderPicks() {
    const items = [];

    BASE_GROUPS.forEach((group) => {
      const chosen = getChosenBase(group.key);
      if (!chosen) return;
      items.push({
        kind: 'base',
        key: group.key,
        group: group.label,
        name: chosen.name,
        cost: chosen.cost
      });
    });

    TRAITS.forEach((trait) => {
      if (!state.traits.has(trait.key)) return;
      items.push({
        kind: 'trait',
        key: trait.key,
        group: '特性',
        name: trait.name,
        cost: trait.cost
      });
    });

    pickedListEl.innerHTML = items
      .map((item) => {
        return (
          '<li class="picked-chip">' +
            '<span class="picked-chip-name">' + esc(item.name) + '</span>' +
            '<span class="picked-chip-type">' + esc(item.group) + '</span>' +
            '<button type="button" class="remove remove-chip" data-remove-kind="' + esc(item.kind) +
              '" data-remove-key="' + esc(item.key) + '" aria-label="移除 ' + esc(item.name) + '">×</button>' +
          '</li>'
        );
      })
      .join('');

    pickedCountEl.textContent = items.length + ' 项';
    mobilePickedEl.textContent = '已选 ' + items.length + ' 项';
    pickedEmptyEl.hidden = items.length > 0;
  }

  /* ---------- 选择操作 ---------- */

  function clearBase(groupKey) {
    delete state.base[groupKey];
    const input = baseGroupsEl.querySelector('input[name="base-' + groupKey + '"]:checked');
    if (input) input.checked = false;
    syncUI();
  }

  function clearTrait(traitKey) {
    state.traits.delete(traitKey);
    const input = traitGridEl.querySelector('input[value="' + traitKey + '"]');
    if (input) input.checked = false;
    syncUI();
  }

  function closePanel() {
    panelEl.classList.remove('is-open');
    panelToggleEl.setAttribute('aria-expanded', 'false');
  }

  function scrollToGroup(groupKey) {
    const groupEl = document.getElementById('group-' + groupKey);
    if (!groupEl) return;

    closePanel();

    window.setTimeout(() => {
      groupEl.scrollIntoView({
        behavior: REDUCED_MOTION ? 'auto' : 'smooth',
        block: 'center'
      });
      groupEl.classList.remove('attention');
      void groupEl.offsetWidth;
      groupEl.classList.add('attention');
      window.setTimeout(() => groupEl.classList.remove('attention'), 2200);
    }, 60);
  }

  /* ---------- 弹窗 ---------- */

  function openModal(options) {
    modalMarkEl.textContent = options.mark || '!';
    modalMarkEl.className = 'modal-mark' + (options.tone ? ' ' + options.tone : '');
    modalTitleEl.textContent = options.title || '';
    modalBodyEl.innerHTML = options.html || '';
    modalActionsEl.innerHTML = '';

    (options.actions || []).forEach((action) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn ' + (action.variant === 'primary' ? 'btn-primary' : 'btn-ghost');
      button.textContent = action.label;

      if (action.disabled) button.disabled = true;

      button.addEventListener('click', () => {
        if (action.close !== false) closeModal();
        if (typeof action.onClick === 'function') action.onClick();
      });

      modalActionsEl.appendChild(button);
    });

    modalState = {
      dismissible: options.dismissible !== false,
      lastFocused: document.activeElement
    };

    modalLayerEl.hidden = false;
    document.body.classList.add('modal-open');
    modalBoxEl.scrollTop = 0;

    window.requestAnimationFrame(() => {
      modalBoxEl.focus();
    });
  }

  function closeModal() {
    if (modalLayerEl.hidden) return;

    modalLayerEl.hidden = true;
    document.body.classList.remove('modal-open');

    const last = modalState.lastFocused;
    if (last && document.contains(last) && typeof last.focus === 'function') {
      last.focus();
    }
  }

  /* ---------- 校验与提交 ---------- */

  class SubmitError extends Error {
    constructor(message, detail) {
      super(message);
      this.name = 'SubmitError';
      this.detail = detail || '';
    }
  }

  function setSubmitting(loading) {
    state.submitting = loading;
    submitBtn.disabled = loading;
    submitBtn.classList.toggle('is-loading', loading);
    submitLabelEl.textContent = loading ? '正在提交' : '提交问卷';

    document
      .querySelectorAll('#baseGroups input, #traitGrid input')
      .forEach((input) => {
        input.disabled = loading;
      });
  }

  async function attemptSubmit() {
    if (state.submitting) return;

    const totals = computeTotals();

    /* 规则一：点数超支时，只弹提示，不进入提交流程 */
    if (totals.over) {
      openModal({
        tone: 'danger',
        mark: '!',
        title: '点数超支，无法提交',
        html:
          '<p>当前预算 <b>' + BUDGET + '</b> 点，返还 <b>+' + totals.gained + '</b> 点，消耗 <b>−' +
          totals.spent + '</b> 点，余额为 <b class="danger-text">' + totals.remaining + '</b> 点。</p>' +
          '<p>请先更换或移除部分词条，把可用点数补回 0 或以上，再提交问卷。</p>' +
          '<div class="modal-ledger">预算 ' + BUDGET + ' + 返还 ' + totals.gained +
          ' − 消耗 ' + totals.spent + ' = 剩余 ' + totals.remaining + '</div>',
        actions: [{ label: '返回调整', variant: 'primary' }]
      });
      return;
    }

    /* 规则二：五类基础项必须各选一个 */
    const missing = getMissingBaseGroups();
    if (missing.length) {
      openModal({
        tone: 'danger',
        mark: '!',
        title: '还有基础项没选',
        html:
          '<p>基础板块的每一类必须且只能选择一项。目前还差：</p>' +
          '<ul>' + missing.map((group) => '<li><b>' + esc(group.label) + '</b></li>').join('') + '</ul>',
        actions: [
          {
            label: '去选择',
            variant: 'primary',
            onClick: () => scrollToGroup(missing[0].key)
          }
        ]
      });
      return;
    }

    await submitResponse(totals);
  }

  function buildPayload(totals) {
    const baseAnswers = {};

    BASE_GROUPS.forEach((group) => {
      const chosen = getChosenBase(group.key);
      baseAnswers[group.key] = {
        group: group.label,
        key: chosen.key,
        label: chosen.name,
        cost: chosen.cost
      };
    });

    const traitAnswers = TRAITS.filter((trait) => state.traits.has(trait.key)).map((trait) => ({
      key: trait.key,
      label: trait.name,
      cost: trait.cost
    }));

    return {
      id: uuid(),
      client_created_at: new Date().toISOString(),
      form_version: String(CONFIG.version || '1.0.0'),
      points_budget: BUDGET,
      points_remaining: totals.remaining,
      points_spent: totals.spent,
      points_gained: totals.gained,
      base_answers: baseAnswers,
      trait_answers: traitAnswers,
      trait_names: traitAnswers.map((trait) => trait.label).join('、'),
      summary: buildSummary(baseAnswers, traitAnswers, totals),
      user_agent: String(navigator.userAgent || '').slice(0, 500),
      referrer: String(document.referrer || '').slice(0, 500)
    };
  }

  function buildSummary(baseAnswers, traitAnswers, totals) {
    const base = BASE_GROUPS.map((group) => {
      const answer = baseAnswers[group.key];
      return group.label + '：' + answer.label + '（' + dataCost(answer.cost) + '）';
    }).join(' / ');

    const traits = traitAnswers.length
      ? traitAnswers.map((trait) => trait.label + '（' + dataCost(trait.cost) + '）').join('、')
      : '无';

    return (
      '【基础】' + base + '\n' +
      '【特性】' + traits + '\n' +
      '【点数】预算 ' + BUDGET + ' + 返还 ' + totals.gained +
      ' − 消耗 ' + totals.spent + ' = 剩余 ' + totals.remaining
    );
  }

  async function submitResponse(totals) {
    setSubmitting(true);

    const payload = buildPayload(totals);
    const backend = getBackend();

    try {
      if (backend.type === 'demo') {
        await new Promise((resolve) => {
          window.setTimeout(resolve, Math.max(0, Number(CONFIG.demoDelayMs) || 0));
        });
        saveDemoPayload(payload);
      } else if (backend.type === 'supabase') {
        await postToSupabase(backend, payload);
      } else if (backend.type === 'webhook') {
        await postToWebhook(backend, payload);
      } else {
        throw new SubmitError(
          '数据库还没有配置',
          '请打开 assets/config.js，填入 Supabase 的 Project URL 与 anon public key，或填写 Webhook 地址。'
        );
      }

      storage.set(STORAGE_RECEIPT, {
        id: payload.id,
        ts: Date.now(),
        remaining: payload.points_remaining,
        mode: backend.type
      });

      showSuccess(payload, backend);
    } catch (error) {
      setSubmitting(false);
      showSubmitError(error);
    }
  }

  async function postToSupabase(backend, payload) {
    const base = normalizeSupabaseUrl(backend.url);
    const table = encodeURIComponent(backend.table || 'survey_responses');
    const endpoint = base + '/rest/v1/' + table;

    const headers = {
      apikey: backend.anonKey,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    };

    // 旧版 anon key 是 JWT；新版 publishable key 只需要 apikey 头。
    if (/^eyJ/.test(String(backend.anonKey))) {
      headers.Authorization = 'Bearer ' + backend.anonKey;
    }

    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        mode: 'cors',
        cache: 'no-store',
        headers,
        body: JSON.stringify(payload)
      });
    } catch (error) {
      throw new SubmitError(
        '无法连接到数据库',
        '网络请求失败。请检查 Supabase Project URL 是否正确、项目是否已暂停，或稍后再试。\n' + error.message
      );
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const detailText = limitText(detail, 500);
      let hint = '请检查表名、publishable key 以及 RLS 的 insert 策略。';

      if (response.status === 404) {
        hint =
          'Supabase 找不到这张表。请到 Supabase 的 SQL Editor，运行项目里的 ' +
          'supabase/schema.sql，并确认表名是 survey_responses。';
      } else if (response.status === 401 || response.status === 403) {
        hint =
          '密钥或权限不对。请确认填的是 publishable（或旧版 anon public）key，' +
          '并且已经完整运行 supabase/schema.sql 里的 RLS 和 grant 部分。';
      } else if (response.status === 400) {
        hint =
          '请求被数据库拒绝。请确认表结构和 supabase/schema.sql 一致；' +
          '如果错误里提到 points_remaining，则是点数校验没有通过。';
      } else if (response.status === 409) {
        hint = '这条提交的编号已经存在，可能是重复提交。刷新页面后再试。';
      }

      throw new SubmitError(
        '数据库写入失败（HTTP ' + response.status + '）',
        (detailText ? detailText + '\n\n' : '') + hint
      );
    }
  }

  async function postToWebhook(backend, payload) {
    let response;
    try {
      response = await fetch(backend.url, {
        method: 'POST',
        mode: 'cors',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (error) {
      throw new SubmitError(
        '无法连接到 Webhook',
        '网络请求失败。请检查地址是否允许跨域（CORS），或稍后再试。\n' + error.message
      );
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new SubmitError(
        'Webhook 写入失败（HTTP ' + response.status + '）',
        limitText(detail, 500) || '请检查接收端是否返回 2xx。'
      );
    }
  }

  function saveDemoPayload(payload) {
    let list = [];
    try {
      const raw = window.localStorage.getItem(STORAGE_DEMO);
      list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) list = [];
    } catch (error) {
      list = [];
    }

    list.push(payload);

    try {
      window.localStorage.setItem(STORAGE_DEMO, JSON.stringify(list.slice(-50)));
    } catch (error) {
      /* 配额满时忽略 */
    }
  }

  function showSuccess(payload, backend) {
    const isDemo = backend.type === 'demo';

    openModal({
      tone: 'success',
      mark: '✓',
      title: isDemo ? '演示提交成功' : '问卷已提交',
      dismissible: false,
      html:
        '<p>' + (isDemo
          ? '演示模式：这份作答只保存在当前浏览器，没有写入数据库。'
          : '数据已写入问卷数据库。') + '</p>' +
        '<p>提交编号 <span class="receipt-id">' + esc(shortId(payload.id)) + '</span>' +
        ' · 剩余点数 <b>' + payload.points_remaining + '</b>。</p>' +
        '<p>页面将在两秒后自动刷新并清空作答，防止重复提交。</p>',
      actions: [
        {
          label: '立即刷新',
          variant: 'primary',
          onClick: () => window.location.reload()
        }
      ]
    });

    window.setTimeout(() => window.location.reload(), 1900);
  }

  function showSubmitError(error) {
    const title = error && error.message ? error.message : '提交没有成功';
    const detail = error && error.detail ? error.detail : '';

    openModal({
      tone: 'danger',
      mark: '!',
      title,
      html:
        '<p>你的选择还保留在当前页面，可以检查网络或配置后重试。</p>' +
        (detail ? '<pre class="error-detail">' + esc(detail) + '</pre>' : ''),
      actions: [
        { label: '关闭', variant: 'ghost' },
        {
          label: '重试',
          variant: 'primary',
          onClick: () => {
            window.setTimeout(() => {
              void attemptSubmit();
            }, 30);
          }
        }
      ]
    });
  }

  /* ---------- 事件 ---------- */

  baseGroupsEl.addEventListener('change', (event) => {
    const input = event.target.closest('input[type="radio"][data-group]');
    if (!input) return;
    state.base[input.dataset.group] = input.value;
    syncUI();
  });

  traitGridEl.addEventListener('change', (event) => {
    const input = event.target.closest('input[type="checkbox"]');
    if (!input) return;
    if (input.checked) {
      state.traits.add(input.value);
    } else {
      state.traits.delete(input.value);
    }
    syncUI();
  });

  pickedListEl.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-remove-kind]');
    if (!button) return;

    if (button.dataset.removeKind === 'base') {
      clearBase(button.dataset.removeKey);
    } else {
      clearTrait(button.dataset.removeKey);
    }
  });

  submitBtn.addEventListener('click', () => {
    void attemptSubmit();
  });

  panelToggleEl.addEventListener('click', () => {
    const isOpen = panelEl.classList.toggle('is-open');
    panelToggleEl.setAttribute('aria-expanded', String(isOpen));
  });

  document.addEventListener('click', (event) => {
    if (!panelEl.classList.contains('is-open')) return;
    if (panelEl.contains(event.target)) return;
    closePanel();
  });

  document.addEventListener('keydown', (event) => {
    if (!modalLayerEl.hidden) {
      if (event.key === 'Escape') {
        if (modalState.dismissible) {
          event.preventDefault();
          closeModal();
        }
        return;
      }

      if (event.key !== 'Tab') return;

      const focusables = Array.from(
        modalBoxEl.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);

      if (!focusables.length) {
        event.preventDefault();
        modalBoxEl.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && (document.activeElement === first || document.activeElement === modalBoxEl)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!modalBoxEl.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
      return;
    }

    if (event.key === 'Escape' && panelEl.classList.contains('is-open')) {
      closePanel();
    }
  });

  modalLayerEl.addEventListener('click', (event) => {
    if (event.target === modalLayerEl && modalState.dismissible) {
      closeModal();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1160) closePanel();
  });

  /* ---------- 启动 ---------- */

  function init() {
    titleBudgetEl.textContent = String(BUDGET);
    budgetBadgeEl.textContent = 'BASE ' + BUDGET + ' PT';
    ledgerBudgetEl.textContent = String(BUDGET);
    watermarkBudgetEl.textContent = String(BUDGET);
    renderBaseGroups();
    renderTraits();
    renderNotices();
    syncUI();
  }

  init();
})();
