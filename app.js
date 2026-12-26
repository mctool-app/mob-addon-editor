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

  function highlightLine(path, line) {
    if (/\.json$/i.test(path)) return highlightJson(line);
    if (/\.lang$/i.test(path)) return highlightLangLine(line);
    return escapeHtml(line);
  }

  function highlightWhole(path, text) {
    if (/\.json$/i.test(path)) return highlightJson(text);
    if (/\.lang$/i.test(path)) return text.split('\n').map(highlightLangLine).join('\n');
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

    return {
      bpRoot, rpRoot, bpManifestPath, rpManifestPath,
      behaviorPath, clientEntityPath, geoPath, texturePath,
      enLangPath, jaLangPath, languagesJsonPath,
      lootRelPath, lootFullPath, lootCustomized,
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
      $('editorReadonly').innerHTML = '';
      $('editorGutter').innerHTML = '';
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
      ro.innerHTML = lines.map((line, idx) => {
        const ln = idx + 1;
        const glow = glowSet.has(ln) ? ' line-glow' : '';
        return `<div class="code-line${glow}" data-line="${ln}">${highlightLine(path, line)}</div>`;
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
      : (/\.lang$/i.test(p) ? 'LANG' : (/\.png$/i.test(p) ? 'PNG' : '-'));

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
      const dist = comp.entity_types[0] && comp.entity_types[0].max_dist
        ? comp.entity_types[0].max_dist
        : (state.mobType === 'zombie' ? 35 : 16);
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
    const sRanged = comps['minecraft:behavior.ranged_attack'] || {};
    const sIntMin = sRanged.attack_interval_min ?? 1;
    const sIntMax = sRanged.attack_interval_max ?? 3;
    const sDist = sRanged.attack_radius ?? 15;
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

    bindNum('pShotMin', (v, el) => {
      const mn = Math.max(0, v);
      el.value = mn;
      const mxEl = $('pShotMax');
      const mx = Math.max(mn, Number(mxEl ? mxEl.value : mn));
      if (mxEl && Number(mxEl.value) < mn) mxEl.value = mx;
      mutateSkeletonRanged((ra) => {
        ra.attack_interval_min = mn;
        ra.attack_interval_max = mx;
      });
    });

    bindNum('pShotMax', (v, el) => {
      const mnEl = $('pShotMin');
      const mn = Math.max(0, Number(mnEl ? mnEl.value : 0));
      const mx = Math.max(mn, v);
      el.value = mx;
      mutateSkeletonRanged((ra) => {
        ra.attack_interval_min = mn;
        ra.attack_interval_max = mx;
      });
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

    $('expBpName').value = (bp.header && bp.header.name) || '';
    $('expBpDesc').value = (bp.header && bp.header.description) || '';
    $('expBpVer0').value = bpVer[0] ?? 1;
    $('expBpVer1').value = bpVer[1] ?? 0;
    $('expBpVer2').value = bpVer[2] ?? 0;
    $('expBpUuid').value = (bp.header && bp.header.uuid) || ZipIO.uuidv4();
    $('expBpModUuid').value = (bp.modules && bp.modules[0] && bp.modules[0].uuid) || ZipIO.uuidv4();

    $('expRpName').value = (rp.header && rp.header.name) || '';
    $('expRpDesc').value = (rp.header && rp.header.description) || '';
    $('expRpVer0').value = rpVer[0] ?? 1;
    $('expRpVer1').value = rpVer[1] ?? 0;
    $('expRpVer2').value = rpVer[2] ?? 0;
    $('expRpUuid').value = (rp.header && rp.header.uuid) || ZipIO.uuidv4();
    $('expRpModUuid').value = (rp.modules && rp.modules[0] && rp.modules[0].uuid) || ZipIO.uuidv4();

    const baseFile = ((bp.header && bp.header.name) || state.entityShortName || 'addon').replace(/[\\/:*?"<>|]/g, '_');
    $('expFileName').value = `${baseFile}.mcaddon`;
    $('exportError').classList.add('hidden');
    $('exportModal').classList.remove('hidden');
  }

  function showExportError(msg) {
    const el = $('exportError');
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function confirmExport() {
    const bpName = $('expBpName').value.trim();
    const rpName = $('expRpName').value.trim();
    const bpUuid = $('expBpUuid').value.trim();
    const bpModUuid = $('expBpModUuid').value.trim();
    const rpUuid = $('expRpUuid').value.trim();
    const rpModUuid = $('expRpModUuid').value.trim();

    if (!bpName || !rpName) return showExportError('パック名を入力してください。');
    for (const u of [bpUuid, bpModUuid, rpUuid, rpModUuid]) {
      if (!UUID_RE.test(u)) return showExportError(`UUIDの形式が正しくありません: ${u}`);
    }

    const toInt = (id) => Math.max(0, Math.floor(Number($(id).value) || 0));
    const bpVer = [toInt('expBpVer0'), toInt('expBpVer1'), toInt('expBpVer2')];
    const rpVer = [toInt('expRpVer0'), toInt('expRpVer1'), toInt('expRpVer2')];

    const bp = getJson(state.bpManifestPath);
    const rp = getJson(state.rpManifestPath);

    bp.header = bp.header || {};
    bp.header.name = bpName;
    bp.header.description = $('expBpDesc').value.trim();
    bp.header.version = bpVer;
    bp.header.uuid = bpUuid;
    bp.modules = Array.isArray(bp.modules) && bp.modules.length ? bp.modules : [{ type: 'data' }];
    bp.modules[0].uuid = bpModUuid;
    bp.modules[0].version = bpVer;
    bp.dependencies = [{ uuid: rpUuid, version: rpVer }];

    rp.header = rp.header || {};
    rp.header.name = rpName;
    rp.header.description = $('expRpDesc').value.trim();
    rp.header.version = rpVer;
    rp.header.uuid = rpUuid;
    rp.modules = Array.isArray(rp.modules) && rp.modules.length ? rp.modules : [{ type: 'resources' }];
    rp.modules[0].uuid = rpModUuid;
    rp.modules[0].version = rpVer;

    setFileText(state.bpManifestPath, formatJson(bp), { focusTab: false });
    setFileText(state.rpManifestPath, formatJson(rp), { focusTab: false });

    const outMap = new Map();
    for (const [path, entry] of state.vfs.entries()) {
      outMap.set(path, entry.type === 'text' ? encoder.encode(entry.text) : entry.bytes);
    }

    let fileName = $('expFileName').value.trim() || `${bpName}.mcaddon`;
    if (!/\.(mcaddon|zip)$/i.test(fileName)) fileName += '.mcaddon';

    const blob = ZipIO.writeZip(outMap);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);

    $('exportModal').classList.add('hidden');
  }

  function initSplitters() {
    const left = $('sidebarLeft');
    const right = $('sidebarRight');
    const panel3d = $('panel3D');

    function attachV(splitter, target, isRight) {
      let dragging = false, startX = 0, startW = 0;
      splitter.addEventListener('pointerdown', (e) => {
        dragging = true;
        startX = e.clientX;
        startW = target.getBoundingClientRect().width;
        splitter.classList.add('dragging');
        splitter.setPointerCapture(e.pointerId);
      });
      splitter.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const delta = isRight ? (startX - e.clientX) : (e.clientX - startX);
        const min = isRight ? 260 : 145;
        const max = isRight ? 500 : 380;
        target.style.width = `${Math.max(min, Math.min(max, startW + delta))}px`;
        if (viewer) viewer.resize();
      });
      const stop = () => { dragging = false; splitter.classList.remove('dragging'); };
      splitter.addEventListener('pointerup', stop);
      splitter.addEventListener('pointercancel', stop);
    }

    attachV($('splitterLeft'), left, false);
    attachV($('splitterRight'), right, true);

    const spBottom = $('splitterBottom');
    let dragH = false, startY = 0, startH = 0;
    spBottom.addEventListener('pointerdown', (e) => {
      if (panel3d.classList.contains('collapsed')) return;
      dragH = true;
      startY = e.clientY;
      startH = panel3d.getBoundingClientRect().height;
      spBottom.classList.add('dragging');
      spBottom.setPointerCapture(e.pointerId);
    });
    spBottom.addEventListener('pointermove', (e) => {
      if (!dragH) return;
      const maxH = $('centerArea').getBoundingClientRect().height * 0.7;
      panel3d.style.height = `${Math.max(120, Math.min(maxH, startH + (startY - e.clientY)))}px`;
      if (viewer) viewer.resize();
    });
    const stopH = () => { dragH = false; spBottom.classList.remove('dragging'); };
    spBottom.addEventListener('pointerup', stopH);
    spBottom.addEventListener('pointercancel', stopH);
  }

  function init() {
    $('welcomeZombieIcon').src = window.MOB_ICONS.zombie;
    $('welcomeSkeletonIcon').src = window.MOB_ICONS.skeleton;
    $('pickZombieImg').src = window.MOB_ICONS.zombie;
    $('pickSkeletonImg').src = window.MOB_ICONS.skeleton;

    viewer = new BedrockViewer3D($('viewerCanvas'));
    window.addEventListener('resize', () => viewer && viewer.resize());
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(() => viewer && viewer.resize()).observe($('viewerBody'));
    }

    const triggerFile = () => $('fileInput').click();
    const triggerFolder = () => $('folderInput').click();

    $('btnOpenFile').addEventListener('click', triggerFile);
    $('welcomeOpenFile').addEventListener('click', triggerFile);
    $('actOpen').addEventListener('click', triggerFile);
    $('btnOpenFolder').addEventListener('click', triggerFolder);
    $('welcomeOpenFolder').addEventListener('click', triggerFolder);

    $('fileInput').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        const entries = await ZipIO.readZip(await f.arrayBuffer());
        await handleIncomingEntries(entries, f.name);
      } catch (err) {
        alert('読み込みエラー: ' + err.message);
      }
    });

    $('folderInput').addEventListener('change', async (e) => {
      const files = e.target.files;
      if (!files || !files.length) return;
      const firstRel = files[0].webkitRelativePath || '';
      const label = firstRel.split('/')[0] || 'フォルダ';
      try {
        const entries = await ZipIO.readFileListAsEntries(files);
        e.target.value = '';
        await handleIncomingEntries(entries, label);
      } catch (err) {
        e.target.value = '';
        alert('読み込みエラー: ' + err.message);
      }
    });

    let dragDepth = 0;
    window.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragDepth++;
      $('dropOverlay').classList.remove('hidden');
      $('welcomeDropZone').classList.add('drag-hover');
    });
    window.addEventListener('dragover', (e) => { e.preventDefault(); });
    window.addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) {
        $('dropOverlay').classList.add('hidden');
        $('welcomeDropZone').classList.remove('drag-hover');
      }
    });
    window.addEventListener('drop', async (e) => {
      e.preventDefault();
      dragDepth = 0;
      $('dropOverlay').classList.add('hidden');
      $('welcomeDropZone').classList.remove('drag-hover');
      try {
        const { entries, label } = await ZipIO.readDataTransfer(e.dataTransfer);
        await handleIncomingEntries(entries, label);
      } catch (err) {
        alert('読み込みエラー: ' + err.message);
      }
    });

    $('pickZombie').addEventListener('click', () => finalizeLoad('zombie'));
    $('pickSkeleton').addEventListener('click', () => finalizeLoad('skeleton'));

    $('btnToggleEdit').addEventListener('click', () => {
      if (!state.activePath) return;
      const entry = state.vfs.get(state.activePath);
      if (!entry || entry.type !== 'text') return;
      state.editMode = !state.editMode;
      renderEditor();
      if (state.editMode) $('editorTextarea').focus();
    });

    const ta = $('editorTextarea');
    ta.addEventListener('input', handleManualInput);
    ta.addEventListener('scroll', () => {
      $('editorHighlightLayer').scrollTop = ta.scrollTop;
      $('editorHighlightLayer').scrollLeft = ta.scrollLeft;
      $('editorGutter').scrollTop = ta.scrollTop;
    });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const s = ta.selectionStart, end = ta.selectionEnd;
        ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(end);
        ta.selectionStart = ta.selectionEnd = s + 2;
        handleManualInput();
      }
    });
    $('editorScroll').addEventListener('scroll', () => {
      if (!state.editMode) {
        $('editorGutter').scrollTop = $('editorScroll').scrollTop;
      }
    });

    document.querySelectorAll('.img-zoom-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.imgZoom = Number(btn.dataset.zoom) || 4;
        applyImageZoom();
      });
    });

    const toggle3D = () => {
      const p = $('panel3D');
      const collapsed = p.classList.toggle('collapsed');
      $('btnToggle3D').textContent = collapsed ? '▶' : '▼';
      if (!collapsed && viewer) setTimeout(() => viewer.resize(), 10);
    };
    $('btnToggle3D').addEventListener('click', toggle3D);
    $('actToggle3D').addEventListener('click', toggle3D);

    $('btnToggleDummy').addEventListener('click', () => {
      const btn = $('btnToggleDummy');
      const next = !viewer.showDummy;
      viewer.setShowDummy(next);
      btn.classList.toggle('active', next);
      btn.textContent = next ? 'プレイヤー枠: ON' : 'プレイヤー枠: OFF';
    });

    $('btnResetView').addEventListener('click', () => viewer && viewer.resetView());

    $('btnExport').addEventListener('click', openExportModal);
    $('actExport').addEventListener('click', openExportModal);
    $('btnExportCancel').addEventListener('click', () => $('exportModal').classList.add('hidden'));
    $('btnExportConfirm').addEventListener('click', confirmExport);
    $('btnRegenBpUuid').addEventListener('click', () => { $('expBpUuid').value = ZipIO.uuidv4(); });
    $('btnRegenBpModUuid').addEventListener('click', () => { $('expBpModUuid').value = ZipIO.uuidv4(); });
    $('btnRegenRpUuid').addEventListener('click', () => { $('expRpUuid').value = ZipIO.uuidv4(); });
    $('btnRegenRpModUuid').addEventListener('click', () => { $('expRpModUuid').value = ZipIO.uuidv4(); });
    $('btnRegenAllUuid').addEventListener('click', () => {
      $('expBpUuid').value = ZipIO.uuidv4();
      $('expBpModUuid').value = ZipIO.uuidv4();
      $('expRpUuid').value = ZipIO.uuidv4();
      $('expRpModUuid').value = ZipIO.uuidv4();
    });
    $('btnCopyNameBoth').addEventListener('click', () => {
      const n = $('expBpName').value;
      $('expRpName').value = n;
    });

    initSplitters();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
