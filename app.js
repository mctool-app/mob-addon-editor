/* Minecraft Add-on Editor (VSCode Dark+ 風ワークショップ用ツール) */
(function () {
  'use strict';

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const DEFAULT_PICKUP = {
    priority: 5,
    max_dist: 3,
    goal_radius: 2,
    speed_multiplier: 1,
    pickup_based_on_chance: true,
    can_pickup_any_item: true
  };

  const DEFAULT_FLEE_SUN = {
    priority: 2,
    speed_multiplier: 1
  };

  const DEFAULT_DROWNED_COMPONENT_SENSOR = {
    triggers: {
      filters: { test: 'is_underwater', operator: '==', value: true },
      event: 'minecraft:start_transforming'
    }
  };

  const DEFAULT_DROWNED_GROUP_SENSOR = {
    triggers: {
      filters: { test: 'is_underwater', subject: 'self', operator: '==', value: true },
      event: 'minecraft:start_transforming'
    }
  };

  const MIN_SCRIPT_ENGINE_VERSION = [1, 21, 40];
  const DEFAULT_SERVER_DEP_VERSION = '1.15.0';
  const SCRIPT_CONFIG_START = '// @mc-addon-editor:config-start';
  const SCRIPT_CONFIG_END = '// @mc-addon-editor:config-end';

  const DEFAULT_LEAP_ZOMBIE = { priority: 2, yd: 0.4, must_be_on_ground: true };
  const DEFAULT_LEAP_SKELETON = { priority: 0, yd: 0.4, must_be_on_ground: true };

  const PARTICLE_PRESETS = [
    { id: 'minecraft:basic_flame_particle', label: '炎' },
    { id: 'minecraft:blue_flame_particle', label: '青い炎（ソウル）' },
    { id: 'minecraft:soul_particle', label: 'ソウル' },
    { id: 'minecraft:basic_smoke_particle', label: '煙' },
    { id: 'minecraft:lava_particle', label: '溶岩の火花' },
    { id: 'minecraft:totem_particle', label: 'トーテムの光' },
    { id: 'minecraft:endrod', label: 'エンドロッドの光' },
    { id: 'minecraft:heart_particle', label: 'ハート' },
    { id: 'minecraft:villager_angry', label: '怒りマーク' },
    { id: 'minecraft:villager_happy', label: 'キラキラ（緑）' },
    { id: 'minecraft:obsidian_glow_dust_particle', label: '紫のしずく' },
    { id: 'minecraft:enchanting_table_particle', label: 'エンチャント文字' },
    { id: 'minecraft:dragon_breath_trail', label: 'ドラゴンの息' }
  ];

  function getMinionPresets(mobType, entityId) {
    const base = mobType === 'skeleton'
      ? [
          { id: 'minecraft:skeleton', label: 'スケルトン（標準）' },
          { id: 'minecraft:stray', label: 'ストレイ' },
          { id: 'minecraft:bogged', label: 'ボグド' },
          { id: 'minecraft:wither_skeleton', label: 'ウィザースケルトン' },
          { id: 'minecraft:zombie', label: 'ゾンビ' }
        ]
      : [
          { id: 'minecraft:zombie', label: 'ゾンビ（標準）' },
          { id: 'minecraft:husk', label: 'ハスク' },
          { id: 'minecraft:drowned', label: 'ドラウンド' },
          { id: 'minecraft:zombie_villager', label: '村人ゾンビ' },
          { id: 'minecraft:skeleton', label: 'スケルトン' }
        ];
    if (entityId) {
      base.splice(1, 0, { id: entityId, label: `このカスタムモブ自身 (${entityId})` });
    }
    return base;
  }

  function defaultScriptConfig(mobType, entityId) {
    return {
      entityId: entityId || '',
      aura: {
        enabled: false,
        particleId: 'minecraft:basic_flame_particle',
        intervalTicks: 5,
        count: 3,
        radius: 0.8
      },
      minions: {
        enabled: false,
        thresholdPercent: 20,
        spawnCount: 3,
        entityId: mobType === 'skeleton' ? 'minecraft:skeleton' : 'minecraft:zombie',
        killWithBoss: true
      }
    };
  }

  function compareVersion(a, b) {
    for (let i = 0; i < 3; i++) {
      const x = Number((a && a[i]) || 0);
      const y = Number((b && b[i]) || 0);
      if (x !== y) return x - y;
    }
    return 0;
  }

  function safeNum(val, fallback) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  const TARGET_PRESETS = [
    { id: 'player', label: 'プレイヤー' },
    { id: 'villager', label: '村人' },
    { id: 'wandering_trader', label: '行商人' },
    { id: 'irongolem', label: 'アイアンゴーレム' },
    { id: 'snowgolem', label: 'スノーゴーレム' },
    { id: 'baby_turtle', label: '子ガメ' },
    { id: 'pig', label: 'ブタ' },
    { id: 'cow', label: 'ウシ' },
    { id: 'sheep', label: 'ヒツジ' },
    { id: 'chicken', label: 'ニワトリ' },
    { id: 'wolf', label: 'オオカミ' },
    { id: 'cat', label: 'ネコ' },
    { id: 'horse', label: 'ウマ' },
    { id: 'rabbit', label: 'ウサギ' },
    { id: 'fox', label: 'キツネ' },
    { id: 'bee', label: 'ハチ' },
    { id: 'zombie', label: 'ゾンビ' },
    { id: 'skeleton', label: 'スケルトン' },
    { id: 'creeper', label: 'クリーパー' },
    { id: 'spider', label: 'クモ' },
    { id: 'enderman', label: 'エンダーマン' },
    { id: 'witch', label: 'ウィッチ' },
    { id: 'pillager', label: 'ピリジャー' },
    { id: 'monster', label: 'モンスター全般' },
    { id: 'animal', label: '動物全般' }
  ];

  const PROJECTILE_PRESETS = [
    { id: 'minecraft:arrow', label: '矢 (arrow)' },
    { id: 'minecraft:snowball', label: '雪玉 (snowball)' },
    { id: 'minecraft:egg', label: '卵 (egg)' },
    { id: 'minecraft:ender_pearl', label: 'エンダーパール' },
    { id: 'minecraft:small_fireball', label: '小さな火の玉' },
    { id: 'minecraft:fireball', label: '火の玉 (ガスト)' },
    { id: 'minecraft:wither_skull', label: 'ウィザーの頭' },
    { id: 'minecraft:wither_skull_dangerous', label: '青いウィザーの頭' },
    { id: 'minecraft:llama_spit', label: 'ラマのツバ' },
    { id: 'minecraft:shulker_bullet', label: 'シュルカーの弾' },
    { id: 'minecraft:splash_potion', label: 'スプラッシュポーション' },
    { id: 'minecraft:xp_bottle', label: 'エンチャントの瓶' }
  ];

  const LOOT_ITEM_PRESETS = [
    { id: 'minecraft:rotten_flesh', label: '腐った肉' },
    { id: 'minecraft:bone', label: '骨' },
    { id: 'minecraft:arrow', label: '矢' },
    { id: 'minecraft:iron_ingot', label: '鉄インゴット' },
    { id: 'minecraft:gold_ingot', label: '金インゴット' },
    { id: 'minecraft:diamond', label: 'ダイヤモンド' },
    { id: 'minecraft:emerald', label: 'エメラルド' },
    { id: 'minecraft:netherite_ingot', label: 'ネザライトインゴット' },
    { id: 'minecraft:carrot', label: 'ニンジン' },
    { id: 'minecraft:potato', label: 'ジャガイモ' },
    { id: 'minecraft:apple', label: 'リンゴ' },
    { id: 'minecraft:golden_apple', label: '金のリンゴ' },
    { id: 'minecraft:bread', label: 'パン' },
    { id: 'minecraft:cooked_beef', label: 'ステーキ' },
    { id: 'minecraft:gunpowder', label: '火薬' },
    { id: 'minecraft:string', label: '糸' },
    { id: 'minecraft:spider_eye', label: 'クモの目' },
    { id: 'minecraft:ender_pearl', label: 'エンダーパール' },
    { id: 'minecraft:blaze_rod', label: 'ブレイズロッド' },
    { id: 'minecraft:slime_ball', label: 'スライムボール' },
    { id: 'minecraft:feather', label: '羽根' },
    { id: 'minecraft:leather', label: '革' },
    { id: 'minecraft:coal', label: '石炭' },
    { id: 'minecraft:redstone', label: 'レッドストーン' },
    { id: 'minecraft:experience_bottle', label: 'エンチャントの瓶' },
    { id: 'minecraft:totem_of_undying', label: '不死のトーテム' }
  ];

  const VANILLA_LOOT_DEFAULTS = {
    zombie: [
      { id: 'minecraft:rotten_flesh', min: 0, max: 2, chance: 100, killedByPlayer: false },
      { id: 'minecraft:iron_ingot', min: 1, max: 1, chance: 0.8, killedByPlayer: true },
      { id: 'minecraft:carrot', min: 1, max: 1, chance: 0.8, killedByPlayer: true },
      { id: 'minecraft:potato', min: 1, max: 1, chance: 0.8, killedByPlayer: true }
    ],
    skeleton: [
      { id: 'minecraft:bone', min: 0, max: 2, chance: 100, killedByPlayer: false },
      { id: 'minecraft:arrow', min: 0, max: 2, chance: 100, killedByPlayer: false }
    ]
  };

  const state = {
    loaded: false,
    sourceLabel: '',
    pendingEntries: null,
    pendingMeta: null,
    mobType: null,
    detectedMobType: null,
    vfs: new Map(),
    openTabs: [],
    activePath: null,
    editMode: false,
    jsonErrors: new Map(),
    glowLines: new Map(),
    glowTreeTimers: new Map(),
    imgZoom: 4,
    bpRoot: '',
    rpRoot: '',
    bpManifestPath: '',
    rpManifestPath: '',
    behaviorPath: '',
    clientEntityPath: '',
    geoPath: '',
    texturePath: '',
    enLangPath: '',
    jaLangPath: '',
    languagesJsonPath: '',
    lootRelPath: '',
    lootFullPath: '',
    lootCustomized: false,
    entityId: '',
    entityShortName: '',
    backupPickup: null,
    backupFleeSun: null,
    backupDrownedCompSensor: null,
    backupDrownedGroupSensor: null,
    backupBoss: null,
    backupLeap: null,
    scriptPath: '',
    scriptManaged: false,
    scriptModUuid: '',
    scriptServerDepVer: DEFAULT_SERVER_DEP_VERSION,
    scriptManifestAdded: false,
    origMinEngineVersion: null,
    scriptConfig: null,
    lootRows: []
  };

  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8');
  let viewer = null;

  const $ = (id) => document.getElementById(id);

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function formatJson(obj) {
    return JSON.stringify(obj, null, 2) + '\n';
  }

  function isTextPath(path) {
    return /\.(json|lang|txt|mcfunction|js|md)$/i.test(path);
  }

  function isPngPath(path) {
    return /\.png$/i.test(path);
  }

  function baseName(path) {
    const idx = path.lastIndexOf('/');
    return idx >= 0 ? path.slice(idx + 1) : path;
  }

  function dirName(path) {
    const idx = path.lastIndexOf('/');
    return idx >= 0 ? path.slice(0, idx) : '';
  }

  function bytesToDataUrl(bytes, mime) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return `data:${mime};base64,${btoa(bin)}`;
  }

  function computeChangedLines(oldText, newText) {
    const a = String(oldText || '').split('\n');
    const b = String(newText || '').split('\n');
    const changed = new Set();

    let start = 0;
    while (start < a.length && start < b.length && a[start] === b[start]) start++;

    let endA = a.length - 1;
    let endB = b.length - 1;
    while (endA >= start && endB >= start && a[endA] === b[endB]) {
      endA--;
      endB--;
    }

    const midA = a.slice(start, endA + 1);
    const midB = b.slice(start, endB + 1);

    if (midB.length === 0) {
      if (b.length > 0) changed.add(Math.min(start + 1, b.length));
      return changed;
    }

    if (midA.length * midB.length <= 160000 && midA.length <= 450 && midB.length <= 450) {
      const m = midA.length, n = midB.length;
      const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
      for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
          if (midA[i] === midB[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
          else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
      let i = 0, j = 0;
      while (i < m && j < n) {
        if (midA[i] === midB[j]) {
          i++; j++;
        } else if (dp[i + 1][j] >= dp[i][j + 1]) {
          i++;
        } else {
          changed.add(start + j + 1);
          j++;
        }
      }
      while (j < n) {
        changed.add(start + j + 1);
        j++;
      }
    } else {
      for (let j = start; j <= endB; j++) changed.add(j + 1);
    }
    return changed;
  }

  function highlightJson(text) {
    const re = /"(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b|[{}[\],:]/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      out += escapeHtml(text.slice(last, m.index));
      const tok = m[0];
      if (tok[0] === '"') {
        const cls = /"\s*:/.test(text.slice(m.index + tok.length - 1, m.index + tok.length + 16)) && text.slice(m.index + tok.length).trimStart().startsWith(':')
          ? 'tok-key'
          : 'tok-str';
        out += `<span class="${cls}">${escapeHtml(tok)}</span>`;
      } else if (tok === 'true' || tok === 'false' || tok === 'null') {
        out += `<span class="tok-bool">${tok}</span>`;
      } else if (/^-?\d/.test(tok)) {
        out += `<span class="tok-num">${tok}</span>`;
      } else {
        out += `<span class="tok-punct">${escapeHtml(tok)}</span>`;
      }
      last = m.index + tok.length;
    }
    out += escapeHtml(text.slice(last));
    return out;
  }

  function highlightLangLine(line) {
    if (line.trimStart().startsWith('#')) {
      return `<span class="tok-comment">${escapeHtml(line)}</span>`;
    }
    const eq = line.indexOf('=');
    if (eq < 0) return escapeHtml(line);
    const k = line.slice(0, eq);
    const v = line.slice(eq + 1);
    return `<span class="tok-key">${escapeHtml(k)}</span><span class="tok-punct">=</span><span class="tok-str">${escapeHtml(v)}</span>`;
  }

  const JS_TOKEN_RE = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:import|from|export|const|let|var|function|return|if|else|for|of|in|try|catch|continue|break|new|typeof|true|false|null|undefined)\b|\b(?:Math|JSON|Boolean|Number|String|console)\b|-?\d+(?:\.\d+)?|[{}[\]().,:;+\-*/=<>!&|?]+)/g;

  function highlightJs(text) {
    let out = '';
    let last = 0;
    let m;
    JS_TOKEN_RE.lastIndex = 0;
    while ((m = JS_TOKEN_RE.exec(text)) !== null) {
      out += escapeHtml(text.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith('//')) {
        out += `<span class="tok-comment">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith('/*')) {
        out += tok.split('\n').map((l) => `<span class="tok-comment">${escapeHtml(l)}</span>`).join('\n');
      } else if (tok[0] === '"' || tok[0] === "'" || tok[0] === '`') {
        out += tok.split('\n').map((l) => `<span class="tok-str">${escapeHtml(l)}</span>`).join('\n');
      } else if (/^-?\d/.test(tok)) {
        out += `<span class="tok-num">${tok}</span>`;
      } else if (/^(?:true|false|null|undefined|Math|JSON|Boolean|Number|String|console)$/.test(tok)) {
        out += `<span class="tok-bool">${tok}</span>`;
      } else if (/^[A-Za-z]/.test(tok)) {
        out += `<span class="tok-kw">${tok}</span>`;
      } else {
        out += `<span class="tok-punct">${escapeHtml(tok)}</span>`;
      }
      last = m.index + tok.length;
    }
    out += escapeHtml(text.slice(last));
    return out;
  }

  function highlightLine(path, line) {
    if (/\.json$/i.test(path)) return highlightJson(line);
    if (/\.lang$/i.test(path)) return highlightLangLine(line);
    if (/\.js$/i.test(path)) return highlightJs(line);
    return escapeHtml(line);
  }

  function highlightWhole(path, text) {
    if (/\.json$/i.test(path)) return highlightJson(text);
    if (/\.lang$/i.test(path)) return text.split('\n').map(highlightLangLine).join('\n');
    if (/\.js$/i.test(path)) return highlightJs(text);
    return escapeHtml(text);
  }

  function getText(path) {
    const e = state.vfs.get(path);
    return e && e.type === 'text' ? e.text : '';
  }

  function getJson(path) {
    return JSON.parse(getText(path));
  }

  function setFileText(path, newText, opts = {}) {
    const { focusTab = true, markDirty = true, isNewIfMissing = true, fromManual = false } = opts;
    const existed = state.vfs.has(path);
    const oldText = existed ? getText(path) : '';

    if (existed && oldText === newText && !fromManual) {
      if (focusTab) openFile(path);
      return;
    }

    const changedLines = fromManual ? new Set() : computeChangedLines(oldText, newText);

    if (!existed) {
      if (!isNewIfMissing) return;
      state.vfs.set(path, { type: 'text', text: newText, bytes: null, dirty: false, isNew: markDirty });
    } else {
      const entry = state.vfs.get(path);
      entry.text = newText;
      if (markDirty && !entry.isNew) entry.dirty = true;
    }

    if (!fromManual && changedLines.size > 0) {
      state.glowLines.set(path, changedLines);
    }

    renderFileTree();
    if (!fromManual) triggerTreeGlow(path);
    updateStatusBar();

    if (focusTab) {
      openFile(path, { autoScroll: !fromManual && changedLines.size > 0 });
    } else if (state.activePath === path && !fromManual) {
      renderEditor({ autoScroll: changedLines.size > 0 });
    }
  }

  function triggerTreeGlow(path) {
    const row = $('fileTree').querySelector(`.tree-row[data-path="${CSS.escape(path)}"]`);
    if (!row) return;
    row.classList.remove('tree-glow');
    void row.offsetWidth;
    row.classList.add('tree-glow');
  }

  function detectMobType(behaviorObj) {
    const ent = behaviorObj && behaviorObj['minecraft:entity'];
    if (!ent) return null;
    const comps = ent.components || {};
    const groups = ent.component_groups || {};
    const fam = comps['minecraft:type_family'] && Array.isArray(comps['minecraft:type_family'].family)
      ? comps['minecraft:type_family'].family
      : [];

    if (fam.includes('zombie') || groups['minecraft:zombie_adult'] || groups['minecraft:start_drowned_transformation']) {
      return 'zombie';
    }
    if (fam.includes('skeleton') || (groups['minecraft:ranged_attack'] && comps['minecraft:shooter'])) {
      return 'skeleton';
    }
    return null;
  }

  function analyzePackEntries(entries) {
    const paths = Array.from(entries.keys()).sort();
    let bpManifestPath = '';
    let rpManifestPath = '';

    for (const p of paths) {
      if (!/(^|\/)manifest\.json$/i.test(p)) continue;
      try {
        const m = JSON.parse(decoder.decode(entries.get(p)));
        const types = (m.modules || []).map((x) => x.type);
        if (types.includes('data') && !bpManifestPath) bpManifestPath = p;
        else if (types.includes('resources') && !rpManifestPath) rpManifestPath = p;
      } catch (_) {}
    }

    if (!bpManifestPath) bpManifestPath = paths.find((p) => /behavior.*\/manifest\.json$/i.test(p)) || '';
    if (!rpManifestPath) rpManifestPath = paths.find((p) => /resource.*\/manifest\.json$/i.test(p)) || '';

    if (!bpManifestPath) {
      throw new Error('Behavior Pack の manifest.json が見つかりませんでした。');
    }
    if (!rpManifestPath) {
      throw new Error('Resource Pack の manifest.json が見つかりませんでした。');
    }

    const bpRoot = dirName(bpManifestPath);
    const rpRoot = dirName(rpManifestPath);
    const bpPrefix = bpRoot ? bpRoot + '/' : '';
    const rpPrefix = rpRoot ? rpRoot + '/' : '';

    const behaviorPath = paths.find((p) => p.startsWith(bpPrefix + 'entities/') && p.endsWith('.json')) || '';
    if (!behaviorPath) {
      throw new Error('Behavior Pack 内に entities/*.json が見つかりませんでした。');
    }

    const behaviorObj = JSON.parse(decoder.decode(entries.get(behaviorPath)));
    const entityId = (behaviorObj['minecraft:entity'] && behaviorObj['minecraft:entity'].description && behaviorObj['minecraft:entity'].description.identifier) || '';

    const clientEntityPath = paths.find((p) => p.startsWith(rpPrefix + 'entity/') && p.endsWith('.json')) || '';
    let geoPath = '';
    let texturePath = '';
    if (clientEntityPath) {
      try {
        const ce = JSON.parse(decoder.decode(entries.get(clientEntityPath)));
        const desc = ce['minecraft:client_entity'] && ce['minecraft:client_entity'].description;
        if (desc && desc.textures && desc.textures.default) {
          const texRel = desc.textures.default;
          texturePath = paths.find((p) => p.startsWith(rpPrefix + texRel) && p.endsWith('.png')) || '';
        }
        if (desc && desc.geometry && desc.geometry.default) {
          const geoId = desc.geometry.default;
          for (const gp of paths) {
            if (!gp.startsWith(rpPrefix + 'models/') || !gp.endsWith('.json')) continue;
            try {
              const gj = JSON.parse(decoder.decode(entries.get(gp)));
              if (gj['minecraft:geometry'] && gj['minecraft:geometry'][0] && gj['minecraft:geometry'][0].description && gj['minecraft:geometry'][0].description.identifier === geoId) {
                geoPath = gp;
                break;
              }
            } catch (_) {}
          }
        }
      } catch (_) {}
    }

    if (!geoPath) geoPath = paths.find((p) => p.startsWith(rpPrefix + 'models/') && p.endsWith('.json')) || '';
    if (!texturePath) texturePath = paths.find((p) => p.startsWith(rpPrefix + 'textures/entity/') && p.endsWith('.png')) || '';

    const shortFromFile = baseName(behaviorPath).replace(/\.behavior\.json$/i, '').replace(/\.json$/i, '');
    const shortFromId = entityId.includes(':') ? entityId.split(':')[1] : entityId;
    const safeName = (shortFromFile || shortFromId || 'custom_mob').replace(/[^a-zA-Z0-9_-]/g, '_');

    const enLangPath = rpPrefix + 'texts/en_US.lang';
    const jaLangPath = rpPrefix + 'texts/ja_JP.lang';
    const languagesJsonPath = rpPrefix + 'texts/languages.json';

    const lootTableComp = behaviorObj['minecraft:entity'] && behaviorObj['minecraft:entity'].components && behaviorObj['minecraft:entity'].components['minecraft:loot'];
    const existingTable = lootTableComp && lootTableComp.table ? lootTableComp.table : '';
    const existingLootFull = existingTable ? bpPrefix + existingTable : '';
    const lootCustomized = Boolean(existingLootFull && entries.has(existingLootFull));
    const lootRelPath = lootCustomized ? existingTable : `loot_tables/entities/${safeName}.json`;
    const lootFullPath = bpPrefix + lootRelPath;

    const scriptPath = bpPrefix + 'scripts/main.js';

    return {
      bpRoot, rpRoot, bpManifestPath, rpManifestPath,
      behaviorPath, clientEntityPath, geoPath, texturePath,
      enLangPath, jaLangPath, languagesJsonPath,
      lootRelPath, lootFullPath, lootCustomized,
      scriptPath,
      entityId, entityShortName: safeName,
      detectedMobType: detectMobType(behaviorObj)
    };
  }

  async function handleIncomingEntries(entries, label) {
    try {
      const meta = analyzePackEntries(entries);
      state.pendingEntries = entries;
      state.pendingMeta = meta;
      state.sourceLabel = label;
      $('mobPickerModal').classList.remove('hidden');
    } catch (err) {
      alert('読み込みエラー: ' + err.message);
    }
  }

  function enforceNoBabyZombie(behaviorObj) {
    const ent = behaviorObj && behaviorObj['minecraft:entity'];
    if (!ent) return false;
    ent.events = ent.events || {};
    let changed = false;

    const spawned = ent.events['minecraft:entity_spawned'];
    if (spawned && Array.isArray(spawned.randomize)) {
      const adultGroups = ['minecraft:zombie_adult'];
      if (ent.component_groups && ent.component_groups['minecraft:can_have_equipment']) {
        adultGroups.push('minecraft:can_have_equipment');
      }
      ent.events['minecraft:entity_spawned'] = {
        add: { component_groups: adultGroups }
      };
      changed = true;
    }

    if (ent.events['minecraft:as_baby']) {
      ent.events['minecraft:as_baby'] = {
        add: { component_groups: ['minecraft:zombie_adult'] }
      };
      changed = true;
    }

    return changed;
  }

  function finalizeLoad(chosenType) {
    $('mobPickerModal').classList.add('hidden');
    const meta = state.pendingMeta;
    const entries = state.pendingEntries;
    if (!meta || !entries) return;

    state.mobType = meta.detectedMobType || chosenType;
    state.detectedMobType = meta.detectedMobType;

    state.vfs.clear();
    state.openTabs = [];
    state.activePath = null;
    state.editMode = false;
    state.jsonErrors.clear();
    state.glowLines.clear();
    state.backupPickup = null;
    state.backupFleeSun = null;
    state.backupDrownedCompSensor = null;
    state.backupDrownedGroupSensor = null;
    state.backupBoss = null;
    state.backupLeap = null;
    state.scriptManaged = false;
    state.scriptModUuid = '';
    state.scriptServerDepVer = DEFAULT_SERVER_DEP_VERSION;
    state.scriptManifestAdded = false;
    state.origMinEngineVersion = null;
    state.scriptConfig = null;

    Object.assign(state, meta);

    for (const [path, bytes] of entries.entries()) {
      if (isTextPath(path)) {
        let text = decoder.decode(bytes);
        if (/\.json$/i.test(path)) {
          try { text = formatJson(JSON.parse(text)); } catch (_) {}
        }
        state.vfs.set(path, { type: 'text', text, bytes: null, dirty: false, isNew: false });
      } else {
        state.vfs.set(path, { type: 'binary', text: '', bytes, dirty: false, isNew: false });
      }
    }

    if (state.mobType === 'zombie') {
      const bObj = getJson(state.behaviorPath);
      if (enforceNoBabyZombie(bObj)) {
        state.vfs.get(state.behaviorPath).text = formatJson(bObj);
      }
    }

    state.lootRows = loadInitialLootRows();

    // Script API 状態復元
    try {
      const bpM = getJson(state.bpManifestPath);
      if (bpM && bpM.header && Array.isArray(bpM.header.min_engine_version)) {
        state.origMinEngineVersion = cloneJson(bpM.header.min_engine_version);
      }
      const sm = (bpM.modules || []).find((m) => m.type === 'script');
      if (sm && sm.uuid) state.scriptModUuid = sm.uuid;
      const sd = (bpM.dependencies || []).find((d) => d.module_name === '@minecraft/server');
      if (sd && sd.version) state.scriptServerDepVer = sd.version;
    } catch (_) {}

    if (state.scriptPath && state.vfs.has(state.scriptPath)) {
      const parsed = parseScriptConfig(getText(state.scriptPath), state.mobType, state.entityId);
      state.scriptManaged = parsed.managed;
      state.scriptConfig = parsed.config;
    } else {
      state.scriptManaged = false;
      state.scriptConfig = defaultScriptConfig(state.mobType, state.entityId);
    }

    state.loaded = true;
    $('welcomeScreen').classList.add('hidden');
    $('btnExport').disabled = false;
    $('projectTitle').textContent = `${state.sourceLabel} — Minecraft Add-on Editor`;

    updateEditModeUI();
    renderFileTree();
    openFile(state.behaviorPath);
    loadViewerAssets();
    renderParameterPanel();
    updateStatusBar();
  }

  function loadInitialLootRows() {
    if (state.lootCustomized && state.vfs.has(state.lootFullPath)) {
      try {
        const lt = getJson(state.lootFullPath);
        const rows = [];
        for (const pool of (lt.pools || [])) {
          const conds = Array.isArray(pool.conditions) ? pool.conditions : [];
          let chance = 100;
          let killedByPlayer = false;
          for (const c of conds) {
            if (c.condition === 'random_chance' && typeof c.chance === 'number') {
              chance = Math.round(c.chance * 10000) / 100;
            }
            if (c.condition === 'killed_by_player') killedByPlayer = true;
          }
          for (const ent of (pool.entries || [])) {
            if (ent.type !== 'item' || !ent.name) continue;
            let min = 1, max = 1;
            for (const fn of (ent.functions || [])) {
              if (fn.function === 'set_count' && fn.count !== undefined) {
                if (typeof fn.count === 'number') { min = max = fn.count; }
                else {
                  min = Number(fn.count.min ?? 1);
                  max = Number(fn.count.max ?? min);
                }
              }
            }
            rows.push({ id: ent.name, min, max, chance, killedByPlayer });
          }
        }
        return rows;
      } catch (_) {}
    }
    return cloneJson(VANILLA_LOOT_DEFAULTS[state.mobType] || VANILLA_LOOT_DEFAULTS.zombie);
  }

  function getCurrentScaleValue() {
    try {
      const b = getJson(state.behaviorPath);
      const ent = b['minecraft:entity'];
      if (state.mobType === 'zombie') {
        const s = ent.component_groups && ent.component_groups['minecraft:zombie_adult'] && ent.component_groups['minecraft:zombie_adult']['minecraft:scale'];
        return s && typeof s.value === 'number' ? s.value : 1;
      }
      const s = ent.components && ent.components['minecraft:scale'];
      return s && typeof s.value === 'number' ? s.value : 1;
    } catch (_) {
      return 1;
    }
  }

  function loadViewerAssets() {
    if (!viewer) return;
    if (state.geoPath && state.vfs.has(state.geoPath)) {
      try {
        const gj = getJson(state.geoPath);
        viewer.setGeometry(gj);
      } catch (_) {}
    }
    if (state.texturePath && state.vfs.has(state.texturePath)) {
      const texEntry = state.vfs.get(state.texturePath);
      if (texEntry && texEntry.bytes) {
        viewer.setTextureDataUrl(bytesToDataUrl(texEntry.bytes, 'image/png'));
      }
    }
    const sc = getCurrentScaleValue();
    viewer.setScale(sc);
    $('viewerMeta').textContent = `${viewer.geoId}  |  サイズ: ${sc}×`;
  }

  function buildTreeStructure() {
    const root = { name: '', path: '', children: new Map(), isFile: false };
    const paths = Array.from(state.vfs.keys()).sort((a, b) => a.localeCompare(b));
    for (const p of paths) {
      const parts = p.split('/');
      let node = root;
      let acc = '';
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        acc = acc ? `${acc}/${part}` : part;
        const isLast = i === parts.length - 1;
        if (!node.children.has(part)) {
          node.children.set(part, {
            name: part,
            path: acc,
            isFile: isLast,
            children: new Map()
          });
        }
        node = node.children.get(part);
      }
    }
    return root;
  }

  function fileIconInfo(name) {
    if (/\.json$/i.test(name)) return { cls: 'json', txt: '{}' };
    if (/\.lang$/i.test(name)) return { cls: 'lang', txt: 'Aa' };
    if (/\.js$/i.test(name)) return { cls: 'js', txt: 'JS' };
    if (/\.png$/i.test(name)) return { cls: 'png', txt: 'IM' };
    return { cls: 'other', txt: '·' };
  }

  function renderFileTree() {
    const container = $('fileTree');
    if (!state.vfs.size) {
      container.innerHTML = '<div class="tree-empty">ファイル未読込</div>';
      return;
    }
    const root = buildTreeStructure();
    let html = '';

    function walk(node, depth) {
      const items = Array.from(node.children.values()).sort((a, b) => {
        if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
        return a.name.localeCompare(b.name);
      });
      for (const item of items) {
        const pad = 8 + depth * 12;
        if (!item.isFile) {
          html += `<div class="tree-row folder" style="padding-left:${pad}px"><span class="tree-icon folder">▾</span><span class="tree-name">${escapeHtml(item.name)}</span></div>`;
          walk(item, depth + 1);
        } else {
          const entry = state.vfs.get(item.path);
          const ic = fileIconInfo(item.name);
          const classes = ['tree-row', 'file'];
          if (state.activePath === item.path) classes.push('active');
          if (entry.isNew) classes.push('is-new');
          else if (entry.dirty) classes.push('is-modified');
          const badge = entry.isNew
            ? '<span class="tree-badge new">U</span>'
            : (entry.dirty ? '<span class="tree-badge mod">M</span>' : '');
          html += `<div class="${classes.join(' ')}" data-path="${escapeHtml(item.path)}" style="padding-left:${pad}px" title="${escapeHtml(item.path)}"><span class="tree-icon ${ic.cls}">${ic.txt}</span><span class="tree-name">${escapeHtml(item.name)}</span>${badge}</div>`;
        }
      }
    }

    walk(root, 0);
    container.innerHTML = html;

    container.querySelectorAll('.tree-row.file').forEach((el) => {
      el.addEventListener('click', () => openFile(el.dataset.path));
    });
  }

  function openFile(path, opts = {}) {
    if (!state.vfs.has(path)) return;
    if (!state.openTabs.includes(path)) state.openTabs.push(path);
    state.activePath = path;
    renderTabs();
    renderFileTree();
    renderEditor(opts);
    updateStatusBar();
  }

  function closeTab(path, e) {
    if (e) e.stopPropagation();
    const idx = state.openTabs.indexOf(path);
    if (idx < 0) return;
    state.openTabs.splice(idx, 1);
    if (state.activePath === path) {
      state.activePath = state.openTabs[idx] || state.openTabs[idx - 1] || null;
    }
    renderTabs();
    renderFileTree();
    renderEditor();
    updateStatusBar();
  }

  function renderTabs() {
    const bar = $('tabBar');
    bar.innerHTML = state.openTabs.map((p) => {
      const e = state.vfs.get(p);
      const ic = fileIconInfo(p);
      const active = p === state.activePath ? 'active' : '';
      const dot = e && (e.isNew || e.dirty)
        ? `<span class="tab-dot ${e.isNew ? 'new' : ''}"></span>`
        : '';
      return `<div class="editor-tab ${active}" data-path="${escapeHtml(p)}">
        <span class="tree-icon ${ic.cls}">${ic.txt}</span>
        <span>${escapeHtml(baseName(p))}</span>
        ${dot}
        <button class="tab-close" data-close="${escapeHtml(p)}" type="button" title="閉じる">×</button>
      </div>`;
    }).join('');

    bar.querySelectorAll('.editor-tab').forEach((el) => {
      el.addEventListener('click', () => openFile(el.dataset.path));
    });
    bar.querySelectorAll('.tab-close').forEach((btn) => {
      btn.addEventListener('click', (e) => closeTab(btn.dataset.close, e));
    });
  }

  function updateEditModeUI() {
    const btn = $('btnToggleEdit');
    const lbl = $('editBtnLabel');
    const entry = state.activePath ? state.vfs.get(state.activePath) : null;
    const isText = entry && entry.type === 'text';

    btn.disabled = !isText;
    if (!isText && state.editMode) state.editMode = false;

    btn.classList.toggle('editing', state.editMode);
    lbl.textContent = state.editMode ? '手入力ON' : '手入力OFF';
    $('statusEditMode').textContent = state.editMode ? '手入力ON' : '読み取り専用';
    updateStatusBar();
  }

  function renderEditor(opts = {}) {
    const { autoScroll = false } = opts;
    const path = state.activePath;
    if (!path || !state.vfs.has(path)) {
      $('breadcrumbBar').textContent = 'ファイルを選択してください';
      $('codeViewWrap').classList.remove('hidden');
      $('imageViewWrap').classList.add('hidden');
      $('editorEditWrap').classList.add('hidden');
      $('editorReadonly').classList.remove('hidden');
      $('editorReadonly').innerHTML = '';
      $('editorGutter').innerHTML = '';
      $('editorTextarea').value = '';
      $('editorHighlightLayer').innerHTML = '';
      updateEditModeUI();
      return;
    }

    $('breadcrumbBar').textContent = path.split('/').join('  ›  ');
    const entry = state.vfs.get(path);

    if (entry.type === 'binary' && isPngPath(path)) {
      state.editMode = false;
      $('codeViewWrap').classList.add('hidden');
      $('imageViewWrap').classList.remove('hidden');
      $('jsonErrorBanner').classList.add('hidden');
      const url = bytesToDataUrl(entry.bytes, 'image/png');
      const img = $('imagePreviewEl');
      img.onload = () => {
        $('imageMeta').textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;
        applyImageZoom();
      };
      img.src = url;
      updateEditModeUI();
      return;
    }

    $('codeViewWrap').classList.remove('hidden');
    $('imageViewWrap').classList.add('hidden');

    const text = entry.text || '';
    const lines = text.split('\n');
    const glowSet = state.glowLines.get(path) || new Set();

    $('editorGutter').innerHTML = lines.map((_, idx) => {
      const ln = idx + 1;
      const cls = glowSet.has(ln) ? 'gutter-num gutter-glow' : 'gutter-num';
      return `<div class="${cls}">${ln}</div>`;
    }).join('');

    const err = state.jsonErrors.get(path);
    const banner = $('jsonErrorBanner');
    if (err) {
      banner.textContent = `JSON構文エラー: ${err}`;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }

    if (state.editMode) {
      $('editorReadonly').classList.add('hidden');
      $('editorEditWrap').classList.remove('hidden');
      const ta = $('editorTextarea');
      if (ta.value !== text) ta.value = text;
      $('editorHighlightLayer').innerHTML = highlightWhole(path, text) + (text.endsWith('\n') ? ' ' : '');
    } else {
      $('editorEditWrap').classList.add('hidden');
      const ro = $('editorReadonly');
      ro.classList.remove('hidden');
      const highlightedLines = /\.js$/i.test(path) ? highlightJs(text).split('\n') : null;
      ro.innerHTML = lines.map((line, idx) => {
        const ln = idx + 1;
        const glow = glowSet.has(ln) ? ' line-glow' : '';
        const body = highlightedLines ? (highlightedLines[idx] ?? '') : highlightLine(path, line);
        return `<div class="code-line${glow}" data-line="${ln}">${body}</div>`;
      }).join('');

      if (autoScroll && glowSet.size > 0) {
        const firstLine = Math.min(...glowSet);
        const targetEl = ro.querySelector(`.code-line[data-line="${firstLine}"]`);
        if (targetEl) {
          requestAnimationFrame(() => {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          });
        }
      }
    }

    updateEditModeUI();
  }

  function applyImageZoom() {
    const img = $('imagePreviewEl');
    if (!img.naturalWidth) return;
    img.style.width = `${img.naturalWidth * state.imgZoom}px`;
    img.style.height = `${img.naturalHeight * state.imgZoom}px`;
    document.querySelectorAll('.img-zoom-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.zoom) === state.imgZoom);
    });
  }

  function handleManualInput() {
    const path = state.activePath;
    if (!path || !state.editMode) return;
    const ta = $('editorTextarea');
    const text = ta.value;
    const entry = state.vfs.get(path);
    entry.text = text;
    if (!entry.isNew) entry.dirty = true;

    const lines = text.split('\n');
    $('editorGutter').innerHTML = lines.map((_, i) => `<div class="gutter-num">${i + 1}</div>`).join('');
    $('editorHighlightLayer').innerHTML = highlightWhole(path, text) + (text.endsWith('\n') ? ' ' : '');

    if (/\.json$/i.test(path)) {
      try {
        JSON.parse(text);
        state.jsonErrors.delete(path);
        $('jsonErrorBanner').classList.add('hidden');
        if (path === state.behaviorPath && viewer) {
          const sc = getCurrentScaleValue();
          viewer.setScale(sc);
          $('viewerMeta').textContent = `${viewer.geoId}  |  サイズ: ${sc}×`;
        }
        if (path === state.geoPath) loadViewerAssets();
        if (path === state.lootFullPath) {
          state.lootCustomized = true;
          state.lootRows = loadInitialLootRows();
        }
        if (state.jsonErrors.size === 0) renderParameterPanel();
      } catch (err) {
        state.jsonErrors.set(path, err.message);
        $('jsonErrorBanner').textContent = `JSON構文エラー: ${err.message}`;
        $('jsonErrorBanner').classList.remove('hidden');
      }
    } else if (/\.lang$/i.test(path)) {
      const inp = $('pName');
      if (inp && document.activeElement !== inp) inp.value = getCurrentMobName();
    } else if (path === state.scriptPath) {
      const parsed = parseScriptConfig(text, state.mobType, state.entityId);
      if (parsed.managed) {
        const prevEnabled = isAnyScriptFeatureEnabled();
        const prevJson = JSON.stringify(state.scriptConfig);
        const nextJson = JSON.stringify(parsed.config);
        state.scriptManaged = true;
        state.scriptConfig = parsed.config;
        if (prevEnabled !== isAnyScriptFeatureEnabled()) syncScriptManifest();
        if (prevJson !== nextJson && state.jsonErrors.size === 0) renderParameterPanel();
      }
    }

    renderTabs();
    renderFileTree();
    updateStatusBar();
  }

  function updateStatusBar() {
    const bar = $('statusBar');
    const errCount = state.jsonErrors.size;
    let dirtyCount = 0;
    for (const e of state.vfs.values()) {
      if (e.dirty || e.isNew) dirtyCount++;
    }

    $('statusMobBadge').textContent = state.mobType === 'zombie'
      ? 'ゾンビ'
      : (state.mobType === 'skeleton' ? 'スケルトン' : '未読込');
    $('statusDirtyCount').textContent = `変更: ${dirtyCount}`;
    $('statusErrorCount').textContent = `エラー: ${errCount}`;

    const p = state.activePath || '';
    $('statusFileType').textContent = /\.json$/i.test(p)
      ? 'JSON'
      : (/\.lang$/i.test(p) ? 'LANG' : (/\.js$/i.test(p) ? 'JS' : (/\.png$/i.test(p) ? 'PNG' : '-')));

    bar.classList.toggle('mode-error', errCount > 0);
    bar.classList.toggle('mode-edit', errCount === 0 && state.editMode);

    $('paramErrorLock').classList.toggle('hidden', errCount === 0);
    $('paramContent').classList.toggle('locked', errCount > 0);
  }

  function parseLangMap(text) {
    const map = new Map();
    for (const line of String(text || '').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq < 0) continue;
      map.set(line.slice(0, eq).trim(), line.slice(eq + 1).replace(/\r$/, ''));
    }
    return map;
  }

  function updateLangContent(oldText, updates) {
    const lines = String(oldText || '').replace(/\r\n/g, '\n').split('\n').filter((l, i, arr) => !(i === arr.length - 1 && l === ''));
    const done = new Set();
    const out = lines.map((line) => {
      const eq = line.indexOf('=');
      if (eq < 0) return line;
      const k = line.slice(0, eq).trim();
      if (Object.prototype.hasOwnProperty.call(updates, k)) {
        done.add(k);
        return `${k}=${updates[k]}`;
      }
      return line;
    });
    for (const [k, v] of Object.entries(updates)) {
      if (!done.has(k)) out.push(`${k}=${v}`);
    }
    return out.join('\n') + '\n';
  }

  function getCurrentMobName() {
    const key = `entity.${state.entityId}.name`;
    if (state.vfs.has(state.jaLangPath)) {
      const jm = parseLangMap(getText(state.jaLangPath));
      if (jm.has(key)) return jm.get(key);
    }
    if (state.vfs.has(state.enLangPath)) {
      const em = parseLangMap(getText(state.enLangPath));
      if (em.has(key)) return em.get(key);
    }
    return state.entityShortName || '';
  }

  function applyMobName(newName) {
    const nameKey = `entity.${state.entityId}.name`;
    const eggKey = `item.spawn_egg.entity.${state.entityId}.name`;

    const enOld = state.vfs.has(state.enLangPath) ? getText(state.enLangPath) : '';
    const enNew = updateLangContent(enOld, {
      [nameKey]: newName,
      [eggKey]: `Spawn ${newName}`
    });
    setFileText(state.enLangPath, enNew, { focusTab: false });

    const jaOld = state.vfs.has(state.jaLangPath) ? getText(state.jaLangPath) : '';
    const jaNew = updateLangContent(jaOld, {
      [nameKey]: newName,
      [eggKey]: `${newName}のスポーンエッグ`
    });
    setFileText(state.jaLangPath, jaNew, { focusTab: true });

    let langs = [];
    if (state.vfs.has(state.languagesJsonPath)) {
      try {
        const arr = JSON.parse(getText(state.languagesJsonPath));
        if (Array.isArray(arr)) langs = arr;
      } catch (_) {}
    }
    if (!langs.includes('en_US')) langs.push('en_US');
    if (!langs.includes('ja_JP')) langs.push('ja_JP');
    setFileText(state.languagesJsonPath, formatJson(langs), { focusTab: false });
  }

  function mutateBehavior(fn) {
    if (state.jsonErrors.size > 0) return;
    const obj = getJson(state.behaviorPath);
    const ent = obj['minecraft:entity'];
    ent.components = ent.components || {};
    ent.component_groups = ent.component_groups || {};
    fn(ent, obj);
    setFileText(state.behaviorPath, formatJson(obj), { focusTab: true });
    if (viewer) {
      const sc = getCurrentScaleValue();
      viewer.setScale(sc);
      $('viewerMeta').textContent = `${viewer.geoId}  |  サイズ: ${sc}×`;
    }
  }

  function extractTargetFamilies(ent) {
    const comp = ent.components && ent.components['minecraft:behavior.nearest_attackable_target'];
    const list = comp && Array.isArray(comp.entity_types) ? comp.entity_types : [];
    const found = [];

    function scanFilter(f) {
      if (!f || typeof f !== 'object') return;
      if (f.test === 'is_family' && f.value) {
        if (!found.includes(f.value)) found.push(f.value);
      }
      if (Array.isArray(f.any_of)) f.any_of.forEach(scanFilter);
      if (Array.isArray(f.all_of)) f.all_of.forEach(scanFilter);
    }

    for (const item of list) scanFilter(item.filters);
    return found;
  }

  function addTargetFamily(fam) {
    const clean = String(fam || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!clean) return;
    mutateBehavior((ent) => {
      const comp = ent.components['minecraft:behavior.nearest_attackable_target'] || {
        priority: 2,
        must_see: true,
        reselect_targets: true,
        entity_types: []
      };
      comp.entity_types = Array.isArray(comp.entity_types) ? comp.entity_types : [];
      if (extractTargetFamilies(ent).includes(clean)) return;
      const dist = getFollowRange(ent);
      comp.entity_types.push({
        filters: { test: 'is_family', subject: 'other', value: clean },
        max_dist: dist
      });
      ent.components['minecraft:behavior.nearest_attackable_target'] = comp;
    });
    renderParameterPanel();
  }

  function removeTargetFamily(fam) {
    mutateBehavior((ent) => {
      const comp = ent.components['minecraft:behavior.nearest_attackable_target'];
      if (!comp || !Array.isArray(comp.entity_types)) return;
      const next = [];
      for (const item of comp.entity_types) {
        const f = item.filters;
        if (!f) { next.push(item); continue; }
        if (f.test === 'is_family' && f.value === fam) {
          continue;
        }
        if (Array.isArray(f.any_of)) {
          const filtered = f.any_of.filter((sub) => !(sub.test === 'is_family' && sub.value === fam));
          if (filtered.length > 0) {
            f.any_of = filtered;
            next.push(item);
          }
          continue;
        }
        if (Array.isArray(f.all_of)) {
          if (f.all_of.some((sub) => sub.test === 'is_family' && sub.value === fam)) {
            continue;
          }
        }
        next.push(item);
      }
      comp.entity_types = next;
    });
    renderParameterPanel();
  }

  function targetLabel(id) {
    const p = TARGET_PRESETS.find((x) => x.id === id);
    return p ? `${p.label} (${id})` : id;
  }

  function buildLootTableJson(rows) {
    const pools = [];
    for (const r of rows) {
      const min = Math.max(0, Math.floor(Number(r.min) || 0));
      const max = Math.max(min, Math.floor(Number(r.max) || min));
      const chance = Math.max(0, Math.min(100, Number(r.chance) || 0));
      const conditions = [];
      if (r.killedByPlayer) conditions.push({ condition: 'killed_by_player' });
      if (chance < 100) {
        conditions.push({
          condition: 'random_chance',
          chance: Number((chance / 100).toFixed(4))
        });
      }
      const pool = {
        rolls: 1,
        entries: [
          {
            type: 'item',
            name: r.id || 'minecraft:rotten_flesh',
            functions: [
              {
                function: 'set_count',
                count: { min, max }
              }
            ]
          }
        ]
      };
      if (conditions.length > 0) pool.conditions = conditions;
      pools.push(pool);
    }
    return { pools };
  }

  function commitLootChanges() {
    if (state.jsonErrors.size > 0) return;
    const bObj = getJson(state.behaviorPath);
    const ent = bObj['minecraft:entity'];
    ent.components = ent.components || {};
    const curTable = ent.components['minecraft:loot'] && ent.components['minecraft:loot'].table;
    if (curTable !== state.lootRelPath) {
      ent.components['minecraft:loot'] = { table: state.lootRelPath };
      setFileText(state.behaviorPath, formatJson(bObj), { focusTab: false });
    }
    state.lootCustomized = true;
    const ltJson = formatJson(buildLootTableJson(state.lootRows));
    setFileText(state.lootFullPath, ltJson, { focusTab: true });
  }

  function mutateSkeletonRanged(fn) {
    mutateBehavior((ent) => {
      ent.components['minecraft:behavior.ranged_attack'] = ent.components['minecraft:behavior.ranged_attack'] || {
        priority: 0, attack_interval_min: 1, attack_interval_max: 3, attack_radius: 15
      };
      ent.components['minecraft:shooter'] = ent.components['minecraft:shooter'] || { def: 'minecraft:arrow' };
      fn(ent.components['minecraft:behavior.ranged_attack'], ent.components['minecraft:shooter']);

      if (ent.component_groups['minecraft:ranged_attack']) {
        const g = ent.component_groups['minecraft:ranged_attack'];
        g['minecraft:behavior.ranged_attack'] = g['minecraft:behavior.ranged_attack'] || cloneJson(ent.components['minecraft:behavior.ranged_attack']);
        g['minecraft:shooter'] = g['minecraft:shooter'] || cloneJson(ent.components['minecraft:shooter']);
        fn(g['minecraft:behavior.ranged_attack'], g['minecraft:shooter']);
      }
    });
  }

  function isDrownedEnabled(ent) {
    const cs = ent.components && ent.components['minecraft:environment_sensor'];
    const gs = ent.component_groups && ent.component_groups['minecraft:look_to_start_drowned_transformation'] && ent.component_groups['minecraft:look_to_start_drowned_transformation']['minecraft:environment_sensor'];
    const hasStart = (sensor) => {
      if (!sensor || !sensor.triggers) return false;
      const arr = Array.isArray(sensor.triggers) ? sensor.triggers : [sensor.triggers];
      return arr.some((t) => t && t.event === 'minecraft:start_transforming');
    };
    return hasStart(cs) || hasStart(gs);
  }

  function getFollowRange(ent) {
    const fr = ent.components && ent.components['minecraft:follow_range'];
    if (fr && typeof fr.value === 'number') return fr.value;
    const nat = ent.components && ent.components['minecraft:behavior.nearest_attackable_target'];
    if (nat && Array.isArray(nat.entity_types)) {
      const first = nat.entity_types.find((t) => t && typeof t.max_dist === 'number');
      if (first) return first.max_dist;
    }
    if (nat && typeof nat.within_radius === 'number') return nat.within_radius;
    return state.mobType === 'zombie' ? 35 : 16;
  }

  function setFollowRange(dist) {
    const val = Math.max(1, Math.floor(Number(dist) || 1));
    mutateBehavior((ent) => {
      ent.components['minecraft:follow_range'] = { value: val, max: val };
      const nat = ent.components['minecraft:behavior.nearest_attackable_target'];
      if (nat) {
        if (nat.within_radius !== undefined) nat.within_radius = val;
        if (Array.isArray(nat.entity_types)) {
          nat.entity_types.forEach((et) => { if (et && typeof et === 'object') et.max_dist = val; });
        }
      }
    });
  }

  function updateBossBar({ enabled, name, hudRange, darkenSky }) {
    mutateBehavior((ent) => {
      if (!enabled) {
        if (ent.components['minecraft:boss']) state.backupBoss = cloneJson(ent.components['minecraft:boss']);
        delete ent.components['minecraft:boss'];
        return;
      }
      const prev = ent.components['minecraft:boss'] || state.backupBoss || {};
      ent.components['minecraft:boss'] = {
        name: String(name !== undefined ? name : (prev.name || getCurrentMobName() || state.entityShortName)),
        hud_range: Math.max(1, Math.floor(safeNum(hudRange !== undefined ? hudRange : prev.hud_range, 55))),
        should_darken_sky: darkenSky !== undefined ? Boolean(darkenSky) : Boolean(prev.should_darken_sky)
      };
    });
  }

  function updateLeap({ enabled, yd, mustBeOnGround }) {
    mutateBehavior((ent) => {
      if (!enabled) {
        if (ent.components['minecraft:behavior.leap_at_target']) {
          state.backupLeap = cloneJson(ent.components['minecraft:behavior.leap_at_target']);
        }
        delete ent.components['minecraft:behavior.leap_at_target'];
        return;
      }
      const def = state.mobType === 'zombie' ? DEFAULT_LEAP_ZOMBIE : DEFAULT_LEAP_SKELETON;
      const prev = ent.components['minecraft:behavior.leap_at_target'] || state.backupLeap || {};
      ent.components['minecraft:behavior.leap_at_target'] = {
        priority: typeof prev.priority === 'number' ? prev.priority : def.priority,
        yd: Math.max(0.1, safeNum(yd !== undefined ? yd : prev.yd, def.yd)),
        must_be_on_ground: mustBeOnGround !== undefined ? Boolean(mustBeOnGround) : (prev.must_be_on_ground ?? def.must_be_on_ground)
      };
    });
  }

  function updateBurstAndInterval({ minInterval, maxInterval, burstShots, burstInterval }) {
    mutateSkeletonRanged((ra) => {
      const mn = Math.max(0, safeNum(minInterval, 1));
      const mx = Math.max(mn, safeNum(maxInterval, Math.max(mn, 3)));
      delete ra.attack_interval;
      ra.attack_interval_min = mn;
      ra.attack_interval_max = mx;

      const shots = Math.max(1, Math.floor(Number(burstShots) || 1));
      if (shots > 1) {
        ra.burst_shots = shots;
        ra.burst_interval = Math.max(0.05, Number(burstInterval) || 0.2);
      } else {
        delete ra.burst_shots;
        delete ra.burst_interval;
      }
    });
  }

  function parseScriptConfig(jsText, mobType, entityId) {
    if (!jsText) return { managed: false, config: defaultScriptConfig(mobType, entityId) };
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const markerRe = new RegExp(
      `${esc(SCRIPT_CONFIG_START)}\\s*\\r?\\n\\s*const\\s+CONFIG\\s*=\\s*(\\{[\\s\\S]*?\\})\\s*;\\s*\\r?\\n\\s*${esc(SCRIPT_CONFIG_END)}`
    );
    const m = markerRe.exec(jsText);
    if (!m) return { managed: false, config: defaultScriptConfig(mobType, entityId) };
    try {
      const parsed = JSON.parse(m[1]);
      const def = defaultScriptConfig(mobType, entityId);
      return {
        managed: true,
        config: {
          entityId: String(parsed.entityId || entityId || ''),
          aura: {
            enabled: Boolean(parsed.aura && parsed.aura.enabled),
            particleId: String((parsed.aura && parsed.aura.particleId) || def.aura.particleId),
            intervalTicks: Math.max(1, Math.floor(safeNum(parsed.aura && parsed.aura.intervalTicks, def.aura.intervalTicks))),
            count: Math.max(1, Math.floor(safeNum(parsed.aura && parsed.aura.count, def.aura.count))),
            radius: Math.max(0, safeNum(parsed.aura && parsed.aura.radius, def.aura.radius))
          },
          minions: {
            enabled: Boolean(parsed.minions && parsed.minions.enabled),
            thresholdPercent: Math.max(1, Math.min(99, Math.floor(safeNum(parsed.minions && parsed.minions.thresholdPercent, def.minions.thresholdPercent)))),
            spawnCount: Math.max(1, Math.floor(safeNum(parsed.minions && parsed.minions.spawnCount, def.minions.spawnCount))),
            entityId: String((parsed.minions && parsed.minions.entityId) || def.minions.entityId),
            killWithBoss: parsed.minions && parsed.minions.killWithBoss !== undefined ? Boolean(parsed.minions.killWithBoss) : true
          }
        }
      };
    } catch (_) {
      return { managed: false, config: defaultScriptConfig(mobType, entityId) };
    }
  }

  function isAnyScriptFeatureEnabled() {
    return Boolean(state.scriptConfig && (state.scriptConfig.aura.enabled || state.scriptConfig.minions.enabled));
  }

  function generateMainJs(cfg) {
    const safeCfg = cloneJson(cfg);
    safeCfg.entityId = state.entityId || safeCfg.entityId;
    return `import { world, system } from "@minecraft/server";

${SCRIPT_CONFIG_START}
const CONFIG = ${JSON.stringify(safeCfg, null, 2)};
${SCRIPT_CONFIG_END}

const DIMENSIONS = ["overworld", "nether", "the_end"];
const TAG_SUMMONED = "addon_summoned_minions";
const TAG_MINION = "addon_minion";
const TAG_BOSS_PREFIX = "addon_boss:";

function isEntityValid(entity) {
  if (!entity) return false;
  return typeof entity.isValid === "function" ? entity.isValid() : Boolean(entity.isValid);
}

// 1. オーラパーティクル
if (CONFIG.aura.enabled && CONFIG.aura.particleId) {
  const interval = Math.max(1, Math.floor(CONFIG.aura.intervalTicks));
  const count = Math.max(1, Math.floor(CONFIG.aura.count));
  const radius = Math.max(0, Number(CONFIG.aura.radius));

  system.runInterval(() => {
    for (const dimId of DIMENSIONS) {
      let dim;
      try {
        dim = world.getDimension(dimId);
      } catch {
        continue;
      }
      let entities = [];
      try {
        entities = dim.getEntities({ type: CONFIG.entityId });
      } catch {
        continue;
      }
      for (const entity of entities) {
        if (!isEntityValid(entity)) continue;
        const base = entity.location;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const r = Math.random() * radius;
          const loc = {
            x: base.x + Math.cos(angle) * r,
            y: base.y + 0.2 + Math.random() * 1.6,
            z: base.z + Math.sin(angle) * r
          };
          try {
            dim.spawnParticle(CONFIG.aura.particleId, loc);
          } catch {}
        }
      }
    }
  }, interval);
}

// 2. 体力低下時に手下を召喚
if (CONFIG.minions.enabled && CONFIG.minions.spawnCount > 0) {
  const ratioLimit = Math.max(0.01, Math.min(0.99, CONFIG.minions.thresholdPercent / 100));

  world.afterEvents.entityHurt.subscribe((ev) => {
    const boss = ev.hurtEntity;
    if (!boss || boss.typeId !== CONFIG.entityId || !isEntityValid(boss)) return;
    if (boss.hasTag(TAG_MINION) || boss.hasTag(TAG_SUMMONED)) return;

    const hp = boss.getComponent("minecraft:health");
    if (!hp) return;
    const maxHp = typeof hp.effectiveMax === "number" ? hp.effectiveMax : hp.defaultValue;
    if (!maxHp || maxHp <= 0) return;
    if (hp.currentValue <= 0) return; // 一撃死では召喚しない
    if (hp.currentValue / maxHp > ratioLimit) return;

    boss.addTag(TAG_SUMMONED);
    const dim = boss.dimension;
    const base = boss.location;
    const spawnCount = Math.max(1, Math.floor(CONFIG.minions.spawnCount));
    const bossTag = TAG_BOSS_PREFIX + boss.id;

    for (let i = 0; i < spawnCount; i++) {
      const angle = (Math.PI * 2 * i) / spawnCount;
      const loc = {
        x: base.x + Math.cos(angle) * 1.6,
        y: base.y + 0.2,
        z: base.z + Math.sin(angle) * 1.6
      };
      try {
        const minion = dim.spawnEntity(CONFIG.minions.entityId, loc);
        minion.addTag(TAG_MINION);
        minion.addTag(bossTag);
      } catch {}
    }
  });

  // 3. 本体を倒すと手下もまとめて倒れる（deadEntity.hasTag は呼ばない）
  if (CONFIG.minions.killWithBoss) {
    world.afterEvents.entityDie.subscribe((ev) => {
      const deadEntity = ev.deadEntity;
      if (!deadEntity || deadEntity.typeId !== CONFIG.entityId) return;

      const bossTag = TAG_BOSS_PREFIX + deadEntity.id;
      for (const dimId of DIMENSIONS) {
        let dim;
        try {
          dim = world.getDimension(dimId);
        } catch {
          continue;
        }
        let minions = [];
        try {
          minions = dim.getEntities({ tags: [bossTag] });
        } catch {
          continue;
        }
        for (const minion of minions) {
          try {
            if (isEntityValid(minion)) minion.kill();
          } catch {}
        }
      }
    });
  }
}
`;
  }

  function syncScriptManifest() {
    if (state.jsonErrors.size > 0) return;
    const bp = getJson(state.bpManifestPath);
    const enabled = isAnyScriptFeatureEnabled();
    bp.header = bp.header || {};
    const bpVer = Array.isArray(bp.header.version) ? bp.header.version : [1, 0, 0];
    bp.modules = Array.isArray(bp.modules) ? bp.modules : [];
    bp.dependencies = Array.isArray(bp.dependencies) ? bp.dependencies : [];

    let changed = false;
    if (enabled) {
      if (!Array.isArray(bp.header.min_engine_version) || compareVersion(bp.header.min_engine_version, MIN_SCRIPT_ENGINE_VERSION) < 0) {
        bp.header.min_engine_version = cloneJson(MIN_SCRIPT_ENGINE_VERSION);
        changed = true;
      }
      let scriptMod = bp.modules.find((m) => m.type === 'script' && m.entry === 'scripts/main.js');
      if (!scriptMod) {
        if (!state.scriptModUuid) state.scriptModUuid = ZipIO.uuidv4();
        scriptMod = {
          description: 'Script API',
          language: 'javascript',
          type: 'script',
          uuid: state.scriptModUuid,
          version: cloneJson(bpVer),
          entry: 'scripts/main.js'
        };
        bp.modules.push(scriptMod);
        state.scriptManifestAdded = true;
        changed = true;
      } else {
        state.scriptModUuid = scriptMod.uuid || state.scriptModUuid || ZipIO.uuidv4();
        scriptMod.uuid = state.scriptModUuid;
      }
      const serverDep = bp.dependencies.find((d) => d.module_name === '@minecraft/server');
      if (!serverDep) {
        bp.dependencies.push({
          module_name: '@minecraft/server',
          version: state.scriptServerDepVer || DEFAULT_SERVER_DEP_VERSION
        });
        changed = true;
      } else if (serverDep.version) {
        state.scriptServerDepVer = serverDep.version;
      }
    } else if (state.scriptManifestAdded && state.scriptManaged) {
      bp.modules = bp.modules.filter((m) => !(m.type === 'script' && m.entry === 'scripts/main.js'));
      bp.dependencies = bp.dependencies.filter((d) => d.module_name !== '@minecraft/server');
      if (state.origMinEngineVersion) bp.header.min_engine_version = cloneJson(state.origMinEngineVersion);
      state.scriptManifestAdded = false;
      changed = true;
    }

    if (changed) {
      setFileText(state.bpManifestPath, formatJson(bp), { focusTab: false });
    }
  }

  function updateScriptFiles(opts = {}) {
    if (state.jsonErrors.size > 0) return;
    const { focusTab = true } = opts;
    if (!isAnyScriptFeatureEnabled() && !state.vfs.has(state.scriptPath)) return;
    state.scriptConfig.entityId = state.entityId;
    state.scriptManaged = true;
    setFileText(state.scriptPath, generateMainJs(state.scriptConfig), { focusTab, isNewIfMissing: true });
    syncScriptManifest();
  }

  function renderParameterPanel() {
    const root = $('paramContent');
    if (!state.loaded) {
      root.innerHTML = '<div class="param-empty">アドオンを読み込むと、ここでパラメータを変更できます。</div>';
      return;
    }

    let ent;
    try {
      ent = getJson(state.behaviorPath)['minecraft:entity'];
    } catch (_) {
      return;
    }

    const comps = ent.components || {};
    const groups = ent.component_groups || {};
    const isZombie = state.mobType === 'zombie';

    const mobName = getCurrentMobName();
    const healthVal = comps['minecraft:health'] ? (comps['minecraft:health'].max ?? comps['minecraft:health'].value ?? 20) : 20;
    const scaleVal = isZombie
      ? ((groups['minecraft:zombie_adult'] && groups['minecraft:zombie_adult']['minecraft:scale']) ? groups['minecraft:zombie_adult']['minecraft:scale'].value : 1)
      : (comps['minecraft:scale'] ? comps['minecraft:scale'].value : 1);
    const burnsDay = Boolean(comps['minecraft:burns_in_daylight']);
    const pickupOn = Boolean(comps['minecraft:behavior.pickup_items']);
    const targets = extractTargetFamilies(ent);

    const zAtk = comps['minecraft:attack'] ? (comps['minecraft:attack'].damage ?? 3) : 3;
    const zSpd = (groups['minecraft:zombie_adult'] && groups['minecraft:zombie_adult']['minecraft:movement'])
      ? groups['minecraft:zombie_adult']['minecraft:movement'].value
      : 0.23;
    const zBreakDoor = Boolean(
      (comps['minecraft:navigation.walk'] && comps['minecraft:navigation.walk'].can_break_doors) ||
      comps['minecraft:annotation.break_door']
    );
    const zDrowned = isDrownedEnabled(ent);

    const sSpd = comps['minecraft:movement'] ? comps['minecraft:movement'].value : 0.25;
    const followRange = getFollowRange(ent);
    const bossComp = comps['minecraft:boss'];
    const bossOn = Boolean(bossComp);
    const bossName = (bossComp && bossComp.name !== undefined)
      ? bossComp.name
      : ((state.backupBoss && state.backupBoss.name) || mobName || state.entityShortName);
    const bossRange = (bossComp && bossComp.hud_range !== undefined)
      ? bossComp.hud_range
      : ((state.backupBoss && state.backupBoss.hud_range) ?? 55);
    const bossDarken = Boolean(bossComp ? bossComp.should_darken_sky : (state.backupBoss && state.backupBoss.should_darken_sky));

    const leapComp = comps['minecraft:behavior.leap_at_target'];
    const leapOn = Boolean(leapComp);
    const leapDef = isZombie ? DEFAULT_LEAP_ZOMBIE : DEFAULT_LEAP_SKELETON;
    const leapYd = (leapComp && leapComp.yd !== undefined)
      ? leapComp.yd
      : ((state.backupLeap && state.backupLeap.yd) ?? leapDef.yd);
    const leapGround = leapComp
      ? (leapComp.must_be_on_ground ?? true)
      : ((state.backupLeap && state.backupLeap.must_be_on_ground) ?? true);

    const sRanged = comps['minecraft:behavior.ranged_attack'] || {};
    const sIntMin = sRanged.attack_interval_min ?? sRanged.attack_interval ?? 1;
    const sIntMax = sRanged.attack_interval_max ?? sRanged.attack_interval ?? sIntMin;
    const sBurstShots = Math.max(1, Math.floor(safeNum(sRanged.burst_shots, 1)));
    const sBurstInterval = Math.max(0.05, safeNum(sRanged.burst_interval, 0.2));
    const sDist = sRanged.attack_radius ?? 15;

    const sc = state.scriptConfig || defaultScriptConfig(state.mobType, state.entityId);
    const auraKnown = PARTICLE_PRESETS.some((p) => p.id === sc.aura.particleId);
    const auraSec = Math.round((sc.aura.intervalTicks / 20) * 100) / 100;
    const minionPresets = getMinionPresets(state.mobType, state.entityId);
    const minionKnown = minionPresets.some((p) => p.id === sc.minions.entityId);
    const sProj = (comps['minecraft:shooter'] && comps['minecraft:shooter'].def) || 'minecraft:arrow';
    const isKnownProj = PROJECTILE_PRESETS.some((p) => p.id === sProj);
    const sMelee = (groups['minecraft:melee_attack'] && groups['minecraft:melee_attack']['minecraft:attack'])
      ? groups['minecraft:melee_attack']['minecraft:attack'].damage
      : 3;
    const sFleeSun = Boolean(
      comps['minecraft:behavior.flee_sun'] ||
      (comps['minecraft:navigation.walk'] && comps['minecraft:navigation.walk'].avoid_sun)
    );

    const iconSrc = isZombie ? window.MOB_ICONS.zombie : window.MOB_ICONS.skeleton;
    const mobJp = isZombie ? 'ゾンビ' : 'スケルトン';

    let html = `
      <div class="mob-summary">
        <img class="pixel-icon" src="${iconSrc}" alt="${mobJp}">
        <div>
          <div class="mob-summary-title">${mobJp}</div>
          <div class="mob-summary-id">${escapeHtml(state.entityId)}</div>
        </div>
      </div>

      <div class="param-section">
        <div class="param-section-head">基本設定</div>
        <div class="param-section-body">
          <div class="p-row-col">
            <label class="p-label" for="pName">名前</label>
            <input type="text" class="vs-input p-text-wide" id="pName" value="${escapeHtml(mobName)}">
          </div>
          <div class="p-row">
            <label class="p-label" for="pHealth">体力 (HP)</label>
            <input type="number" class="vs-input p-num" id="pHealth" min="1" step="1" value="${healthVal}">
          </div>
          <div class="p-row">
            <label class="p-label" for="pScale">サイズ倍率 (大人)</label>
            <input type="number" class="vs-input p-num" id="pScale" min="0.1" step="0.1" value="${scaleVal}">
          </div>
          <div class="p-row">
            <label class="p-label" for="pFollowRange">索敵距離 (ブロック)</label>
            <input type="number" class="vs-input p-num" id="pFollowRange" min="1" step="1" value="${followRange}">
          </div>
        </div>
      </div>

      <div class="param-section">
        <div class="param-section-head">性質</div>
        <div class="param-section-body">
          <div class="p-row">
            <span class="p-label">日光で燃えるか</span>
            <label class="toggle-switch"><input type="checkbox" id="pBurnsDay" ${burnsDay ? 'checked' : ''}><span class="toggle-slider"></span></label>
          </div>
          <div class="p-row">
            <span class="p-label">アイテムを拾うか</span>
            <label class="toggle-switch"><input type="checkbox" id="pPickup" ${pickupOn ? 'checked' : ''}><span class="toggle-slider"></span></label>
          </div>
        </div>
      </div>
    `;

    if (isZombie) {
      html += `
        <div class="param-section">
          <div class="param-section-head">ゾンビ専用</div>
          <div class="param-section-body">
            <div class="p-row">
              <label class="p-label" for="pZombieAtk">攻撃力</label>
              <input type="number" class="vs-input p-num" id="pZombieAtk" min="0" step="1" value="${zAtk}">
            </div>
            <div class="p-row">
              <label class="p-label" for="pZombieSpd">移動速度 (大人)</label>
              <input type="number" class="vs-input p-num" id="pZombieSpd" min="0" step="0.01" value="${zSpd}">
            </div>
            <div class="p-row">
              <span class="p-label">ドアを壊す</span>
              <label class="toggle-switch"><input type="checkbox" id="pBreakDoor" ${zBreakDoor ? 'checked' : ''}><span class="toggle-slider"></span></label>
            </div>
            <div class="p-row">
              <span class="p-label">ドラウンド化</span>
              <label class="toggle-switch"><input type="checkbox" id="pDrowned" ${zDrowned ? 'checked' : ''}><span class="toggle-slider"></span></label>
            </div>
          </div>
        </div>
      `;
    } else {
      html += `
        <div class="param-section">
          <div class="param-section-head">スケルトン専用</div>
          <div class="param-section-body">
            <div class="p-row">
              <label class="p-label" for="pSkelSpd">移動速度</label>
              <input type="number" class="vs-input p-num" id="pSkelSpd" min="0" step="0.01" value="${sSpd}">
            </div>
            <div class="p-row">
              <span class="p-label">射撃間隔 (秒)</span>
              <div class="p-pair">
                <input type="number" class="vs-input p-num" id="pShotMin" min="0" step="0.1" value="${sIntMin}" title="最短">
                <span>〜</span>
                <input type="number" class="vs-input p-num" id="pShotMax" min="0" step="0.1" value="${sIntMax}" title="最長">
              </div>
            </div>
            <div class="p-row">
              <label class="p-label" for="pBurstShots">連射数 (1で通常)</label>
              <div class="p-num-wrap">
                <input type="number" class="vs-input p-num" id="pBurstShots" min="1" max="30" step="1" value="${sBurstShots}">
                <span class="p-unit">発</span>
              </div>
            </div>
            <div class="p-row">
              <label class="p-label" for="pBurstInterval">連射間隔 (秒)</label>
              <div class="p-num-wrap">
                <input type="number" class="vs-input p-num" id="pBurstInterval" min="0.05" step="0.05" value="${sBurstInterval}" ${sBurstShots <= 1 ? 'disabled' : ''}>
                <span class="p-unit">秒</span>
              </div>
            </div>
            <div class="p-note">※「射撃間隔」は攻撃と攻撃の休み時間、「連射間隔」は連射中の弾と弾の間隔です。</div>
            <div class="p-row">
              <label class="p-label" for="pShotDist">射撃距離</label>
              <input type="number" class="vs-input p-num" id="pShotDist" min="1" step="1" value="${sDist}">
            </div>
            <div class="p-row-col">
              <label class="p-label" for="pProjSelect">撃つ弾</label>
              <select class="vs-select" id="pProjSelect">
                ${PROJECTILE_PRESETS.map((p) => `<option value="${p.id}" ${sProj === p.id ? 'selected' : ''}>${escapeHtml(p.label)}</option>`).join('')}
                <option value="__custom__" ${!isKnownProj ? 'selected' : ''}>カスタム入力...</option>
              </select>
              <input type="text" class="vs-input p-text-wide mono ${isKnownProj ? 'hidden' : ''}" id="pProjCustom" value="${escapeHtml(sProj)}" placeholder="minecraft:arrow">
            </div>
            <div class="p-row">
              <label class="p-label" for="pSkelMelee">近接攻撃力</label>
              <input type="number" class="vs-input p-num" id="pSkelMelee" min="0" step="1" value="${sMelee}">
            </div>
            <div class="p-row">
              <span class="p-label">日光を避けるか</span>
              <label class="toggle-switch"><input type="checkbox" id="pFleeSun" ${sFleeSun ? 'checked' : ''}><span class="toggle-slider"></span></label>
            </div>
          </div>
        </div>
      `;
    }

    html += `
      <div class="param-section">
        <div class="param-section-head">戦闘・特殊行動</div>
        <div class="param-section-body">
          <div class="p-feature-head">
            <span class="p-feature-title">ボスバー表示</span>
            <label class="toggle-switch"><input type="checkbox" id="pBossOn" ${bossOn ? 'checked' : ''}><span class="toggle-slider"></span></label>
          </div>
          <div class="p-sub-box ${bossOn ? '' : 'hidden'}" id="pBossBox">
            <div class="p-row-col">
              <label class="p-label" for="pBossName">ゲージ表示名</label>
              <input type="text" class="vs-input p-text-wide" id="pBossName" value="${escapeHtml(bossName)}">
            </div>
            <div class="p-row">
              <label class="p-label" for="pBossRange">表示距離 (ブロック)</label>
              <input type="number" class="vs-input p-num" id="pBossRange" min="1" step="1" value="${bossRange}">
            </div>
            <div class="p-row">
              <span class="p-label">空を暗くする</span>
              <label class="toggle-switch"><input type="checkbox" id="pBossDarken" ${bossDarken ? 'checked' : ''}><span class="toggle-slider"></span></label>
            </div>
          </div>

          <div class="p-divider"></div>

          <div class="p-feature-head">
            <span class="p-feature-title">飛びかかり</span>
            <label class="toggle-switch"><input type="checkbox" id="pLeapOn" ${leapOn ? 'checked' : ''}><span class="toggle-slider"></span></label>
          </div>
          <div class="p-sub-box ${leapOn ? '' : 'hidden'}" id="pLeapBox">
            <div class="p-row">
              <label class="p-label" for="pLeapYd">跳躍の高さ (yd)</label>
              <input type="number" class="vs-input p-num" id="pLeapYd" min="0.1" step="0.1" value="${leapYd}">
            </div>
            <div class="p-row">
              <span class="p-label">地面にいる時のみ</span>
              <label class="toggle-switch"><input type="checkbox" id="pLeapGround" ${leapGround ? 'checked' : ''}><span class="toggle-slider"></span></label>
            </div>
            <div class="p-note">※${isZombie ? '近接攻撃 (priority 3) より前に割り込みます。' : '近距離 (約2〜4ブロック) で飛びかかります。'}</div>
          </div>
        </div>
      </div>

      <div class="param-section">
        <div class="param-section-head param-section-head-flex">
          <span>特殊演出・ギミック</span>
          <span class="api-badge">Script API</span>
        </div>
        <div class="param-section-body">
          <div class="p-feature-head">
            <span class="p-feature-title">オーラパーティクル</span>
            <label class="toggle-switch"><input type="checkbox" id="pAuraOn" ${sc.aura.enabled ? 'checked' : ''}><span class="toggle-slider"></span></label>
          </div>
          <div class="p-sub-box ${sc.aura.enabled ? '' : 'hidden'}" id="pAuraBox">
            <div class="p-row-col">
              <label class="p-label" for="pAuraSelect">パーティクル種別</label>
              <select class="vs-select" id="pAuraSelect">
                ${PARTICLE_PRESETS.map((p) => `<option value="${p.id}" ${sc.aura.particleId === p.id ? 'selected' : ''}>${escapeHtml(p.label)}</option>`).join('')}
                <option value="__custom__" ${!auraKnown ? 'selected' : ''}>カスタム入力...</option>
              </select>
              <input type="text" class="vs-input p-text-wide mono ${auraKnown ? 'hidden' : ''}" id="pAuraCustom" value="${escapeHtml(sc.aura.particleId)}" placeholder="minecraft:basic_flame_particle">
            </div>
            <div class="p-row">
              <label class="p-label" for="pAuraInterval">発生間隔 (tick)</label>
              <div class="p-num-wrap">
                <input type="number" class="vs-input p-num" id="pAuraInterval" min="1" step="1" value="${sc.aura.intervalTicks}">
                <span class="p-unit" id="pAuraSecLabel">${auraSec}秒</span>
              </div>
            </div>
            <div class="p-row">
              <label class="p-label" for="pAuraCount">1回の発生数</label>
              <div class="p-num-wrap">
                <input type="number" class="vs-input p-num" id="pAuraCount" min="1" max="30" step="1" value="${sc.aura.count}">
                <span class="p-unit">個</span>
              </div>
            </div>
            <div class="p-row">
              <label class="p-label" for="pAuraRadius">広がり半径</label>
              <input type="number" class="vs-input p-num" id="pAuraRadius" min="0" step="0.1" value="${sc.aura.radius}">
            </div>
            <div class="p-note">※20 tick = 1秒です。</div>
          </div>

          <div class="p-divider"></div>

          <div class="p-feature-head">
            <span class="p-feature-title">HP低下時に手下召喚</span>
            <label class="toggle-switch"><input type="checkbox" id="pMinionOn" ${sc.minions.enabled ? 'checked' : ''}><span class="toggle-slider"></span></label>
          </div>
          <div class="p-sub-box ${sc.minions.enabled ? '' : 'hidden'}" id="pMinionBox">
            <div class="p-row">
              <label class="p-label" for="pMinionHp">発動HP (%)</label>
              <div class="p-num-wrap">
                <input type="number" class="vs-input p-num" id="pMinionHp" min="1" max="99" step="1" value="${sc.minions.thresholdPercent}">
                <span class="p-unit">%</span>
              </div>
            </div>
            <div class="p-row">
              <label class="p-label" for="pMinionCount">召喚する数</label>
              <div class="p-num-wrap">
                <input type="number" class="vs-input p-num" id="pMinionCount" min="1" max="20" step="1" value="${sc.minions.spawnCount}">
                <span class="p-unit">体</span>
              </div>
            </div>
            <div class="p-row-col">
              <label class="p-label" for="pMinionSelect">手下の種類</label>
              <select class="vs-select" id="pMinionSelect">
                ${minionPresets.map((p) => `<option value="${p.id}" ${sc.minions.entityId === p.id ? 'selected' : ''}>${escapeHtml(p.label)}</option>`).join('')}
                <option value="__custom__" ${!minionKnown ? 'selected' : ''}>カスタム入力...</option>
              </select>
              <input type="text" class="vs-input p-text-wide mono ${minionKnown ? 'hidden' : ''}" id="pMinionCustom" value="${escapeHtml(sc.minions.entityId)}" placeholder="${isZombie ? 'minecraft:zombie' : 'minecraft:skeleton'}">
            </div>
            <div class="p-row">
              <span class="p-label">本体を倒すとまとめて倒れる</span>
              <label class="toggle-switch"><input type="checkbox" id="pMinionKill" ${sc.minions.killWithBoss ? 'checked' : ''}><span class="toggle-slider"></span></label>
            </div>
            <div class="p-note">※1体につき1回だけ召喚。手下は孫召喚しません。一撃死では発動しません。</div>
          </div>

          <div class="p-note">※ONにすると <code>scripts/main.js</code> を自動生成し、<code>manifest.json</code> に Script API 設定を追加します。</div>
        </div>
      </div>

      <div class="param-section">
        <div class="param-section-head">攻撃対象</div>
        <div class="param-section-body">
          <div class="target-chips">
            ${targets.length
              ? targets.map((t) => `<span class="target-chip">${escapeHtml(targetLabel(t))}<button type="button" data-del-target="${escapeHtml(t)}" title="削除">×</button></span>`).join('')
              : '<span class="loot-subnote">攻撃対象なし</span>'
            }
          </div>
          <div class="add-row">
            <select class="vs-select" id="pTargetSelect">
              ${TARGET_PRESETS.map((t) => `<option value="${t.id}">${escapeHtml(t.label)} (${t.id})</option>`).join('')}
            </select>
            <button class="mini-btn" id="btnAddTarget" type="button">追加</button>
          </div>
          <div class="add-row">
            <input type="text" class="vs-input mono" id="pTargetCustom" placeholder="自由入力 (例: dolphin)">
            <button class="mini-btn" id="btnAddTargetCustom" type="button">追加</button>
          </div>
        </div>
      </div>

      <div class="param-section">
        <div class="param-section-head">ドロップアイテム</div>
        <div class="param-section-body">
          <div class="loot-list" id="lootList"></div>
          <button class="btn-add-loot" id="btnAddLoot" type="button">＋ ドロップを追加</button>
        </div>
      </div>
    `;

    root.innerHTML = html;
    renderLootListUI();
    bindParameterEvents();
  }

  function renderLootListUI() {
    const list = $('lootList');
    if (!list) return;
    list.innerHTML = state.lootRows.map((row, idx) => {
      const known = LOOT_ITEM_PRESETS.some((p) => p.id === row.id);
      return `
        <div class="loot-item-card" data-idx="${idx}">
          <div class="loot-top">
            <select class="vs-select loot-sel" data-idx="${idx}">
              ${LOOT_ITEM_PRESETS.map((p) => `<option value="${p.id}" ${row.id === p.id ? 'selected' : ''}>${escapeHtml(p.label)}</option>`).join('')}
              <option value="__custom__" ${!known ? 'selected' : ''}>カスタム入力...</option>
            </select>
            <button class="loot-del" type="button" data-del-loot="${idx}" title="削除">×</button>
          </div>
          <input type="text" class="vs-input mono loot-custom ${known ? 'hidden' : ''}" data-idx="${idx}" value="${escapeHtml(row.id)}" placeholder="minecraft:diamond">
          <div class="loot-nums">
            <label class="loot-num-box">最小個数<input type="number" class="vs-input loot-min" data-idx="${idx}" min="0" step="1" value="${row.min}"></label>
            <label class="loot-num-box">最大個数<input type="number" class="vs-input loot-max" data-idx="${idx}" min="0" step="1" value="${row.max}"></label>
            <label class="loot-num-box">確率 (%)<input type="number" class="vs-input loot-chance" data-idx="${idx}" min="0" max="100" step="0.1" value="${row.chance}"></label>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('.loot-sel').forEach((sel) => {
      sel.addEventListener('change', () => {
        const i = Number(sel.dataset.idx);
        const customInput = list.querySelector(`.loot-custom[data-idx="${i}"]`);
        if (sel.value === '__custom__') {
          customInput.classList.remove('hidden');
          customInput.focus();
        } else {
          customInput.classList.add('hidden');
          state.lootRows[i].id = sel.value;
          customInput.value = sel.value;
          commitLootChanges();
        }
      });
    });

    list.querySelectorAll('.loot-custom').forEach((inp) => {
      inp.addEventListener('change', () => {
        const i = Number(inp.dataset.idx);
        const v = inp.value.trim();
        if (v) {
          state.lootRows[i].id = v;
          commitLootChanges();
        }
      });
    });

    list.querySelectorAll('.loot-min').forEach((inp) => {
      inp.addEventListener('change', () => {
        const i = Number(inp.dataset.idx);
        const v = Math.max(0, Math.floor(Number(inp.value) || 0));
        state.lootRows[i].min = v;
        if (state.lootRows[i].max < v) state.lootRows[i].max = v;
        renderLootListUI();
        commitLootChanges();
      });
    });

    list.querySelectorAll('.loot-max').forEach((inp) => {
      inp.addEventListener('change', () => {
        const i = Number(inp.dataset.idx);
        const v = Math.max(state.lootRows[i].min, Math.floor(Number(inp.value) || 0));
        state.lootRows[i].max = v;
        inp.value = v;
        commitLootChanges();
      });
    });

    list.querySelectorAll('.loot-chance').forEach((inp) => {
      inp.addEventListener('change', () => {
        const i = Number(inp.dataset.idx);
        const v = Math.max(0, Math.min(100, Number(inp.value) || 0));
        state.lootRows[i].chance = v;
        inp.value = v;
        commitLootChanges();
      });
    });

    list.querySelectorAll('[data-del-loot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.delLoot);
        state.lootRows.splice(i, 1);
        renderLootListUI();
        commitLootChanges();
      });
    });
  }

  function bindNum(id, handler) {
    const el = $(id);
    if (!el) return;
    el.addEventListener('change', () => {
      const val = Number(el.value);
      if (Number.isFinite(val)) handler(val, el);
    });
  }

  function bindParameterEvents() {
    const pName = $('pName');
    if (pName) {
      pName.addEventListener('change', () => {
        const v = pName.value.trim();
        if (v) applyMobName(v);
      });
    }

    bindNum('pHealth', (v, el) => {
      const hp = Math.max(1, Math.floor(v));
      el.value = hp;
      mutateBehavior((ent) => {
        ent.components['minecraft:health'] = { value: hp, max: hp };
      });
    });

    bindNum('pScale', (v, el) => {
      const sc = Math.max(0.1, v);
      el.value = sc;
      mutateBehavior((ent) => {
        if (state.mobType === 'zombie') {
          ent.component_groups['minecraft:zombie_adult'] = ent.component_groups['minecraft:zombie_adult'] || {};
          ent.component_groups['minecraft:zombie_adult']['minecraft:scale'] = { value: sc };
        } else {
          ent.components['minecraft:scale'] = { value: sc };
        }
      });
    });

    const pBurnsDay = $('pBurnsDay');
    if (pBurnsDay) {
      pBurnsDay.addEventListener('change', () => {
        mutateBehavior((ent) => {
          if (pBurnsDay.checked) ent.components['minecraft:burns_in_daylight'] = {};
          else delete ent.components['minecraft:burns_in_daylight'];
        });
      });
    }

    const pPickup = $('pPickup');
    if (pPickup) {
      pPickup.addEventListener('change', () => {
        mutateBehavior((ent) => {
          if (pPickup.checked) {
            ent.components['minecraft:behavior.pickup_items'] = state.backupPickup
              ? cloneJson(state.backupPickup)
              : cloneJson(DEFAULT_PICKUP);
          } else {
            if (ent.components['minecraft:behavior.pickup_items']) {
              state.backupPickup = cloneJson(ent.components['minecraft:behavior.pickup_items']);
            }
            delete ent.components['minecraft:behavior.pickup_items'];
          }
        });
      });
    }

    bindNum('pZombieAtk', (v, el) => {
      const dmg = Math.max(0, Math.floor(v));
      el.value = dmg;
      mutateBehavior((ent) => {
        ent.components['minecraft:attack'] = { ...(ent.components['minecraft:attack'] || {}), damage: dmg };
      });
    });

    bindNum('pZombieSpd', (v, el) => {
      const spd = Math.max(0, v);
      el.value = spd;
      mutateBehavior((ent) => {
        ent.component_groups['minecraft:zombie_adult'] = ent.component_groups['minecraft:zombie_adult'] || {};
        ent.component_groups['minecraft:zombie_adult']['minecraft:movement'] = { value: spd };
      });
    });

    const pBreakDoor = $('pBreakDoor');
    if (pBreakDoor) {
      pBreakDoor.addEventListener('change', () => {
        mutateBehavior((ent) => {
          ent.components['minecraft:navigation.walk'] = ent.components['minecraft:navigation.walk'] || {};
          ent.components['minecraft:navigation.walk'].can_break_doors = pBreakDoor.checked;
          if (pBreakDoor.checked) ent.components['minecraft:annotation.break_door'] = {};
          else delete ent.components['minecraft:annotation.break_door'];
        });
      });
    }

    const pDrowned = $('pDrowned');
    if (pDrowned) {
      pDrowned.addEventListener('change', () => {
        mutateBehavior((ent) => {
          if (pDrowned.checked) {
            ent.components['minecraft:environment_sensor'] = state.backupDrownedCompSensor
              ? cloneJson(state.backupDrownedCompSensor)
              : cloneJson(DEFAULT_DROWNED_COMPONENT_SENSOR);
            ent.component_groups['minecraft:look_to_start_drowned_transformation'] = ent.component_groups['minecraft:look_to_start_drowned_transformation'] || {};
            ent.component_groups['minecraft:look_to_start_drowned_transformation']['minecraft:environment_sensor'] = state.backupDrownedGroupSensor
              ? cloneJson(state.backupDrownedGroupSensor)
              : cloneJson(DEFAULT_DROWNED_GROUP_SENSOR);
          } else {
            if (ent.components['minecraft:environment_sensor']) {
              state.backupDrownedCompSensor = cloneJson(ent.components['minecraft:environment_sensor']);
              delete ent.components['minecraft:environment_sensor'];
            }
            const g = ent.component_groups['minecraft:look_to_start_drowned_transformation'];
            if (g && g['minecraft:environment_sensor']) {
              state.backupDrownedGroupSensor = cloneJson(g['minecraft:environment_sensor']);
              delete g['minecraft:environment_sensor'];
            }
          }
        });
      });
    }

    bindNum('pSkelSpd', (v, el) => {
      const spd = Math.max(0, v);
      el.value = spd;
      mutateBehavior((ent) => {
        ent.components['minecraft:movement'] = { value: spd };
      });
    });

    const commitSkelBurst = () => {
      const mnEl = $('pShotMin');
      const mxEl = $('pShotMax');
      const shotsEl = $('pBurstShots');
      const biEl = $('pBurstInterval');
      const mn = Math.max(0, safeNum(mnEl ? mnEl.value : 1, 1));
      const mx = Math.max(mn, safeNum(mxEl ? mxEl.value : mn, Math.max(mn, 3)));
      const shots = Math.max(1, Math.floor(safeNum(shotsEl ? shotsEl.value : 1, 1)));
      const bi = Math.max(0.05, safeNum(biEl ? biEl.value : 0.2, 0.2));
      if (mnEl) mnEl.value = mn;
      if (mxEl) mxEl.value = mx;
      if (shotsEl) shotsEl.value = shots;
      if (biEl) {
        biEl.value = bi;
        biEl.disabled = shots <= 1;
      }
      updateBurstAndInterval({ minInterval: mn, maxInterval: mx, burstShots: shots, burstInterval: bi });
    };

    bindNum('pShotMin', (v, el) => {
      el.value = Math.max(0, v);
      commitSkelBurst();
    });

    bindNum('pShotMax', (v, el) => {
      const mnEl = $('pShotMin');
      const mn = Math.max(0, Number(mnEl ? mnEl.value : 0));
      el.value = Math.max(mn, v);
      commitSkelBurst();
    });

    bindNum('pBurstShots', (v, el) => {
      el.value = Math.max(1, Math.min(30, Math.floor(v)));
      commitSkelBurst();
    });

    bindNum('pBurstInterval', (v, el) => {
      el.value = Math.max(0.05, v);
      commitSkelBurst();
    });

    bindNum('pShotDist', (v, el) => {
      const dist = Math.max(1, v);
      el.value = dist;
      mutateSkeletonRanged((ra) => {
        ra.attack_radius = dist;
      });
    });

    const pProjSelect = $('pProjSelect');
    const pProjCustom = $('pProjCustom');
    if (pProjSelect && pProjCustom) {
      pProjSelect.addEventListener('change', () => {
        if (pProjSelect.value === '__custom__') {
          pProjCustom.classList.remove('hidden');
          pProjCustom.focus();
        } else {
          pProjCustom.classList.add('hidden');
          pProjCustom.value = pProjSelect.value;
          mutateSkeletonRanged((_, shooter) => { shooter.def = pProjSelect.value; });
        }
      });
      pProjCustom.addEventListener('change', () => {
        const val = pProjCustom.value.trim();
        if (val) mutateSkeletonRanged((_, shooter) => { shooter.def = val; });
      });
    }

    bindNum('pSkelMelee', (v, el) => {
      const dmg = Math.max(0, Math.floor(v));
      el.value = dmg;
      mutateBehavior((ent) => {
        ent.component_groups['minecraft:melee_attack'] = ent.component_groups['minecraft:melee_attack'] || {};
        ent.component_groups['minecraft:melee_attack']['minecraft:attack'] = { damage: dmg };
      });
    });

    const pFleeSun = $('pFleeSun');
    if (pFleeSun) {
      pFleeSun.addEventListener('change', () => {
        mutateBehavior((ent) => {
          ent.components['minecraft:navigation.walk'] = ent.components['minecraft:navigation.walk'] || {};
          ent.components['minecraft:navigation.walk'].avoid_sun = pFleeSun.checked;
          if (pFleeSun.checked) {
            ent.components['minecraft:behavior.flee_sun'] = state.backupFleeSun
              ? cloneJson(state.backupFleeSun)
              : cloneJson(DEFAULT_FLEE_SUN);
          } else {
            if (ent.components['minecraft:behavior.flee_sun']) {
              state.backupFleeSun = cloneJson(ent.components['minecraft:behavior.flee_sun']);
            }
            delete ent.components['minecraft:behavior.flee_sun'];
          }
        });
      });
    }

    document.querySelectorAll('[data-del-target]').forEach((btn) => {
      btn.addEventListener('click', () => removeTargetFamily(btn.dataset.delTarget));
    });
    const btnAddTarget = $('btnAddTarget');
    if (btnAddTarget) {
      btnAddTarget.addEventListener('click', () => addTargetFamily($('pTargetSelect').value));
    }
    const btnAddTargetCustom = $('btnAddTargetCustom');
    if (btnAddTargetCustom) {
      btnAddTargetCustom.addEventListener('click', () => {
        const inp = $('pTargetCustom');
        if (inp.value.trim()) {
          addTargetFamily(inp.value.trim());
          inp.value = '';
        }
      });
    }

    // 索敵距離
    bindNum('pFollowRange', (v, el) => {
      const dist = Math.max(1, Math.floor(v));
      el.value = dist;
      setFollowRange(dist);
    });

    // ボスバー
    const pBossOn = $('pBossOn');
    if (pBossOn) {
      pBossOn.addEventListener('change', () => {
        updateBossBar({ enabled: pBossOn.checked });
        renderParameterPanel();
      });
    }
    const pBossName = $('pBossName');
    if (pBossName) {
      pBossName.addEventListener('change', () => {
        updateBossBar({
          enabled: true,
          name: pBossName.value.trim() || getCurrentMobName() || state.entityShortName
        });
      });
    }
    bindNum('pBossRange', (v, el) => {
      const r = Math.max(1, Math.floor(v));
      el.value = r;
      updateBossBar({ enabled: true, hudRange: r });
    });
    const pBossDarken = $('pBossDarken');
    if (pBossDarken) {
      pBossDarken.addEventListener('change', () => {
        updateBossBar({ enabled: true, darkenSky: pBossDarken.checked });
      });
    }

    // 飛びかかり
    const pLeapOn = $('pLeapOn');
    if (pLeapOn) {
      pLeapOn.addEventListener('change', () => {
        updateLeap({ enabled: pLeapOn.checked });
        renderParameterPanel();
      });
    }
    bindNum('pLeapYd', (v, el) => {
      const yd = Math.max(0.1, v);
      el.value = yd;
      updateLeap({ enabled: true, yd });
    });
    const pLeapGround = $('pLeapGround');
    if (pLeapGround) {
      pLeapGround.addEventListener('change', () => {
        updateLeap({ enabled: true, mustBeOnGround: pLeapGround.checked });
      });
    }

    // Script API: オーラパーティクル
    const ensureScriptCfg = () => {
      if (!state.scriptConfig) state.scriptConfig = defaultScriptConfig(state.mobType, state.entityId);
      return state.scriptConfig;
    };

    const pAuraOn = $('pAuraOn');
    if (pAuraOn) {
      pAuraOn.addEventListener('change', () => {
        const sc = ensureScriptCfg();
        sc.aura.enabled = pAuraOn.checked;
        updateScriptFiles({ focusTab: pAuraOn.checked });
        renderParameterPanel();
      });
    }
    const pAuraSelect = $('pAuraSelect');
    const pAuraCustom = $('pAuraCustom');
    if (pAuraSelect && pAuraCustom) {
      pAuraSelect.addEventListener('change', () => {
        if (pAuraSelect.value === '__custom__') {
          pAuraCustom.classList.remove('hidden');
          pAuraCustom.focus();
        } else {
          pAuraCustom.classList.add('hidden');
          pAuraCustom.value = pAuraSelect.value;
          ensureScriptCfg().aura.particleId = pAuraSelect.value;
          updateScriptFiles({ focusTab: true });
        }
      });
      pAuraCustom.addEventListener('change', () => {
        const val = pAuraCustom.value.trim();
        if (val) {
          ensureScriptCfg().aura.particleId = val;
          updateScriptFiles({ focusTab: true });
        }
      });
    }
    bindNum('pAuraInterval', (v, el) => {
      const ticks = Math.max(1, Math.floor(v));
      el.value = ticks;
      ensureScriptCfg().aura.intervalTicks = ticks;
      const lbl = $('pAuraSecLabel');
      if (lbl) lbl.textContent = `${Math.round((ticks / 20) * 100) / 100}秒`;
      updateScriptFiles({ focusTab: true });
    });
    bindNum('pAuraCount', (v, el) => {
      const cnt = Math.max(1, Math.min(30, Math.floor(v)));
      el.value = cnt;
      ensureScriptCfg().aura.count = cnt;
      updateScriptFiles({ focusTab: true });
    });
    bindNum('pAuraRadius', (v, el) => {
      const rad = Math.max(0, v);
      el.value = rad;
      ensureScriptCfg().aura.radius = rad;
      updateScriptFiles({ focusTab: true });
    });

    // Script API: HP低下時に手下召喚
    const pMinionOn = $('pMinionOn');
    if (pMinionOn) {
      pMinionOn.addEventListener('change', () => {
        const sc = ensureScriptCfg();
        sc.minions.enabled = pMinionOn.checked;
        updateScriptFiles({ focusTab: pMinionOn.checked });
        renderParameterPanel();
      });
    }
    bindNum('pMinionHp', (v, el) => {
      const pct = Math.max(1, Math.min(99, Math.floor(v)));
      el.value = pct;
      ensureScriptCfg().minions.thresholdPercent = pct;
      updateScriptFiles({ focusTab: true });
    });
    bindNum('pMinionCount', (v, el) => {
      const cnt = Math.max(1, Math.min(20, Math.floor(v)));
      el.value = cnt;
      ensureScriptCfg().minions.spawnCount = cnt;
      updateScriptFiles({ focusTab: true });
    });
    const pMinionSelect = $('pMinionSelect');
    const pMinionCustom = $('pMinionCustom');
    if (pMinionSelect && pMinionCustom) {
      pMinionSelect.addEventListener('change', () => {
        if (pMinionSelect.value === '__custom__') {
          pMinionCustom.classList.remove('hidden');
          pMinionCustom.focus();
        } else {
          pMinionCustom.classList.add('hidden');
          pMinionCustom.value = pMinionSelect.value;
          ensureScriptCfg().minions.entityId = pMinionSelect.value;
          updateScriptFiles({ focusTab: true });
        }
      });
      pMinionCustom.addEventListener('change', () => {
        const val = pMinionCustom.value.trim();
        if (val) {
          ensureScriptCfg().minions.entityId = val;
          updateScriptFiles({ focusTab: true });
        }
      });
    }
    const pMinionKill = $('pMinionKill');
    if (pMinionKill) {
      pMinionKill.addEventListener('change', () => {
        ensureScriptCfg().minions.killWithBoss = pMinionKill.checked;
        updateScriptFiles({ focusTab: true });
      });
    }

    const btnAddLoot = $('btnAddLoot');
    if (btnAddLoot) {
      btnAddLoot.addEventListener('click', () => {
        state.lootRows.push({
          id: 'minecraft:diamond',
          min: 1,
          max: 1,
          chance: 100,
          killedByPlayer: false
        });
        renderLootListUI();
        commitLootChanges();
      });
    }
  }

  function openExportModal() {
    if (!state.loaded) return;
    if (state.jsonErrors.size > 0) {
      alert('JSON構文エラーがあるため書き出しできません。先にエラーを修正してください。');
      return;
    }

    const bp = getJson(state.bpManifestPath);
    const rp = getJson(state.rpManifestPath);

    const bpVer = bp.header && Array.isArray(bp.header.version) ? bp.header.version : [1, 0, 0];
    const rpVer = rp.header && Array.isArray(rp.header.version) ? rp.header.version : [1, 0, 0];

    const setVal = (id, v) => { const el = $(id); if (el) el.value = v; };

    setVal('expBpName', (bp.header && bp.header.name) || '');
    setVal('expBpDesc', (bp.header && bp.header.description) || '');
    setVal('expBpVer0', bpVer[0] ?? 1);
    setVal('expBpVer1', bpVer[1] ?? 0);
    setVal('expBpVer2', bpVer[2] ?? 0);
    setVal('expBpUuid', (bp.header && bp.header.uuid) || ZipIO.uuidv4());
    const dataMod = (bp.modules || []).find((m) => m.type === 'data') || (bp.modules && bp.modules[0]);
    setVal('expBpModUuid', (dataMod && dataMod.uuid) || ZipIO.uuidv4());

    const scriptMod = (bp.modules || []).find((m) => m.type === 'script');
    const serverDep = (bp.dependencies || []).find((d) => d.module_name === '@minecraft/server');
    if (scriptMod) {
      state.scriptModUuid = scriptMod.uuid || state.scriptModUuid || ZipIO.uuidv4();
      setVal('expScriptModUuid', state.scriptModUuid);
    }
    if (serverDep && serverDep.version) {
      state.scriptServerDepVer = serverDep.version;
      setVal('expServerDepVer', serverDep.version);
    }

    setVal('expRpName', (rp.header && rp.header.name) || '');
    setVal('expRpDesc', (rp.header && rp.header.description) || '');
    setVal('expRpVer0', rpVer[0] ?? 1);
    setVal('expRpVer1', rpVer[1] ?? 0);
    setVal('expRpVer2', rpVer[2] ?? 0);
    setVal('expRpUuid', (rp.header && rp.header.uuid) || ZipIO.uuidv4());
    const resMod = (rp.modules || []).find((m) => m.type === 'resources') || (rp.modules && rp.modules[0]);
    setVal('expRpModUuid', (resMod && resMod.uuid) || ZipIO.uuidv4());

    const modal = $('exportModal');
    if (modal) modal.classList.remove('hidden');
  }

  function closeExportModal() {
    const modal = $('exportModal');
    if (modal) modal.classList.add('hidden');
  }

  async function performExport() {
    if (!state.loaded) return;
    const getVal = (id, fallback = '') => { const el = $(id); return el ? el.value.trim() : fallback; };
    const getInt = (id, fallback = 0) => { const el = $(id); const n = Math.floor(Number(el ? el.value : fallback)); return Number.isFinite(n) && n >= 0 ? n : fallback; };

    const bpName = getVal('expBpName');
    const bpDesc = getVal('expBpDesc');
    const bpVer = [getInt('expBpVer0', 1), getInt('expBpVer1', 0), getInt('expBpVer2', 0)];
    const bpUuid = getVal('expBpUuid');
    const bpModUuid = getVal('expBpModUuid');

    const rpName = getVal('expRpName');
    const rpDesc = getVal('expRpDesc');
    const rpVer = [getInt('expRpVer0', 1), getInt('expRpVer1', 0), getInt('expRpVer2', 0)];
    const rpUuid = getVal('expRpUuid');
    const rpModUuid = getVal('expRpModUuid');

    for (const [label, u] of [
      ['BP Header UUID', bpUuid],
      ['BP Module UUID', bpModUuid],
      ['RP Header UUID', rpUuid],
      ['RP Module UUID', rpModUuid]
    ]) {
      if (u && !UUID_RE.test(u)) {
        alert(`${label} の形式が正しくありません。`);
        return;
      }
    }

    const bp = getJson(state.bpManifestPath);
    const rp = getJson(state.rpManifestPath);

    bp.header = bp.header || {};
    if (bpName) bp.header.name = bpName;
    bp.header.description = bpDesc;
    bp.header.version = bpVer;
    if (bpUuid) bp.header.uuid = bpUuid;
    bp.modules = Array.isArray(bp.modules) ? bp.modules : [];
    const dataMod = bp.modules.find((m) => m.type === 'data') || bp.modules[0];
    if (dataMod) {
      if (bpModUuid) dataMod.uuid = bpModUuid;
      dataMod.version = cloneJson(bpVer);
    }

    rp.header = rp.header || {};
    if (rpName) rp.header.name = rpName;
    rp.header.description = rpDesc;
    rp.header.version = rpVer;
    if (rpUuid) rp.header.uuid = rpUuid;
    rp.modules = Array.isArray(rp.modules) ? rp.modules : [];
    const resMod = rp.modules.find((m) => m.type === 'resources') || rp.modules[0];
    if (resMod) {
      if (rpModUuid) resMod.uuid = rpModUuid;
      resMod.version = cloneJson(rpVer);
    }

    // BP → RP の依存関係を同期
    bp.dependencies = Array.isArray(bp.dependencies) ? bp.dependencies : [];
    const rpDep = bp.dependencies.find((d) => d.uuid && !d.module_name);
    if (rpDep) {
      if (rpUuid) rpDep.uuid = rpUuid;
      rpDep.version = cloneJson(rpVer);
    } else if (rpUuid) {
      bp.dependencies.push({ uuid: rpUuid, version: cloneJson(rpVer) });
    }

    // Script API モジュールがある場合はバージョンも同期
    const scriptMod = bp.modules.find((m) => m.type === 'script');
    if (scriptMod) {
      const sUuid = getVal('expScriptModUuid', state.scriptModUuid);
      if (sUuid && UUID_RE.test(sUuid)) scriptMod.uuid = sUuid;
      scriptMod.version = cloneJson(bpVer);
    }

    setFileText(state.bpManifestPath, formatJson(bp), { focusTab: false });
    setFileText(state.rpManifestPath, formatJson(rp), { focusTab: false });

    const outEntries = new Map();
    for (const [path, entry] of state.vfs.entries()) {
      if (entry.type === 'text') outEntries.set(path, encoder.encode(entry.text));
      else if (entry.bytes) outEntries.set(path, entry.bytes);
    }

    const baseFile = (state.entityShortName || 'custom_addon').replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `${baseFile}.mcaddon`;

    try {
      let blob;
      if (typeof ZipIO.writeZip === 'function') {
        blob = await ZipIO.writeZip(outEntries);
      } else if (typeof ZipIO.createZip === 'function') {
        blob = await ZipIO.createZip(outEntries);
      } else if (typeof ZipIO.buildZip === 'function') {
        blob = await ZipIO.buildZip(outEntries);
      } else {
        throw new Error('ZipIO に書き出し用メソッドが見つかりませんでした。');
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      closeExportModal();
    } catch (err) {
      alert('書き出しエラー: ' + err.message);
    }
  }

  async function readZipFile(file) {
    try {
      const buf = await file.arrayBuffer();
      let entries;
      if (typeof ZipIO.readZip === 'function') entries = await ZipIO.readZip(buf);
      else if (typeof ZipIO.parseZip === 'function') entries = await ZipIO.parseZip(buf);
      else throw new Error('ZipIO の読み込みメソッドが見つかりませんでした。');
      await handleIncomingEntries(entries, file.name);
    } catch (err) {
      alert('ZIP読み込みエラー: ' + err.message);
    }
  }

  async function readFolderFiles(fileList) {
    const entries = new Map();
    for (const f of fileList) {
      const rel = (f.webkitRelativePath || f.name).replace(/\\/g, '/');
      entries.set(rel, new Uint8Array(await f.arrayBuffer()));
    }
    if (entries.size > 0) {
      const firstRoot = Array.from(entries.keys())[0].split('/')[0] || 'folder';
      await handleIncomingEntries(entries, firstRoot);
    }
  }

  function bindClick(id, fn) {
    const el = $(id);
    if (el) el.addEventListener('click', fn);
  }

  function init() {
    // ゾンビ・スケルトンのアイコンをセット
    if (window.MOB_ICONS) {
      const zImg = $('iconZombie') || $('pickZombieIcon');
      const sImg = $('iconSkeleton') || $('pickSkeletonIcon');
      if (zImg && window.MOB_ICONS.zombie) zImg.src = window.MOB_ICONS.zombie;
      if (sImg && window.MOB_ICONS.skeleton) sImg.src = window.MOB_ICONS.skeleton;

      document.querySelectorAll('img[data-mob-icon="zombie"]').forEach((img) => {
        img.src = window.MOB_ICONS.zombie;
      });
      document.querySelectorAll('img[data-mob-icon="skeleton"]').forEach((img) => {
        img.src = window.MOB_ICONS.skeleton;
      });
    }

    // 3D ビューア初期化（存在する場合）
    const canvas = $('viewerCanvas') || $('mobCanvas');
    if (canvas && typeof MobViewer === 'function') {
      try {
        viewer = new MobViewer(canvas);
      } catch (_) {}
    }

    // ファイルを開く（ZIP / mcaddon）
    const zipInput = $('zipInput') || $('fileInputZip');
    bindClick('btnOpenZip', () => zipInput && zipInput.click());
    bindClick('btnWelcomeZip', () => zipInput && zipInput.click());
    if (zipInput) {
      zipInput.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (f) readZipFile(f);
        e.target.value = '';
      });
    }

    // フォルダを開く
    const folderInput = $('folderInput') || $('fileInputFolder');
    bindClick('btnOpenFolder', () => folderInput && folderInput.click());
    bindClick('btnWelcomeFolder', () => folderInput && folderInput.click());
    if (folderInput) {
      folderInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length) readFolderFiles(e.target.files);
        e.target.value = '';
      });
    }

    // モブ種別選択モーダル
    bindClick('btnPickZombie', () => finalizeLoad('zombie'));
    bindClick('btnPickSkeleton', () => finalizeLoad('skeleton'));
    bindClick('btnCancelPick', () => {
      const m = $('mobPickerModal');
      if (m) m.classList.add('hidden');
    });

    // エディタ手入力トグル
    bindClick('btnToggleEdit', () => {
      const entry = state.activePath ? state.vfs.get(state.activePath) : null;
      if (!entry || entry.type !== 'text') return;
      state.editMode = !state.editMode;
      renderEditor();
    });

    // 手入力イベントとスクロール同期
    const ta = $('editorTextarea');
    const hl = $('editorHighlightLayer');
    const gt = $('editorGutter');
    if (ta) {
      ta.addEventListener('input', handleManualInput);
      ta.addEventListener('scroll', () => {
        if (hl) {
          hl.scrollTop = ta.scrollTop;
          hl.scrollLeft = ta.scrollLeft;
        }
        if (gt) gt.scrollTop = ta.scrollTop;
      });
    }

    // 画像ズームボタン
    document.querySelectorAll('.img-zoom-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.imgZoom = Number(btn.dataset.zoom) || 4;
        applyImageZoom();
      });
    });

    // 書き出しモーダル
    bindClick('btnExport', openExportModal);
    bindClick('btnCancelExport', closeExportModal);
    bindClick('btnCloseExport', closeExportModal);
    bindClick('btnDoExport', performExport);

    // UUID 再生成ボタン
    document.querySelectorAll('[data-regen-uuid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = $(btn.dataset.regenUuid);
        if (target) target.value = ZipIO.uuidv4();
      });
    });

    // ドラッグ＆ドロップ読込
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && /\.(zip|mcaddon|mcpack)$/i.test(f.name)) readZipFile(f);
    });

    updateEditModeUI();
    renderParameterPanel();
    updateStatusBar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
