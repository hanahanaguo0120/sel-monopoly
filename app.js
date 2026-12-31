/**
 * 小花老師的 SEL 情緒大富翁：方塊島大冒險
 * 沿用原本 HTML / CSS / JS 架構與存檔相容格式，升級為立體方塊島視覺、
 * 8 位玩家方塊造型選擇、小花老師引導立姿、4 階段底座對齊成長夥伴與立體積木棋盤。
 */

(() => {
  'use strict';

  const STORAGE_KEYS = {
    SAVES: 'sel_monopoly_saves_v1',
    BANK: 'sel_monopoly_bank_v1',
    ENABLED: 'sel_monopoly_enabled_v1',
    ACTIVE_CLASS: 'sel_monopoly_active_class_v1',
    ZHUYIN: 'sel_monopoly_zhuyin_v1',
    SOUND: 'sel_monopoly_sound_v1'
  };

  const ALL_PLAYABLE_CATS = Object.keys(CATEGORY_META);

  // 8 位玩家可選方塊造型（取自 players.png 扣除正中央小花老師）
  const PLAYER_AVATARS = [
    { id: 'red_jacket',      name: '紅外套',   color: '#E85347', bg: '#FFE6E4' },
    { id: 'blue_headphones', name: '藍耳機',   color: '#2B8AE2', bg: '#DFF1FF' },
    { id: 'green_dino',      name: '綠恐龍',   color: '#52B736', bg: '#E3F8DC' },
    { id: 'purple_cat',      name: '紫貓耳',   color: '#8C52D9', bg: '#EFE3FF' },
    { id: 'yellow_helmet',   name: '黃安全帽', color: '#E09B12', bg: '#FFF3CF' },
    { id: 'green_jacket',    name: '綠外套',   color: '#219A78', bg: '#DAF6EE' },
    { id: 'pink_bunny',      name: '粉兔耳',   color: '#E6679A', bg: '#FFE3EE' },
    { id: 'space_suit',      name: '太空裝',   color: '#465A75', bg: '#E3EAF4' }
  ];

  const DEFAULT_TEAM_AVATARS = ['red_jacket', 'blue_headphones', 'green_dino', 'purple_cat'];

  function getAvatarMeta(avatarId) {
    return PLAYER_AVATARS.find(a => a.id === avatarId) || PLAYER_AVATARS[0];
  }

  function getTeamAvatarId(team, idx = 0) {
    if (team && team.avatarId && PLAYER_AVATARS.some(a => a.id === team.avatarId)) {
      return team.avatarId;
    }
    return DEFAULT_TEAM_AVATARS[idx % DEFAULT_TEAM_AVATARS.length];
  }

  // 各題型立體積木固定配色（明亮頂面 ＋ 較深積木側面）
  const TILE_BLOCK_PALETTE = {
    start:     { top: '#FFE15D', side: '#C98200' },
    detective: { top: '#FFD8C2', side: '#D16C3D' },
    orchard:   { top: '#FFE4A8', side: '#C98B2B' },
    recharge:  { top: '#CEF2C8', side: '#469C3B' },
    solve:     { top: '#CBEBFF', side: '#2A7EC2' },
    calm:      { top: '#C7F0DF', side: '#2D8A6B' },
    happy:     { top: '#FFF0A6', side: '#CCA019' },
    drama:     { top: '#FFD4E2', side: '#C95A82' },
    warmth:    { top: '#FFE0C7', side: '#D47335' },
    truefalse: { top: '#D4E4FF', side: '#456EB8' },
    chance:    { top: '#FFE999', side: '#CC8D14' },
    fate:      { top: '#E9D9FF', side: '#7A54B5' }
  };

  // =========================================================================
  // 一、方塊島圖像與教學圖示庫（沿用原有 SVG.* 介面名稱確保一致性）
  // =========================================================================
  const SVG = {
    /** 小花老師引導者（使用原創方塊立姿，搭配表情符號與動作表達心情變化） */
    mascot(mood = 'happy') {
      const moodBadge = {
        happy: '',
        cheer: '✨',
        thinking: '💡',
        surprise: '😮',
        calm: '🌿',
        encourage: '💖'
      }[mood] || '';

      return `
        <div class="mascot-sprite-wrap mascot-mood-${mood}">
          <img src="assets/players/teacher_flower.png" alt="小花老師" class="mascot-sprite-img" loading="lazy" decoding="async" draggable="false" />
          ${moodBadge ? `<span class="mascot-mood-chip" aria-hidden="true">${moodBadge}</span>` : ''}
        </div>
      `;
    },

    /** 共同守護目標 A：方塊小花樹（stage 0..3，底座對齊） */
    flowerTree(stage = 0) {
      const s = Math.max(0, Math.min(3, Number(stage) || 0));
      const labels = ['光禿小花樹', '發芽小花樹', '含苞小花樹', '盛開太陽花樹'];
      return `<img src="assets/friends/tree_${s}.png" alt="${labels[s]}" loading="lazy" decoding="async" draggable="false" />`;
    },

    /** 共同守護目標 B：方塊情緒小怪獸（stage 0..3，腳底對齊） */
    emotionMonster(stage = 0) {
      const s = Math.max(0, Math.min(3, Number(stage) || 0));
      const labels = ['灰色小怪獸', '藍色翅膀小怪獸', '彩虹翅膀小怪獸', '皇冠彩虹小怪獸'];
      return `<img src="assets/friends/monster_${s}.png" alt="${labels[s]}" loading="lazy" decoding="async" draggable="false" />`;
    },

    /** 玩家方塊角色頭像／棋子（支援舊存檔無 avatarId 時自動依組序指派） */
    teamPawn(team, opts = {}) {
      const avatarId = getTeamAvatarId(team, opts.index || 0);
      const meta = getAvatarMeta(avatarId);
      const src = opts.full
        ? `assets/players/${avatarId}.png`
        : `assets/players/${avatarId}_head.png`;
      return `<img src="${src}" alt="${escapeHtml(meta.name)}" loading="lazy" decoding="async" draggable="false" />`;
    },

    /** 棋盤各類別清晰圖示 */
    tileIcon(catId) {
      const icons = {
        start: `<svg viewBox="0 0 64 64"><path d="M16 54 L16 14" stroke="#163254" stroke-width="5" stroke-linecap="round"/><path d="M18 14 L50 22 L18 34 Z" fill="#FF7E36" stroke="#163254" stroke-width="4" stroke-linejoin="round"/><polygon points="44,40 47,47 54,48 49,53 50,60 44,56 38,60 39,53 34,48 41,47" fill="#FFFFFF" stroke="#163254" stroke-width="3"/></svg>`,
        detective: `<svg viewBox="0 0 64 64"><circle cx="28" cy="28" r="16" fill="#FFFFFF" stroke="#163254" stroke-width="4.5"/><circle cx="28" cy="28" r="9" fill="#FFD2B8"/><line x1="40" y1="40" x2="54" y2="54" stroke="#163254" stroke-width="6.5" stroke-linecap="round"/><circle cx="24" cy="26" r="2.2" fill="#163254"/><circle cx="32" cy="26" r="2.2" fill="#163254"/><path d="M24 32 Q28 36 32 32" fill="none" stroke="#163254" stroke-width="2.6" stroke-linecap="round"/></svg>`,
        orchard: `<svg viewBox="0 0 64 64"><path d="M32 14 Q36 8 44 10 Q42 18 33 18" fill="#44B22C" stroke="#163254" stroke-width="3.5"/><path d="M32 18 C20 14 12 25 14 38 C16 50 24 56 32 54 C40 56 48 50 50 38 C52 25 44 14 32 18 Z" fill="#FF6F3C" stroke="#163254" stroke-width="4.5"/><path d="M22 28 Q24 23 28 24" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"/></svg>`,
        recharge: `<svg viewBox="0 0 64 64"><rect x="12" y="18" width="36" height="28" rx="7" fill="#6FD94E" stroke="#163254" stroke-width="4.5"/><rect x="48" y="26" width="6" height="12" rx="2" fill="#163254"/><polygon points="32,22 22,34 30,34 27,43 38,30 30,30" fill="#FFC82C" stroke="#163254" stroke-width="3" stroke-linejoin="round"/></svg>`,
        solve: `<svg viewBox="0 0 64 64"><path d="M22 40 C16 34 16 18 32 14 C48 18 48 34 42 40 L40 48 L24 48 Z" fill="#FFC82C" stroke="#163254" stroke-width="4.5" stroke-linejoin="round"/><line x1="25" y1="54" x2="39" y2="54" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/><line x1="32" y1="6" x2="32" y2="10" stroke="#163254" stroke-width="4" stroke-linecap="round"/><line x1="10" y1="22" x2="14" y2="24" stroke="#163254" stroke-width="4" stroke-linecap="round"/><line x1="54" y1="22" x2="50" y2="24" stroke="#163254" stroke-width="4" stroke-linecap="round"/></svg>`,
        calm: `<svg viewBox="0 0 64 64"><path d="M14 40 C8 40 8 28 18 28 C20 18 36 16 42 25 C52 24 56 38 46 42 L16 42 Z" fill="#FFFFFF" stroke="#163254" stroke-width="4.5" stroke-linejoin="round"/><path d="M22 50 Q32 46 44 50" fill="none" stroke="#2B8AE2" stroke-width="4" stroke-linecap="round"/><path d="M26 56 Q34 53 42 56" fill="none" stroke="#3B9620" stroke-width="3.5" stroke-linecap="round"/></svg>`,
        happy: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="16" fill="#FFC82C" stroke="#163254" stroke-width="4.5"/><path d="M25 30 Q27 27 29 30 M35 30 Q37 27 39 30" fill="none" stroke="#163254" stroke-width="3" stroke-linecap="round"/><path d="M26 36 Q32 42 38 36" fill="none" stroke="#163254" stroke-width="3.2" stroke-linecap="round"/><line x1="32" y1="6" x2="32" y2="12" stroke="#FF7E36" stroke-width="4.5" stroke-linecap="round"/><line x1="32" y1="52" x2="32" y2="58" stroke="#FF7E36" stroke-width="4.5" stroke-linecap="round"/><line x1="6" y1="32" x2="12" y2="32" stroke="#FF7E36" stroke-width="4.5" stroke-linecap="round"/><line x1="52" y1="32" x2="58" y2="32" stroke="#FF7E36" stroke-width="4.5" stroke-linecap="round"/></svg>`,
        drama: `<svg viewBox="0 0 64 64"><path d="M12 16 Q32 10 52 16 L48 42 Q32 54 16 42 Z" fill="#FFB3CE" stroke="#163254" stroke-width="4.5" stroke-linejoin="round"/><circle cx="24" cy="28" r="3.5" fill="#163254"/><circle cx="40" cy="28" r="3.5" fill="#163254"/><path d="M24 38 Q32 45 40 38" fill="none" stroke="#163254" stroke-width="4" stroke-linecap="round"/></svg>`,
        warmth: `<svg viewBox="0 0 64 64"><path d="M32 52 C14 40 10 26 18 18 C24 12 31 17 32 22 C33 17 40 12 46 18 C54 26 50 40 32 52 Z" fill="#FF6B5A" stroke="#163254" stroke-width="4.5" stroke-linejoin="round"/><path d="M22 25 Q24 21 27 22" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/></svg>`,
        truefalse: `<svg viewBox="0 0 64 64"><circle cx="22" cy="32" r="12" fill="none" stroke="#2F9A1D" stroke-width="5.5"/><line x1="38" y1="22" x2="54" y2="42" stroke="#FF6B3D" stroke-width="5.5" stroke-linecap="round"/><line x1="54" y1="22" x2="38" y2="42" stroke="#FF6B3D" stroke-width="5.5" stroke-linecap="round"/></svg>`,
        chance: `<svg viewBox="0 0 64 64"><rect x="14" y="24" width="36" height="28" rx="6" fill="#FFC82C" stroke="#163254" stroke-width="4.5"/><line x1="32" y1="24" x2="32" y2="52" stroke="#FF6B3D" stroke-width="6"/><path d="M32 24 C24 12 16 18 24 24 M32 24 C40 12 48 18 40 24" fill="none" stroke="#FF6B3D" stroke-width="4.5" stroke-linecap="round"/></svg>`,
        fate: `<svg viewBox="0 0 64 64"><polygon points="34,10 16,36 30,36 26,54 48,28 34,28" fill="#B289F2" stroke="#163254" stroke-width="4.5" stroke-linejoin="round"/></svg>`
      };
      return icons[catId] || icons.happy;
    },

    /** 情緒小偵探教學表情 SVG（保留高辨識度表情） */
    emotionFace(label) {
      const info = EMOTION_FACES[label] || { color: '#FFC82C', emoji: 'happy' };
      let expr = '';
      switch (info.emoji) {
        case 'angry':
          expr = `<line x1="22" y1="26" x2="34" y2="32" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/><line x1="58" y1="26" x2="46" y2="32" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/><circle cx="29" cy="36" r="3.8" fill="#163254"/><circle cx="51" cy="36" r="3.8" fill="#163254"/><path d="M29 54 Q40 44 51 54" fill="none" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/>`;
          break;
        case 'sad':
          expr = `<path d="M23 35 Q29 39 35 35" fill="none" stroke="#163254" stroke-width="4" stroke-linecap="round"/><path d="M45 35 Q51 39 57 35" fill="none" stroke="#163254" stroke-width="4" stroke-linecap="round"/><path d="M29 55 Q40 46 51 55" fill="none" stroke="#163254" stroke-width="4" stroke-linecap="round"/><path d="M55 43 C58 48 58 53 54 53 C50 53 50 48 55 43 Z" fill="#2B8AE2"/>`;
          break;
        case 'scared':
        case 'nervous':
          expr = `<circle cx="29" cy="34" r="5" fill="#FFFFFF" stroke="#163254" stroke-width="3"/><circle cx="29" cy="34" r="2" fill="#163254"/><circle cx="51" cy="34" r="5" fill="#FFFFFF" stroke="#163254" stroke-width="3"/><circle cx="51" cy="34" r="2" fill="#163254"/><path d="M27 52 Q32 47 37 52 Q42 57 47 52 Q51 48 54 52" fill="none" stroke="#163254" stroke-width="4" stroke-linecap="round"/>`;
          break;
        case 'surprised':
          expr = `<circle cx="29" cy="33" r="5.5" fill="#163254"/><circle cx="51" cy="33" r="5.5" fill="#163254"/><ellipse cx="40" cy="52" rx="7" ry="9" fill="#FF7E36" stroke="#163254" stroke-width="3.8"/>`;
          break;
        case 'shy':
          expr = `<path d="M24 35 Q29 31 34 35" fill="none" stroke="#163254" stroke-width="4" stroke-linecap="round"/><path d="M46 35 Q51 31 56 35" fill="none" stroke="#163254" stroke-width="4" stroke-linecap="round"/><ellipse cx="22" cy="45" rx="7" ry="4.5" fill="#FF6B8A" opacity="0.65"/><ellipse cx="58" cy="45" rx="7" ry="4.5" fill="#FF6B8A" opacity="0.65"/><path d="M34 50 Q40 55 46 50" fill="none" stroke="#163254" stroke-width="3.8" stroke-linecap="round"/>`;
          break;
        case 'bored':
          expr = `<line x1="23" y1="35" x2="35" y2="35" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/><line x1="45" y1="35" x2="57" y2="35" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/><line x1="31" y1="52" x2="49" y2="52" stroke="#163254" stroke-width="4" stroke-linecap="round"/>`;
          break;
        case 'wronged':
          expr = `<line x1="22" y1="30" x2="34" y2="26" stroke="#163254" stroke-width="4" stroke-linecap="round"/><line x1="58" y1="30" x2="46" y2="26" stroke="#163254" stroke-width="4" stroke-linecap="round"/><circle cx="29" cy="37" r="4" fill="#163254"/><circle cx="51" cy="37" r="4" fill="#163254"/><path d="M31 53 Q40 48 49 53" fill="none" stroke="#163254" stroke-width="4" stroke-linecap="round"/>`;
          break;
        case 'proud':
          expr = `<path d="M23 34 Q29 28 35 34" fill="none" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/><path d="M45 34 Q51 28 57 34" fill="none" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/><path d="M28 49 Q42 58 53 46" fill="none" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/>`;
          break;
        default:
          expr = `<path d="M23 35 Q29 27 35 35" fill="none" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/><path d="M45 35 Q51 27 57 35" fill="none" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/><path d="M28 48 Q40 60 52 48" fill="none" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/>`;
      }
      return `
        <svg viewBox="0 0 80 80" class="emotion-face-svg">
          <circle cx="40" cy="40" r="34" fill="${info.color}" stroke="#163254" stroke-width="4.5"/>
          ${expr}
        </svg>
      `;
    },

    /** 果園漸進式肌肉放鬆 5 題教學動作動態 SVG */
    orchardAnim(animType = 'apple') {
      if (animType === 'apple') {
        return `<svg viewBox="0 0 260 210">
          <path d="M18 40 Q120 56 242 28" fill="none" stroke="#C98E4B" stroke-width="12" stroke-linecap="round"/>
          <circle cx="130" cy="46" r="18" fill="#FF6B47" stroke="#163254" stroke-width="4"/>
          <path d="M130 28 Q138 16 146 22 Q142 30 130 28 Z" fill="#44B22C" stroke="#163254" stroke-width="3"/>
          <g class="orc-anim-arms">
            <line x1="108" y1="138" x2="106" y2="66" stroke="#163254" stroke-width="12" stroke-linecap="round"/>
            <line x1="108" y1="138" x2="106" y2="66" stroke="#FFC82C" stroke-width="6" stroke-linecap="round"/>
            <line x1="152" y1="138" x2="154" y2="66" stroke="#163254" stroke-width="12" stroke-linecap="round"/>
            <line x1="152" y1="138" x2="154" y2="66" stroke="#FFC82C" stroke-width="6" stroke-linecap="round"/>
          </g>
          <rect x="104" y="132" width="52" height="54" rx="18" fill="#34A8F5" stroke="#163254" stroke-width="4.5"/>
          <circle cx="130" cy="112" r="24" fill="#FFFFFF" stroke="#163254" stroke-width="4.5"/>
          <circle cx="122" cy="110" r="3" fill="#163254"/><circle cx="138" cy="110" r="3" fill="#163254"/>
          <path d="M123 120 Q130 126 137 120" fill="none" stroke="#163254" stroke-width="3.5" stroke-linecap="round"/>
        </svg>`;
      }
      if (animType === 'lemon') {
        return `<svg viewBox="0 0 260 210">
          <g class="orc-anim-squeeze">
            <ellipse cx="82" cy="94" rx="34" ry="24" fill="#FFC82C" stroke="#163254" stroke-width="4.5"/>
            <circle cx="82" cy="108" r="22" fill="#FAD6C2" stroke="#163254" stroke-width="4.5"/>
            <ellipse cx="178" cy="94" rx="34" ry="24" fill="#FFC82C" stroke="#163254" stroke-width="4.5"/>
            <circle cx="178" cy="108" r="22" fill="#FAD6C2" stroke="#163254" stroke-width="4.5"/>
            <path d="M74 146 Q78 134 82 146 Q78 156 74 146 Z" fill="#FFC82C" stroke="#163254" stroke-width="3"/>
            <path d="M174 146 Q178 134 182 146 Q178 156 174 146 Z" fill="#FFC82C" stroke="#163254" stroke-width="3"/>
          </g>
          <path d="M56 172 L204 172" stroke="#34A8F5" stroke-width="6" stroke-linecap="round" stroke-dasharray="10 10"/>
          <text x="130" y="42" text-anchor="middle" font-size="22" font-weight="900" fill="#163254">🍋 擠擠擠～</text>
        </svg>`;
      }
      if (animType === 'turtle') {
        return `<svg viewBox="0 0 260 210">
          <line x1="60" y1="22" x2="54" y2="42" stroke="#34A8F5" stroke-width="4" stroke-linecap="round"/>
          <line x1="128" y1="16" x2="122" y2="36" stroke="#34A8F5" stroke-width="4" stroke-linecap="round"/>
          <line x1="196" y1="24" x2="190" y2="44" stroke="#34A8F5" stroke-width="4" stroke-linecap="round"/>
          <path d="M52 162 C56 96 204 96 208 162 Z" fill="#3B9620" stroke="#163254" stroke-width="5" stroke-linejoin="round"/>
          <path d="M88 158 Q130 118 172 158" fill="none" stroke="#9EEB86" stroke-width="5"/>
          <g class="orc-anim-shoulders">
            <circle cx="130" cy="96" r="28" fill="#8AE06C" stroke="#163254" stroke-width="4.5"/>
            <circle cx="120" cy="93" r="3.5" fill="#163254"/><circle cx="140" cy="93" r="3.5" fill="#163254"/>
            <path d="M123 104 Q130 110 137 104" fill="none" stroke="#163254" stroke-width="3.5" stroke-linecap="round"/>
          </g>
          <rect x="44" y="162" width="172" height="16" rx="8" fill="#FFC82C" stroke="#163254" stroke-width="4.5"/>
        </svg>`;
      }
      if (animType === 'fly') {
        return `<svg viewBox="0 0 260 210">
          <g class="orc-anim-face">
            <circle cx="130" cy="112" r="64" fill="#FFFFFF" stroke="#163254" stroke-width="5"/>
            <path d="M92 98 L112 106 L92 114" fill="none" stroke="#163254" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M168 98 L148 106 L168 114" fill="none" stroke="#163254" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
            <ellipse cx="130" cy="118" rx="9" ry="7" fill="#FFA8B8" stroke="#163254" stroke-width="3.5"/>
            <path d="M114 140 Q130 150 146 140" fill="none" stroke="#163254" stroke-width="4.5" stroke-linecap="round"/>
          </g>
          <g class="orc-anim-fly">
            <ellipse cx="122" cy="100" rx="10" ry="6" fill="#DCEBF5" stroke="#163254" stroke-width="2.5"/>
            <ellipse cx="138" cy="100" rx="10" ry="6" fill="#DCEBF5" stroke="#163254" stroke-width="2.5"/>
            <circle cx="130" cy="108" r="8" fill="#163254"/>
          </g>
        </svg>`;
      }
      return `<svg viewBox="0 0 260 210">
        <ellipse cx="130" cy="164" rx="98" ry="26" fill="#C98E4B" stroke="#163254" stroke-width="5"/>
        <ellipse cx="90" cy="162" rx="16" ry="7" fill="#A66D31"/>
        <ellipse cx="174" cy="168" rx="18" ry="7" fill="#A66D31"/>
        <g class="orc-anim-feet">
          <rect x="82" y="54" width="32" height="74" rx="14" fill="#34A8F5" stroke="#163254" stroke-width="4.5"/>
          <ellipse cx="98" cy="142" rx="22" ry="16" fill="#FAD6C2" stroke="#163254" stroke-width="4.5"/>
          <rect x="146" y="54" width="32" height="74" rx="14" fill="#34A8F5" stroke="#163254" stroke-width="4.5"/>
          <ellipse cx="162" cy="142" rx="22" ry="16" fill="#FAD6C2" stroke="#163254" stroke-width="4.5"/>
        </g>
      </svg>`;
    },

    diceFace(n = 5) {
      const dots = {
        1: [[32, 32]],
        2: [[20, 20], [44, 44]],
        3: [[20, 20], [32, 32], [44, 44]],
        4: [[20, 20], [44, 20], [20, 44], [44, 44]],
        5: [[20, 20], [44, 20], [32, 32], [20, 44], [44, 44]],
        6: [[20, 18], [44, 18], [20, 32], [44, 32], [20, 46], [44, 46]]
      }[n] || [[32, 32]];
      const fill = (n === 1 || n === 4) ? '#FF6B3D' : '#163254';
      return `<svg viewBox="0 0 64 64" class="dice-svg">
        <rect x="4" y="4" width="56" height="56" rx="14" fill="#FFFFFF" stroke="#163254" stroke-width="4.5"/>
        ${dots.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="${n === 1 ? 7.5 : 5}" fill="${fill}"/>`).join('')}
      </svg>`;
    },

    starSvg() {
      return `<svg viewBox="0 0 64 64"><polygon points="32,6 40,22 58,24 45,36 48,54 32,45 16,54 19,36 6,24 24,22" fill="#FFC82C" stroke="#163254" stroke-width="4.5" stroke-linejoin="round"/></svg>`;
    }
  };

  // =========================================================================
  // 二、Web Audio API 音效合成器
  // =========================================================================
  const SFX = {
    ctx: null,
    enabled: true,

    ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return this.ctx;
    },

    tone(freq, dur = 0.14, type = 'sine', vol = 0.16, delay = 0, slideTo = null) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    },

    click() { this.tone(520, 0.07, 'triangle', 0.12, 0, 640); },
    diceTick() { this.tone(300 + Math.random() * 240, 0.05, 'triangle', 0.1); },
    hop(step) { this.tone(380 + step * 52, 0.12, 'sine', 0.16, 0, 520 + step * 52); },
    startPass() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.16, i * 0.07)); },
    cardOpen() { this.tone(440, 0.12, 'sine', 0.14, 0); this.tone(660, 0.16, 'triangle', 0.15, 0.07); },
    clueFlip() { this.tone(587, 0.1, 'triangle', 0.14, 0); this.tone(880, 0.14, 'sine', 0.14, 0.06); },
    correct() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.18, i * 0.08)); },
    wrong() { this.tone(280, 0.16, 'sine', 0.13, 0, 220); },
    twistAlert() { this.tone(360, 0.18, 'sawtooth', 0.08, 0, 240); this.tone(310, 0.25, 'triangle', 0.14, 0.14, 460); },
    twistReveal() { [440, 554, 659, 880, 1108].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.17, i * 0.065)); },
    starFly() { this.tone(880, 0.16, 'sine', 0.12, 0, 1320); },
    starLand() { this.tone(698, 0.12, 'triangle', 0.18, 0); this.tone(1046, 0.22, 'sine', 0.18, 0.06); },
    levelUp() { [523, 587, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.18, i * 0.075)); },
    tenseCharge() { this.tone(220, 2.8, 'triangle', 0.12, 0, 480); },
    relaxRelease() { [528, 660, 792, 1056].forEach((f, i) => this.tone(f, 1.4, 'sine', 0.1, i * 0.12)); },
    breathIn() { this.tone(330, 3.6, 'sine', 0.09, 0, 440); },
    breathOut() { this.tone(440, 3.8, 'sine', 0.09, 0, 294); },
    timerDone() { this.tone(880, 0.2, 'triangle', 0.18, 0); this.tone(1174, 0.35, 'triangle', 0.18, 0.22); },
    victory() {
      const notes = [523, 659, 784, 1046, 784, 1046, 1318];
      const times = [0, 0.11, 0.22, 0.33, 0.48, 0.6, 0.74];
      notes.forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.2, times[i]));
    }
  };

  // =========================================================================
  // 三、Web Speech API（zh-TW 朗讀題目：支援 voiceschanged 快取＋通用 Emoji 過濾）
  // =========================================================================
  const TTS = {
    speakingBtn: null,
    cachedVoices: [],

    init() {
      if (!('speechSynthesis' in window)) return;
      const loadVoices = () => {
        const list = window.speechSynthesis.getVoices();
        if (list && list.length > 0) this.cachedVoices = list;
      };
      loadVoices();
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    },

    pickTwVoice() {
      const voices = this.cachedVoices.length ? this.cachedVoices : window.speechSynthesis.getVoices();
      return voices.find(v => v.lang && v.lang.toLowerCase().includes('zh-tw'))
        || voices.find(v => v.lang && v.lang.toLowerCase().includes('zh-hant'))
        || voices.find(v => v.lang && v.lang.toLowerCase().startsWith('zh'))
        || null;
    },

    stop() {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      if (this.speakingBtn) {
        this.speakingBtn.classList.remove('speaking');
        this.speakingBtn = null;
      }
    },

    speak(text, btnEl = null) {
      if (!('speechSynthesis' in window)) {
        UI.toast('此瀏覽器不支援語音朗讀功能喔！');
        return;
      }
      if (this.speakingBtn && this.speakingBtn === btnEl && window.speechSynthesis.speaking) {
        this.stop();
        return;
      }
      this.stop();
      // 通用過濾所有 Unicode Emoji 與變體選擇元，避免朗讀出符號名稱
      const cleanText = String(text || '')
        .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = 'zh-TW';
      utter.rate = 0.92;
      utter.pitch = 1.08;

      const twVoice = this.pickTwVoice();
      if (twVoice) utter.voice = twVoice;

      if (btnEl) {
        this.speakingBtn = btnEl;
        btnEl.classList.add('speaking');
      }
      utter.onend = () => this.stop();
      utter.onerror = () => this.stop();
      window.speechSynthesis.speak(utter);
    }
  };

  // =========================================================================
  // 四、存檔與題庫狀態管理（完全相容舊存檔，缺 avatarId 自動給預設造型）
  // =========================================================================
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultClassSave(name) {
    return {
      className: name,
      mode: 'coop',
      goal: 'tree',
      targetStars: 20,
      totalStars: 0,
      currentTeamIndex: 0,
      teams: TEAM_PRESETS.slice(0, 3).map((t, idx) => ({
        ...t,
        avatarId: DEFAULT_TEAM_AVATARS[idx],
        pos: 0,
        stars: 0,
        skipNext: false
      })),
      usedQuestionIds: {},
      hasStarted: false,
      victoryShown: false,
      updatedAt: Date.now()
    };
  }

  /** 補齊舊存檔缺少的選用欄位（保留原有隊名、分數、位置不覆寫） */
  function normalizeClassSave(save, fallbackName = '') {
    if (!save || !Array.isArray(save.teams)) return save;
    if (!save.className) {
      save.className = save.name || fallbackName || '未命名班級';
    }
    const used = new Set();
    save.teams.forEach((team, idx) => {
      let id = getTeamAvatarId(team, idx);
      if (used.has(id)) {
        const fallback = PLAYER_AVATARS.find(a => !used.has(a.id));
        if (fallback) id = fallback.id;
      }
      used.add(id);
      if (!team.avatarId) {
        team.avatarId = id;
      }
    });
    if (save.currentTeamIndex >= save.teams.length) {
      save.currentTeamIndex = 0;
    }
    return save;
  }

  const State = {
    saves: {},
    activeClassName: '101班',
    bank: deepClone(DEFAULT_QUESTION_BANK),
    enabledCategories: [...ALL_PLAYABLE_CATS],
    boardLayout: [...DEFAULT_BOARD_LAYOUT],
    isRolling: false,

    setupDraft: {
      mode: 'coop',
      goal: 'tree',
      targetStars: 20,
      teamCount: 3,
      teamNames: TEAM_PRESETS.map(t => t.name),
      teamAvatars: [...DEFAULT_TEAM_AVATARS]
    },

    activeCard: null,

    loadAll() {
      try {
        const rawSaves = localStorage.getItem(STORAGE_KEYS.SAVES);
        if (rawSaves) this.saves = JSON.parse(rawSaves);
      } catch (e) {
        console.warn('讀取班級存檔失敗，改用預設值', e);
      }

      if (!this.saves || Object.keys(this.saves).length === 0) {
        this.saves = {
          '101班': createDefaultClassSave('101班'),
          '102班': createDefaultClassSave('102班'),
          '203班': createDefaultClassSave('203班')
        };
      } else {
        Object.keys(this.saves).forEach(k => normalizeClassSave(this.saves[k], k));
      }

      const savedActive = localStorage.getItem(STORAGE_KEYS.ACTIVE_CLASS);
      this.activeClassName = (savedActive && this.saves[savedActive])
        ? savedActive
        : Object.keys(this.saves)[0];

      try {
        const rawBank = localStorage.getItem(STORAGE_KEYS.BANK);
        if (rawBank) {
          const parsed = JSON.parse(rawBank);
          const merged = deepClone(DEFAULT_QUESTION_BANK);
          Object.keys(merged).forEach(k => {
            if (Array.isArray(parsed[k])) merged[k] = parsed[k];
          });
          this.bank = merged;
        }
      } catch (e) {
        this.bank = deepClone(DEFAULT_QUESTION_BANK);
      }

      try {
        const rawEnabled = localStorage.getItem(STORAGE_KEYS.ENABLED);
        if (rawEnabled) {
          const arr = JSON.parse(rawEnabled).filter(c => CATEGORY_META[c]);
          if (arr.length > 0) this.enabledCategories = arr;
        }
      } catch (e) {
        this.enabledCategories = [...ALL_PLAYABLE_CATS];
      }

      this.syncDraftFromActiveClass();
      this.rebuildBoardLayout();
    },

    get currentSave() {
      return this.saves[this.activeClassName];
    },

    saveAll() {
      if (this.currentSave) this.currentSave.updatedAt = Date.now();
      try {
        localStorage.setItem(STORAGE_KEYS.SAVES, JSON.stringify(this.saves));
        localStorage.setItem(STORAGE_KEYS.ACTIVE_CLASS, this.activeClassName);
        localStorage.setItem(STORAGE_KEYS.BANK, JSON.stringify(this.bank));
        localStorage.setItem(STORAGE_KEYS.ENABLED, JSON.stringify(this.enabledCategories));
      } catch (e) {
        console.warn('無法寫入 LocalStorage', e);
      }
    },

    syncDraftFromActiveClass() {
      const s = this.currentSave;
      if (!s) return;
      normalizeClassSave(s);
      this.setupDraft.mode = s.mode;
      this.setupDraft.goal = s.goal;
      this.setupDraft.targetStars = s.targetStars || 20;
      this.setupDraft.teamCount = s.teams.length;
      const taken = new Set();
      TEAM_PRESETS.forEach((p, idx) => {
        this.setupDraft.teamNames[idx] = s.teams[idx] ? s.teams[idx].name : p.name;
        let av = s.teams[idx] ? getTeamAvatarId(s.teams[idx], idx) : DEFAULT_TEAM_AVATARS[idx];
        if (taken.has(av)) {
          const alt = PLAYER_AVATARS.find(a => !taken.has(a.id));
          if (alt) av = alt.id;
        }
        taken.add(av);
        this.setupDraft.teamAvatars[idx] = av;
      });
    },

    rebuildBoardLayout() {
      const enabled = this.enabledCategories.filter(c => (this.bank[c] && this.bank[c].length > 0));
      if (enabled.length === 0 || enabled.length === ALL_PLAYABLE_CATS.length) {
        this.boardLayout = [...DEFAULT_BOARD_LAYOUT];
        return;
      }
      const layout = ['start'];
      for (let i = 1; i < 24; i++) {
        layout.push(enabled[(i - 1) % enabled.length]);
      }
      this.boardLayout = layout;
    },

    drawQuestion(catId) {
      let poolCat = catId;
      let list = this.bank[poolCat] || [];

      if (list.length === 0) {
        const fallback = this.enabledCategories.find(c => (this.bank[c] || []).length > 0);
        if (!fallback) return null;
        poolCat = fallback;
        list = this.bank[poolCat];
      }

      const save = this.currentSave;
      if (!save.usedQuestionIds) save.usedQuestionIds = {};
      let used = save.usedQuestionIds[poolCat] || [];

      let available = list.filter(q => !used.includes(q.id));
      if (available.length === 0) {
        const lastId = used[used.length - 1];
        used = [];
        available = list.length > 1 ? list.filter(q => q.id !== lastId) : [...list];
        UI.toast(`🔄「${CATEGORY_META[poolCat].name}」題目全抽過囉，已自動重新洗牌！`);
      }

      const picked = available[Math.floor(Math.random() * available.length)];
      used.push(picked.id);
      save.usedQuestionIds[poolCat] = used;
      this.saveAll();
      return { catId: poolCat, question: deepClone(picked) };
    }
  };

  // =========================================================================
  // 五、UI 工具與特效（Toast、成長門檻 25%/60%/100%、飛翔星星、慶祝特效）
  // =========================================================================
  function syncModalBodyClass() {
    const anyOpen = Array.from(document.querySelectorAll('.modal-backdrop'))
      .some(el => !el.classList.contains('hidden'));
    document.body.classList.toggle('modal-open', anyOpen);
  }

  const UI = {
    toastTimer: null,
    celebrationRaf: null,

    toast(msg, duration = 2600) {
      const el = document.getElementById('toast-banner');
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => el.classList.add('hidden'), duration);
    },

    tileGridCoord(idx) {
      if (idx <= 7) return { col: idx + 1, row: 1 };
      if (idx <= 11) return { col: 8, row: idx - 6 };
      if (idx <= 19) return { col: 20 - idx, row: 6 };
      return { col: 1, row: 25 - idx };
    },

    /** 保留原有 25%、60%、100% 成長門檻（目標 20 星對應 0 / 5 / 12 / 20 星） */
    goalStage(stars, target) {
      const ratio = target > 0 ? stars / target : 0;
      if (ratio >= 1) return 3;
      if (ratio >= 0.6) return 2;
      if (ratio >= 0.25) return 1;
      return 0;
    },

    goalStageMeta(goal, stage) {
      if (goal === 'tree') {
        return [
          { badge: '階段 1：等待發芽', caption: '小花樹正等著大家的星星灌溉喔！' },
          { badge: '階段 2：長出新芽', caption: '哇！小花樹長出翠綠嫩芽啦！' },
          { badge: '階段 3：含苞待放', caption: '茂密枝葉冒出好多花苞，快開花囉！' },
          { badge: '階段 4：盛開太陽花', caption: '太棒了！小花樹開滿閃亮太陽花！' }
        ][stage];
      }
      return [
        { badge: '階段 1：灰色小雲獸', caption: '灰色小怪獸肚子餓餓，快餵它星星吧！' },
        { badge: '階段 2：藍色小翅膀', caption: '哇！變成開心的藍色翅膀小怪獸了！' },
        { badge: '階段 3：彩虹大翅膀', caption: '長出炫彩彩虹翅膀，能量滿滿！' },
        { badge: '階段 4：皇冠進化王', caption: '戴上閃亮金皇冠！情緒守護王誕生！' }
      ][stage];
    },

    triggerLevelUpGlow() {
      const aura = document.getElementById('goal-aura');
      if (!aura) return;
      aura.classList.remove('levelup-flash');
      void aura.offsetWidth;
      aura.classList.add('levelup-flash');
    },

    launchFlyingStars(count, startX, startY, onAllLanded) {
      const layer = document.getElementById('fx-layer');
      const targetEl = document.getElementById('goal-target-anchor');
      const rect = targetEl ? targetEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
      const endX = rect.left + rect.width / 2;
      const endY = rect.top + rect.height / 2;

      let landed = 0;
      const total = Math.max(1, count);

      for (let i = 0; i < total; i++) {
        setTimeout(() => {
          SFX.starFly();
          const star = document.createElement('div');
          star.className = 'flying-star';
          star.innerHTML = SVG.starSvg();
          layer.appendChild(star);

          const sx = startX + (Math.random() - 0.5) * 60;
          const sy = startY + (Math.random() - 0.5) * 30;
          const ctrlX = (sx + endX) / 2 + (Math.random() - 0.5) * 180;
          const ctrlY = Math.min(sy, endY) - 120 - Math.random() * 60;
          const duration = 640;
          const startTime = performance.now();

          const step = (now) => {
            const t = Math.min(1, (now - startTime) / duration);
            const ease = 1 - Math.pow(1 - t, 2.2);
            const x = (1 - ease) * (1 - ease) * sx + 2 * (1 - ease) * ease * ctrlX + ease * ease * endX;
            const y = (1 - ease) * (1 - ease) * sy + 2 * (1 - ease) * ease * ctrlY + ease * ease * endY;
            const rot = ease * 540;
            const sc = 0.8 + Math.sin(ease * Math.PI) * 0.55;
            star.style.transform = `translate(${x - 24}px, ${y - 24}px) rotate(${rot}deg) scale(${sc})`;
            if (t < 1) {
              requestAnimationFrame(step);
            } else {
              star.remove();
              SFX.starLand();
              const art = document.getElementById('goal-artwork');
              if (art) {
                art.classList.remove('goal-pop');
                void art.offsetWidth;
                art.classList.add('goal-pop');
              }
              landed++;
              if (landed === total) {
                const plus = document.createElement('div');
                plus.className = 'float-plus-label';
                plus.textContent = `+${count} ⭐`;
                plus.style.left = `${endX - 36}px`;
                plus.style.top = `${endY - 40}px`;
                layer.appendChild(plus);
                setTimeout(() => plus.remove(), 1250);
                if (onAllLanded) onAllLanded();
              }
            }
          };
          requestAnimationFrame(step);
        }, i * 120);
      }
    },

    startCelebrationCanvas() {
      const canvas = document.getElementById('celebration-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;

      const colors = ['#FFC82C', '#FF7E36', '#5DC93A', '#34A8F5', '#FF8BB8'];
      const particles = Array.from({ length: 70 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        vx: (Math.random() - 0.5) * 1.8,
        vy: 1.6 + Math.random() * 2.4,
        size: 7 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.08,
        color: colors[Math.floor(Math.random() * colors.length)]
      }));

      const bursts = [];
      let tick = 0;

      const loop = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        tick++;
        if (tick % 50 === 10) {
          const bx = canvas.width * (0.15 + Math.random() * 0.7);
          const by = canvas.height * (0.12 + Math.random() * 0.38);
          const c = colors[Math.floor(Math.random() * colors.length)];
          for (let i = 0; i < 16; i++) {
            const ang = (Math.PI * 2 * i) / 16;
            const spd = 2.2 + Math.random() * 2.8;
            bursts.push({ x: bx, y: by, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 1, color: c });
          }
        }
        for (const p of particles) {
          p.x += p.vx + Math.sin(tick * 0.02 + p.rot) * 0.6;
          p.y += p.vy;
          p.rot += p.vrot;
          if (p.y > canvas.height + 20) { p.y = -20; p.x = Math.random() * canvas.width; }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.strokeStyle = '#163254';
          ctx.lineWidth = 1.6;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
          ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size);
          ctx.restore();
        }
        for (let i = bursts.length - 1; i >= 0; i--) {
          const b = bursts[i];
          b.x += b.vx; b.y += b.vy; b.vy += 0.04; b.life -= 0.018;
          if (b.life <= 0) { bursts.splice(i, 1); continue; }
          ctx.globalAlpha = b.life;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        this.celebrationRaf = requestAnimationFrame(loop);
      };
      this.stopCelebrationCanvas();
      this.celebrationRaf = requestAnimationFrame(loop);
    },

    stopCelebrationCanvas() {
      if (this.celebrationRaf) {
        cancelAnimationFrame(this.celebrationRaf);
        this.celebrationRaf = null;
      }
    }
  };

  // =========================================================================
  // 六、開局設定畫面 ＆ 8 種方塊角色選擇器
  // =========================================================================
  const AvatarModal = {
    pickingTeamIdx: 0,

    open(teamIdx) {
      SFX.click();
      this.pickingTeamIdx = teamIdx;
      const d = State.setupDraft;
      const teamName = (d.teamNames[teamIdx] || '').trim() || TEAM_PRESETS[teamIdx].name;
      document.getElementById('avatar-picker-team-name').textContent = teamName;

      // 找出其他啟用組別已選走的角色
      const takenMap = {};
      for (let i = 0; i < d.teamCount; i++) {
        if (i === teamIdx) continue;
        const avId = d.teamAvatars[i] || DEFAULT_TEAM_AVATARS[i];
        takenMap[avId] = (d.teamNames[i] || '').trim() || TEAM_PRESETS[i].name;
      }

      const currentAv = d.teamAvatars[teamIdx] || DEFAULT_TEAM_AVATARS[teamIdx];
      const grid = document.getElementById('avatar-picker-grid');
      grid.innerHTML = PLAYER_AVATARS.map(av => {
        const isSelected = av.id === currentAv;
        const takenBy = takenMap[av.id];
        return `
          <button type="button"
                  class="avatar-option-btn ${isSelected ? 'is-selected' : ''} ${takenBy ? 'is-taken' : ''}"
                  data-avatar-id="${av.id}"
                  ${takenBy ? 'disabled' : ''}>
            ${takenBy ? `<span class="avatar-taken-tag">${escapeHtml(takenBy)}使用中</span>` : ''}
            ${isSelected ? `<span class="avatar-current-tag">目前造型</span>` : ''}
            <img src="assets/players/${av.id}.png" alt="${escapeHtml(av.name)}" loading="lazy" decoding="async" draggable="false" />
            <span class="avatar-option-name">${escapeHtml(av.name)}</span>
          </button>
        `;
      }).join('');

      grid.querySelectorAll('.avatar-option-btn:not(:disabled)').forEach(btn => {
        btn.addEventListener('click', () => {
          SFX.correct();
          const chosenId = btn.dataset.avatarId;
          State.setupDraft.teamAvatars[teamIdx] = chosenId;

          // 若目前班級存檔已有此組，僅同步更新 avatarId，不改動隊名、星星或位置
          const s = State.currentSave;
          if (s && s.teams[teamIdx]) {
            s.teams[teamIdx].avatarId = chosenId;
            State.saveAll();
          }

          this.close();
          SetupView.renderTeamSetup();
          UI.toast(`✨ 已換成【${getAvatarMeta(chosenId).name}】造型！`);
        });
      });

      document.getElementById('avatar-modal').classList.remove('hidden');
      syncModalBodyClass();
    },

    close() {
      document.getElementById('avatar-modal').classList.add('hidden');
      syncModalBodyClass();
    }
  };

  const SetupView = {
    render() {
      document.getElementById('setup-mascot').innerHTML = SVG.mascot('happy');
      document.getElementById('preview-tree-svg').innerHTML = SVG.flowerTree(3);
      document.getElementById('preview-monster-svg').innerHTML = SVG.emotionMonster(3);

      this.renderClassSlots();
      this.renderModeAndGoal();
      this.renderTeamSetup();
      this.renderResumeBox();
    },

    renderClassSlots() {
      const container = document.getElementById('class-slot-list');
      const names = Object.keys(State.saves);
      container.innerHTML = names.map(name => {
        const s = State.saves[name];
        const active = name === State.activeClassName ? 'active' : '';
        const modeTxt = s.mode === 'coop' ? '全班合作' : '班級對抗';
        const goalEmoji = s.goal === 'tree' ? '🌻' : '👾';
        const canDel = names.length > 1;
        return `
          <div class="class-slot-item ${active}" data-class="${escapeHtml(name)}">
            <div class="class-slot-name"><span>${goalEmoji} ${escapeHtml(name)}</span></div>
            <div class="class-slot-meta">⭐ ${s.totalStars}/${s.targetStars} ・ ${modeTxt}</div>
            ${canDel ? `<button type="button" class="slot-del-btn" data-del-class="${escapeHtml(name)}" title="刪除此班級存檔">✕</button>` : ''}
          </div>
        `;
      }).join('');

      container.querySelectorAll('.class-slot-item').forEach(el => {
        el.addEventListener('click', (e) => {
          if (e.target.closest('.slot-del-btn')) return;
          SFX.click();
          State.activeClassName = el.dataset.class;
          State.syncDraftFromActiveClass();
          State.saveAll();
          this.render();
        });
      });

      container.querySelectorAll('.slot-del-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const target = btn.dataset.delClass;
          if (!confirm(`確定要刪除「${target}」的遊戲存檔嗎？`)) return;
          delete State.saves[target];
          if (State.activeClassName === target) {
            State.activeClassName = Object.keys(State.saves)[0];
          }
          State.syncDraftFromActiveClass();
          State.saveAll();
          this.render();
          UI.toast(`已刪除「${target}」存檔`);
        });
      });
    },

    renderResumeBox() {
      const box = document.getElementById('resume-box');
      const s = State.currentSave;
      if (s && s.hasStarted) {
        box.classList.remove('hidden');
        document.getElementById('resume-title').textContent = `【${s.className}】有進行中的冒險喔！`;
        const goalName = s.goal === 'tree' ? '小花樹' : '情緒小怪獸';
        document.getElementById('resume-detail').textContent =
          `目前收集 ⭐ ${s.totalStars} / ${s.targetStars} 顆星（守護${goalName}，共 ${s.teams.length} 組）`;
      } else {
        box.classList.add('hidden');
      }
    },

    renderModeAndGoal() {
      const d = State.setupDraft;
      document.getElementById('mode-coop').classList.toggle('active', d.mode === 'coop');
      document.getElementById('mode-versus').classList.toggle('active', d.mode === 'versus');
      document.getElementById('goal-tree').classList.toggle('active', d.goal === 'tree');
      document.getElementById('goal-monster').classList.toggle('active', d.goal === 'monster');
      document.getElementById('target-stars-val').textContent = d.targetStars;

      const btn1 = document.getElementById('count-btn-1');
      btn1.disabled = d.mode === 'versus';
      if (d.mode === 'versus' && d.teamCount < 2) {
        d.teamCount = 2;
      }
    },

    renderTeamSetup() {
      const d = State.setupDraft;
      document.querySelectorAll('#team-count-selector .count-btn').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.count) === d.teamCount);
      });

      // 確保啟用組別沒有重複造型
      const usedAv = new Set();
      for (let i = 0; i < d.teamCount; i++) {
        let av = d.teamAvatars[i] || DEFAULT_TEAM_AVATARS[i];
        if (usedAv.has(av)) {
          const free = PLAYER_AVATARS.find(a => !usedAv.has(a.id));
          if (free) av = free.id;
        }
        usedAv.add(av);
        d.teamAvatars[i] = av;
      }

      const grid = document.getElementById('team-names-grid');
      grid.innerHTML = '';
      for (let i = 0; i < d.teamCount; i++) {
        const preset = TEAM_PRESETS[i];
        const avatarId = d.teamAvatars[i];
        const avMeta = getAvatarMeta(avatarId);

        const wrap = document.createElement('div');
        wrap.className = 'team-name-field';
        wrap.style.backgroundColor = avMeta.bg;
        wrap.innerHTML = `
          <button type="button" class="team-avatar-btn" data-pick-team="${i}" title="點擊更換方塊造型">
            ${SVG.teamPawn({ avatarId }, { index: i })}
            <span class="avatar-edit-badge">換裝</span>
          </button>
          <div class="team-field-inputs">
            <input type="text" maxlength="10" value="${escapeHtml(d.teamNames[i] || preset.name)}" data-team-idx="${i}" aria-label="第${i + 1}組名稱"/>
            <span class="team-avatar-label">造型：${escapeHtml(avMeta.name)}</span>
          </div>
        `;

        wrap.querySelector('.team-avatar-btn').addEventListener('click', () => AvatarModal.open(i));
        wrap.querySelector('input').addEventListener('input', (e) => {
          State.setupDraft.teamNames[i] = e.target.value;
        });
        grid.appendChild(wrap);
      }
    },

    startGame(isResume = false) {
      SFX.correct();
      const s = State.currentSave;
      if (!isResume) {
        const d = State.setupDraft;
        s.mode = d.mode;
        s.goal = d.goal;
        s.targetStars = d.targetStars;
        s.totalStars = 0;
        s.currentTeamIndex = 0;
        s.usedQuestionIds = {};
        s.victoryShown = false;
        s.hasStarted = true;
        s.teams = Array.from({ length: d.teamCount }, (_, i) => {
          const avId = d.teamAvatars[i] || DEFAULT_TEAM_AVATARS[i];
          const avMeta = getAvatarMeta(avId);
          return {
            ...TEAM_PRESETS[i],
            name: (d.teamNames[i] || '').trim() || TEAM_PRESETS[i].name,
            avatarId: avId,
            color: avMeta.color,
            bg: avMeta.bg,
            pos: 0,
            stars: 0,
            skipNext: false
          };
        });
        State.saveAll();
      } else {
        normalizeClassSave(s);
        // 續玩時套用造型顏色（保留隊名、分數與棋盤位置）
        s.teams.forEach((t, i) => {
          const avMeta = getAvatarMeta(getTeamAvatarId(t, i));
          t.color = avMeta.color;
          t.bg = avMeta.bg;
        });
        State.saveAll();
      }

      document.getElementById('title-screen').classList.remove('active');
      document.getElementById('setup-screen').classList.remove('active');
      document.getElementById('game-screen').classList.add('active');
      BoardView.clearUndoStar();
      BoardView.renderAll();
      BoardView.centerScrollIfNarrow();
      BoardView.setMascot('happy', `歡迎登上【${s.className}】的方塊島！輪到「${s.teams[s.currentTeamIndex].name}」擲骰子囉！`);
    }
  };

  // =========================================================================
  // 七、24 格立體積木主棋盤與核心流程
  // =========================================================================
  const BoardView = {
    lastStarAward: null,

    centerScrollIfNarrow() {
      const wrap = document.getElementById('board-scroll-wrap');
      if (!wrap) return;
      requestAnimationFrame(() => {
        if (wrap.scrollWidth > wrap.clientWidth) {
          wrap.scrollLeft = Math.round((wrap.scrollWidth - wrap.clientWidth) / 2);
        }
      });
    },

    clearUndoStar() {
      this.lastStarAward = null;
      this.updateUndoButtons();
    },

    updateUndoButtons() {
      const drawerBtn = document.getElementById('btn-undo-star');
      const quickBtn = document.getElementById('btn-quick-undo');
      if (this.lastStarAward) {
        if (drawerBtn) {
          drawerBtn.disabled = false;
          drawerBtn.textContent = `↶ 復原給星（${this.lastStarAward.label}）`;
        }
        if (quickBtn) {
          quickBtn.classList.remove('hidden');
          quickBtn.title = `復原：${this.lastStarAward.label}`;
        }
      } else {
        if (drawerBtn) {
          drawerBtn.disabled = true;
          drawerBtn.textContent = '↶ 復原上一次給星（尚無紀錄）';
        }
        if (quickBtn) quickBtn.classList.add('hidden');
      }
    },

    undoLastStarAward() {
      const snap = this.lastStarAward;
      if (!snap) return;
      const s = State.currentSave;
      if (!s || s.className !== snap.className) {
        this.clearUndoStar();
        return;
      }
      SFX.click();
      s.totalStars = snap.prevTotalStars;
      s.victoryShown = snap.prevVictoryShown;
      s.currentTeamIndex = snap.prevTeamIndex;
      s.teams.forEach((t, i) => {
        if (typeof snap.prevTeamsStars[i] === 'number') t.stars = snap.prevTeamsStars[i];
      });
      State.saveAll();
      this.clearUndoStar();
      this.renderHud();
      this.renderPawns();
      this.renderTeacherDrawerControls();
      this.setMascot('happy', `已復原「${snap.label}」，現在輪到「${s.teams[s.currentTeamIndex].name}」喔！`);
      UI.toast(`↶ 已復原上一次給星（${snap.label}）！`);
    },

    renderAll() {
      State.rebuildBoardLayout();
      this.renderBoardTiles();
      this.renderHud();
      this.renderPawns();
      this.renderTeacherDrawerControls();
    },

    renderBoardTiles() {
      const grid = document.getElementById('board-grid');
      grid.querySelectorAll('.board-tile').forEach(el => el.remove());
      const center = document.getElementById('board-center');

      State.boardLayout.forEach((catId, idx) => {
        const coord = UI.tileGridCoord(idx);
        const tile = document.createElement('div');
        const isStart = catId === 'start';
        const meta = isStart
          ? { shortName: '起點', name: '起點', subtitle: '經過送全班 +1 顆星' }
          : CATEGORY_META[catId];
        const pal = TILE_BLOCK_PALETTE[catId] || TILE_BLOCK_PALETTE.happy;

        tile.className = `board-tile ${isStart ? 'tile-start' : ''}`;
        tile.id = `board-tile-${idx}`;
        tile.style.gridColumn = coord.col;
        tile.style.gridRow = coord.row;
        tile.style.setProperty('--tile-top', pal.top);
        tile.style.setProperty('--tile-side', pal.side);

        tile.innerHTML = `
          <span class="tile-num">${idx === 0 ? 'GO' : idx}</span>
          <div class="tile-icon">${SVG.tileIcon(catId)}</div>
          <div class="tile-label">${meta.shortName}</div>
          ${isStart ? '<div class="tile-sub">經過+1⭐</div>' : ''}
          <div class="tile-pawns" id="tile-pawns-${idx}"></div>
        `;

        // 單點格子仍只顯示說明，避免孩子誤觸抽題
        tile.addEventListener('click', () => {
          SFX.click();
          const desc = isStart
            ? '起點：每次經過直接送全班 +1 顆星星！'
            : `第 ${idx} 格【${meta.name}】：${meta.subtitle}`;
          this.setMascot('happy', desc);
        });

        grid.insertBefore(tile, center);
      });
    },

    renderPawns(hoppingTeamIdx = -1) {
      const s = State.currentSave;
      if (!s) return;
      const byTile = Array.from({ length: 24 }, () => []);
      s.teams.forEach((team, idx) => {
        const p = ((team.pos % 24) + 24) % 24;
        byTile[p].push({ team, idx });
      });

      for (let i = 0; i < 24; i++) {
        const dock = document.getElementById(`tile-pawns-${i}`);
        const tileEl = document.getElementById(`board-tile-${i}`);
        if (!dock) continue;
        dock.innerHTML = '';
        dock.classList.remove('multi-2', 'multi-many');
        const group = byTile[i];
        if (tileEl) tileEl.classList.toggle('has-pawns', group.length > 0);
        if (group.length === 2) dock.classList.add('multi-2');
        else if (group.length >= 3) dock.classList.add('multi-many');

        group.forEach(({ team, idx }) => {
          const avMeta = getAvatarMeta(getTeamAvatarId(team, idx));
          const p = document.createElement('div');
          p.className = 'board-pawn';
          p.style.setProperty('--pawn-color', avMeta.color);
          p.style.setProperty('--pawn-bg', avMeta.bg);
          if (idx === s.currentTeamIndex) p.classList.add('is-current');
          if (idx === hoppingTeamIdx) p.classList.add('hopping');
          p.title = `${team.name}（${avMeta.name}）`;
          p.innerHTML = `
            ${idx === s.currentTeamIndex ? '<span class="pawn-turn-arrow" aria-hidden="true">▼</span>' : ''}
            ${SVG.teamPawn(team, { index: idx })}
          `;
          dock.appendChild(p);
        });
      }
    },

    renderHud() {
      const s = State.currentSave;
      if (!s) return;

      document.getElementById('hud-class-name').textContent = s.className;
      document.getElementById('hud-mode-label').textContent = s.mode === 'coop' ? '🌈 全班合作' : '🏆 班級對抗';
      const filterBadge = document.getElementById('hud-filter-badge');
      filterBadge.classList.toggle('hidden', State.enabledCategories.length === ALL_PLAYABLE_CATS.length);

      document.getElementById('hud-stars-now').textContent = s.totalStars;
      document.getElementById('hud-stars-target').textContent = s.targetStars;
      const pct = Math.min(100, Math.round((s.totalStars / Math.max(1, s.targetStars)) * 100));
      document.getElementById('hud-progress-fill').style.width = `${pct}%`;

      const stage = UI.goalStage(s.totalStars, s.targetStars);
      const stageMeta = UI.goalStageMeta(s.goal, stage);
      document.getElementById('hud-stage-label').textContent = stageMeta.badge;
      document.getElementById('goal-caption').textContent = stageMeta.caption;
      document.getElementById('goal-artwork').innerHTML = s.goal === 'tree'
        ? SVG.flowerTree(stage)
        : SVG.emotionMonster(stage);

      const strip = document.getElementById('teams-strip');
      strip.innerHTML = s.teams.map((t, idx) => {
        const isCur = idx === s.currentTeamIndex;
        const skipTag = t.skipNext ? ' ⏸️' : '';
        return `
          <div class="team-hud-chip ${isCur ? 'active-team' : ''} ${t.skipNext ? 'skipped-team' : ''}">
            <span class="team-chip-ico">${SVG.teamPawn(t, { index: idx })}</span>
            <span>${escapeHtml(t.name)}${skipTag}</span>
            <span class="team-chip-stars">⭐ ${t.stars}</span>
            ${isCur ? '<span class="team-turn-pill-tag">輪到你</span>' : ''}
          </div>
        `;
      }).join('');

      const curTeam = s.teams[s.currentTeamIndex];
      document.getElementById('turn-team-name').textContent = curTeam.name;
      document.getElementById('turn-avatar-mini').innerHTML = SVG.teamPawn(curTeam, { index: s.currentTeamIndex });

      document.getElementById('btn-roll-dice').disabled = State.isRolling;
      document.getElementById('btn-next-turn').disabled = State.isRolling;
    },

    setMascot(mood = 'happy', speech = '') {
      document.getElementById('board-mascot-svg').innerHTML = SVG.mascot(mood);
      if (speech) document.getElementById('mascot-speech').textContent = speech;
    },

    highlightTile(idx) {
      document.querySelectorAll('.board-tile.tile-highlight').forEach(el => el.classList.remove('tile-highlight'));
      if (idx >= 0) {
        const el = document.getElementById(`board-tile-${idx}`);
        if (el) el.classList.add('tile-highlight');
      }
    },

    /** 防連點擲骰子 ＋ 逐格跳動與落地回彈 */
    async rollDice() {
      if (State.isRolling) return;
      State.isRolling = true;
      const rollBtn = document.getElementById('btn-roll-dice');
      const skipBtn = document.getElementById('btn-next-turn');
      rollBtn.disabled = true;
      skipBtn.disabled = true;

      const s = State.currentSave;
      const curTeam = s.teams[s.currentTeamIndex];

      if (curTeam.skipNext) {
        curTeam.skipNext = false;
        State.saveAll();
        UI.toast(`🫛「${curTeam.name}」這回合休息一下，下回合馬上出發！`);
        State.isRolling = false;
        this.nextTurn();
        return;
      }

      const diceBox = document.getElementById('dice-display');
      const diceText = document.getElementById('dice-btn-text');
      diceBox.classList.add('rolling');
      diceText.textContent = '骰子滾動中…';
      this.setMascot('surprise', `加油加油！「${curTeam.name}」會擲出幾點呢？`);

      const finalNum = Math.floor(Math.random() * 6) + 1;
      for (let i = 0; i < 11; i++) {
        diceBox.innerHTML = SVG.diceFace(Math.floor(Math.random() * 6) + 1);
        SFX.diceTick();
        await wait(70);
      }

      diceBox.classList.remove('rolling');
      diceBox.innerHTML = SVG.diceFace(finalNum);
      diceText.textContent = `擲出了 ${finalNum} 點！`;
      this.setMascot('cheer', `哇！「${curTeam.name}」擲出 ${finalNum} 點，前進 ${finalNum} 步！`);

      await this.moveTeamSteps(s.currentTeamIndex, finalNum, true);
      diceText.textContent = '擲骰子！';
      State.isRolling = false;
      this.renderHud();
    },

    async moveTeamSteps(teamIdx, steps, triggerLanding = true) {
      const s = State.currentSave;
      const team = s.teams[teamIdx];
      const dir = steps >= 0 ? 1 : -1;
      const absSteps = Math.abs(steps);
      let passedStart = false;

      for (let i = 0; i < absSteps; i++) {
        await wait(280);
        const prevPos = team.pos;
        team.pos = (team.pos + dir + 24) % 24;
        if (dir > 0 && prevPos !== 0 && team.pos === 0) {
          passedStart = true;
        }
        SFX.hop(i);
        this.renderPawns(teamIdx);
        this.highlightTile(team.pos);
      }
      State.saveAll();

      if (passedStart) {
        SFX.startPass();
        UI.toast('🚩 經過起點！全班獲得 +1 顆閃亮星星！');
        const startTile = document.getElementById('board-tile-0');
        const r = startTile.getBoundingClientRect();
        await this.awardStars(1, teamIdx, r.left + r.width / 2, r.top + r.height / 2, null, false);
        await wait(550);
      }

      if (triggerLanding) {
        await wait(220);
        const catId = State.boardLayout[team.pos];
        if (catId === 'start') {
          if (!passedStart) {
            SFX.startPass();
            UI.toast('🚩 剛好停在起點！全班獲得 +1 顆星！');
            const r = document.getElementById('board-tile-0').getBoundingClientRect();
            await this.awardStars(1, teamIdx, r.left + r.width / 2, r.top + r.height / 2, null, true);
          } else {
            this.nextTurn();
          }
        } else {
          QuestionModal.open(catId, teamIdx);
        }
      }
    },

    nextTurn() {
      const s = State.currentSave;
      s.currentTeamIndex = (s.currentTeamIndex + 1) % s.teams.length;
      State.saveAll();
      this.highlightTile(-1);
      this.renderHud();
      this.renderPawns();
      const nextTeam = s.teams[s.currentTeamIndex];
      this.setMascot('happy', `現在換「${nextTeam.name}」上場囉！請按下方大按鈕擲骰子！`);
    },

    awardStars(amount, teamIdx, originX, originY, borrowTeamIdx = null, advanceTurnAfter = true) {
      return new Promise((resolve) => {
        const s = State.currentSave;
        const prevStage = UI.goalStage(s.totalStars, s.targetStars);
        const snap = {
          className: s.className,
          prevTotalStars: s.totalStars,
          prevTeamsStars: s.teams.map(t => t.stars),
          prevVictoryShown: s.victoryShown,
          prevTeamIndex: s.currentTeamIndex,
          label: `${(s.teams[teamIdx] && s.teams[teamIdx].name) || '全班'} +${amount}⭐`
            + (borrowTeamIdx !== null && s.teams[borrowTeamIdx] && borrowTeamIdx !== teamIdx
              ? `、${s.teams[borrowTeamIdx].name} +1⭐` : '')
        };

        UI.launchFlyingStars(amount, originX, originY, () => {
          s.totalStars += amount;
          if (s.teams[teamIdx]) s.teams[teamIdx].stars += amount;

          if (borrowTeamIdx !== null && s.teams[borrowTeamIdx] && borrowTeamIdx !== teamIdx) {
            s.teams[borrowTeamIdx].stars += 1;
            s.totalStars += 1;
            UI.toast(`💖 借光成功！「${s.teams[borrowTeamIdx].name}」也獲得 +1 顆鼓勵星！`);
          }

          this.lastStarAward = snap;
          State.saveAll();
          const newStage = UI.goalStage(s.totalStars, s.targetStars);
          this.renderHud();
          this.renderTeacherDrawerControls();
          this.updateUndoButtons();

          if (newStage > prevStage) {
            SFX.levelUp();
            UI.triggerLevelUpGlow();
            const meta = UI.goalStageMeta(s.goal, newStage);
            if (newStage < 3) {
              UI.toast(`✨ 夥伴長大啦！${meta.badge}！`, 3000);
            }
            this.setMascot('cheer', meta.caption);
          } else {
            this.setMascot('cheer', `太棒了！獲得 ${amount} 顆閃亮星星！`);
          }

          if (s.totalStars >= s.targetStars && !s.victoryShown) {
            s.victoryShown = true;
            State.saveAll();
            setTimeout(() => VictoryModal.open(), 650);
          } else if (advanceTurnAfter) {
            setTimeout(() => this.nextTurn(), 520);
          }
          resolve();
        });
      });
    },

    renderTeacherDrawerControls() {
      const s = State.currentSave;
      if (!s) return;
      const starList = document.getElementById('drawer-star-controls');
      starList.innerHTML = `
        <div class="drawer-star-row">
          <span>🌟 共同目標總星數</span>
          <div class="drawer-mini-btns">
            <button type="button" class="mini-round-btn" data-adj="total" data-delta="-1">－</button>
            <strong>${s.totalStars}</strong>
            <button type="button" class="mini-round-btn" data-adj="total" data-delta="1">＋</button>
          </div>
        </div>
        ${s.teams.map((t, i) => `
          <div class="drawer-star-row">
            <span>${escapeHtml(t.name)}</span>
            <div class="drawer-mini-btns">
              <button type="button" class="mini-round-btn" data-adj="team" data-idx="${i}" data-delta="-1">－</button>
              <strong>${t.stars}</strong>
              <button type="button" class="mini-round-btn" data-adj="team" data-idx="${i}" data-delta="1">＋</button>
            </div>
          </div>
        `).join('')}
      `;

      starList.querySelectorAll('.mini-round-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          SFX.click();
          const prevStage = UI.goalStage(s.totalStars, s.targetStars);
          const delta = Number(btn.dataset.delta);
          if (btn.dataset.adj === 'total') {
            s.totalStars = Math.max(0, s.totalStars + delta);
          } else {
            const idx = Number(btn.dataset.idx);
            const prev = s.teams[idx].stars;
            s.teams[idx].stars = Math.max(0, prev + delta);
            s.totalStars = Math.max(0, s.totalStars + (s.teams[idx].stars - prev));
          }
          State.saveAll();
          const newStage = UI.goalStage(s.totalStars, s.targetStars);
          if (s.totalStars < s.targetStars) s.victoryShown = false;
          this.renderHud();
          this.renderTeacherDrawerControls();
          if (newStage !== prevStage) {
            const meta = UI.goalStageMeta(s.goal, newStage);
            this.setMascot(newStage > prevStage ? 'cheer' : 'happy', meta.caption);
          }
          if (newStage > prevStage) {
            SFX.levelUp();
            UI.triggerLevelUpGlow();
          }
          if (s.totalStars >= s.targetStars && !s.victoryShown) {
            s.victoryShown = true;
            State.saveAll();
            document.getElementById('teacher-drawer').classList.add('hidden');
            setTimeout(() => VictoryModal.open(), 400);
          }
        });
      });

      const moveTeamSel = document.getElementById('drawer-move-team');
      const prevTeamVal = moveTeamSel.value;
      moveTeamSel.innerHTML = s.teams.map((t, i) => `<option value="${i}">${escapeHtml(t.name)}（第${t.pos}格）</option>`).join('');
      if (prevTeamVal && s.teams[Number(prevTeamVal)]) moveTeamSel.value = prevTeamVal;

      const jumpTileSel = document.getElementById('drawer-jump-tile');
      jumpTileSel.innerHTML = State.boardLayout.map((catId, idx) => {
        const label = catId === 'start' ? '起點' : CATEGORY_META[catId].shortName;
        return `<option value="${idx}">第 ${idx} 格：${label}</option>`;
      }).join('');
    }
  };

  // =========================================================================
  // 八、互動題目卡引擎
  // =========================================================================
  const QuestionModal = {
    orchardTimer: null,
    inlineTimer: null,

    open(catId, teamIdx) {
      const drawn = State.drawQuestion(catId);
      if (!drawn) {
        UI.toast('目前沒有可用題目，請先至老師後台新增或開啟題庫類別！');
        BoardView.nextTurn();
        return;
      }

      const meta = CATEGORY_META[drawn.catId];
      const q = drawn.question;

      State.activeCard = {
        catId: drawn.catId,
        meta,
        question: q,
        teamIdx,
        detectiveCluesOpen: [false, false, false],
        detectiveScenarioIdx: Math.floor(Math.random() * ((q.clues && q.clues.scenarios.length) || 1)),
        detectiveSolved: false,
        twistRevealed: false,
        twistEffectDone: false,
        ttsText: ''
      };

      const cardBox = document.getElementById('question-card-box');
      cardBox.classList.remove('shake-drama');
      if (meta.type === 'chance' || meta.type === 'fate') {
        SFX.twistAlert();
        void cardBox.offsetWidth;
        cardBox.classList.add('shake-drama');
      } else {
        SFX.cardOpen();
      }

      const pal = TILE_BLOCK_PALETTE[drawn.catId] || TILE_BLOCK_PALETTE.happy;
      document.getElementById('q-header').style.backgroundColor = pal.top;
      document.getElementById('q-cat-icon').innerHTML = SVG.tileIcon(drawn.catId);
      document.getElementById('q-cat-name').textContent = meta.name;
      document.getElementById('q-cat-sub').textContent = meta.subtitle;

      const mood = meta.type === 'detective' ? 'thinking'
        : (meta.type === 'chance' || meta.type === 'fate') ? 'surprise'
        : meta.type === 'orchard' ? 'calm' : 'happy';
      document.getElementById('q-mascot-mini').innerHTML = SVG.mascot(mood);

      document.querySelectorAll('.rate-btn').forEach(b => b.classList.remove('recommended-rate'));
      this.setupBorrowLightBar(teamIdx);

      const body = document.getElementById('q-body');
      body.innerHTML = '';
      body.scrollTop = 0;

      if (meta.type === 'detective') this.renderDetective(body);
      else if (meta.type === 'orchard') this.renderOrchard(body);
      else if (meta.type === 'truefalse') this.renderTrueFalse(body);
      else if (meta.type === 'chance' || meta.type === 'fate') this.renderTwistCard(body);
      else this.renderStandard(body);

      document.getElementById('question-modal').classList.remove('hidden');
      syncModalBodyClass();
    },

    setupBorrowLightBar(teamIdx) {
      const s = State.currentSave;
      const bar = document.getElementById('borrow-light-bar');
      const chk = document.getElementById('chk-borrow-light');
      const sel = document.getElementById('select-borrow-team');
      chk.checked = false;

      if (s.mode === 'versus' && s.teams.length > 1) {
        bar.classList.remove('hidden');
        sel.innerHTML = s.teams
          .map((t, i) => i === teamIdx ? '' : `<option value="${i}">${escapeHtml(t.name)}</option>`)
          .join('');
      } else {
        bar.classList.add('hidden');
      }
    },

    close(advanceTurn = false) {
      TTS.stop();
      clearInterval(this.orchardTimer);
      clearInterval(this.inlineTimer);
      document.getElementById('question-modal').classList.add('hidden');
      State.activeCard = null;
      syncModalBodyClass();
      if (advanceTurn) BoardView.nextTurn();
    },

    renderStandard(body) {
      const { meta, question } = State.activeCard;
      State.activeCard.ttsText = `${meta.name}。${question.text}`;
      body.innerHTML = `
        <div class="q-main-prompt">${escapeHtml(question.text)}</div>
        <div class="q-sub-tip">💡 討論或示範完畢後，請老師點選下方星星送給這組夥伴喔！</div>
      `;
    },

    renderTrueFalse(body) {
      const { question } = State.activeCard;
      State.activeCard.ttsText = `是非快問快答！請用身體比出 O 或 X。${question.text}`;

      body.innerHTML = `
        <div class="q-main-prompt">${escapeHtml(question.text)}</div>
        <div class="tf-buttons-row">
          <button type="button" class="tf-btn tf-btn-o" data-ans="O">⭕ O<small>對！雙手頭上畫大圈</small></button>
          <button type="button" class="tf-btn tf-btn-x" data-ans="X">❌ X<small>錯！雙手胸前大交叉</small></button>
        </div>
        <div id="tf-explain" class="tf-explain-box hidden"></div>
      `;

      body.querySelectorAll('.tf-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const picked = btn.dataset.ans;
          const isRight = picked === question.correct;
          const exp = document.getElementById('tf-explain');
          exp.classList.remove('hidden');

          body.querySelectorAll('.tf-btn').forEach(b => {
            b.classList.toggle('chosen-right', b.dataset.ans === question.correct);
            b.classList.toggle('chosen-wrong', b.dataset.ans !== question.correct);
          });

          if (isRight) {
            SFX.correct();
            document.getElementById('q-mascot-mini').innerHTML = SVG.mascot('cheer');
            exp.textContent = `🎉 ${question.explanation}`;
            document.querySelector('.rate-3').classList.add('recommended-rate');
          } else {
            SFX.wrong();
            document.getElementById('q-mascot-mini').innerHTML = SVG.mascot('encourage');
            exp.textContent = `💛 好勇敢的嘗試！答案是 ${question.correct}：${question.explanation}`;
            document.querySelector('.rate-2').classList.add('recommended-rate');
          }
          State.activeCard.ttsText = exp.textContent;
        });
      });
    },

    renderDetective(body) {
      const card = State.activeCard;
      const q = card.question;
      const scenarios = (q.clues && q.clues.scenarios) || [''];
      const scenarioLabels = ['情境 A', '情境 B', '情境 C'];

      const updateTts = () => {
        const parts = ['情緒小偵探！翻開線索，猜猜看這是什麼情緒？'];
        if (card.detectiveCluesOpen[0]) parts.push(`線索一，身體感覺：${q.clues.body}。`);
        if (card.detectiveCluesOpen[1]) parts.push(`線索二，想做的事：${q.clues.action}。`);
        if (card.detectiveCluesOpen[2]) parts.push(`線索三，發生什麼事：${scenarios[card.detectiveScenarioIdx]}。`);
        card.ttsText = parts.join(' ');
      };

      const renderInner = () => {
        const openedCount = card.detectiveCluesOpen.filter(Boolean).length;
        const recStars = openedCount <= 1 ? 3 : openedCount === 2 ? 2 : 1;
        updateTts();

        body.innerHTML = `
          <div class="detective-status-bar">
            <span>🔍 翻越少張線索猜對，星星越多喔！</span>
            <span class="pill-badge badge-gold">已翻開 ${openedCount} / 3 張線索（目前猜對推薦 ${'⭐'.repeat(recStars)}）</span>
          </div>

          <div class="detective-clues-grid">
            <button type="button" class="clue-card-btn ${card.detectiveCluesOpen[0] ? 'revealed' : ''}" data-clue="0">
              <span class="clue-badge">線索 1：身體感覺</span>
              ${card.detectiveCluesOpen[0]
                ? `<div class="clue-revealed-text">🫀 ${escapeHtml(q.clues.body)}</div>`
                : `<div class="clue-cover-ico">🔍</div><div class="clue-cover-text">點我翻開線索</div>`}
            </button>

            <button type="button" class="clue-card-btn ${card.detectiveCluesOpen[1] ? 'revealed' : ''}" data-clue="1">
              <span class="clue-badge">線索 2：想做的事</span>
              ${card.detectiveCluesOpen[1]
                ? `<div class="clue-revealed-text">🏃 ${escapeHtml(q.clues.action)}</div>`
                : `<div class="clue-cover-ico">🔍</div><div class="clue-cover-text">點我翻開線索</div>`}
            </button>

            <div class="clue-card-btn ${card.detectiveCluesOpen[2] ? 'revealed' : ''}" data-clue="2" role="button" tabindex="0">
              <span class="clue-badge">線索 3：發生什麼事（${scenarioLabels[card.detectiveScenarioIdx] || '情境'}）</span>
              ${card.detectiveCluesOpen[2]
                ? `<div class="clue-revealed-text">📖 ${escapeHtml(scenarios[card.detectiveScenarioIdx] || '')}</div>
                   ${scenarios.length > 1 ? `<button type="button" class="btn-swap-scenario" id="btn-swap-scenario">🔄 換一個情境</button>` : ''}`
                : `<div class="clue-cover-ico">🔍</div><div class="clue-cover-text">點我翻開線索</div>`}
            </div>
          </div>

          <div id="detective-feedback" class="q-sub-tip ${card.detectiveSolved ? '' : 'hidden'}"></div>

          <div class="detective-options-row" id="detective-options-row">
            ${q.options.map(opt => `
              <button type="button" class="emotion-choice-btn" data-opt="${escapeHtml(opt)}">
                ${SVG.emotionFace(opt)}
                <span class="emotion-choice-label">${escapeHtml(opt)}</span>
              </button>
            `).join('')}
          </div>
        `;

        body.querySelectorAll('[data-clue]').forEach(el => {
          el.addEventListener('click', (e) => {
            if (e.target.closest('#btn-swap-scenario')) return;
            const idx = Number(el.dataset.clue);
            if (!card.detectiveCluesOpen[idx]) {
              SFX.clueFlip();
              card.detectiveCluesOpen[idx] = true;
              renderInner();
            }
          });
        });

        const swapBtn = document.getElementById('btn-swap-scenario');
        if (swapBtn) {
          swapBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            SFX.click();
            card.detectiveScenarioIdx = (card.detectiveScenarioIdx + 1) % scenarios.length;
            renderInner();
          });
        }

        body.querySelectorAll('.emotion-choice-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            if (card.detectiveSolved) return;
            const picked = btn.dataset.opt;
            const fb = document.getElementById('detective-feedback');
            fb.classList.remove('hidden');

            if (picked === q.answer) {
              card.detectiveSolved = true;
              SFX.correct();
              btn.classList.add('is-correct');
              document.getElementById('q-mascot-mini').innerHTML = SVG.mascot('cheer');
              const used = card.detectiveCluesOpen.filter(Boolean).length;
              const starRec = used <= 1 ? 3 : used === 2 ? 2 : 1;
              fb.textContent = `🎉 恭喜小偵探答對了！謎底就是【${q.answer}】！只翻了 ${used} 張線索，推薦給 ${'⭐'.repeat(starRec)}！`;
              document.querySelectorAll('.rate-btn').forEach(b => b.classList.remove('recommended-rate'));
              document.querySelector(`.rate-${starRec}`).classList.add('recommended-rate');
            } else {
              SFX.wrong();
              btn.classList.add('is-wrong');
              document.getElementById('q-mascot-mini').innerHTML = SVG.mascot('encourage');
              fb.textContent = `💛 差一點點喔！不是「${picked}」，再多翻一張線索或猜猜看吧！`;
            }
          });
        });
      };

      renderInner();
    },

    renderOrchard(body) {
      const q = State.activeCard.question;
      State.activeCard.ttsText = `果園小幫手，${q.title}。${q.text}`;

      const radius = 48;
      const circumference = 2 * Math.PI * radius;

      body.innerHTML = `
        <div class="orchard-stage" id="orchard-stage">
          <div class="orchard-svg-wrap">
            ${SVG.orchardAnim(q.animType || 'apple')}
          </div>
          <div class="orchard-right">
            <div class="pill-badge badge-gold">🍎 ${escapeHtml(q.title)}（${escapeHtml(q.bodyPart || '全身放鬆')}）</div>
            <div class="orchard-phase-badge" id="orc-phase-badge">準備開始放鬆魔法！</div>
            <div class="orchard-ring-wrap">
              <svg viewBox="0 0 116 116" class="orchard-ring-svg">
                <circle cx="58" cy="58" r="${radius}" fill="none" stroke="rgba(22,50,84,0.16)" stroke-width="11"/>
                <circle id="orc-ring-progress" cx="58" cy="58" r="${radius}" fill="none" stroke="#FF7E36" stroke-width="11"
                        stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="0"/>
              </svg>
              <span class="orchard-ring-num" id="orc-timer-num">3+5</span>
            </div>
            <div class="orchard-cue-text" id="orc-cue-text">${escapeHtml(q.text)}</div>
            <div class="orchard-btn-row" id="orc-btn-row">
              <button type="button" class="btn-block-gold btn-sm" id="btn-orc-start" style="font-size:1.06rem;padding:10px 24px;">▶️ 開始跟著做（3秒→5秒）</button>
            </div>
          </div>
        </div>
      `;

      const runCycle = () => {
        clearInterval(this.orchardTimer);
        const stage = document.getElementById('orchard-stage');
        const badge = document.getElementById('orc-phase-badge');
        const numEl = document.getElementById('orc-timer-num');
        const ring = document.getElementById('orc-ring-progress');
        const cueEl = document.getElementById('orc-cue-text');
        const btnRow = document.getElementById('orc-btn-row');

        btnRow.innerHTML = `<span class="pill-badge badge-grass">跟著畫面和聲音一起做喔～</span>`;

        stage.classList.remove('phase-relax');
        stage.classList.add('phase-tense');
        badge.textContent = '💪 用力！堅持住！';
        cueEl.textContent = q.tenseCue || q.text;
        ring.style.stroke = '#FF7E36';
        SFX.tenseCharge();
        document.getElementById('q-mascot-mini').innerHTML = SVG.mascot('surprise');

        let elapsedMs = 0;
        const tenseMs = 3000;
        const relaxMs = 5000;
        const totalMs = tenseMs + relaxMs;
        let enteredRelax = false;

        this.orchardTimer = setInterval(() => {
          elapsedMs += 100;

          if (elapsedMs <= tenseMs) {
            const left = Math.ceil((tenseMs - elapsedMs) / 1000);
            numEl.textContent = Math.max(1, left);
            ring.style.strokeDashoffset = circumference * (elapsedMs / tenseMs);
          } else if (elapsedMs <= totalMs) {
            if (!enteredRelax) {
              enteredRelax = true;
              stage.classList.remove('phase-tense');
              stage.classList.add('phase-relax');
              badge.textContent = '🌿 放輕鬆～呼～';
              cueEl.textContent = q.relaxCue || '全部放開，感覺身體軟綿綿的好舒服～';
              ring.style.stroke = '#3B9620';
              SFX.relaxRelease();
              document.getElementById('q-mascot-mini').innerHTML = SVG.mascot('calm');
            }
            const relElapsed = elapsedMs - tenseMs;
            const left = Math.ceil((relaxMs - relElapsed) / 1000);
            numEl.textContent = Math.max(1, left);
            ring.style.strokeDashoffset = circumference * (relElapsed / relaxMs);
          } else {
            clearInterval(this.orchardTimer);
            SFX.correct();
            badge.textContent = '✨ 身體充飽放鬆能量啦！';
            numEl.textContent = '✓';
            ring.style.strokeDashoffset = 0;
            document.getElementById('q-mascot-mini').innerHTML = SVG.mascot('cheer');
            document.querySelector('.rate-3').classList.add('recommended-rate');

            btnRow.innerHTML = `
              <button type="button" class="btn-block-white" id="btn-orc-again">🔄 再做一次</button>
              <button type="button" class="btn-block-grass" id="btn-orc-claim">⭐ 完成領星星 (+2)</button>
            `;
            document.getElementById('btn-orc-again').addEventListener('click', runCycle);
            document.getElementById('btn-orc-claim').addEventListener('click', (ev) => {
              const r = ev.currentTarget.getBoundingClientRect();
              this.submitRating(2, r.left + r.width / 2, r.top + r.height / 2);
            });
          }
        }, 100);
      };

      document.getElementById('btn-orc-start').addEventListener('click', runCycle);
    },

    renderTwistCard(body) {
      const card = State.activeCard;
      const q = card.question;
      const isChance = card.meta.type === 'chance';
      card.ttsText = `${card.meta.name}，${q.title}。${q.setup}`;

      const renderInner = () => {
        if (!card.twistRevealed) {
          body.innerHTML = `
            <div class="twist-stage">
              <div class="twist-title-badge">${isChance ? '🎁' : '⚡'} 【${escapeHtml(q.title)}】</div>
              <div class="twist-setup-box">${escapeHtml(q.setup)}</div>
              <button type="button" class="btn-reveal-twist" id="btn-reveal-twist">
                👀 點這裡揭曉大反轉！
              </button>
            </div>
          `;
          document.getElementById('btn-reveal-twist').addEventListener('click', () => {
            SFX.twistReveal();
            card.twistRevealed = true;
            card.ttsText = `${q.title}大反轉！${q.twist}`;
            document.getElementById('q-mascot-mini').innerHTML = SVG.mascot('cheer');
            renderInner();
          });
        } else {
          let actionBtns = '';
          if (q.timerSeconds && q.timerSeconds > 0) {
            actionBtns += `<button type="button" class="inline-timer-btn" id="btn-inline-timer">⏱️ 開始 ${q.timerSeconds} 秒倒數</button>`;
          }
          if (q.effect && !card.twistEffectDone) {
            if (q.effect.type === 'move_and_star') {
              actionBtns += `<button type="button" class="btn-block-grass" id="btn-apply-effect">🚀 立刻往前跳 ${q.effect.steps} 步 ＋ 拿 ${q.effect.stars} 星！</button>`;
            } else if (q.effect.type === 'move_forward') {
              actionBtns += `<button type="button" class="btn-block-grass" id="btn-apply-effect">🚀 甩完毛毛蟲！前進 ${q.effect.steps} 格！</button>`;
            } else if (q.effect.type === 'move_or_dodge') {
              actionBtns += `<button type="button" class="btn-block-white" id="btn-apply-effect">😅 沒過關，退後 ${Math.abs(q.effect.steps)} 格</button>`;
            } else if (q.effect.type === 'skip_or_dodge') {
              actionBtns += `<button type="button" class="btn-block-white" id="btn-apply-effect">🫛 老師沒笑出來，下回合休息一次</button>`;
            } else if (q.effect.type === 'share_star') {
              actionBtns += `<button type="button" class="btn-block-grass" id="btn-apply-effect">🤝 好朋友借光！一起領星星！</button>`;
            } else if (q.effect.type === 'advance_and_gift') {
              actionBtns += `<button type="button" class="btn-block-grass" id="btn-apply-effect">💌 前進 ${q.effect.steps} 格並送分數最低組 +1 星！</button>`;
            }
          }

          body.innerHTML = `
            <div class="twist-stage">
              <div class="twist-title-badge">${isChance ? '🎉' : '😂'} 【${escapeHtml(q.title)}】</div>
              <div class="twist-reveal-box">${escapeHtml(q.twist)}</div>
              <div class="twist-tools-row">${actionBtns}</div>
              <div class="q-sub-tip">💡 任務完成後，點選下方老師評分星星就能直接發射星星喔！</div>
            </div>
          `;

          const timerBtn = document.getElementById('btn-inline-timer');
          if (timerBtn) {
            timerBtn.addEventListener('click', () => {
              clearInterval(this.inlineTimer);
              let left = q.timerSeconds;
              SFX.click();
              timerBtn.textContent = `⏱️ 剩餘 ${left} 秒…`;
              this.inlineTimer = setInterval(() => {
                left--;
                if (left > 0) {
                  SFX.diceTick();
                  timerBtn.textContent = `⏱️ 剩餘 ${left} 秒…`;
                } else {
                  clearInterval(this.inlineTimer);
                  SFX.timerDone();
                  timerBtn.textContent = '🔔 時間到！再計時一次';
                }
              }, 1000);
            });
          }

          const effBtn = document.getElementById('btn-apply-effect');
          if (effBtn) {
            effBtn.addEventListener('click', async (ev) => {
              card.twistEffectDone = true;
              const r = ev.currentTarget.getBoundingClientRect();
              const eff = q.effect;
              const teamIdx = card.teamIdx;
              const s = State.currentSave;

              if (eff.type === 'move_and_star') {
                this.close(false);
                await BoardView.moveTeamSteps(teamIdx, eff.steps, false);
                await BoardView.awardStars(eff.stars, teamIdx, r.left, r.top, null, true);
              } else if (eff.type === 'move_forward') {
                this.close(false);
                await BoardView.moveTeamSteps(teamIdx, eff.steps, false);
                UI.toast(`🐛 成功前進 ${eff.steps} 格！`);
                BoardView.nextTurn();
              } else if (eff.type === 'move_or_dodge') {
                this.close(false);
                await BoardView.moveTeamSteps(teamIdx, eff.steps, false);
                UI.toast(`退後 ${Math.abs(eff.steps)} 格，下次再接再厲！`);
                BoardView.nextTurn();
              } else if (eff.type === 'skip_or_dodge') {
                s.teams[teamIdx].skipNext = true;
                State.saveAll();
                this.close(true);
                UI.toast(`🫛「${s.teams[teamIdx].name}」下回合休息一次喔！`);
              } else if (eff.type === 'share_star') {
                const otherIdx = s.teams.length > 1 ? (teamIdx + 1) % s.teams.length : null;
                this.close(false);
                await BoardView.awardStars(s.mode === 'coop' ? 2 : 1, teamIdx, r.left, r.top, s.mode === 'versus' ? otherIdx : null, true);
              } else if (eff.type === 'advance_and_gift') {
                let minIdx = 0;
                s.teams.forEach((t, idx) => {
                  if (t.stars < s.teams[minIdx].stars) minIdx = idx;
                });
                this.close(false);
                await BoardView.moveTeamSteps(teamIdx, eff.steps, false);
                UI.toast(`💌 暖心紙條！送給「${s.teams[minIdx].name}」+1 顆星！`);
                await BoardView.awardStars(eff.giftStars || 1, minIdx, r.left, r.top, null, true);
              }
            });
          }
        }
      };

      renderInner();
    },

    submitRating(stars, originX, originY) {
      if (!State.activeCard) return;
      const teamIdx = State.activeCard.teamIdx;
      const chkBorrow = document.getElementById('chk-borrow-light');
      const selBorrow = document.getElementById('select-borrow-team');
      const borrowIdx = (State.currentSave.mode === 'versus' && chkBorrow.checked && selBorrow.value !== '')
        ? Number(selBorrow.value)
        : null;

      this.close(false);
      BoardView.awardStars(stars, teamIdx, originX, originY, borrowIdx, true);
    }
  };

  // =========================================================================
  // 九、求救愛心小幫手
  // =========================================================================
  const HelpModal = {
    open() {
      if (!State.activeCard) return;
      SFX.click();
      document.getElementById('help-options-view').classList.remove('hidden');
      const res = document.getElementById('help-result-box');
      res.classList.add('hidden');
      res.innerHTML = '';
      document.getElementById('help-modal').classList.remove('hidden');
      syncModalBodyClass();
    },

    close() {
      document.getElementById('help-modal').classList.add('hidden');
      syncModalBodyClass();
    },

    pickFriend() {
      SFX.correct();
      const s = State.currentSave;
      const res = document.getElementById('help-result-box');
      res.classList.remove('hidden');

      if (s.mode === 'versus' && s.teams.length > 1) {
        document.getElementById('chk-borrow-light').checked = true;
        res.innerHTML = `
          <div>🤝 <strong>好朋友求救成功！</strong></div>
          <div class="help-hint-item">快邀請別組的一位好朋友給你們提示吧！小花老師已經幫你們勾選了「借光鼓勵」，答完題兩組都能一起拿星星喔！</div>
        `;
      } else {
        res.innerHTML = `
          <div>🤝 <strong>全班都是神隊友！</strong></div>
          <div class="help-hint-item">快點名班上一位好朋友（或請旁邊的小夥伴）一起幫你想一個超棒的點子吧！</div>
        `;
      }
    },

    pickTwoChoiceHint() {
      SFX.clueFlip();
      const card = State.activeCard;
      const q = card.question;
      const res = document.getElementById('help-result-box');
      res.classList.remove('hidden');

      if (card.meta.type === 'detective') {
        const wrongOpts = q.options.filter(o => o !== q.answer);
        const toRemove = wrongOpts[0];
        const btn = document.querySelector(`.emotion-choice-btn[data-opt="${CSS.escape(toRemove)}"]`);
        if (btn) btn.classList.add('eliminated');
        const remain = q.options.filter(o => o !== toRemove);
        res.innerHTML = `
          <div>💡 <strong>偵探 2 選 1 魔法啟動！</strong></div>
          <div class="help-hint-item">小花老師幫你把「${escapeHtml(toRemove)}」刪掉囉！答案一定是 <strong>【${escapeHtml(remain[0])}】</strong> 或 <strong>【${escapeHtml(remain[1])}】</strong> 其中一個！</div>
        `;
        return;
      }

      const hints = (Array.isArray(q.hint) && q.hint.length >= 2)
        ? q.hint
        : ['提示 1：想想看平常在學校或家裡你會怎麼做？', '提示 2：也可以直接用動作演出來給大家看喔！'];

      res.innerHTML = `
        <div>💡 <strong>小花老師 2 選 1 小提示：</strong></div>
        <div class="help-hint-item">🌼 選項 1：${escapeHtml(hints[0])}</div>
        <div class="help-hint-item">🌻 選項 2：${escapeHtml(hints[1])}</div>
      `;
    }
  };

  // =========================================================================
  // 十、破關慶祝 ＆ 下課前收心儀式
  // =========================================================================
  const VictoryModal = {
    breathTimers: [],

    open() {
      SFX.victory();
      const s = State.currentSave;
      document.getElementById('victory-main-view').classList.remove('hidden');
      document.getElementById('cooldown-view').classList.add('hidden');

      const awards = s.goal === 'tree'
        ? ['🌻 太陽花溫柔守護隊', '🌈 暖心情緒小園丁', '✨ 微笑向日葵大聯盟']
        : ['👑 彩虹小怪獸守護王', '🌟 超級情緒魔法班', '💖 溫柔力量大聯盟'];
      const title = awards[s.totalStars % awards.length];
      document.getElementById('victory-class-award').textContent = `【${s.className}】${title}`;

      document.getElementById('victory-goal-art').innerHTML = s.goal === 'tree'
        ? SVG.flowerTree(3)
        : SVG.emotionMonster(3);
      document.getElementById('victory-mascot-art').innerHTML = SVG.mascot('cheer');

      const summary = document.getElementById('victory-summary');
      const teamPills = s.teams.map(t => `<span class="victory-stat-pill">${escapeHtml(t.name)}：⭐ ${t.stars}</span>`).join('');
      summary.innerHTML = `<span class="victory-stat-pill">全班總星星：⭐ ${s.totalStars} 顆</span>${s.mode === 'versus' ? teamPills : ''}`;

      document.getElementById('victory-modal').classList.remove('hidden');
      syncModalBodyClass();
      UI.startCelebrationCanvas();
    },

    close() {
      this.clearBreathTimers();
      UI.stopCelebrationCanvas();
      document.getElementById('victory-modal').classList.add('hidden');
      syncModalBodyClass();
    },

    openCooldown() {
      SFX.click();
      document.getElementById('victory-main-view').classList.add('hidden');
      document.getElementById('cooldown-view').classList.remove('hidden');
      document.getElementById('cooldown-circle').className = 'breath-circle';
      document.getElementById('cooldown-inner').textContent = '🌻';
      document.getElementById('cooldown-prompt').textContent = '準備好了嗎？我們一起聞一聞太陽花香，再慢慢吹出透明大泡泡！';
      document.getElementById('btn-run-breath').disabled = false;
      document.getElementById('btn-run-breath').textContent = '🌬️ 開始聞花香、吹泡泡';
    },

    clearBreathTimers() {
      this.breathTimers.forEach(t => clearTimeout(t));
      this.breathTimers = [];
    },

    runBreathingRitual() {
      this.clearBreathTimers();
      const btn = document.getElementById('btn-run-breath');
      const circle = document.getElementById('cooldown-circle');
      const inner = document.getElementById('cooldown-inner');
      const prompt = document.getElementById('cooldown-prompt');
      const bubbleBox = document.getElementById('cooldown-bubbles');
      btn.disabled = true;
      bubbleBox.innerHTML = '';

      SFX.breathIn();
      circle.className = 'breath-circle inhale';
      inner.textContent = '🌻';
      prompt.textContent = '用鼻子慢慢吸氣……聞一聞香香的太陽花……（1、2、3、4）';
      TTS.speak('用鼻子慢慢吸氣，聞一聞香香的太陽花。');

      const t1 = setTimeout(() => {
        SFX.breathOut();
        circle.className = 'breath-circle exhale';
        inner.textContent = '🫧';
        prompt.textContent = '嘴巴嘟起來，輕輕地、慢慢地吹出好多透明大泡泡……呼～～';
        TTS.speak('輕輕地，慢慢地吹出大泡泡，呼。');

        for (let i = 0; i < 12; i++) {
          const b = document.createElement('div');
          b.className = 'soap-bubble';
          const sz = 16 + Math.random() * 26;
          b.style.width = `${sz}px`;
          b.style.height = `${sz}px`;
          b.style.left = `${30 + Math.random() * 140}px`;
          b.style.bottom = `${30 + Math.random() * 45}px`;
          b.style.animationDelay = `${i * 0.22}s`;
          bubbleBox.appendChild(b);
        }
      }, 4200);

      const t2 = setTimeout(() => {
        SFX.relaxRelease();
        circle.className = 'breath-circle';
        inner.textContent = '😊';
        prompt.textContent = '好棒喔！大家的心都平靜又溫暖，開開心心準備下課囉！';
        btn.disabled = false;
        btn.textContent = '🌬️ 再做一次聞花香、吹泡泡';
      }, 8600);

      this.breathTimers.push(t1, t2);
    }
  };

  // =========================================================================
  // 十一、老師題庫管理後台
  // =========================================================================
  const AdminModal = {
    currentCat: 'detective',
    editingId: null,

    open() {
      SFX.click();
      this.renderCategoryToggles();
      this.renderCatDropdown();
      this.renderQuestionList();
      document.getElementById('admin-q-form-wrap').classList.add('hidden');
      document.getElementById('admin-modal').classList.remove('hidden');
      syncModalBodyClass();
    },

    close() {
      document.getElementById('admin-modal').classList.add('hidden');
      syncModalBodyClass();
      if (document.getElementById('game-screen').classList.contains('active')) {
        BoardView.renderAll();
      }
    },

    switchTab(tabName) {
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabName));
      document.querySelectorAll('.admin-panel').forEach(p => p.classList.toggle('active', p.id === `admin-panel-${tabName}`));
    },

    renderCategoryToggles() {
      const wrap = document.getElementById('admin-category-toggles');
      wrap.innerHTML = ALL_PLAYABLE_CATS.map(catId => {
        const meta = CATEGORY_META[catId];
        const isOn = State.enabledCategories.includes(catId);
        const count = (State.bank[catId] || []).length;
        return `
          <label class="admin-cat-toggle ${isOn ? 'is-on' : ''}">
            <input type="checkbox" value="${catId}" ${isOn ? 'checked' : ''} />
            <div>
              <div>${meta.name}</div>
              <small style="color:var(--navy-soft)">${meta.subtitle}（${count} 題）</small>
            </div>
          </label>
        `;
      }).join('');

      wrap.querySelectorAll('input[type="checkbox"]').forEach(chk => {
        chk.addEventListener('change', () => {
          const checked = Array.from(wrap.querySelectorAll('input:checked')).map(i => i.value);
          if (checked.length === 0) {
            chk.checked = true;
            UI.toast('至少要保留 1 個啟用的類別喔！');
            return;
          }
          State.enabledCategories = checked;
          State.rebuildBoardLayout();
          State.saveAll();
          this.renderCategoryToggles();
        });
      });
    },

    applyFilterPreset(cats) {
      SFX.click();
      State.enabledCategories = [...cats];
      State.rebuildBoardLayout();
      State.saveAll();
      this.renderCategoryToggles();
      UI.toast('已套用今日精選題目類別！');
    },

    renderCatDropdown() {
      const sel = document.getElementById('admin-cat-select');
      sel.innerHTML = ALL_PLAYABLE_CATS.map(catId => {
        const meta = CATEGORY_META[catId];
        const count = (State.bank[catId] || []).length;
        return `<option value="${catId}">${meta.name}（${count} 題）</option>`;
      }).join('');
      sel.value = this.currentCat;
    },

    renderQuestionList() {
      const listEl = document.getElementById('admin-q-list');
      const items = State.bank[this.currentCat] || [];
      const meta = CATEGORY_META[this.currentCat];

      if (items.length === 0) {
        listEl.innerHTML = `<div class="q-sub-tip">目前這個類別還沒有題目，請點擊上方「＋ 新增題目」！</div>`;
        return;
      }

      listEl.innerHTML = items.map((q, idx) => {
        let title = '';
        let sub = '';
        if (meta.type === 'detective') {
          title = `【謎底：${q.answer}】選項：${(q.options || []).join(' / ')}`;
          sub = `身體：${q.clues.body} ｜ 情境A：${q.clues.scenarios[0] || ''}`;
        } else if (meta.type === 'orchard') {
          title = `${q.title}（${q.bodyPart || ''}）`;
          sub = q.text;
        } else if (meta.type === 'chance' || meta.type === 'fate') {
          title = `【${q.title}】${q.setup}`;
          sub = `反轉：${q.twist}`;
        } else if (meta.type === 'truefalse') {
          title = `[${q.correct}] ${q.text}`;
          sub = q.explanation || '';
        } else {
          title = q.text;
          sub = q.hint ? `提示：${q.hint.join(' ／ ')}` : '';
        }

        return `
          <div class="admin-q-item">
            <div class="admin-q-text">
              <div><strong>${idx + 1}.</strong> ${escapeHtml(title)}</div>
              ${sub ? `<div class="admin-q-sub">${escapeHtml(sub)}</div>` : ''}
            </div>
            <div class="admin-q-actions">
              <button type="button" class="btn-chip" data-edit-id="${escapeHtml(q.id)}">✏️ 編輯</button>
              <button type="button" class="btn-chip" data-del-id="${escapeHtml(q.id)}">🗑️</button>
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-edit-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = items.find(x => x.id === btn.dataset.editId);
          if (item) this.openForm(item);
        });
      });

      listEl.querySelectorAll('[data-del-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!confirm('確定要刪除這道題目嗎？')) return;
          State.bank[this.currentCat] = items.filter(x => x.id !== btn.dataset.delId);
          State.saveAll();
          this.renderCatDropdown();
          this.renderCategoryToggles();
          this.renderQuestionList();
          UI.toast('已刪除題目');
        });
      });
    },

    openForm(item = null) {
      this.editingId = item ? item.id : null;
      const meta = CATEGORY_META[this.currentCat];
      const wrap = document.getElementById('admin-q-form-wrap');
      wrap.classList.remove('hidden');

      let fieldsHtml = '';
      if (meta.type === 'detective') {
        const sc = (item && item.clues && item.clues.scenarios) || ['', '', ''];
        fieldsHtml = `
          <div class="form-grid-2">
            <label class="form-field">謎底情緒（例：生氣）
              <input id="f-answer" class="block-input" value="${escapeHtml(item ? item.answer : '')}" placeholder="例：生氣"/>
            </label>
            <label class="form-field">三個選項（用逗號分隔，須包含謎底）
              <input id="f-options" class="block-input" value="${escapeHtml(item ? item.options.join(', ') : '生氣, 開心, 害怕')}"/>
            </label>
          </div>
          <div class="form-grid-2">
            <label class="form-field">線索 1：身體感覺
              <input id="f-body" class="block-input" value="${escapeHtml(item ? item.clues.body : '')}"/>
            </label>
            <label class="form-field">線索 2：想做的事
              <input id="f-action" class="block-input" value="${escapeHtml(item ? item.clues.action : '')}"/>
            </label>
          </div>
          <label class="form-field">線索 3 - 情境 A<input id="f-sc-a" class="block-input" value="${escapeHtml(sc[0] || '')}"/></label>
          <label class="form-field">線索 3 - 情境 B<input id="f-sc-b" class="block-input" value="${escapeHtml(sc[1] || '')}"/></label>
          <label class="form-field">線索 3 - 情境 C<input id="f-sc-c" class="block-input" value="${escapeHtml(sc[2] || '')}"/></label>
        `;
      } else if (meta.type === 'orchard') {
        fieldsHtml = `
          <div class="form-grid-2">
            <label class="form-field">活動標題<input id="f-title" class="block-input" value="${escapeHtml(item ? item.title : '')}"/></label>
            <label class="form-field">對應身體部位與動畫
              <select id="f-anim" class="block-select">
                <option value="apple" ${item && item.animType === 'apple' ? 'selected' : ''}>摘蘋果（手臂背部）</option>
                <option value="lemon" ${item && item.animType === 'lemon' ? 'selected' : ''}>擠檸檬（手掌前臂）</option>
                <option value="turtle" ${item && item.animType === 'turtle' ? 'selected' : ''}>烏龜縮殼（肩膀脖子）</option>
                <option value="fly" ${item && item.animType === 'fly' ? 'selected' : ''}>趕小蒼蠅（臉部）</option>
                <option value="mud" ${item && item.animType === 'mud' ? 'selected' : ''}>踩爛泥巴（雙腳）</option>
              </select>
            </label>
          </div>
          <label class="form-field">完整引導口白<textarea id="f-text" rows="2" class="block-textarea">${escapeHtml(item ? item.text : '')}</textarea></label>
          <div class="form-grid-2">
            <label class="form-field">前 3 秒「用力」提示語<input id="f-tense" class="block-input" value="${escapeHtml(item ? item.tenseCue : '')}"/></label>
            <label class="form-field">後 5 秒「放鬆」提示語<input id="f-relax" class="block-input" value="${escapeHtml(item ? item.relaxCue : '')}"/></label>
          </div>
        `;
      } else if (meta.type === 'chance' || meta.type === 'fate') {
        fieldsHtml = `
          <div class="form-grid-2">
            <label class="form-field">卡片標題<input id="f-title" class="block-input" value="${escapeHtml(item ? item.title : '')}"/></label>
            <label class="form-field">內建計時器秒數（0 表示不需要）<input id="f-timer" type="number" min="0" max="60" class="block-input" value="${item ? (item.timerSeconds || 0) : 0}"/></label>
          </div>
          <label class="form-field">前半段情境（未翻牌前顯示）<textarea id="f-setup" rows="2" class="block-textarea">${escapeHtml(item ? item.setup : '')}</textarea></label>
          <label class="form-field">後半段大反轉（點擊翻牌後揭曉）<textarea id="f-twist" rows="2" class="block-textarea">${escapeHtml(item ? item.twist : '')}</textarea></label>
        `;
      } else if (meta.type === 'truefalse') {
        fieldsHtml = `
          <label class="form-field">是非題題目<textarea id="f-text" rows="2" class="block-textarea">${escapeHtml(item ? item.text : '')}</textarea></label>
          <div class="form-grid-2">
            <label class="form-field">正確答案
              <select id="f-correct" class="block-select">
                <option value="O" ${!item || item.correct === 'O' ? 'selected' : ''}>⭕ O（對）</option>
                <option value="X" ${item && item.correct === 'X' ? 'selected' : ''}>❌ X（錯）</option>
              </select>
            </label>
            <label class="form-field">暖心解說<input id="f-explain" class="block-input" value="${escapeHtml(item ? item.explanation : '')}"/></label>
          </div>
        `;
      } else {
        const h = (item && item.hint) || ['', ''];
        fieldsHtml = `
          <label class="form-field">題目內容<textarea id="f-text" rows="2" class="block-textarea">${escapeHtml(item ? item.text : '')}</textarea></label>
          <div class="form-grid-2">
            <label class="form-field">求救 2 選 1 提示（選項 1）<input id="f-h1" class="block-input" value="${escapeHtml(h[0] || '')}" placeholder="選填"/></label>
            <label class="form-field">求救 2 選 1 提示（選項 2）<input id="f-h2" class="block-input" value="${escapeHtml(h[1] || '')}" placeholder="選填"/></label>
          </div>
        `;
      }

      wrap.innerHTML = `
        <strong>${item ? '✏️ 編輯題目' : '➕ 新增題目'}（${meta.name}）</strong>
        ${fieldsHtml}
        <div style="display:flex; gap:8px; justify-content:flex-end;">
          <button type="button" class="btn-block-white btn-sm" id="btn-f-cancel">取消</button>
          <button type="button" class="btn-block-gold btn-sm" id="btn-f-save">💾 儲存題目</button>
        </div>
      `;

      document.getElementById('btn-f-cancel').addEventListener('click', () => wrap.classList.add('hidden'));
      document.getElementById('btn-f-save').addEventListener('click', () => this.saveForm(item));
    },

    saveForm(existing) {
      const meta = CATEGORY_META[this.currentCat];
      const id = existing ? existing.id : `${this.currentCat}_${Date.now()}`;
      let obj = null;

      if (meta.type === 'detective') {
        const answer = document.getElementById('f-answer').value.trim();
        const opts = document.getElementById('f-options').value.split(/[,，/／]/).map(s => s.trim()).filter(Boolean);
        if (!answer || opts.length < 2) { UI.toast('請填寫謎底與至少 2 個情緒選項喔！'); return; }
        if (!opts.includes(answer)) opts[0] = answer;
        const scenarios = [
          document.getElementById('f-sc-a').value.trim(),
          document.getElementById('f-sc-b').value.trim(),
          document.getElementById('f-sc-c').value.trim()
        ].filter(Boolean);
        obj = {
          id, answer, options: opts.slice(0, 3),
          clues: {
            body: document.getElementById('f-body').value.trim() || '身體覺得怪怪的',
            action: document.getElementById('f-action').value.trim() || '想做出某個反應',
            scenarios: scenarios.length ? scenarios : ['發生了一件日常小事']
          }
        };
      } else if (meta.type === 'orchard') {
        const title = document.getElementById('f-title').value.trim();
        const text = document.getElementById('f-text').value.trim();
        if (!title || !text) { UI.toast('請填寫標題與引導口白！'); return; }
        obj = {
          id, title, bodyPart: '果園放鬆', animType: document.getElementById('f-anim').value,
          text,
          tenseCue: document.getElementById('f-tense').value.trim() || '用力撐住 3 秒！',
          relaxCue: document.getElementById('f-relax').value.trim() || '呼～放輕鬆休息！'
        };
      } else if (meta.type === 'chance' || meta.type === 'fate') {
        const title = document.getElementById('f-title').value.trim();
        const setup = document.getElementById('f-setup').value.trim();
        const twist = document.getElementById('f-twist').value.trim();
        if (!title || !setup || !twist) { UI.toast('請完整填寫標題、前半段與大反轉內容！'); return; }
        obj = {
          id, title, setup, twist,
          timerSeconds: Number(document.getElementById('f-timer').value) || 0,
          effect: existing ? existing.effect : { type: 'stars', amount: 2 }
        };
      } else if (meta.type === 'truefalse') {
        const text = document.getElementById('f-text').value.trim();
        if (!text) { UI.toast('請填寫題目內容！'); return; }
        obj = {
          id, text,
          correct: document.getElementById('f-correct').value,
          explanation: document.getElementById('f-explain').value.trim() || '很棒的思考！'
        };
      } else {
        const text = document.getElementById('f-text').value.trim();
        if (!text) { UI.toast('請填寫題目內容！'); return; }
        const h1 = document.getElementById('f-h1').value.trim();
        const h2 = document.getElementById('f-h2').value.trim();
        obj = {
          id, text,
          hint: (h1 || h2) ? [h1 || '說出你的第一個想法！', h2 || '也可以用動作示範給大家看喔！'] : undefined
        };
      }

      const arr = State.bank[this.currentCat] || [];
      if (existing) {
        const idx = arr.findIndex(x => x.id === existing.id);
        if (idx >= 0) arr[idx] = obj;
      } else {
        arr.push(obj);
      }
      State.bank[this.currentCat] = arr;
      State.saveAll();

      document.getElementById('admin-q-form-wrap').classList.add('hidden');
      this.renderCatDropdown();
      this.renderCategoryToggles();
      this.renderQuestionList();
      UI.toast('💾 題目已儲存！');
    }
  };

  // =========================================================================
  // 十二、工具函式與全站事件綁定
  // =========================================================================
  function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function downloadJson(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  let zhuyinEnabled = true;

  function applyZhuyinMode(enabled, savePref = false) {
    zhuyinEnabled = Boolean(enabled);
    document.body.classList.toggle('zhuyin-on', zhuyinEnabled);
    const label = zhuyinEnabled ? 'ㄅ 注音開' : 'ㄅ 注音關';
    ['btn-title-zhuyin', 'btn-setup-zhuyin'].forEach(id => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.textContent = label;
      btn.classList.toggle('btn-block-gold', zhuyinEnabled);
      btn.classList.toggle('btn-block-white', !zhuyinEnabled);
    });
    const cornerBtn = document.getElementById('btn-zhuyin-toggle');
    if (cornerBtn) {
      cornerBtn.classList.toggle('active', zhuyinEnabled);
      cornerBtn.title = zhuyinEnabled ? '注音字體：開啟中（點擊關閉）' : '注音字體：已關閉（點擊開啟）';
    }
    if (savePref) {
      try { localStorage.setItem(STORAGE_KEYS.ZHUYIN, zhuyinEnabled ? '1' : '0'); } catch (e) {}
    }
  }

  function toggleZhuyinMode() {
    SFX.click();
    applyZhuyinMode(!zhuyinEnabled, true);
    UI.toast(zhuyinEnabled ? 'ㄅ 已開啟低年級注音字體！' : '已切換為一般圓體字！');
  }

  function applySoundMode(enabled, savePref = false) {
    SFX.enabled = Boolean(enabled);
    const label = SFX.enabled ? '🔊 音效開' : '🔇 音效關';
    const tBtn = document.getElementById('btn-title-sound');
    const sBtn = document.getElementById('btn-setup-sound');
    const bBtn = document.getElementById('btn-sound-toggle');
    if (tBtn) tBtn.textContent = label;
    if (sBtn) sBtn.textContent = label;
    if (bBtn) bBtn.textContent = SFX.enabled ? '🔊' : '🔇';
    if (savePref) {
      try { localStorage.setItem(STORAGE_KEYS.SOUND, SFX.enabled ? '1' : '0'); } catch (e) {}
    }
  }

  function toggleSoundButtons() {
    applySoundMode(!SFX.enabled, true);
    if (SFX.enabled) SFX.click();
    UI.toast(SFX.enabled ? '🔊 音效已開啟' : '🔇 音效已靜音（下次重開會記住）');
  }

  const HowtoModal = {
    open() {
      SFX.click();
      document.getElementById('howto-modal').classList.remove('hidden');
      syncModalBodyClass();
    },
    close() {
      document.getElementById('howto-modal').classList.add('hidden');
      syncModalBodyClass();
    }
  };

  function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
  }

  function bindEvents() {
    // 開場封面 → 開局設定
    document.getElementById('btn-enter-island').addEventListener('click', () => {
      SFX.correct();
      showScreen('setup-screen');
      SetupView.render();
    });
    document.getElementById('btn-back-title').addEventListener('click', () => {
      SFX.click();
      showScreen('title-screen');
    });

    // 玩法說明彈窗
    document.getElementById('btn-title-howto').addEventListener('click', () => HowtoModal.open());
    document.getElementById('btn-setup-howto').addEventListener('click', () => HowtoModal.open());
    document.getElementById('btn-board-howto').addEventListener('click', () => HowtoModal.open());
    document.getElementById('btn-close-howto').addEventListener('click', () => HowtoModal.close());
    document.getElementById('btn-howto-ok').addEventListener('click', () => HowtoModal.close());

    // 手機直屏提示條關閉
    document.getElementById('btn-close-portrait-tip').addEventListener('click', () => {
      document.getElementById('portrait-tip-banner').classList.add('dismissed');
    });

    // 音效與注音字體開關
    document.getElementById('btn-title-zhuyin').addEventListener('click', toggleZhuyinMode);
    document.getElementById('btn-setup-zhuyin').addEventListener('click', toggleZhuyinMode);
    document.getElementById('btn-zhuyin-toggle').addEventListener('click', toggleZhuyinMode);
    document.getElementById('btn-title-sound').addEventListener('click', toggleSoundButtons);
    document.getElementById('btn-setup-sound').addEventListener('click', toggleSoundButtons);
    document.getElementById('btn-sound-toggle').addEventListener('click', toggleSoundButtons);

    // 選角彈窗關閉
    document.getElementById('btn-close-avatar').addEventListener('click', () => AvatarModal.close());

    // 新增班級
    document.getElementById('btn-add-class').addEventListener('click', () => {
      const input = document.getElementById('new-class-input');
      const name = input.value.trim();
      if (!name) { UI.toast('請先輸入班級名稱喔（例如：103班）'); return; }
      if (State.saves[name]) {
        UI.toast(`「${name}」已經存在，已直接切換至該班級！`);
      } else {
        State.saves[name] = createDefaultClassSave(name);
      }
      State.activeClassName = name;
      State.syncDraftFromActiveClass();
      State.saveAll();
      input.value = '';
      SFX.correct();
      SetupView.render();
    });

    // 匯出／匯入班級存檔 JSON（支援舊存檔自動補預設方塊造型）
    document.getElementById('btn-export-saves').addEventListener('click', () => {
      downloadJson(`sel-monopoly-saves-${new Date().toISOString().slice(0, 10)}.json`, {
        version: 1,
        type: 'sel-monopoly-saves',
        saves: State.saves,
        activeClassName: State.activeClassName
      });
      UI.toast('📤 已匯出班級存檔 JSON！');
    });

    const importSaveInput = document.getElementById('input-import-saves');
    document.getElementById('btn-import-saves').addEventListener('click', () => importSaveInput.click());
    importSaveInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          const importedSaves = data.saves || data.classes || data;
          if (!importedSaves || typeof importedSaves !== 'object') throw new Error('bad format');
          let importedCount = 0;
          Object.keys(importedSaves).forEach(k => {
            if (importedSaves[k] && Array.isArray(importedSaves[k].teams)) {
              State.saves[k] = normalizeClassSave(importedSaves[k], k);
              importedCount++;
            }
          });
          if (importedCount === 0) throw new Error('empty');
          if (data.activeClassName && State.saves[data.activeClassName]) {
            State.activeClassName = data.activeClassName;
          }
          State.syncDraftFromActiveClass();
          State.saveAll();
          SetupView.render();
          UI.toast(`📥 已匯入 ${importedCount} 筆班級存檔！舊存檔已自動配好方塊造型！`);
        } catch (err) {
          UI.toast('❌ 存檔格式不正確，請確認選擇的是本遊戲匯出的 JSON 檔喔！');
        }
      };
      reader.readAsText(file);
      importSaveInput.value = '';
    });

    // 模式選擇
    document.querySelectorAll('[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        SFX.click();
        State.setupDraft.mode = btn.dataset.mode;
        SetupView.renderModeAndGoal();
        SetupView.renderTeamSetup();
      });
    });

    // 守護目標投票
    document.querySelectorAll('[data-goal]').forEach(btn => {
      btn.addEventListener('click', () => {
        SFX.click();
        State.setupDraft.goal = btn.dataset.goal;
        SetupView.renderModeAndGoal();
      });
    });

    // 組數
    document.querySelectorAll('#team-count-selector .count-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        SFX.click();
        State.setupDraft.teamCount = Number(btn.dataset.count);
        SetupView.renderTeamSetup();
      });
    });

    // 目標星數
    document.getElementById('btn-target-minus').addEventListener('click', () => {
      SFX.click();
      State.setupDraft.targetStars = Math.max(5, State.setupDraft.targetStars - 5);
      SetupView.renderModeAndGoal();
    });
    document.getElementById('btn-target-plus').addEventListener('click', () => {
      SFX.click();
      State.setupDraft.targetStars = Math.min(60, State.setupDraft.targetStars + 5);
      SetupView.renderModeAndGoal();
    });

    // 續玩 / 新冒險
    document.getElementById('btn-resume-game').addEventListener('click', () => SetupView.startGame(true));
    document.getElementById('btn-start-new').addEventListener('click', () => {
      const s = State.currentSave;
      if (s && s.hasStarted && s.totalStars > 0) {
        if (!confirm(`【${s.className}】已有 ${s.totalStars} 顆星進度，確定要重新開一局嗎？\n（若想保留原本進度，請按「繼續上次進度」）`)) {
          return;
        }
      }
      SetupView.startGame(false);
    });

    // 擲骰子、換下一組與快速復原給星
    document.getElementById('btn-roll-dice').addEventListener('click', () => BoardView.rollDice());
    document.getElementById('btn-next-turn').addEventListener('click', () => {
      if (State.isRolling) return;
      SFX.click();
      BoardView.nextTurn();
    });
    document.getElementById('btn-quick-undo').addEventListener('click', () => BoardView.undoLastStarAward());
    document.getElementById('btn-undo-star').addEventListener('click', () => {
      drawer.classList.add('hidden');
      BoardView.undoLastStarAward();
    });

    // 老師輔助工具列
    const drawer = document.getElementById('teacher-drawer');
    document.getElementById('btn-teacher-drawer').addEventListener('click', () => {
      SFX.click();
      BoardView.renderTeacherDrawerControls();
      drawer.classList.toggle('hidden');
    });
    document.getElementById('btn-close-drawer').addEventListener('click', () => drawer.classList.add('hidden'));

    document.getElementById('btn-angel-star').addEventListener('click', (ev) => {
      const r = ev.currentTarget.getBoundingClientRect();
      drawer.classList.add('hidden');
      UI.toast('👼 暖心小天使降臨！送全班 +1 顆星！');
      BoardView.awardStars(1, State.currentSave.currentTeamIndex, r.left, r.top, null, false);
    });

    document.getElementById('btn-early-victory').addEventListener('click', () => {
      drawer.classList.add('hidden');
      VictoryModal.open();
    });

    document.getElementById('btn-manual-back').addEventListener('click', () => {
      const idx = Number(document.getElementById('drawer-move-team').value);
      BoardView.moveTeamSteps(idx, -1, false);
      BoardView.renderTeacherDrawerControls();
    });
    document.getElementById('btn-manual-fwd').addEventListener('click', () => {
      const idx = Number(document.getElementById('drawer-move-team').value);
      BoardView.moveTeamSteps(idx, 1, false);
      BoardView.renderTeacherDrawerControls();
    });
    document.getElementById('btn-manual-jump').addEventListener('click', () => {
      const teamIdx = Number(document.getElementById('drawer-move-team').value);
      const tileIdx = Number(document.getElementById('drawer-jump-tile').value);
      State.currentSave.teams[teamIdx].pos = tileIdx;
      State.saveAll();
      BoardView.renderPawns(teamIdx);
      BoardView.highlightTile(tileIdx);
      BoardView.renderTeacherDrawerControls();
      drawer.classList.add('hidden');
      const catId = State.boardLayout[tileIdx];
      if (catId !== 'start') {
        QuestionModal.open(catId, teamIdx);
      }
    });

    document.getElementById('btn-back-setup').addEventListener('click', () => {
      SFX.click();
      if (!confirm('確定要回到開局設定畫面嗎？\n（目前的班級星星與棋子位置都已自動存檔，隨時可以續玩！）')) {
        return;
      }
      drawer.classList.add('hidden');
      showScreen('setup-screen');
      SetupView.render();
    });

    // 題卡控制
    document.getElementById('btn-tts-read').addEventListener('click', (ev) => {
      if (!State.activeCard) return;
      TTS.speak(State.activeCard.ttsText, ev.currentTarget);
    });
    document.getElementById('btn-close-question').addEventListener('click', () => QuestionModal.close(true));

    document.querySelectorAll('.rate-btn').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        const stars = Number(btn.dataset.stars);
        const r = ev.currentTarget.getBoundingClientRect();
        QuestionModal.submitRating(stars, r.left + r.width / 2, r.top + r.height / 2);
      });
    });

    // 求救小幫手
    document.getElementById('btn-help-heart').addEventListener('click', () => HelpModal.open());
    document.getElementById('btn-close-help').addEventListener('click', () => HelpModal.close());
    document.getElementById('btn-help-ok').addEventListener('click', () => HelpModal.close());
    document.getElementById('btn-help-friend').addEventListener('click', () => HelpModal.pickFriend());
    document.getElementById('btn-help-hint').addEventListener('click', () => HelpModal.pickTwoChoiceHint());

    // 題庫後台
    document.getElementById('btn-setup-admin').addEventListener('click', () => AdminModal.open());
    document.getElementById('btn-open-admin').addEventListener('click', () => AdminModal.open());
    document.getElementById('btn-drawer-admin').addEventListener('click', () => {
      drawer.classList.add('hidden');
      AdminModal.open();
    });
    document.getElementById('btn-close-admin').addEventListener('click', () => AdminModal.close());

    document.querySelectorAll('.admin-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        SFX.click();
        AdminModal.switchTab(tab.dataset.tab);
      });
    });

    document.getElementById('preset-all-cats').addEventListener('click', () => AdminModal.applyFilterPreset(ALL_PLAYABLE_CATS));
    document.getElementById('preset-det-orc').addEventListener('click', () => AdminModal.applyFilterPreset(['detective', 'orchard']));
    document.getElementById('preset-calm-pack').addEventListener('click', () => AdminModal.applyFilterPreset(['calm', 'orchard', 'recharge']));

    document.getElementById('admin-cat-select').addEventListener('change', (e) => {
      AdminModal.currentCat = e.target.value;
      document.getElementById('admin-q-form-wrap').classList.add('hidden');
      AdminModal.renderQuestionList();
    });

    document.getElementById('btn-admin-new-q').addEventListener('click', () => AdminModal.openForm(null));

    document.getElementById('btn-export-questions').addEventListener('click', () => {
      downloadJson(`sel-monopoly-questions-${new Date().toISOString().slice(0, 10)}.json`, {
        version: 1,
        type: 'sel-monopoly-question-bank',
        bank: State.bank
      });
      UI.toast('📤 已匯出題庫 JSON 檔！');
    });

    const importQInput = document.getElementById('input-import-questions');
    document.getElementById('btn-import-questions').addEventListener('click', () => importQInput.click());
    importQInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          const importedBank = data.bank || data;
          let count = 0;
          ALL_PLAYABLE_CATS.forEach(k => {
            if (Array.isArray(importedBank[k])) {
              State.bank[k] = importedBank[k];
              count += importedBank[k].length;
            }
          });
          if (count === 0) throw new Error('empty');
          State.saveAll();
          AdminModal.renderCategoryToggles();
          AdminModal.renderCatDropdown();
          AdminModal.renderQuestionList();
          UI.toast(`📥 題庫匯入成功！（共 ${count} 題）`);
        } catch (err) {
          UI.toast('❌ 題庫 JSON 格式有誤，請檢查檔案內容喔！');
        }
      };
      reader.readAsText(file);
      importQInput.value = '';
    });

    document.getElementById('btn-reset-questions').addEventListener('click', () => {
      if (!confirm('確定要還原成小花老師原本內建的 9 大類題庫與機會命運卡嗎？')) return;
      State.bank = deepClone(DEFAULT_QUESTION_BANK);
      State.enabledCategories = [...ALL_PLAYABLE_CATS];
      State.saveAll();
      AdminModal.renderCategoryToggles();
      AdminModal.renderCatDropdown();
      AdminModal.renderQuestionList();
      UI.toast('🔄 已恢復內建預設題庫！');
    });

    // 破關慶祝與收心呼吸
    document.getElementById('btn-start-cooldown').addEventListener('click', () => VictoryModal.openCooldown());
    document.getElementById('btn-run-breath').addEventListener('click', () => VictoryModal.runBreathingRitual());
    document.getElementById('btn-cooldown-back').addEventListener('click', () => {
      VictoryModal.clearBreathTimers();
      document.getElementById('cooldown-view').classList.add('hidden');
      document.getElementById('victory-main-view').classList.remove('hidden');
    });
    document.getElementById('btn-victory-continue').addEventListener('click', () => VictoryModal.close());
    document.getElementById('btn-victory-replay').addEventListener('click', () => {
      VictoryModal.close();
      SetupView.startGame(false);
    });
    document.getElementById('btn-victory-home').addEventListener('click', () => {
      VictoryModal.close();
      showScreen('setup-screen');
      SetupView.render();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    TTS.init();
    try {
      const savedZ = localStorage.getItem(STORAGE_KEYS.ZHUYIN);
      applyZhuyinMode(savedZ === null ? true : savedZ === '1', false);
      const savedS = localStorage.getItem(STORAGE_KEYS.SOUND);
      applySoundMode(savedS === null ? true : savedS === '1', false);
    } catch (e) {
      applyZhuyinMode(true, false);
      applySoundMode(true, false);
    }
    State.loadAll();
    bindEvents();
    SetupView.render();
  });
})();
