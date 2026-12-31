// ============================================================================
// 文本 / 标识占位配置
// ----------------------------------------------------------------------------
// 所有出现在画面里的文字与 Logo 都集中在这里，默认全部是「中性占位内容」，
// 时间、位置、字号、动效均按原片 1:1 预留；后续只要替换成自己的文案/标识即可。
// 运行时可加 ?slots=1 查看每个文字槽位的边界与槽位名。
// ============================================================================

export const TXT = {
  // ── 片头（0.0–5.2s）──────────────────────────────────────────────
  introBrand: 'XIKM ARG',            // [slot:introBrand] 片头主标识字标（原片：平台 Logo）
  introBadgeTop: '00+',          // [已废弃] 片头徽标整块已替换为头像图片（shots/a_intro.js），不再渲染
  introBadgeMid: 'PLACEHOLDER',  // [已废弃] 同上
  introBadgeBot: 'SAMPLE NOTICE',// [已废弃] 同上
  watermarkA: 'XIKM',            // [slot:watermark] 全片左上角水印·左半
  watermarkB: 'ARG',            // [slot:watermark] 全片左上角水印·右半

  // ── 7.2–10.2s 青灰渐变场景 ─────────────────────────────────────────
  chipsBrand: 'XIKM',            // [slot:chipsBrand] 中央主标识
  chipsBrandSub: 'ARG Project',  // [slot:chipsBrandSub] 中央标识下方小字

  // ── 10.2–12.56s 舰队蓝图 + 中央标识 ───────────────────────────────
  fleetBrand: 'XIKM',            // [slot:fleetBrand] 中央标识主字
  fleetSub: 'ARG Project',  // [slot:fleetSub] 中央标识下方副标

  // ── 12.56–13.80s 日环门 · 未寄之门（第 3 枚邮票 ROUTE ZERO）─────────
  portalRing: 'ROUTE ZERO · ACTIVATION TRACE · 未寄之門 · UNPOSTED GATE · ', // [slot:portalRing] 环门内圈环形刻字（沿圆周重复）
  portalStamp: 'STAMP 03 · UNPOSTED GATE',       // [slot:portalStamp] 环门内下缘小标签

  // ── 13.84–14.76s 故障分栏 + 全息板 ────────────────────────────────
  tabLabelA: 'ABANDON·W',       // [slot:tabLabelA] 左上小标签
  tabNo: '#01',                  // [slot:tabNo] 右上编号
  tabLabelB: 'ABANDON·O',         // [slot:tabLabelB] 左下小标签
  tabLabelC: 'ABANDON·F',          // [slot:tabLabelC] 左下第二标签
  tabFooter: 'RETAIN',  // [slot:tabFooter] 底部小字

  // ── 17.5–23.04s 数据图解 + 独石碑阵 ────────────────────────────────
  dgTop: 'REVIEW',            // [slot:dgTop] 顶部标签
  dgNo: '#02',                   // [slot:dgNo] 顶部编号
  dgRow1: 'GROUP',            // [slot:dgRow1] 左列标签 1
  dgRow2: 'TRADE',            // [slot:dgRow2] 左列标签 2
  dgRow3: 'WEST',              // [slot:dgRow3] 左列标签 3
  dgRow4: 'TERMINAL',               // [slot:dgRow4] 左列标签 4
  dgColHead: 'Field',            // [slot:dgColHead] 右列标题
  dgTime: 'Anchor',              // [slot:dgTime] 轴线标签
  dgTick: 'Depth',               // [slot:dgTick] 刻度标签

  // ── 25.8–31.4s 标题弧环 + 转场 ─────────────────────────────────────
  titleL: 'ARCHIVE',            // [slot:titleL] 主标题左半
  titleR: 'CIVILISATION',          // [slot:titleR] 主标题右半
  titleMini: 'XIKM ARG',        // [slot:titleMini] 标题下方小标签
  titleMini2: 'EDITION 01',      // [slot:titleMini2] 标题上方小标签
  titleMini3: 'CHAPTER 1',       // [slot:titleMini3] 右侧小标签
  trLock1: 'ARCHIVE',           // [slot:trLock1] 转场组合标·第一行
  trLock2: 'CIVILISATION',            // [slot:trLock2] 转场组合标·第二行
  trLock3: 'ARG',                // [slot:trLock3] 转场组合标·第三行
  trMenu: ['HEADLINE', 'SUBLINE', 'TAGLINE', 'INDEX 00', 'SERIES 00', 'CREDIT 00'], // 转场条小标签

  // ── 31.4–35.28s 反光大厅 ───────────────────────────────────────────
  hallL1: 'FILING',            // [slot:hallL1] 左侧两行标识·第一行
  hallL2: 'OFFICE',             // [slot:hallL2] 左侧两行标识·第二行
  hallMicro1: 'SERIES 01',       // [slot:hallMicro1] 右下小字 1
  hallMicro2: 'EDITION 01',      // [slot:hallMicro2] 右下小字 2
  hallMicro3: 'INDEX 01',        // [slot:hallMicro3] 右下小字 3

  // ── 37.56–40.00s 邮票阵 · 30 槽位环 ────────────────────────────────
  tilesTag: 'POSTAL TERMINAL · 30 SLOTS',   // [slot:tilesTag] 左下槽位环上方小标签
  tilesSub: '09 PUBLIC · 21 UNPOSTED',      // [slot:tilesSub] 左下槽位环下方小字
  tilesTotal: '/ 30',                       // [slot:tilesTotal] 已公开计数器的分母

  // ── 43.36–44.36s 图书馆长廊 · MC 探针 HUD ────────────────────────
  mcProbeA: 'PROBE ADDED. RIGHT-CLICK TO MARK HERE.', // [slot:mcProbeA] 顶部第一行（探针入栏）
  mcProbeACn: '探针已加入物品栏。右键标记这里。',       // [slot:mcProbeACn] 其下中文小字
  mcProbeB: 'HERE IS MARKED. MOVE WEST.',            // [slot:mcProbeB] 顶部第二行（已标记 · 向西走）
  mcProbeBCn: '这里已经标记。向西走。',               // [slot:mcProbeBCn] 其下中文小字
  mcProbeC: 'WEST OFFSET',                           // [slot:mcProbeC] 计数器标签
  mcProbeCCn: '向西偏移',                             // [slot:mcProbeCCn] 计数器中文小字
  mcProbeTotal: '/ 64',                              // [slot:mcProbeTotal] 计数器分母
  mcProbeItem: '探针 · PROBE',                        // [slot:mcProbeItem] 快捷栏右侧物品名

  // ── 35.28–37.56s 环形平台 + 青色横带 ───────────────────────────────
  platNo: '#03',                 // [slot:platNo] 横带左侧编号
  platL1: 'REVIEW',            // [slot:platL1] 横带右侧标题·第一行
  platL2: 'CHAMBER',            // [slot:platL2] 横带右侧标题·第二行

  // ── 43.36–44.36s 暗蓝碎片 ──────────────────────────────────────────
  tickerWord: 'ARCHIVIST',          // [slot:tickerWord] 底部虚线刻度循环小字
  shardLock1: 'DEVELOPMENT',        // [slot:shardLock1] 中央小组合标·第一行
  shardLock2: 'DEPARTMENT',         // [slot:shardLock2] 中央小组合标·第二行
  shardLock3: 'DEV-03',         // [slot:shardLock3] 中央小组合标·第三行

  // ── 44.36–49.0s 斜向巨构蓝图（独立文案键；不再与 35.28s 环形平台共用 platL1/L2）──
  megaL1: 'DEVELOPMENT',          // [slot:megaL1] 大标题·第一行
  megaL2: 'DEPARTMENT',           // [slot:megaL2] 大标题·第二行
  megaColon: '',                  // [slot:megaColon] 大标题右侧冒号（可留空；本页两行标题后不再加冒号）
  megaFootA: 'DEV-03',            // [slot:megaFootA] 标题下方小字 1
  megaFootB: 'HONG KONG',         // [slot:megaFootB] 标题下方小字 2
  megaFootC: '#4',                // [slot:megaFootC] 标题下方编号

  // ── 48.95–53.3s 倒置蓝图 ───────────────────────────────────────────
  blueL1: 'POSTAL',            // [slot:blueL1] 中央标题·第一行
  blueL2: 'TERMINAL',            // [slot:blueL2] 中央标题·第二行
  blueNo: '#5',                  // [slot:blueNo] 右下编号
  blueMini: 'SILVERFISH_0',          // [slot:blueMini] 顶部极小标签

  // ── 63.2–70.8s 图标涡流 ────────────────────────────────────────────
  uivTag: 'LABEL 01',            // [slot:uivTag] 左上极小标签
  uivTag2: 'INDEX 01',           // [slot:uivTag2] 左上第二行极小标签
  uivL1: 'LAST',               // [slot:uivL1] 左侧两行·第一行
  uivL2: 'SAVE',                 // [slot:uivL2] 左侧两行·第二行
  uivCenter: 'XIKM',     // [slot:uivCenter] 中下字幕
  uivT1: 'BEFORE',                 // [slot:uivT1] 顶部词 1
  uivT2: 'RAIN',                 // [slot:uivT2] 顶部词 2
  uivT3: 'K317',                // [slot:uivT3] 右上词 3
  uivT4: 'MIST',                  // [slot:uivT4] 右侧词 4

  // ── 77.0–82.4s 电梯上行 · DEV-03 七频道楼层牌（每过一层换一个频道）───
  liftDept: 'DEV-03 · 开发部',   // [slot:liftDept] 楼层牌顶部部门名
  liftCh1: '总览入口',            // [slot:liftCh1] 第 1 层频道名（CH01）
  liftCh2: '三色合黑',            // [slot:liftCh2] 第 2 层频道名（CH02）
  liftCh3: '抹除体 EM-05',        // [slot:liftCh3] 第 3 层频道名（CH03）
  liftCh4: '时细胞文库',          // [slot:liftCh4] 第 4 层频道名（CH04）
  liftCh5: '大黄昏迁徙纪',        // [slot:liftCh5] 第 5 层频道名（CH05）
  liftCh6: '公报与部署',          // [slot:liftCh6] 第 6 层频道名（CH06）
  liftCh7: '意见导出',            // [slot:liftCh7] 第 7 层（顶层）频道名（CH07）

  // ── 77.0–82.4s 光束矩阵 + 徽章 ─────────────────────────────────────
  matrixBadgeLabel: 'BADGE',     // [已废弃] 原 77.0–82.4s 光束矩阵徽章段已替换为电梯段（g_elevator.js），不再渲染

  // ── 82.4–90.88s 终卡（按原片 CC#4 标题卡重排 · XIKM ARG 2026 年度总结）──
  finLock1: 'XIKM ARG',          // [slot:finLock1] 底部组合标·第 1 行主标（大字）
  finLock2a: '2026',             // [slot:finLock2a] 第 2 行左·年份
  finLock2b: 'ANNUAL',           // [slot:finLock2b] 第 2 行右·英文
  finLockCnA: '年度',            // [slot:finLockCnA] 组合标右侧大字·上（倾斜粗体）
  finLockCnB: '总结',            // [slot:finLockCnB] 组合标右侧细字·下
  finLockBar: 'XIKM ARG',        // [slot:finLockBar] 奶油色条内深色字
  finLockSmall: 'SUMMARY',       // [slot:finLockSmall] 条右上方小字
  finPT1: 'Annual Report',       // [slot:finPT1] 左翼小字（大标上方）
  finPT2: 'XIKM ARG',            // [slot:finPT2] 左翼大标
  finPT3: '- 2026',              // [slot:finPT3] 左翼底部小字
  finRT1: '- XIKM ARG',          // [slot:finRT1] 右翼顶部小字
  finRCol: '- 2026',             // [slot:finRCol] 右翼中下小字
  finLNo: '#26',                 // [slot:finLNo] 左翼编号
  finRNo: '#26',                 // [slot:finRNo] 右翼编号
  finL03: '03.',                 // [slot:finL03] 左翼顶部编号
  finLT1: 'LAST SAVE',           // [slot:finLT1] 左翼顶部标题·第 1 行
  finLT2: 'BEFORE RAIN',         // [slot:finLT2] 左翼顶部标题·第 2 行
  finR01: '01.',                 // [slot:finR01] 右翼顶部编号

  // ── 70.80–77.00s 档案蒙太奇（皮肤段替换；元素取自档案文明频道 8 支视频）──
  // 子段 A：70.80–71.62 暗青档案终端（参考 NOTICE OF DISTRIBUTION 暗场页）
  arcATag: 'ARCHIVE CIVILIZATION',   // [slot:arcATag] 左上极小标签
  arcATag2: 'SERIES 00 / RECORD 0000', // [slot:arcATag2] 左上第二行
  arcAL1: 'THE RECORD',              // [slot:arcAL1] 左侧衬线大标题·第一行
  arcAL2: 'IS KEPT',                 // [slot:arcAL2] 左侧衬线大标题·第二行
  arcAMeta: 'RECORDS ARE KEPT HERE.', // [slot:arcAMeta] 标题下小标签
  arcAMeta2: 'RECORDS / 00 – 00',    // [slot:arcAMeta2] 标题下第二行
  arcABotL: 'Maintenance completed.', // [slot:arcABotL] 左下说明
  arcABotR: '00 : 00',               // [slot:arcABotR] 右下时间数字
  arcABotR2: 'ALPHABETICAL REGISTER', // [slot:arcABotR2] 右下时间下方小字
  arcAPage: '00 / 00',               // [slot:arcAPage] 右上页码
  // 子段 B：71.62–72.58 奶油公告页（参考 NOTICE OF DISTRIBUTION 纸张页）
  arcBL1: 'NOTICE OF',               // [slot:arcBL1] 大标题·第一行
  arcBL2: 'RECORD',                  // [slot:arcBL2] 大标题·第二行
  arcBMeta: 'FOUR SITES. SIXTY-FOUR ENTRIES.', // [slot:arcBMeta] 标题下说明
  arcBFootL: 'A PLACEHOLDER PROJECTION', // [slot:arcBFootL] 左下小字
  arcBFootR: 'ISSUE TIME WITHHELD',  // [slot:arcBFootR] 右下小字
  arcBCopy: 'CIRCULATION COPY / 00', // [slot:arcBCopy] 右上小字
  arcBPage: '00 / 00',               // [slot:arcBPage] 右下页码
  // 子段 C：72.58–73.52 黑白报纸（参考 The Mapper Programme 报刊）
  arcCDateL: 'ARCHIVE CIVILISATION', // [slot:arcCDateL] 报头左日期行
  arcCDateR: '2026',             // [slot:arcCDateR] 报头右价格
  arcCMast: 'The ARG Record',      // [slot:arcCMast] 报纸刊名
  arcCSub: 'SPECIAL ARCHIVE EDITION', // [slot:arcCSub] 刊名下标语
  arcCHeadA: 'PLAYER EXPELLED',        // [slot:arcCHeadA] 头条·第一行
  arcCHeadB: 'AS FALSE ENVOY',           // [slot:arcCHeadB] 头条·第二行
  arcCDeck: 'SELF-STYLED ENVOY POSTED FORGED PUZZLES', // [slot:arcCDeck] 头条下导语
  arcCBadgeTop: 'ARCHIVE NEWS · ARCHIVE NEWS · ', // [slot:arcCBadgeTop] 圆形徽标环形文字
  arcCBadgeIn1: 'THE',               // [slot:arcCBadgeIn1] 圆形徽标中心第一行
  arcCBadgeIn2: 'ARCHIVE',           // [slot:arcCBadgeIn2] 圆形徽标中心第二行
  arcCSubHead: 'ALL OUTPUTS MARKED INVALID', // [slot:arcCSubHead] 右栏小标题
  arcCBody: 'An individual who posed as the liaison of a faction that has never appeared in the Archive Civilization ARG has been struck from the participation register and barred from every associated channel, according to a joint disciplinary resolution issued this week.\n\nThe resolution, signed by Chief Acting Representative “#” and Silverfish_0, closes a case that began when the self-styled envoy introduced an unknown organisation to participants and invited them to follow a series of puzzles published under its name. The name had no history in the ARG: no record, no anchor, no dispatch and no prior mention in any official archive. The claim to authority rested entirely on the newcomer’s own messages.\n\nOver several days the account circulated a large set of riddles, ciphers and illustrated clues, presented as a hidden route into the archive. Participants answered in good faith. They copied the pages, compared timestamps and submitted their answers to the review desk. It soon became apparent that the puzzles had been manufactured after the fact. Once solved, each one ended in an answer that either bore no relation to the ARG at all or meant nothing whatsoever. There was no anchor to confirm, no record to recover and no state to re-confirm. The trail did not lead to a concealed page; it led back to the puzzle-maker.\n\nInvestigators described the pattern as deliberate. The forged material borrowed the vocabulary of the archive — seals, channels, receipts and returns — but connected none of it to the established record. Some clues were rewritten after participants had solved them, and one answer was changed to match a conclusion the sender had announced in advance. Records from the episode were found to contain repeated inaccuracies, and the sequence of steps expected by the ARG was disturbed.\n\nThe joint review examined the submitted records, feedback, activity logs and timelines, and concluded that the conduct went well beyond an ordinary mistake. “The Archive permits trial and error,” the resolution states. “It permits failed reasoning and incorrect decisions made under conditions of uncertainty.” What it does not permit, the document continues, is conduct built on repeated misinformation, disruption and damage to collective cooperation.\n\nBy the terms of the resolution, the account is removed from the participation register with immediate effect. Every activity, clue, interpretation and purported result it produced — whether submitted publicly or privately, and whether or not it appeared to move the story forward — is designated INVALID. None of it may be used to confirm an anchor state, justify progression or support a decision by other members. A comprehensive activity exclusion has been imposed, and affected records may be rolled back, re-archived or voided where their authenticity cannot be established.\n\nThe closing articles strike a note of restraint. The decision, the signatories write, is not aimed at players who guessed wrongly or reached a dead end; the archive absorbs such failures. It is aimed at the point where other participants can no longer tell whether the record itself can be trusted. “A record may exist without being valid,” the resolution reads. “Progression may occur without being recognized.”\n\nBoth signatories thanked everyone who submitted records, provided evidence or reported inconsistencies, saying each piece of feedback helped restore the record. The forged puzzles remain in the Filing Office as exhibits only; they are not indexed and will not be answered. The seventh channel is expected to resume its normal schedule once the contaminated entries are cleared.', // [slot:arcCBody] 右栏正文占位（自动排成三栏）
  arcCCap: 'The accused, photographed at the Filing Office with the exhibit board.', // [slot:arcCCap] 图片说明
  arcCBot: 'RECORD CONTINUES',   // [slot:arcCBot] 报纸底部小字
  // 子段 D：73.52–74.50 荧光绿终端（参考 ABANDON 录屏卡）
  arcDTC: 'TC 00:00:00  |  DEV-03 // EM-05', // [slot:arcDTC] 左上时间码
  arcD1: 'LOCAL SUBJECT: SOURCE CAPTURE', // [slot:arcD1] 绿屏主文案·第一行
  arcD2: 'STATUS: RETAINED',         // [slot:arcD2] 绿屏主文案·第二行
  arcDSrc: 'SOURCE CAPTURE 0000',    // [slot:arcDSrc] 右下极小字
  // 子段 E：74.50–75.46 VHS 桌面（参考 ABANDON 桌面卡）
  arcEVol: 'ARCHIVE (C:)',           // [slot:arcEVol] 左上角磁盘名
  arcEFileA: 'ARCHIVE_00.PNG',       // [slot:arcEFileA] 图标 1 文件名
  arcEFileB: 'README.TXT',           // [slot:arcEFileB] 图标 2 文件名
  arcEFileC: 'NOTICE.PDF',           // [slot:arcEFileC] 图标 3 文件名
  arcEFileD: 'RECORD_00.DOC',        // [slot:arcEFileD] 图标 4 文件名
  arcEFileE: 'CONDUIT.APP',          // [slot:arcEFileE] 图标 5 文件名（选中态）
  arcEFileF: 'NEW FOLDER',           // [slot:arcEFileF] 图标 6 文件名
  arcEStatus: '00 object(s)  |  00.0 MB', // [slot:arcEStatus] 底部状态栏
  // 子段 F：75.46–76.34 大理石主视觉（参考 抹除體 / STAGE III）
  arcFTC: 'TC 00:00:00  |  DEV-03 // EM-05', // [slot:arcFTC] 左上时间码
  arcFBin: '1011000 1001001 1001011 1001101', // [slot:arcFBin] 右上二进制串
  arcFTitleCn: '开发部',           // [slot:arcFTitleCn] 标题板中文标题
  arcFTitleEn: '// DEV-03',    // [slot:arcFTitleEn] 标题板英文副标
  arcFTag: 'DEVELOPMENT DEPARTMENT', // [slot:arcFTag] 标题板下方标语
  arcFSubEn: 'The record is not what you read. It is what connects the lines.', // [slot:arcFSubEn] 底部字幕英文
  arcFSubCn: '记录不是你看得到的东西，而是把两端连接起来的东西。', // [slot:arcFSubCn] 底部字幕中文
  // 子段 G：76.34–77.00 白雾房间（参考 FRAGMENTS）
  arcGNo: '01 / 01',                 // [slot:arcGNo] 左上小计数
  arcGTitle: 'FRAGMENTS',            // [slot:arcGTitle] 中央暗红大标题
  arcGCn: '片段 · 回响 · 记录',      // [slot:arcGCn] 标题下小字
};

// 原皮肤展示段区间（70.8–77.0s）。现改由「档案蒙太奇」填满，见 shots/f_archive.js
export const BLANK_RANGE = [70.8, 77.0];
export const ARCHIVE_RANGE = [70.8, 77.0];
export const DURATION = 90.88;
