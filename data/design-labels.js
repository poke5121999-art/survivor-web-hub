// Hand-written label overlay: maps every GameSpark metadata table and field path of repo-2d-topdown to designer-facing Vietnamese labels.
(function () {
  var LOBBY = "Server áp ở lần gọi sau (DEV trễ tối đa 60 giây); game cập nhật khi người chơi ở sảnh, không đổi giữa ca.";
  var SERVER = "Server áp ở lần gọi sau (DEV trễ tối đa 60 giây).";
  var RUN = "Áp từ đầu ca kế tiếp; ca đang chơi giữ số cũ. Ca co-op dùng số của chủ phòng.";
  var UNKNOWN = "Chưa rõ tác dụng, hỏi lập trình viên trước khi đổi.";
  var ID = { label: "Mã", help: "Khoá của bản ghi, game tìm theo mã này. Giữ nguyên." };
  var CFG_ID = { label: "Mã", help: "Bảng tham số chỉ có một bản ghi tên default. Giữ nguyên." };
  var NOT_READ = "Game chưa đọc ô này từ bảng; đổi ở đây không có tác dụng.";
  var MINMAX = ["Ít nhất", "Nhiều nhất"];
  var HOUSES = ["Nhà 1", "Nhà 2", "Nhà 3", "Nhà 4", "Nhà 5"];
  // Theme của bảng Các nhà trong ải (stage_houses _id → tên lúc tách bảng 2026-11-03), cho các phần của Nhà theo theme.
  var THEMES = [["1", "Lâu đài vampire"], ["2", "Kim tự tháp Ai Cập"], ["3", "Làng quê Việt Nam"], ["4", "Trạm vũ trụ"], ["5", "Bệnh viện tâm thần"]];
  var HOUSE_ROOMS = ["extractRooms", "privateRooms", "sharedRooms", "shortCorridors", "longCorridors", "specialExtract", "mediumRatio", "largeRatio"];
  var HOUSE_FOES = ["level", "hpMul", "dmgMul", "quotaMul", "foeCount", "kindCount", "foes"];

  // Hai phần mỗi theme (phòng và hành lang, độ khó và quái), mỗi phần chỉ hiện 5 dòng "<theme>-1".."<theme>-5" của theme đó.
  function themeHouseSections() {
    var out = [];
    THEMES.forEach(function (t) {
      var rows = [], names = {};
      HOUSES.forEach(function (label, i) { var id = t[0] + "-" + (i + 1); rows.push(id); names[id] = label; });
      var group = "Theme " + t[0] + " · " + t[1];
      out.push({
        title: group + " · Phòng và hành lang", group: group, rows: rows, rowLabels: names, inline: 5,
        note: "Mỗi nhà luôn có 1 phòng xe tải, cộng các phòng dưới đây. Theme này rơi vào nhà thứ n của ca thì dùng dòng Nhà n.",
        fields: HOUSE_ROOMS
      });
      out.push({
        title: group + " · Độ khó và quái", group: group, rows: rows, rowLabels: names,
        note: "Nhà sau nên khó hơn nhà trước: theme nào cũng có thể rơi vào bất kỳ vị trí nào khi bật xáo.",
        fields: HOUSE_FOES
      });
    });
    return out;
  }

  window.DESIGN_LABELS = {
    wallet_start: {
      title: "Gói khởi đầu",
      blurb: "Tài khoản mới nhận gì khi vào game lần đầu, và quà mỗi cell của popup Hướng dẫn.",
      effect: "Chỉ áp cho tài khoản tạo SAU khi lưu.",
      fields: {
        "_id": CFG_ID,
        "gold": { label: "Vàng", unit: "vàng", min: 0, int: true },
        "gem": { label: "Ngọc", unit: "ngọc", min: 0, int: true, help: "Ngọc tài khoản mới có ngay. Hiện 0: chỉ có 160 ngọc quà hướng dẫn." },
        "ticketX": { label: "Vé Xác", unit: "vé", min: 0, int: true },
        "crew": { label: "Xác có sẵn", help: "Mã các xác người chơi mới có ngay, ví dụ bao (Flare)." },
        "crew.*": { label: "Mã xác" },
        "squadFill": { label: "Tổ khởi đầu ngồi sẵn ô đồng đội", help: "true = các xác từ thứ hai trong \"Xác có sẵn\" vào luôn ô đồng đội của tài khoản mới (tổ đầy ngay, không phải xếp tay). false hoặc vắng = chỉ xác đầu là tổ trưởng như cũ. Chỉ áp cho tài khoản tạo SAU khi lưu." },
        "mateTactics": { label: "Chiến thuật 4 ô đồng đội", items: ["Ô 1", "Ô 2", "Ô 3", "Ô 4"], help: "Mã chiến thuật: loot, thu, soi, baoke, cuuho, nhu, san, tiepte." },
        "tutorialGold": { label: "Quà hướng dẫn: vàng", unit: "vàng", min: 0, int: true, help: "Trao một lần duy nhất, khi người chơi chơi hết màn hướng dẫn lần đầu. 0 = không tặng." },
        "tutorialGem": { label: "Quà hướng dẫn: ngọc", unit: "ngọc", min: 0, int: true, help: "Trao cùng lúc với vàng quà hướng dẫn. 0 = không tặng." },
        "tutorialTicketX": { label: "Quà hướng dẫn: vé xác", unit: "vé", min: 0, int: true, help: "Như trên." },
        "tutorialCell2Gold": { label: "Hướng dẫn cell 2: vàng", unit: "vàng", min: 0, int: true, help: "Popup Hướng dẫn: trao một lần khi người chơi xong cell 2 (đánh quái, ném đồ, kỹ năng). Quà cell 1 là ba ô Quà hướng dẫn ở trên. 0 = không tặng." },
        "tutorialCell2Gem": { label: "Hướng dẫn cell 2: ngọc", unit: "ngọc", min: 0, int: true, help: "Như trên." },
        "tutorialCell2TicketX": { label: "Hướng dẫn cell 2: vé xác", unit: "vé", min: 0, int: true, help: "Như trên." },
        "tutorialCell3Gold": { label: "Hướng dẫn cell 3: vàng", unit: "vàng", min: 0, int: true, help: "Popup Hướng dẫn: trao một lần khi người chơi xong cell 3 (shop trong ca, trang bị, hồi sinh). 0 = không tặng." },
        "tutorialCell3Gem": { label: "Hướng dẫn cell 3: ngọc", unit: "ngọc", min: 0, int: true, help: "Như trên." },
        "tutorialCell3TicketX": { label: "Hướng dẫn cell 3: vé xác", unit: "vé", min: 0, int: true, help: "Như trên." }
      }
    },

    crew: {
      title: "Xác (nhân vật)",
      blurb: "Chỉ số gốc ở cấp 0 và số của kỹ năng chủ động của từng xác.",
      effect: RUN,
      rowTitle: "name",
      fields: {
        "_id": ID,
        "name": { label: "Tên", help: NOT_READ },
        "star": { label: "Số sao", int: true, help: NOT_READ },
        "hp": { label: "Máu", min: 1 },
        "atk": { label: "Sát thương", min: 0 },
        "spd": { label: "Tốc chạy", min: 0.1, help: "Hệ số: 1 = tốc chuẩn, 1,08 = nhanh hơn 8%." },
        "carry": { label: "Sức mang", unit: "kg", min: 0 },
        "grit": { label: "Giáp", pct: true, min: 0, max: 1, help: "Tổng giáp sau khi cộng chiến thuật bị chặn ở 75%." },
        "atkR": { label: "Tầm đánh", unit: "ô", min: 0 },
        "atkCd": { label: "Nhịp đánh", unit: "giây", min: 0.01, help: "Số giây giữa hai nhát đánh thường." },
        "skill": { label: "Kỹ năng" },
        "skill.id": { label: "Mã kỹ năng", help: "Cố định theo xác; mã khác mã đang dùng thì game bỏ qua mọi số kỹ năng của xác đó." },
        "skill.cd": { label: "Hồi chiêu", unit: "giây", min: 0, help: "Số gốc, trước khi trừ Giảm hồi chiêu." },
        "skill.dur": { label: "Thời gian hiệu lực", unit: "giây", min: 0 },
        "skill.radius": { label: "Bán kính", unit: "ô", min: 0 },
        "skill.heal": { label: "Hồi máu", unit: "máu", min: 0, help: "Bao Vây Hồi Máu: hồi mỗi giây trong vòng. Mở Toang (Pick): hồi một lần cho mỗi người được thanh tẩy." },
        "skill.dmg": { label: "Sát thương kỹ năng", min: 0 },
        "skill.stun": { label: "Thời gian choáng", unit: "giây", min: 0 },
        "skill.dist": { label: "Quãng dịch chuyển", unit: "ô", min: 0 },
        "skill.lightR": { label: "Bán kính quầng sáng", unit: "ô", min: 0, help: "Chói Loà: quầng sáng đi theo người bấm và từng đồng đội trong bán kính kỹ năng." },
        "skill.lightDur": { label: "Thời gian quầng sáng", unit: "giây", min: 0, help: "Chói Loà." },
        "skill.camZoom": { label: "Độ thu camera", min: 0.4, max: 1, help: "Thấu Thị: 0,74 = camera lùi ra, thấy rộng hơn khoảng 35% mỗi chiều. 1 = không đổi." },
        "skill.mapZoom": { label: "Độ mở bản đồ nhỏ", min: 1, max: 3, help: "Thấu Thị: bản đồ nhỏ thấy gấp bấy nhiêu lần số ô." },
        "skill.pullSpd": { label: "Tốc độ kéo đầu", unit: "ô/giây", min: 1, help: "Kéo Về: đầu đồng đội bị móc bay về người bấm với tốc độ này, xuyên tường." },
        "skill.maxItems": { label: "Số món tối đa mỗi lần kéo", unit: "món", int: true, min: 0, help: "Kéo Đồ: một lần bấm kéo nhiều nhất bấy nhiêu món về bệ. 0 = không giới hạn." },
        "skill.flySpd": { label: "Tốc độ đồ bay", unit: "ô/giây", min: 1, help: "Kéo Đồ: đồ lơ lửng bay thẳng về bệ với tốc độ này, xuyên tường." }
      }
    },

    tactics: {
      title: "Chiến thuật đồng đội",
      blurb: "Phần cộng chỉ số khi bot đồng đội chạy đúng chiến thuật được gán.",
      effect: RUN,
      rowLabels: { loot: "Khuân đồ", thu: "Thủ bệ", soi: "Soi map", baoke: "Bảo kê", cuuho: "Giải cứu", nhu: "Nhử mồi", san: "Săn quái", tiepte: "Tiếp tế" },
      fields: {
        "_id": ID,
        "bonus": { label: "Phần cộng chỉ số", help: "Chỉ số không có trong danh sách thì không được cộng." },
        "bonus.atk": { label: "Sát thương", pct: true },
        "bonus.hp": { label: "Máu", pct: true },
        "bonus.spd": { label: "Tốc chạy", pct: true },
        "bonus.carry": { label: "Sức mang", pct: true },
        "bonus.cd": { label: "Giảm hồi chiêu", pct: true },
        "bonus.luck": { label: "Giá đồ", pct: true },
        "bonus.eye": { label: "Tầm nhìn", pct: true },
        "bonus.grit": { label: "Giáp", pct: true }
      }
    },

    upgrade: {
      title: "Lên cấp xác",
      blurb: "Giá vàng và mảnh từng cấp (số dòng = cấp tối đa), phần chỉ số mỗi xác được cộng thêm mỗi lần lên cấp, mốc giảm hồi chiêu và mốc mở nội tại.",
      effect: LOBBY,
      fields: {
        "_id": CFG_ID,
        "steps": {
          label: "Giá từng cấp",
          help: "Mỗi dòng là giá của bước lên cấp đó (dòng \"1 → 2\" là giá để lên cấp 2) cho xác thuộc hạng sao ghi ở cột. Cấp tối đa = số dòng, chung cho cả ba hạng sao.",
          cols: ["star3.shard", "star3.gold", "star4.shard", "star4.gold", "star5.shard", "star5.gold"],
          rowLabel: "{0} → {1}",
          add: { button: "Thêm cấp", noId: true, copyLast: true, item: { star3: { shard: 1, gold: 0 }, star4: { shard: 1, gold: 0 }, star5: { shard: 1, gold: 0 } } },
          dropLast: { button: "Bỏ cấp cuối", min: 1, title: "Bỏ dòng cuối để giảm cấp tối đa (cả dòng đã lưu)" }
        },
        "steps.*": { label: "Bước" },
        "steps.*.star3.shard": { label: "Mảnh 3★", min: 0, int: true },
        "steps.*.star3.gold": { label: "Vàng 3★", min: 0, int: true },
        "steps.*.star4.shard": { label: "Mảnh 4★", min: 0, int: true },
        "steps.*.star4.gold": { label: "Vàng 4★", min: 0, int: true },
        "steps.*.star5.shard": { label: "Mảnh 5★", min: 0, int: true },
        "steps.*.star5.gold": { label: "Vàng 5★", min: 0, int: true },
        "growth": {
          label: "Chỉ số tăng mỗi cấp",
          help: "Mỗi lần lên cấp, chỉ số của xác cộng thêm đúng số này.",
          cols: ["crew", "hp", "atk", "spd", "carry", "grit"]
        },
        "growth.*": { label: "Xác" },
        "growth.*.crew": { label: "Xác", readonly: true, namesFrom: { table: "crew", field: "name" } },
        "growth.*.hp": { label: "Máu", min: 0 },
        "growth.*.atk": { label: "Sát thương", min: 0 },
        "growth.*.spd": { label: "Tốc chạy", min: 0 },
        "growth.*.carry": { label: "Sức mang", min: 0 },
        "growth.*.grit": { label: "Giáp", pct: true, min: 0 },
        "cdAtLevel": { label: "Cấp giảm hồi chiêu", min: 1, int: true, help: "Từ cấp này hồi chiêu kỹ năng được giảm." },
        "cdReduce": { label: "Mức giảm hồi chiêu", pct: true, min: 0, max: 1 },
        "passiveAtLevel": { label: "Cấp mở nội tại", min: 1, int: true }
      }
    },

    upgrade_v2: {
      title: "Lên cấp xác, 20 cấp (app mới)",
      takesOver: "giá và chỉ số 20 cấp",
      blurb: "App có nâng cấp vũ khí đọc bảng này; app cũ vẫn đọc \"Lên cấp xác\". Giá từng cấp, loại của từng cấp (mở cung hay cộng chỉ số), mức cộng mỗi cấp và hiệu ứng của từng cung.",
      effect: LOBBY + " Chưa có bảng này thì app mới vẫn có 20 cấp, theo số gốc trong server. Tắt khẩn cả hai loại nâng cấp: Luật ải, ô Nâng cấp mới.",
      order: ["steps", "plan", "statPct3", "statPct4", "statPct5", "spdPerStat", "atkCdPerStat", "gritPerStat", "carryPerStat", "passiveAtCung",
        "cdStepPct3", "cdStepPct4", "cdStepPct5", "cungCd", "cungFx", "growth", "cdAtLevel", "cdReduce", "passiveAtLevel"],
      fields: {
        "_id": CFG_ID,
        "steps": {
          label: "Giá từng cấp",
          help: "Mỗi dòng là giá của bước lên cấp đó cho xác thuộc hạng sao ghi ở cột. Số dòng phải bằng số ô của Loại từng cấp, nên không thêm bớt cấp ở đây.",
          cols: ["star3.shard", "star3.gold", "star4.shard", "star4.gold", "star5.shard", "star5.gold"],
          rowLabel: "{0} → {1}"
        },
        "steps.*": { label: "Bước" },
        "steps.*.star3.shard": { label: "Mảnh 3★", min: 0, int: true },
        "steps.*.star3.gold": { label: "Vàng 3★", min: 0, int: true },
        "steps.*.star4.shard": { label: "Mảnh 4★", min: 0, int: true },
        "steps.*.star4.gold": { label: "Vàng 4★", min: 0, int: true },
        "steps.*.star5.shard": { label: "Mảnh 5★", min: 0, int: true },
        "steps.*.star5.gold": { label: "Vàng 5★", min: 0, int: true },
        "plan": { label: "Loại từng cấp", items: ["Cấp 1", "Cấp 2", "Cấp 3", "Cấp 4", "Cấp 5", "Cấp 6", "Cấp 7", "Cấp 8", "Cấp 9", "Cấp 10", "Cấp 11", "Cấp 12", "Cấp 13", "Cấp 14", "Cấp 15", "Cấp 16", "Cấp 17", "Cấp 18", "Cấp 19", "Cấp 20"], choices: [{ v: "cung", label: "Mở cung" }, { v: "stat", label: "Cấp chỉ số" }, { v: "half", label: "Nửa cấp chỉ số" }],
          help: "Theo thứ tự cấp 1, 2, 3… Mở cung = mở cung kế tiếp của xác. Cấp chỉ số = cộng đủ mức. Nửa cấp = cộng một nửa." },
        "statPct3": { label: "Máu và sát thương mỗi cấp chỉ số, 3★", pct: true, min: 0, max: 10 },
        "statPct4": { label: "Máu và sát thương mỗi cấp chỉ số, 4★", pct: true, min: 0, max: 10 },
        "statPct5": { label: "Máu và sát thương mỗi cấp chỉ số, 5★", pct: true, min: 0, max: 10 },
        "spdPerStat": { label: "Tốc chạy mỗi cấp chỉ số", min: 0, max: 1 },
        "atkCdPerStat": { label: "Nhịp đánh mỗi cấp chỉ số", pct: true, min: 0, max: 0.2 },
        "gritPerStat": { label: "Giáp mỗi cấp chỉ số", pct: true, min: 0, max: 0.2 },
        "carryPerStat": { label: "Sức mang mỗi cấp chỉ số", int: true, min: 0, max: 100 },
        "passiveAtCung": { label: "Nội tại mở ở cung thứ", int: true, min: 1, max: 100 },
        "cdStepPct3": { label: "Mỗi bậc giảm hồi chiêu, 3★", pct: true, min: 0, max: 0.5, help: "Tính trên số gốc của chiêu, làm tròn giây." },
        "cdStepPct4": { label: "Mỗi bậc giảm hồi chiêu, 4★", pct: true, min: 0, max: 0.5 },
        "cdStepPct5": { label: "Mỗi bậc giảm hồi chiêu, 5★", pct: true, min: 0, max: 0.5 },
        "cungCd": { label: "Cấp giảm hồi chiêu của từng xác", help: "Xác tới mỗi cấp ghi ở đây thì hồi chiêu giảm thêm một bậc." },
        "cungCd.*.crew": { label: "Xác", readonly: true, namesFrom: { table: "crew", field: "name" } },
        "cungCd.*.level": { label: "Giảm ở cấp", items: ["Lần 1 ở cấp", "Lần 2 ở cấp", "Lần 3 ở cấp"], int: true, min: 1, max: 100 },
        "cungFx": { label: "Hiệu ứng từng cung", cols: ["crew", "cung", "key", "add"], help: "Từ cung ghi ở dòng trở đi, cộng thêm số ở cột Cộng thêm. Chữ mô tả trong game đọc cùng số này." },
        "cungFx.*.crew": { label: "Xác", readonly: true, namesFrom: { table: "crew", field: "name" } },
        "cungFx.*.cung": { label: "Cung", int: true, min: 1, max: 20 },
        "cungFx.*.key": { label: "Số được cộng", readonly: true },
        "cungFx.*.add": { label: "Cộng thêm" },
        "growth": { label: "Chỉ số tăng mỗi cấp (hệ cũ)", cols: ["crew", "hp", "atk", "spd", "carry", "grit"], help: NOT_READ + " Hệ 20 cấp dùng các ô mỗi cấp chỉ số ở trên." },
        "growth.*.crew": { label: "Xác", readonly: true, namesFrom: { table: "crew", field: "name" } },
        "growth.*.hp": { label: "Máu", min: 0 },
        "growth.*.atk": { label: "Sát thương", min: 0 },
        "growth.*.spd": { label: "Tốc chạy", min: 0 },
        "growth.*.carry": { label: "Sức mang", min: 0 },
        "growth.*.grit": { label: "Giáp", pct: true, min: 0 },
        "cdAtLevel": { label: "Cấp giảm hồi chiêu (hệ cũ)", min: 1, int: true, help: NOT_READ },
        "cdReduce": { label: "Mức giảm hồi chiêu (hệ cũ)", pct: true, min: 0, max: 1, help: NOT_READ },
        "passiveAtLevel": { label: "Cấp mở nội tại (hệ cũ)", min: 1, int: true, help: NOT_READ }
      }
    },

    passives: {
      title: "Nội tại",
      blurb: "Số của nội tại từng xác, mở ở cấp tối đa.",
      effect: RUN,
      fields: {
        "_id": CFG_ID,
        "flareSang": { label: "Flare: vùng đã đi sáng thêm", pct: true, min: 0 },
        "haloHeal": { label: "Halo: hồi máu đồng đội mỗi giây", unit: "máu", min: 0 },
        "haloRange": { label: "Halo: tầm hồi máu", unit: "ô", min: 0 },
        "atlasPhat": { label: "Atlas: phạt tốc độ đồ nặng còn lại", pct: true, min: 0, max: 1 },
        "pickPrySpeed": { label: "Pick: cạy cửa kẹt nhanh gấp", unit: "lần", min: 0 },
        "shadeNoiseFactor": { label: "Shade: tiếng động còn lại", pct: true, min: 0, max: 1 },
        "shadeSan": { label: "Shade: tiếng động thấp nhất", pct: true, min: 0, max: 1 },
        "quakeRetain": { label: "Quake: phần giá món đang vác được giữ khi bị đánh", pct: true, min: 0, max: 1, help: "100% = món đang vác không mất giá." },
        "lureRange": { label: "Lure: tầm thấy quái trên bản đồ nhỏ", unit: "ô", min: 0 },
        "hookBe": { label: "Hook: bệ hồi sinh đếm nhanh gấp", unit: "lần", min: 0 },
        "barbReduce": { label: "Barb: bớt sát thương cho đồng đội", pct: true, min: 0 },
        "barbTam": { label: "Barb: tầm che chắn", unit: "ô", min: 0 },
        "barbTran": { label: "Barb: mức bớt tối đa", pct: true, min: 0, max: 1 },
        "blinkBase": { label: "Blink: không ăn đòn sau Chớp (chưa có nội tại)", unit: "giây", min: 0 },
        "blinkBat": { label: "Blink: không ăn đòn sau Chớp (có nội tại)", unit: "giây", min: 0 },
        "oracleSight": { label: "Oracle: cả tổ nhìn xa thêm", pct: true, min: 0 },
        "frostSlow": { label: "Frost: làm chậm quái bị đánh", pct: true, min: 0, max: 1 },
        "frostSeconds": { label: "Frost: thời gian làm chậm", unit: "giây", min: 0 },
        "frostTran": { label: "Frost: làm chậm tối đa", pct: true, min: 0, max: 1 },
        "magnetTam": { label: "Magnet: tầm hút đồ nhỏ", unit: "ô", min: 0 },
        "magnetBay": { label: "Magnet: tốc độ đồ bay về tay", unit: "pixel/giây", min: 0 },
        "seraphTam": { label: "Seraph: tầm bảo vệ", unit: "ô", min: 0 },
        "seraphHealCooldown": { label: "Seraph: hồi lại cho mỗi người", unit: "giây", min: 0, help: "Mỗi đồng đội chỉ được cứu khỏi gục một lần trong ngần này giây." }
      }
    },

    gacha_banners: {
      title: "Băng gacha",
      blurb: "Giá mỗi lượt, tỉ lệ 5★/4★, bảo hiểm và xác độc quyền của từng băng.",
      effect: LOBBY,
      rowLabels: { char: "Gacha Xác", lim1: "Gacha Giới Hạn: Blink & Oracle", lim2: "Gacha Giới Hạn: Frost & Magnet" },
      fields: {
        "_id": ID,
        "open": { label: "Đang mở", help: "Tắt = băng không quay được và không hiện trong game. Thiếu trường = mở." },
        "costGem": { label: "Giá mỗi lượt", unit: "ngọc", min: 0, int: true },
        "ticket": { label: "Vé dùng thay ngọc", help: "Mã vé; ticketX = Vé Xác." },
        "rate5": { label: "Tỉ lệ 5★", pct: true, min: 0, max: 1, help: "0,006 = 0,6%." },
        "rate4": { label: "Tỉ lệ 4★", pct: true, min: 0, max: 1 },
        "soft": { label: "Bảo hiểm mềm", unit: "lần", min: 0, int: true, help: "Quá số lượt này, mỗi lượt tỉ lệ 5★ tăng thêm một bước (gacha_rules)." },
        "hard": { label: "Bảo hiểm cứng", unit: "lần", min: 1, int: true, help: "Số lượt tối đa trước khi chắc chắn ra 5★." },
        "pity4": { label: "Bảo hiểm 4★", unit: "lần", min: 1, int: true, help: "Cứ bấy nhiêu lượt chắc có ít nhất một 4★." },
        "chars": { label: "Xác độc quyền", help: "Mã xác chỉ băng này có. Trống = băng thường." },
        "chars.*": { label: "Mã xác" },
        "weights": { label: "Tỉ lệ ra từng xác (trong cùng hạng sao)", keyNames: { table: "crew", field: "name" },
          help: "Số tương đối trong nhóm cùng sao: xác 2 ra gấp đôi xác 1. Tỉ lệ thật = tỉ lệ sao × phần của xác. 0 = không bao giờ ra." },
        "weights.*": { label: "Trọng số", min: 0 }
      }
    },

    gacha_rules: {
      title: "Luật gacha",
      blurb: "Bước tăng tỉ lệ sau bảo hiểm mềm, mảnh khi trùng xác, quay 10 chắc có 4★.",
      effect: LOBBY,
      fields: {
        "_id": CFG_ID,
        "softPityStep": { label: "Bước tăng tỉ lệ 5★ sau bảo hiểm mềm", pct: true, min: 0, max: 1, help: "Mỗi lượt quá mốc bảo hiểm mềm cộng số này vào tỉ lệ 5★." },
        "duplicateShard": { label: "Mảnh khi ra xác trùng", unit: "mảnh", min: 0, int: true },
        "tenPullMin4Star": { label: "Quay 10 chắc có 4★" }
      }
    },

    shop_packs: {
      title: "Gói nạp",
      blurb: "Các gói nạp tiền thật: giá, ngọc nạp, ngọc tặng thêm, nhãn.",
      effect: LOBBY,
      rowTitle: "name",
      fields: {
        "_id": ID,
        "name": { label: "Tên gói" },
        "usd": { label: "Giá", unit: "đô la", min: 0, cents: true, help: "Giá đô la, tối đa hai số lẻ, ví dụ 4.99. Giá thật trên điện thoại do Google Play và App Store đặt." },
        "gem": { label: "Ngọc nạp", unit: "ngọc", min: 0, int: true },
        "bonus": { label: "Ngọc tặng thêm", unit: "ngọc", min: 0, int: true },
        "tag": { label: "Nhãn", help: "Chữ nổi trên gói, ví dụ HOT. Để trống = không có nhãn." }
      }
    },

    // Tab riêng, không có bảng md_ riêng: sửa feedbackUrl của md_shop_rules (game đọc trường này ở sảnh), lưu cùng bảng đó.
    feedback_link: {
      title: "Link trang góp ý",
      blurb: "Trang web mở ra khi người chơi bấm nút GÓP Ý cạnh nút THƯ ngoài sảnh.",
      effect: LOBBY,
      view: { table: "shop_rules", fields: ["feedbackUrl"] }
    },

    shop_rules: {
      title: "Luật cửa hàng",
      blurb: "Tỉ lệ đổi ngọc nạp ra ngọc.",
      effect: LOBBY,
      // md_shop_rules trên DEV có từ trước khi game đọc feedbackUrl: hiện ô đó với số gốc để chỉnh được (ở tab "Link trang góp ý").
      fillMissing: true,
      fields: {
        "_id": CFG_ID,
        "paidGemToGem": { label: "Ngọc nhận cho mỗi ngọc nạp", unit: "ngọc", min: 0, help: "1 = đổi một ngọc nạp lấy một ngọc." },
        "feedbackUrl": { label: "Link trang góp ý (nút GÓP Ý ở sảnh)", help: "Bấm GÓP Ý cạnh nút THƯ thì mở link này ở tab mới (app mở trình duyệt). Phải bắt đầu bằng https:// hoặc http://; để trống hoặc sai thì game mở trang góp ý của hub (feedback.html?game=repo2d-unity)." },
        // Tab "Gói tân thủ" (view starter_packs). def = số server dùng khi bảng chưa có trường (cloudcode lib/economy.js STARTER_PACKS).
        "dailyFreeGem": { label: "Ngọc miễn phí mỗi ngày", unit: "ngọc", min: 0, int: true, def: 20, help: "Nút nhận ngọc miễn phí ở tab Ngọc của cửa hàng, mỗi ngày một lần (qua 0h UTC = 7h sáng giờ VN thì nhận lại được). 0 = tắt." },
        "starterBasicCost": { label: "Gói Cơ bản: giá", unit: "ngọc nạp", min: 0, int: true, def: 500, help: "Trả bằng ngọc nạp (ngọc mua bằng tiền thật). Mỗi tài khoản mua một lần." },
        "starterBasicGold": { label: "Gói Cơ bản: vàng nhận", unit: "vàng", min: 0, int: true, def: 3000 },
        "starterBasicGem": { label: "Gói Cơ bản: ngọc nhận", unit: "ngọc", min: 0, int: true, def: 200 },
        "starterBasicTicketX": { label: "Gói Cơ bản: Vé Xác nhận", unit: "vé", min: 0, int: true, def: 0, help: "Kèm một nhân vật 4★ ngẫu nhiên (xem ô Gói Cơ bản: nhân vật 4★ có thể ra). Đã có thì thành mảnh như quay trùng." },
        "starterVipCost": { label: "Gói VIP: giá", unit: "ngọc nạp", min: 0, int: true, def: 1500, help: "Trả bằng ngọc nạp. Mỗi tài khoản mua một lần." },
        "starterVipGold": { label: "Gói VIP: vàng nhận", unit: "vàng", min: 0, int: true, def: 5000 },
        "starterVipGem": { label: "Gói VIP: ngọc nhận", unit: "ngọc", min: 0, int: true, def: 500 },
        "starterVipTicketX": { label: "Gói VIP: Vé Xác nhận", unit: "vé", min: 0, int: true, def: 5, help: "Kèm một nhân vật 5★ người chơi tự chọn (xem ô Gói VIP: nhân vật 5★ cho chọn). Đã có thì thành mảnh như quay trùng." },
        // Bảng công tắc mã nhân vật → true/false (cloudcode !209 đọc). Thứ tự khoá không có nghĩa: DEV lưu theo bảng chữ cái, game xếp theo băng gacha.
        "starterBasicChars": { label: "Gói Cơ bản: nhân vật 4★ có thể ra", help: "Bật = 4★ đó có thể ra khi mua gói (bốc ngẫu nhiên trong các 4★ đang bật, theo tỉ trọng của Gacha Nhân Vật). Tắt hết = mọi 4★ của Gacha Nhân Vật." },
        "starterBasicChars.linh": { label: "Shade" },
        "starterBasicChars.dung": { label: "Quake" },
        "starterBasicChars.mai": { label: "Lure" },
        "starterBasicChars.phuc": { label: "Hook" },
        "starterBasicChars.son": { label: "Barb" },
        "starterVipChars": { label: "Gói VIP: nhân vật 5★ cho chọn", help: "Bật = 5★ đó hiện trong danh sách chọn của gói VIP, kể cả khi băng của nó đang đóng. Thứ tự hiện theo băng gacha: Gacha Nhân Vật trước, rồi các băng giới hạn. Tắt hết = 5★ của các băng gacha đang mở." },
        "starterVipChars.tuyet": { label: "Seraph" },
        "starterVipChars.nga": { label: "Blink" },
        "starterVipChars.khoi": { label: "Oracle" },
        "starterVipChars.van": { label: "Frost" },
        "starterVipChars.hai": { label: "Magnet" }
      }
    },

    // Tab riêng, không có bảng md_ riêng: 9 số + 2 bảng công tắc nhân vật của gói tân thủ / ngọc miễn phí trong shop_rules, lưu cùng bảng đó.
    starter_packs: {
      title: "Gói tân thủ & ngọc miễn phí",
      blurb: "Hai gói tân thủ ở sảnh (mua bằng ngọc nạp, mỗi gói một lần) và ngọc miễn phí mỗi ngày ở cửa hàng.",
      effect: LOBBY,
      view: { table: "shop_rules", fields: ["dailyFreeGem", "starterBasicCost", "starterBasicGold", "starterBasicGem", "starterBasicTicketX", "starterVipCost", "starterVipGold", "starterVipGem", "starterVipTicketX", "starterBasicChars", "starterVipChars"] }
    },

    shop_exchange: {
      title: "Đổi ngọc",
      blurb: "Đổi ngọc lấy vàng hoặc vé, kèm giới hạn mỗi ngày.",
      effect: LOBBY,
      rowLabels: { x1: "Đổi vàng (gói nhỏ)", x2: "Đổi vàng (gói lớn)", x3: "Đổi Vé Xác" },
      fields: {
        "_id": ID,
        "gemCost": { label: "Giá", unit: "ngọc", min: 0, int: true },
        "reward": { label: "Nhận được", help: "Món không có trong danh sách thì không nhận." },
        "reward.gold": { label: "Vàng", unit: "vàng", min: 0, int: true },
        "reward.ticketX": { label: "Vé Xác", unit: "vé", min: 0, int: true },
        "dailyLimit": { label: "Giới hạn mỗi ngày", unit: "lần", min: 0, int: true }
      }
    },

    loadout: {
      title: "Đồ nghề trước ca",
      blurb: "Đồ nghề mua bằng vàng ở sảnh trước khi vào ca.",
      effect: LOBBY,
      rowLabels: {
        bomb: "Lựu đạn", stun: "Lựu đạn choáng", mine: "Mìn đặt", xung: "Lựu đạn xung kích", gun: "Súng lục", tranq: "Súng gây mê",
        laser: "Súng laser sạc", shotgun: "Súng nòng ngắn", chum: "Lựu đạn chùm", inflatable: "Búa hơi", pan: "Chảo gang",
        bat: "Gậy bóng chày", machete: "Mã tấu", prodzap: "Dùi cui điện", sledge: "Búa tạ", ringcarry: "Nhẫn nhẹ tay",
        ringspeed: "Nhẫn tốc", ringpower: "Nhẫn sức", ringguard: "Nhẫn chống vỡ", battery: "Pin sạc (luôn bày, mua xong bày lại, cộng năng lượng trạm sạc trên xe)"
      },
      fields: {
        "_id": ID,
        "goldPrice": { label: "Giá", unit: "vàng", min: 0, int: true },
        "uses": { label: "Số lần dùng", unit: "lần", int: true, help: "Game client không đọc ô này (số lần dùng trong ca lấy từ station_gear). " + UNKNOWN }
      }
    },

    quests: {
      title: "Nhiệm vụ",
      blurb: "Nhiệm vụ ngày, nhiệm vụ tuần và thành tựu: điều kiện và phần thưởng. Ô thưởng để trống là không thưởng loại đó.",
      effect: SERVER + " Sửa chữ, số cần đạt và thưởng thì nhiệm vụ đang chạy đổi ngay. Nhiệm vụ ngày/tuần mới thêm chỉ vào từ kỳ sau (ngày/tuần sau); thành tựu mới hiện ngay.",
      expand: true,
      rowLabels: { daily: "Nhiệm vụ ngày", weekly: "Nhiệm vụ tuần", ach: "Thành tựu", d7: "Hành trình 7 ngày" },
      sections: [
        { title: "Nhiệm vụ ngày, tuần và thành tựu", rows: ["daily", "weekly", "ach"], fields: ["pick", "list"] },
        { title: "7 ngày", rows: ["d7"], fields: ["deadlineDays", "list", "dayRewards"],
          note: "Hành trình 7 ngày: ngày nào mở thì người chơi làm 2 nhiệm vụ của ngày đó rồi nhận quà ngày đó. Đủ 14 nhiệm vụ (mỗi ngày đúng 2) và 7 ô quà; không thêm hay bớt dòng. Quà ngày 7 thường là một skin." }
      ],
      fields: {
        "_id": ID,
        "deadlineDays": { label: "Hạn hoàn thành", unit: "ngày", min: 7, max: 60, int: true,
          help: "Tính từ ngày người chơi bắt đầu hành trình. Quá hạn thì quà chưa nhận mất và nút ở sảnh ẩn đi. Ít nhất 7 ngày." },
        "dayRewards": { label: "Quà từng ngày", rowLabel: "Ngày {1}", cols: ["gold", "gem", "ticketX", "skin"] },
        "dayRewards.*.gold": { label: "Vàng", unit: "vàng", min: 0, int: true, optional: true },
        "dayRewards.*.gem": { label: "Ngọc", unit: "ngọc", min: 0, int: true, optional: true },
        "dayRewards.*.ticketX": { label: "Vé Xác", unit: "vé", min: 0, int: true, optional: true },
        "dayRewards.*.skin": { label: "Skin", optional: true, choicesFrom: { table: "skins", empty: "(không tặng skin)" },
          help: "Chọn trong bảng Skins. Người chơi nhận skin này khi nhận quà ngày đó." },
        "pick": { label: "Số nhiệm vụ mỗi kỳ", min: 0, int: true, help: "Bốc ngẫu nhiên bấy nhiêu nhiệm vụ từ danh sách. 0 = lấy hết." },
        "list": {
          label: "Danh sách",
          cols: ["id", "text", "metric", "need", "reward.gold", "reward.gem", "reward.ticketX"],
          // 7 ngày: đúng 14 dòng cố định, cột theo yêu cầu, không thêm/bớt.
          colsBy: { d7: ["day", "metric", "need", "text", "id"] },
          add: {
            rows: ["daily", "weekly", "ach"],
            button: "+ Thêm nhiệm vụ",
            idPrefix: { daily: "d_", weekly: "w_", ach: "a_" },
            item: { text: "", metric: "runs", need: 1, reward: { gold: 100 } }
          }
        },
        "list.*": { label: "Nhiệm vụ" },
        "list.*.id": { label: "Mã nhiệm vụ", re: "^[a-z0-9_]{1,40}$", unique: true,
          invalid: "Mã chỉ gồm chữ thường không dấu, số và dấu _, tối đa 40 ký tự.",
          help: "Mã riêng của nhiệm vụ, không trùng trong cùng danh sách. Đã lưu rồi thì đừng đổi mã: thành tựu đổi mã thì người đã nhận sẽ nhận lại được lần nữa; nhiệm vụ ngày/tuần đổi mã thì biến mất khỏi kỳ đang chạy." },
        "list.*.text": { label: "Mô tả", re: "[^ ]", invalid: "Nhập chữ người chơi thấy.", help: "Chữ người chơi thấy. Đổi số cần đạt thì sửa cả chữ này." },
        "list.*.metric": {
          label: "Đếm theo",
          help: "Bộ đếm server tính cho kỳ này. Ngày, tuần và thành tựu đếm được những thứ khác nhau.",
          choicesBy: {
            d7: [
              { v: "runs", label: "Số ca đã đi" }, { v: "loot", label: "Giá trị đồ đã giao" }, { v: "skills", label: "Số lần dùng kỹ năng" },
              { v: "kills", label: "Số quái đã hạ" }, { v: "floors", label: "Số tầng đã qua" }, { v: "pulls", label: "Số lần quay gacha" },
              { v: "quick", label: "Số ca co-op chơi nhanh" }, { v: "vents", label: "Số lần chui ống" }
            ],
            daily: [
              { v: "runs", label: "Số ca đã đi" }, { v: "loot", label: "Giá trị đồ đã giao" }, { v: "skills", label: "Số lần dùng kỹ năng" },
              { v: "kills", label: "Số quái đã hạ" }, { v: "floors", label: "Số tầng đã qua" }, { v: "pulls", label: "Số lần quay gacha" },
              { v: "revives", label: "Số lần đỡ đồng đội" }
            ],
            weekly: [
              { v: "runs", label: "Số ca đã đi" }, { v: "wins", label: "Số ca thắng" }, { v: "loot", label: "Giá trị đồ đã giao" },
              { v: "kills", label: "Số quái đã hạ" }, { v: "upgrades", label: "Số lần nâng cấp nhân vật" }
            ],
            ach: [
              { v: "runs", label: "Số ca đã đi (cả đời)" }, { v: "wins", label: "Số ca thắng (cả đời)" }, { v: "loot", label: "Giá trị đồ đã giao (cả đời)" },
              { v: "kills", label: "Số quái đã hạ (cả đời)" }, { v: "skills", label: "Số lần dùng kỹ năng (cả đời)" }, { v: "floors", label: "Số tầng đã qua (cả đời)" },
              { v: "pulls", label: "Số lần quay gacha (cả đời)" }, { v: "revives", label: "Số lần đỡ đồng đội (cả đời)" },
              { v: "upgrades", label: "Số lần nâng cấp nhân vật (cả đời)" }, { v: "mapsDone", label: "Số ải đã phá đảo" },
              { v: "own5", label: "Số nhân vật 5★ đang có" }, { v: "squadFull", label: "Số ô đội hình đã điền" }
            ]
          }
        },
        "list.*.day": { label: "Ngày", min: 1, max: 7, int: true, help: "Ngày thứ mấy của hành trình (1 đến 7). Mỗi ngày đúng 2 nhiệm vụ." },
        "list.*.need": { label: "Cần đạt", min: 1, int: true },
        "list.*.reward": { label: "Thưởng" },
        "list.*.reward.gold": { label: "Vàng", unit: "vàng", min: 0, int: true, optional: true },
        "list.*.reward.gem": { label: "Ngọc", unit: "ngọc", min: 0, int: true, optional: true },
        "list.*.reward.ticketX": { label: "Vé Xác", unit: "vé", min: 0, int: true, optional: true }
      }
    },

    // cd_live_config/mail_campaigns: bảng WHOLE, một dòng một thư toàn server (gửi ngay hoặc hẹn giờ). Trang vẽ riêng (custom: "mail").
    mail_campaigns: {
      title: "Thư (gửi toàn server)",
      custom: "mail",
      blurb: "Mỗi thẻ là một thư gửi cho cả server: tiêu đề, nội dung, quà, giờ gửi (giờ VN), lặp lại. Server quét mỗi 5 phút và gửi thư tới giờ, mỗi lần gửi chỉ một lần. Thư mới thêm để TẮT sẵn.",
      effect: SERVER + " Lưu ở DEV thì chỉ máy thử nhận; muốn người chơi thật nhận thì bấm \"Đưa lên LIVE\" ở đầu trang (LIVE chỉ nhận thư sau khi snapshot có mã MAIL_CAMPAIGN_TICK và bản game đọc MAIL_*).",
      rowTitle: "title",
      fields: {
        "_id": { label: "Mã thư", help: "Chỉ chữ thường không dấu, số, dấu _, 3 đến 40 ký tự. Đã lưu rồi thì không đổi." },
        "title": { label: "Tiêu đề (người chơi thấy)", help: "Tiếng Anh, tối đa 80 ký tự." },
        "text": { label: "Nội dung (người chơi thấy)", lines: 4, help: "Tiếng Anh, tối đa 500 ký tự. Ghi rõ quà và hạn, không giấu gì." },
        "gold": { label: "Vàng", unit: "vàng", min: 0, int: true },
        "gem": { label: "Ngọc", unit: "ngọc", min: 0, int: true },
        "ticketX": { label: "Vé Xác", unit: "vé", min: 0, int: true },
        "sendAt": { label: "Giờ gửi (giờ VN)", vnTime: true, help: "Lần gửi đầu tiên. Quá 24 giờ mà chưa gửi thì server bỏ qua." },
        "repeat": { label: "Lặp lại", choices: [
          { v: "none", label: "Một lần" }, { v: "daily", label: "Mỗi ngày" }, { v: "weekly", label: "Mỗi tuần" }
        ] },
        "until": { label: "Lặp tới (giờ VN)", vnTime: true, help: "Trống = lặp mãi. Chỉ dùng khi lặp." },
        "expiresDays": { label: "Hạn thư", unit: "ngày", min: 1, max: 30, int: true, help: "Sau ngần này ngày thư biến mất (tối đa 30)." },
        "audience": { label: "Người nhận", choices: [
          { v: "existing", label: "Người chơi hiện có" }, { v: "everyone", label: "Cả người chơi mới sau này (như thư chào mừng)" }
        ] },
        "on": { label: "Bật gửi", help: "Tắt = không gửi." },
        "gachaUpdate": { label: "Chặn app cũ quay nhân vật" },
        "gachaUpdate.*": { label: "Chặn app cũ quay nhân vật" },
        "note": { label: "Ghi chú nội bộ", help: "Chỉ designer thấy, người chơi không bao giờ thấy." }
      }
    },

    // cd_live_config/skins: bảng WHOLE, một dòng một skin. Trang vẽ riêng (custom: "skins"), ô vẫn đi qua diff và lưu như bảng khác.
    skins: {
      title: "Skins (áo mới cho xác)",
      custom: "skins",
      blurb: "Mỗi thẻ là một skin: ảnh, xác mặc được, tên, giá, thời gian bán. Thêm skin mới hay đổi ảnh không cần cập nhật game: người chơi thấy sau khi mở lại sảnh. Skin mới thêm để TẮT sẵn, bật khi ảnh và giá xong.",
      effect: SERVER + " Lưu ở DEV thì chỉ máy thử thấy; muốn người chơi thật thấy thì bấm \"Đưa lên LIVE\" ở đầu trang.",
      rowTitle: "name",
      fields: {
        "_id": { label: "Mã skin", help: "Chỉ chữ thường không dấu, số, dấu _, 2 đến 24 ký tự. Cũng là tên art có sẵn trong game (art/crew/<mã>_still). Đã lưu rồi thì không đổi." },
        "crew": { label: "Xác mặc được", choicesFrom: { table: "crew", field: "name", empty: "(chọn xác)" }, help: "Skin này chỉ mặc được cho xác này." },
        "name": { label: "Tên hiện cho người chơi", help: "Tiếng Anh, không dịch." },
        "ver": { label: "Phiên bản ảnh", readonly: true, help: "Trang tự tăng 1 mỗi khi đổi ảnh, để máy người chơi tải lại ảnh mới." },
        "source": { label: "Bán ở đâu", choices: [
          { v: "shop", label: "Cửa hàng" }, { v: "quest7d", label: "Hành trình 7 ngày (không bán)" }, { v: "event", label: "Sự kiện" }
        ], help: "Cửa hàng và Sự kiện bán được bằng giá bên dưới; Hành trình 7 ngày chỉ nhận qua quà nhiệm vụ." },
        "price": { label: "Giá bán", help: "Mỗi loại tiền một giá; người chơi chọn trả bằng loại nào. Để trống = không bán." },
        "price.*": { label: "Giá" },
        "price.*.cur": { label: "Loại tiền", choices: [
          { v: "gold", label: "Vàng" }, { v: "gem", label: "Ngọc" }, { v: "ticketX", label: "Vé Xác" }, { v: "paidGem", label: "Ngọc nạp (kim cương hồng)" }
        ] },
        "price.*.amount": { label: "Số tiền", min: 1, int: true },
        "from": { label: "Bắt đầu bán (giờ VN)", vnTime: true, help: "Trống = bán ngay. Ngoài khoảng bán thì không mua được, người đã có vẫn mặc." },
        "until": { label: "Ngừng bán (giờ VN)", vnTime: true, help: "Trống = bán mãi." },
        "order": { label: "Thứ tự hiện", min: 0, int: true, help: "Số nhỏ hiện trước." },
        "on": { label: "Bật bán", help: "Tắt = ẩn khỏi cửa hàng và không bán; người đã có vẫn mặc." },
        "still": { label: "Ảnh đứng" },
        "still.url": { label: "Ảnh đứng: link" }, "still.sha256": { label: "Ảnh đứng: mã sha256" },
        "still.bytes": { label: "Ảnh đứng: dung lượng", unit: "byte" }, "still.w": { label: "Ảnh đứng: rộng", unit: "px" }, "still.h": { label: "Ảnh đứng: cao", unit: "px" },
        "walk": { label: "Ảnh đi bộ" },
        "walk.url": { label: "Ảnh đi bộ: link" }, "walk.sha256": { label: "Ảnh đi bộ: mã sha256" },
        "walk.bytes": { label: "Ảnh đi bộ: dung lượng", unit: "byte" }, "walk.w": { label: "Ảnh đi bộ: rộng", unit: "px" }, "walk.h": { label: "Ảnh đi bộ: cao", unit: "px" },
        "walk.n": { label: "Ảnh đi bộ: số khung" },
        "vfxMode": { label: "VFX riêng so với VFX gốc", choices: [
          { v: "replace", label: "Thay VFX gốc của chiêu" }, { v: "add", label: "Chồng lên VFX gốc" }
        ], help: "Thay: VFX gốc của chiêu tắt, chỉ còn VFX của skin. Chồng: VFX gốc vẫn chạy, VFX của skin hiện thêm lên trên. Chỉ có tác dụng khi skin có VFX riêng." },
        "vfx": { label: "VFX riêng của skin", help: "Tối đa 8 phần, mỗi phần một dải khung hiệu ứng. Không có phần nào = dùng VFX mặc định của xác." },
        "vfx.*": { label: "Phần VFX" },
        "vfx.*.url": { label: "VFX: link ảnh" }, "vfx.*.sha256": { label: "VFX: mã sha256" }, "vfx.*.bytes": { label: "VFX: dung lượng", unit: "byte" },
        "vfx.*.w": { label: "VFX: rộng", unit: "px" }, "vfx.*.h": { label: "VFX: cao", unit: "px" },
        "vfx.*.n": { label: "VFX: số khung", help: "Ảnh là một hàng n khung vuông." }, "vfx.*.fps": { label: "VFX: khung hình mỗi giây", min: 1, max: 60, int: true },
        "vfx.*.start": { label: "VFX: khi nào bắt đầu" },
        "vfx.*.start.on": { label: "Bắt đầu", choices: [
          { v: "skill", label: "Sau khi bấm chiêu" }, { v: "skillEnd", label: "Trước khi chiêu hết" },
          { v: "frame", label: "Khi phần khác chạy tới một khung" }, { v: "always", label: "Luôn hiện khi mặc skin" }
        ], help: "\"Luôn hiện\" hiện cả lúc không bấm chiêu, bắt buộc bám người và lặp mãi." },
        "vfx.*.start.at": { label: "Sau bao lâu", unit: "giây", min: 0, help: "Tính từ lúc bấm chiêu." },
        "vfx.*.start.before": { label: "Trước khi hết", unit: "giây", min: 0, help: "Chiêu không có thời lượng thì tính như lúc bấm." },
        "vfx.*.start.of": { label: "Chờ phần", help: "Phần này bắt đầu khi phần được chọn chạy tới khung bên cạnh. Không chờ vòng tròn, không chờ phần luôn hiện." },
        "vfx.*.start.frame": { label: "Tới khung số", min: 0, int: true, help: "Đếm từ 0, nhỏ hơn số khung của phần được chờ." },
        "vfx.*.play": { label: "Cách chạy", choices: [
          { v: "once", label: "Một lần" }, { v: "loopSkill", label: "Lặp cho tới khi chiêu hết" }, { v: "loop", label: "Lặp mãi (chỉ cho \"luôn hiện\")" }
        ] },
        "vfx.*.anchor": { label: "Gắn vào", choices: [
          { v: "feet", label: "Chân" }, { v: "body", label: "Thân" }, { v: "head", label: "Đầu" }
        ], help: "Điểm trên người mà hiệu ứng căn theo." },
        "vfx.*.dx": { label: "Lệch ngang", min: -480, max: 480, unit: "điểm", help: "1 ô = 24 điểm." },
        "vfx.*.dy": { label: "Lệch dọc", min: -480, max: 480, unit: "điểm", help: "Số dương = lên trên." },
        "vfx.*.size": { label: "Cỡ (rộng một khung)", min: 1, max: 960, unit: "điểm", help: "Mặc định 48 (2 ô); nhân vật cao khoảng 36." },
        "vfx.*.follow": { label: "Bám theo người", help: "Bật: hiệu ứng đi theo người chơi. Tắt: đứng yên ở chỗ lúc bắt đầu." },
        "vfx.*.flip": { label: "Lật theo hướng nhìn" },
        "vfx.*.glow": { label: "Cộng sáng", help: "Màu hiệu ứng cộng vào nền, sáng hơn." },
        "vfx.*.layer": { label: "Lớp vẽ", choices: [
          { v: "underDecor", label: "Dưới đồ đạc" }, { v: "floor", label: "Trên sàn" }, { v: "behind", label: "Sau lưng nhân vật" },
          { v: "front", label: "Trước mặt nhân vật" }, { v: "top", label: "Trên cùng" }
        ], help: "Trang tự đặt từ danh sách thứ tự lớp. Sau lưng / trước mặt bắt buộc bám người." },
        "vfx.*.order": { label: "Thứ tự trong lớp", min: 0, max: 99, int: true, help: "Số nhỏ vẽ trước." }
      }
    },

    maps: {
      title: "Ải",
      blurb: "Ải 5 nhà: thưởng mỗi lần phá đảo và thưởng lần phá đảo đầu tiên.",
      effect: LOBBY,
      rowLabels: { ai: "Ải 5 nhà" },
      fields: {
        "_id": ID,
        "floors": { label: "Số nhà", int: true, help: "Game client không đổi số nhà theo ô này (số nhà thật do stage_houses quyết). " + UNKNOWN },
        "clear": { label: "Thưởng phá đảo" },
        "clear.gold": { label: "Vàng", unit: "vàng", min: 0, int: true },
        "clear.gem": { label: "Ngọc", unit: "ngọc", min: 0, int: true, help: "Hiện đặt 0: ngọc chỉ có từ quà hướng dẫn và cửa hàng." },
        "first": { label: "Thưởng lần đầu", help: "Thưởng thêm cho lần phá đảo đầu tiên." },
        "first.gold": { label: "Vàng", unit: "vàng", min: 0, int: true },
        "first.gem": { label: "Ngọc", unit: "ngọc", min: 0, int: true, help: "Hiện đặt 0." }
      }
    },

    run_reward: {
      title: "Thưởng sau ca",
      blurb: "Đổi giá trị đồ đã giao ra vàng, và ngọc thưởng ca co-op theo số tầng.",
      effect: SERVER,
      fields: {
        "_id": CFG_ID,
        "lootGoldRate": { label: "Vàng theo giá trị đồ giao", pct: true, min: 0, help: "55% = nhận vàng bằng 55% tổng giá trị đồ đã giao. 0 = đồ nhặt không quy ra vàng tài khoản (đồ chỉ tiêu ở cửa hàng trạm trong ca)." },
        "goldPerHouse": { label: "Vàng thưởng mỗi nhà xong", help: "Mỗi nhà qua được cộng bấy nhiêu vàng vào thưởng ca, theo chế độ; tổng bị kẹp bởi Trần vàng thưởng." },
        "goldPerHouse.normal": { label: "Ải 5 nhà", unit: "vàng", min: 0, int: true },
        "goldPerHouse.coop": { label: "Chơi với bạn", unit: "vàng", min: 0, int: true },
        "goldPerHouse.endless_solo": { label: "Vô tận một mình", unit: "vàng", min: 0, int: true },
        "goldPerHouse.endless_coop": { label: "Vô tận cùng bạn", unit: "vàng", min: 0, int: true },
        "goldCap": { label: "Trần vàng thưởng mỗi ca / trận", help: "Vàng thưởng một ca không vượt số này, theo chế độ." },
        "goldCap.normal": { label: "Ải 5 nhà", unit: "vàng", min: 0, int: true },
        "goldCap.coop": { label: "Chơi với bạn", unit: "vàng", min: 0, int: true },
        "goldCap.endless_solo": { label: "Vô tận một mình", unit: "vàng", min: 0, int: true },
        "goldCap.endless_coop": { label: "Vô tận cùng bạn", unit: "vàng", min: 0, int: true },
        "goldCap.pvp": { label: "Đấu đội 5v5", unit: "vàng", min: 0, int: true },
        "pvpGold": { label: "Vàng thưởng Đấu đội 5v5", help: "Vàng sau trận: thắng hoặc thua cộng số cố định, thêm theo số hạ gục; kẹp bởi Trần vàng Đấu đội." },
        "pvpGold.win": { label: "Thắng", unit: "vàng", min: 0, int: true },
        "pvpGold.lose": { label: "Thua", unit: "vàng", min: 0, int: true },
        "pvpGold.perKill": { label: "Mỗi hạ gục", unit: "vàng", min: 0, int: true },
        "pvpGold.minSec": { label: "Trận phải kéo dài ít nhất", unit: "giây", min: 0, int: true, help: "Trận ngắn hơn số giây này thì không có vàng thưởng (chống bỏ ngang lấy thưởng)." },
        "basePay": { label: "Lương ca (bản D1): sàn thưởng mỗi ca", help: "Cộng THÊM vào mỗi ca xong hay thua, kể cả khi chưa giao nhà nào, để người mới luôn thấy được tiền. Chỉ cho vài ca đầu của tài khoản (ô Chỉ cho … ca đầu), nằm ngoài Trần vàng thưởng. 0 = tắt. Đề xuất 100 vàng. Màn kết ca hiện thành dòng \"Shift pay (always)\"." },
        "basePay.normal": { label: "Ải 5 nhà", unit: "vàng", min: 0, int: true },
        "basePay.coop": { label: "Chơi với bạn", unit: "vàng", min: 0, int: true },
        "basePay.maxRuns": { label: "Chỉ cho … ca đầu của tài khoản", unit: "ca", min: 0, int: true, help: "Ca thứ N+1 trở đi không còn lương ca (chặn lạm phát vàng). Đề xuất 5." },
        "firstWin": { label: "Thưởng thắng ca đầu (bản D1, kế hoạch run_plan)", help: "Trả THAY thưởng phá đảo map (map.clear + map.first) khi người chơi thắng ca ngắn theo kế hoạch run_plan. Không ăn cả hai, kẻo người mới có hơn 3.000 vàng ngay ca đầu. 0 = chỉ có tiền theo nhà. Đề xuất 500 vàng + 50 ngọc." },
        "firstWin.gold": { label: "Vàng", unit: "vàng", min: 0, int: true },
        "firstWin.gem": { label: "Ngọc", unit: "ngọc", min: 0, int: true },
        "coopGemPerStep": { label: "Ngọc co-op mỗi chặng", unit: "ngọc", min: 0, int: true, help: "Ca co-op: nhận bấy nhiêu ngọc cho mỗi chặng tầng đã qua. 0 = không thưởng ngọc." },
        "coopFloorsPerStep": { label: "Số tầng mỗi chặng ngọc co-op", min: 1, int: true },
        "coopTierFloors": { label: "Số tầng mỗi bậc co-op", min: 1, int: true, help: "Bậc = số tầng chia số này; chỉ để hiện, không đổi thưởng." },
        "lootCapSlack": { label: "Hệ số trần đồ mỗi nhà (chống gian lận)", min: 1, help: "Server không trả quá trần đồ loot_cap của các nhà mà giờ chơi cho phép, nhân số này. 2 = gấp đôi trần đặt đồ, chừa két, rương và món cuối." },
        "maxKillsPerFloor": { label: "Trần số quái giết mỗi nhà", min: 1, int: true, help: "Bộ đếm quest giết quái của một ca không vượt số này nhân số nhà giờ chơi cho phép." },
        "maxSkillsPerFloor": { label: "Trần số lần dùng kỹ năng mỗi nhà", min: 1, int: true, help: "Bộ đếm quest dùng kỹ năng, cùng cách kẹp như trên." },
        "maxRevivesPerFloor": { label: "Trần số lần hồi sinh mỗi nhà", min: 1, int: true, help: "Bộ đếm quest hồi sinh đồng đội, cùng cách kẹp như trên." }
      }
    },

    stage_houses: {
      title: "Các nhà trong ải",
      blurb: "Theme của nhà: tên, kiểu nhà, loot, chất liệu, giá đồ, quái đặc trưng và boss; xáo mỗi ca. Số phòng, hành lang, độ khó và quái của Nhà 1–5 đã chuyển sang bảng \"Nhà theo theme\": mỗi theme một bộ riêng.",
      effect: RUN,
      sections: [
        {
          title: "Theme (xáo ngẫu nhiên mỗi ca)",
          note: "Theme gồm tên, kiểu nhà, loot, chất liệu, giá đồ, quái đặc trưng và boss.",
          noteWhen: {
            table: "stage_rules", field: "shuffleThemes",
            "true": "Đang bật xáo: mỗi ca, 5 theme này được chia ngẫu nhiên vào 5 vị trí nhà.",
            "false": "Đang tắt xáo (Luật ải): nhà thứ n luôn mang theme dòng n."
          },
          rowTitle: "name",
          fields: ["name", "houseStyle", "loot", "materials", "giaTriMul", "ownFoes", "boss", "bossFromHouse"]
        }
      ],
      fields: {
        "_id": { label: "Mã theme", help: "Mã theme, cũng là phần đầu mã dòng của bảng Nhà theo theme. Giữ nguyên." },
        "name": { label: "Tên nhà" },
        "houseStyle": { label: "Kiểu nhà", int: true, help: "Mã theme sàn/tường (hiện dùng 17–21). -1 = bốc ngẫu nhiên." },
        "ownFoes": { label: "Quái đặc trưng", help: "Kiểu nhà này rơi vào vị trí đã mở loài đó thì loài đó luôn có mặt." },
        "ownFoes.*": { label: "Mã loài" },
        "boss": { label: "Boss", help: "Mã loài boss, đúng một con. Trống = không có boss." },
        "bossFromHouse": { label: "Boss có từ nhà thứ", min: 1, int: true, help: "Boss đi theo theme nhưng chỉ xuất hiện khi theme rơi vào nhà thứ này trở đi." },
        "materials": { label: "Tỉ trọng chất liệu đồ", items: ["Gốm", "Gỗ", "Kim loại"], min: 0, help: "Để trống = chia đều." },
        "giaTriMul": { label: "Hệ số giá đồ", min: 0 },
        "loot": { label: "Bộ hình loot", help: "vampire, pyramid, spacestation, asylum. Để trống = hình chung." }
      }
    },

    stage_theme_houses: {
      title: "Nhà theo theme",
      blurb: "Mỗi theme một bộ Nhà 1–5: số phòng, hành lang, độ khó và quái. Ca chơi xáo theme vào vị trí nhà; theme rơi vào nhà thứ n thì dùng dòng Nhà n của chính theme đó.",
      effect: RUN,
      sections: themeHouseSections(),
      fields: {
        "_id": { label: "Mã", help: "<theme>-<nhà>: theme là mã ở bảng Các nhà trong ải, nhà là vị trí 1..5 trong ca. Giữ nguyên." },
        "level": { label: "Mức độ", min: 1, max: 20, int: true, help: "Chỉ tiêu, rương và giấc ngủ đầu ca của quái đi theo số này. Trần loot không theo số này: xem bảng Trần loot (Nhà 1–5)." },
        "foes": { label: "Loài quái", help: "Mã loài có thể gặp trong nhà. Để trống = game tự bốc." },
        "foes.*": { label: "Mã loài" },
        "foeCount": { label: "Số chỗ đặt quái", min: 0, int: true, help: "0 = mỗi loài một chỗ." },
        "kindCount": { label: "Số loài mỗi ca", min: 0, int: true, help: "Bốc bấy nhiêu loài từ mọi loài đã mở tới nhà này. 0 = dùng nguyên danh sách." },
        "hpMul": { label: "Hệ số máu quái", min: 0 },
        "dmgMul": { label: "Hệ số sát thương quái", min: 0 },
        "quotaMul": { label: "Hệ số chỉ tiêu", min: 0 },
        "specialExtract": { label: "Bệ giao nằm trong phòng đặc biệt", help: "Bật = mọi bệ giao nằm trong phòng SpecialExtract." },
        "mediumRatio": { label: "Thiên hướng phòng vừa", min: 0, max: 1, help: "Không phải tỉ lệ chính xác: số càng cao càng hay bốc phòng cỡ vừa." },
        "largeRatio": { label: "Thiên hướng phòng to", min: 0, max: 1 },
        "extractRooms": { label: "Phòng extract", unit: "phòng", min: 0, max: 8, int: true, help: "Phòng lá có bệ giao, không tính phòng xe tải. Số bệ giao của nhà = số này + 1 (bệ đầu nằm ở phòng xe tải)." },
        "privateRooms": { label: "Phòng loot riêng", unit: "phòng", min: 0, max: 8, int: true, help: "Phòng private loot của nhà này." },
        "sharedRooms": { label: "Phòng loot chung", unit: "phòng", min: 0, max: 40, int: true, help: "Phòng share loot. Tổng phòng của nhà = 1 phòng xe tải + extract + riêng + chung." },
        "shortCorridors": { label: "Hành lang ngắn", unit: "đoạn", min: 0, max: 40, int: true },
        "longCorridors": { label: "Hành lang dài", unit: "đoạn", min: 0, max: 40, int: true, help: "Mỗi đoạn dài bốc ngẫu nhiên dài hoặc rất dài. Tổng hành lang không được nhiều hơn số phòng loot chung." }
      }
    },

    stage_rules: {
      title: "Luật ải",
      blurb: "Luật chung cả ca: xáo kiểu nhà, khoảng cách bệ, đồ trên xe, vài số của quái, tầm lửa và khí.",
      effect: RUN,
      fields: {
        "_id": CFG_ID,
        "shuffleThemes": { label: "Xáo kiểu nhà mỗi ca", help: "Bật: độ khó vẫn theo vị trí nhà, còn tên, kiểu nhà, loot và quái đặc trưng được xáo." },
        "angelBotTotal": { label: "Bot giữ thiên thần hộ người chơi", unit: "giây", min: 0, help: "Khi người chơi gục, cả tổ bot đồng đội cùng giữ thiên thần hộ trong tổng bấy nhiêu giây (không nhân theo số bot). Mặc định 15." },
        "minPadSpacing": { label: "Khoảng cách tối thiểu giữa hai bệ", unit: "cửa", min: 1, int: true },
        "xeNoMul": { label: "Đồ trên xe chịu nổ", min: 0, help: "1 = đau như đồ trên sàn, 0 = xe che hết." },
        "cartFoeHitMul": { label: "Đồ trên xe khi quái đánh người đẩy", min: 0, help: "1 = như món đang vác, 0 = quái không làm hư đồ trên xe." },
        "cartMaxValue": { label: "Giá tối đa một món lên xe", min: 0, int: true, help: "Đồ trong nhà phải có giá DƯỚI số này mới chất lên xe đẩy hay thùng xe máy được; đắt hơn thì phải ôm tay. Tính từng món, không phải tổng cả xe. Bịch tiền quái rơi và túi dư ở bệ không bị giới hạn. 0 = mặc định (20000)." },
        "shockThreshold": { label: "Ngưỡng đập tường", unit: "pixel/giây", min: 0, help: "Lựu đạn xung kích: thân bị thổi đập tường nhanh hơn số này mới mất máu." },
        "shockCoefficient": { label: "Máu mất khi đập tường", min: 0, help: "Máu mất trên mỗi pixel/giây vượt ngưỡng." },
        "bratRestAfterThrow": { label: "Con nít ranh: nghỉ sau mỗi cú ném", unit: "giây", min: 0, help: "0 = mặc định (9 giây)." },
        "maxMines": { label: "Kẻ gài mìn: số mìn tối đa", min: 0, int: true, help: "0 = mặc định (5)." },
        "mineIntervalMul": { label: "Kẻ gài mìn: hệ số nhịp đặt mìn", min: 0, help: "1 = mặc định (11–16 giây mỗi quả), 2 = thưa gấp đôi." },
        "ghostGiveUpRadius": { label: "Hồn ma: bỏ đuổi khi người chạy xa hơn", unit: "ô", min: 0, help: "0 = mặc định (20 ô)." },
        "fireRange": { label: "Tầm tia lửa", unit: "ô", min: 1 },
        "fireRangeMax": { label: "Tầm tia lửa tối đa (phòng rộng)", unit: "ô", min: 1 },
        "gasRange": { label: "Tầm khí độc", unit: "ô", min: 1 },
        "gasRangeMax": { label: "Tầm khí độc tối đa (phòng rộng)", unit: "ô", min: 1 },
        "cornerSlipPastCenter": { label: "Lách qua góc khi đi sát", unit: "đơn vị", min: 0, max: 12, help: "Đi sát tường hay đồ đạc mà thân quẹt vào góc tới bấy nhiêu đơn vị quá tâm thân thì nhân vật trượt qua và đi tiếp. 6 = quẹt bằng bất kỳ phần nào của thân cũng trượt (thân ở nhà tường cao rộng 12). 0 = như trước 03/12: chỉ trượt khi tâm thân chưa qua mép vật." },
        "playerBodyW": { label: "Thân người chơi: bề ngang chặn đường", unit: "đơn vị", min: 6, max: 22, help: "Nhà tường cao: thân người chơi va tường, đồ đạc, cửa kẹt như một hộp rộng chừng này quanh chỗ đứng. Lớn hơn thì hai bên hông chạm vật sớm hơn. Giữ dưới 24 (một ô) để còn lọt lối hẹp 1 ô. 15 từ 03/12 (trước 12)." },
        "playerBodyH": { label: "Thân người chơi: bề dọc chặn đường", unit: "đơn vị", min: 4, max: 20, help: "Nhà tường cao: chiều cao hộp thân chặn đường, tâm ở chỗ đứng, chân vẽ thấp hơn tâm 8. Nhỏ hơn thì đi sát vật phía trên và phía dưới hơn. 10 từ 03/12 (trước 12)." },
        "poisonDps": { label: "Độc: máu mất mỗi giây", unit: "máu/giây", min: 0, help: "Vũng độc (đứng trên) và lúc đang trúng độc của vòi phun khí. Áp cho cả người lẫn quái, không hất lùi, không làm hỏng đồ." },
        "poisonSeconds": { label: "Trúng độc từ vòi phun khí kéo dài", unit: "giây", min: 0, help: "Dính mây của vòi phun khí độc thì bị trúng độc bấy nhiêu giây, mỗi giây mất số máu ở ô trên." },
        "decorLightFadeIn": { label: "Ánh sáng decor: hiện ra trong", unit: "giây", min: 0, help: "Đèn pin soi trúng decor phát sáng thì vòng sáng của nó hiện dần trong ngần này giây." },
        "decorLightFadeOut": { label: "Ánh sáng decor: tắt dần trong", unit: "giây", min: 0, help: "Đèn pin rời khỏi decor thì vòng sáng tắt dần trong ngần này giây." },
        "smartLook": { label: "Tự xoay (điện thoại một cần)", help: "Điện thoại: cần trái để đi, hướng nhìn tự quay về con quái đang khoá, không có quái thì theo hướng đi. Người chơi bật/tắt trong Cài đặt, nhóm Điều khiển. PC không dùng." },
        "smartLook.default": { label: "Bật sẵn cho người chơi mới", min: 0, max: 1, int: true, help: "1 = máy cảm ứng lần đầu vào game thì bật sẵn, 0 = tắt sẵn. Người chơi đã chọn trong Cài đặt thì giữ lựa chọn của họ." },
        "smartLook.lockRange": { label: "Tầm bắt đầu khoá quái", unit: "ô", min: 1, max: 20, help: "Nón đèn pin dài 6,8 ô." },
        "smartLook.lockKeepMul": { label: "Đã khoá thì giữ tới", unit: "× tầm", min: 1, max: 3, help: "Quái lùi ra quá tầm khoá một chút vẫn giữ, để người không quay qua quay lại ở mép tầm." },
        "smartLook.lockCone": { label: "Chỉ khoá quái ở trước mặt trong", unit: "rad", min: 0.1, max: 3.2, help: "Nửa góc tính từ hướng đang nhìn. 1 rad ≈ 57°. Quái phải đang thấy (trong đèn)." },
        "smartLook.rearRange": { label: "Quái lao vào trong tầm này thì quay lại", unit: "ô", min: 0, max: 10, help: "Con đang đuổi mình ở gần hơn số này thì khoá dù ở sau lưng hay ngoài đèn." },
        "smartLook.switchRatio": { label: "Đổi mục tiêu khi con mới tốt hơn", pct: true, min: 0.05, max: 1, help: "60% = điểm con mới (gần + đúng hướng + đang lao vào) phải dưới 60% điểm con đang khoá. Thấp hơn = ít đổi hơn." },
        "smartLook.switchCooldown": { label: "Nghỉ giữa hai lần đổi mục tiêu", unit: "giây", min: 0, max: 5 },
        "smartLook.losGrace": { label: "Quái khuất tường vẫn giữ khoá trong", unit: "giây", min: 0, max: 5 },
        "smartLook.moveDelay": { label: "Đi một hướng bao lâu mới quay theo", unit: "giây", min: 0, max: 3 },
        "smartLook.moveDeadband": { label: "Hướng đi lệch ít hơn thì không quay", unit: "độ", min: 0, max: 90 },
        "smartLook.turnMul": { label: "Tốc độ tự xoay", min: 0.1, max: 3, help: "So với tốc độ quay bằng cần xoay tay. 0,45 = chậm hơn một nửa, đỡ chóng mặt." },
        "smartLook.carryTurnMul": { label: "Đang vác/đẩy đồ: tốc độ xoay nhân thêm", min: 0.1, max: 1, help: "Đồ đang vác treo trước mặt, quay nhanh là đồ văng theo." },
        "smartLook.carryRangeMul": { label: "Đang vác/đẩy đồ: tầm khoá nhân", min: 0, max: 1 },
        "smartLook.carryMoveDelay": { label: "Đang vác/đẩy đồ: đi một hướng bao lâu mới quay theo", unit: "giây", min: 0, max: 5, help: "Lùi một bước ngắn khi vác thì không quay người." },
        "audio": { label: "Âm thanh", help: "Tiếng quái, cửa, bẫy, đồ vỡ, vũ khí và đồng đội trúng đòn nhỏ dần khi xa người nghe (thân mình, hoặc đồng đội đang xem khi gục), lệch trái/phải theo bên nguồn tiếng. Tiếng của chính mình, nhạc nền, giao diện không đổi theo khoảng cách. Đổi số ở đây có hiệu lực từ ca sau." },
        "audio.refR": { label: "Trong tầm này nghe đủ to", unit: "ô", min: 0, max: 20 },
        "audio.maxR": { label: "Ngoài tầm này im hẳn", unit: "ô", min: 2, max: 60, help: "Màn điện thoại ngang rộng khoảng 20 ô (mép trái/phải cách mình ~10 ô)." },
        "audio.curve": { label: "Kiểu nhỏ dần", min: 0, max: 1, int: true, help: "1 = như tai nghe thật: rời tầm đủ to là tụt nhanh, ở xa nhỏ kéo dài (số 2,5 / 20 ô: 5 ô -7 dB, mép màn -17 dB, 14 ô -24 dB). 0 = giảm đều theo khoảng cách (số cũ 3 / 16 ô chỉ -2 dB ở 6 ô, gần như không nghe ra)." },
        "audio.panMax": { label: "Lệch trái/phải tối đa", pct: true, min: 0, max: 1, help: "Ở mép tầm nghe. 0 = không lệch. 100% = chỉ kêu một bên tai." },
        "audio.minAudible": { label: "Nhỏ hơn mức này thì không phát", pct: true, min: 0, max: 0.5, help: "Tiếng quá nhỏ không phát, để không chiếm chỗ của tiếng gần (mỗi lúc chỉ 12 tiếng cùng kêu). 3% ≈ -30 dB." },
        "audio.vol": { label: "Độ to từng tiếng", help: "Nhân vào mức sẵn có của tiếng đó: 100% = như cũ, 0% = im, tối đa 200% (tiếng đã ở mức to nhất thì không to thêm được). Có hiệu lực ngay lần game tải bảng, không chờ vào ca." },
        "audio.vol.ui_click": { def: 0.7, label: "Bấm nút (giao diện)", sfx: "ui_click", base: 1, sfxLocked: "Nguồn Sonniss, không đưa lên web: chỉ nghe trong game.", pct: true, min: 0, max: 2, help: "Mặc định 35%: trước đây bằng tiếng tích tắc đầy, chủ dự án thấy to." },
        "audio.vol.tick": { def: 1, label: "Tích tắc (đếm ngược, mìn, bẫy laser)", sfx: "tick", base: 1, sfxLocked: "Nguồn Sonniss, không đưa lên web: chỉ nghe trong game.", pct: true, min: 0, max: 2 },
        "audio.vol.chime": { def: 1, label: "Chuông (xong việc, trạm)", sfx: "chime", base: 0.7, pct: true, min: 0, max: 2 },
        "audio.vol.hit": { def: 1, label: "Trúng đòn", sfx: "hit", base: 1, pct: true, min: 0, max: 2 },
        "audio.vol.hit_big": { def: 1, label: "Trúng đòn mạnh / bị hạ", sfx: "hit_big", base: 1, pct: true, min: 0, max: 2 },
        "audio.vol.crack": { def: 1, label: "Nứt, gãy nhỏ", sfx: "crack", base: 1, pct: true, min: 0, max: 2 },
        "audio.vol.shatter": { def: 1, label: "Đồ vỡ", sfx: "shatter", base: 1, pct: true, min: 0, max: 2 },
        "audio.vol.splinter": { def: 1, label: "Gỗ vỡ toác (đã bỏ)", help: "Đã bỏ trong game (chủ dự án 2026-12-01); khoá này không còn tác dụng.", sfx: "splinter", base: 1, pct: true, min: 0, max: 2 },
        "audio.vol.strain": { def: 1, label: "Gỗ kẽo kẹt chịu lực (đã bỏ)", help: "Đã bỏ trong game (chủ dự án 2026-12-01); khoá này không còn tác dụng.", sfx: "strain", base: 1, pct: true, min: 0, max: 2 },
        "audio.vol.thud": { def: 1, label: "Đập (nhà chỉ điểm lúc xe tải sắp đi)", sfx: "thud", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.brick": { def: 1, label: "Gạch rơi (mở màn)", sfx: "brick", base: 0.49, pct: true, min: 0, max: 2 },
        "audio.vol.crash": { def: 1, label: "Xe húc tường nhà (đâm + lốp rít)", sfx: "crash", base: 1, pct: true, min: 0, max: 2, help: "Tường đổ (Freesound #829103, CC0) đúng khung xe chạm tường, rồi lốp rít (#104026, CC0) suốt lúc xe xoay đuôi trượt. Chủ dự án chọn 2026-12-08." },
        "audio.vol.engine": { def: 1, label: "Xe chạy tới nhà", sfx: "engine", base: 1, pct: true, min: 0, max: 2, help: "Xe chạy qua (Freesound #462862, CC0), to nhất đúng lúc xe húc tường. Phát khi cảnh xe tới nhà mở (vào nhà đầu ca, hoặc từ thùng xe sau nút XUẤT PHÁT). Chủ dự án chọn 2026-12-08." },
        "audio.vol.truck_leave": { def: 1, label: "Xe tải rời đi", sfx: "truck_leave", base: 1, pct: true, min: 0, max: 2, help: "Xe chạy đi (Freesound #874836, CC0) lúc xe lăn bánh rời nhà khi tan ca hoặc rời trạm. Trong thùng xe bấm XUẤT PHÁT thì im. Chủ dự án chọn 2026-12-08." },
        "audio.vol.crash_station": { def: 1, label: "Xe tông vào trạm dịch vụ", sfx: "crash_station", base: 1, pct: true, min: 0, max: 2, help: "Chỉ tiếng tường đổ (Freesound #829103, CC0), không lốp rít: ở trạm xe không xoay đuôi. Chủ dự án 2026-12-08." },
        "audio.vol.hinge_open": { def: 1, label: "Cửa mở (chung: két sắt, ống gió, cửa nhà làng quê)", sfx: "hinge_open", base: 1, pct: true, min: 0, max: 2 },
        "audio.vol.hinge_close": { def: 1, label: "Cửa đóng (chung: két sắt, ống gió, cửa nhà làng quê và bệnh viện)", sfx: "hinge_close", base: 0.7, pct: true, min: 0, max: 2 },
        "audio.vol.loot_pick": { def: 0.5, label: "Nhặt món vào tay", sfx: "loot_pick", base: 1, pct: true, min: 0, max: 2, help: "grab-item (Freesound #651515, CC0) mỗi lần một món vào tay, kể cả lấy từ xe đẩy hoặc xe tải. Bot nhặt thì im. Mặc định 50% (chủ dự án 2026-12-01)." },
        "audio.vol.loot_drop": { def: 0.5, label: "Đặt, thả hoặc ném món", sfx: "loot_drop", base: 1, pct: true, min: 0, max: 2, help: "Luggage Drop 2 (Freesound #434782, CC0) mỗi lần đặt món lên bệ, lên xe, xuống sàn, hoặc ném. Bot thì im. Mặc định 50% (chủ dự án 2026-12-01)." },
        "audio.vol.bomb_explode": { def: 0.5, label: "Bom nổ (lựu đạn, Bom con, mìn, ngọc...)", sfx: "bomb_explode", base: 0.8, pct: true, min: 0, max: 2, help: "Cùng tiếng với Bom sốc nổ (Nổ 4, Freesound #620229, CC0) nhưng khoá riêng: lựu đạn thường, lựu đạn chùm, Bom con, quái bom chết, đầu lửa Kẻ ném đầu, mìn gai, ngọc vỡ. To nhỏ theo sức nổ (quả con lựu đạn chùm 0,5, ngọc to 1,45). Búa hơi nổ thì im. Mặc định 50% (chủ dự án 2026-12-04)." },
        "audio.vol.stun_explode": { def: 0.5, label: "Lựu đạn choáng nổ", sfx: "stun_explode", base: 0.8, pct: true, min: 0, max: 2, help: "CTS 7290 (Freesound #693421, CC0), thay tiếng kính vỡ cũ. Mặc định 50% (chủ dự án 2026-12-04)." },
        "audio.vol.door": { def: 0.7, label: "Mọi tiếng cửa nhà (mở, đóng)", pct: true, min: 0, max: 2, help: "Nhân thêm vào tiếng mở/đóng cửa của nhà (theo theme và tiếng chung ở nhà chưa có tiếng riêng). Mặc định 70%: chủ dự án muốn tiếng cửa nhỏ hơn các tiếng khác một chút (2026-11-20). Không áp cho két sắt, ống gió." },
        "audio.vol.door_vampire_open": { def: 1, label: "Cửa nhà ma cà rồng mở", sfx: "door_vampire_open", base: 0.7, pct: true, min: 0, max: 2 },
        "audio.vol.door_vampire_close": { def: 1, label: "Cửa nhà ma cà rồng đóng", sfx: "door_vampire_close", base: 0.7, pct: true, min: 0, max: 2 },
        "audio.vol.door_pyramid_open": { def: 1, label: "Cửa nhà Ai Cập mở (đá trượt)", sfx: "door_pyramid_open", base: 0.7, pct: true, min: 0, max: 2 },
        "audio.vol.door_pyramid_close": { def: 1, label: "Cửa nhà Ai Cập đóng (đá trượt rồi va)", sfx: "door_pyramid_close", base: 0.7, pct: true, min: 0, max: 2 },
        "audio.vol.door_spacestation_open": { def: 1, label: "Cửa nhà tàu vũ trụ mở", sfx: "door_spacestation_open", base: 0.7, pct: true, min: 0, max: 2 },
        "audio.vol.door_spacestation_close": { def: 1, label: "Cửa nhà tàu vũ trụ đóng", sfx: "door_spacestation_close", base: 0.7, pct: true, min: 0, max: 2 },
        "audio.vol.door_asylum_open": { def: 1, label: "Cửa nhà bệnh viện mở", sfx: "door_asylum_open", base: 0.7, pct: true, min: 0, max: 2 },
        "audio.vol.step_light": { def: 1, label: "Bước chân nhẹ", sfx: "step_light", base: 0.35, pct: true, min: 0, max: 2 },
        "audio.vol.step_medium": { def: 1, label: "Bước chân vừa", sfx: "step_medium", base: 0.55, pct: true, min: 0, max: 2 },
        "audio.vol.step_heavy": { def: 1, label: "Bước chân nặng", sfx: "step_heavy", base: 0.7, pct: true, min: 0, max: 2 },
        "audio.vol.shuffle": { def: 1, help: "Chỉ còn Pharaoh lê bước ở chỗ khuất (chủ dự án 2026-12-01); quái khác im.", label: "Pharaoh lê bước ở chỗ khuất", sfx: "shuffle", base: 0.5, pct: true, min: 0, max: 2 },
        "audio.vol.breath": { def: 1, label: "Quái thở sát bên, khuất (đã bỏ)", help: "Đã bỏ trong game (chủ dự án 2026-12-01); khoá này không còn tác dụng.", sfx: "breath", base: 0.55, pct: true, min: 0, max: 2 },
        "audio.vol.screech": { def: 1, label: "Quái rít, lao tới", sfx: "screech", base: 1, pct: true, min: 0, max: 2 },
        "audio.vol.sting": { def: 1, help: "Đã bỏ trong game (chủ dự án 2026-12-01): quái thấy mình không còn kêu; khoá này không còn tác dụng.", label: "Cú hù khi quái thấy mình (đã bỏ)", sfx: "sting", base: 0.85, pct: true, min: 0, max: 2 },
        "audio.vol.warp": { def: 1, label: "Thiên thần dịch chuyển", sfx: "warp", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.gunshot": { def: 1, label: "Kẻ bắn nổ súng", sfx: "gunshot", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.heal": { def: 1, label: "Dùng túi máu", sfx: "heal", base: 0.93, pct: true, min: 0, max: 2 },
        "audio.vol.buff": { def: 1, label: "Uống thuốc buff", sfx: "buff", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.heart": { def: 1, label: "Nhịp tim", sfx: "heart", base: 1, help: "Tệp #488827 từ 2026-12-01. Quái càng gần tim đập càng dồn (1,15 s xuống 0,34 s một nhịp) và càng to.", pct: true, min: 0, max: 2 },
        "audio.vol.dread": { def: 1, label: "Nhịp sợ khi đang bị nhìn", pct: true, min: 0, max: 2 },
        "audio.vol.drip": { def: 1, label: "Giọt nước", pct: true, min: 0, max: 2 },
        "audio.vol.room": { def: 0.1, label: "Tiếng nền căn nhà (mọi nhà trừ Làng quê, Ai Cập)", sfx: "room", base: 1, pct: true, min: 0, max: 2, help: "Lặp suốt ca, thay chỗ nhạc cũ. Mặc định 10% (chủ dự án 2026-12-01)." },
        "audio.vol.whisper": { label: "Tiếng thì thầm khi sợ dâng", sfx: "whisper", base: 0.35, pct: true, min: 0, max: 2 },
        "audio.vol.rain": { def: 1, label: "Mưa", pct: true, min: 0, max: 2 },
        "audio.vol.music": { def: 1, label: "Nhạc nền trong ca (đã bỏ)", sfx: "music", base: 1, sfxLocked: "Nhạc cũ, không được đưa lên web.", help: "Từ 2026-12-01 trong ca không còn nhạc, chỉ còn tiếng nền nhà (room, Làng quê, Ai Cập). Khoá này không còn tác dụng.", pct: true, min: 0, max: 2 },
        "audio.vol.amb_vietnam": { def: 0.1, label: "Nền nhà Làng quê", sfx: "amb_vietnam", base: 1, pct: true, min: 0, max: 2, help: "Tiếng đêm (night-ambience-17064, Pixabay) lặp suốt ca ở nhà theme vietnam, thay tiếng nền căn nhà. Mặc định 10% (chủ dự án 2026-12-01)." },
        "audio.vol.amb_pyramid": { def: 0.1, label: "Nền nhà Ai Cập", sfx: "amb_pyramid", base: 1, pct: true, min: 0, max: 2, help: "Tomb Ambience 2 (#683464, CC0) lặp suốt ca ở nhà theme pyramid, thay tiếng nền căn nhà. Mặc định 10% (chủ dự án 2026-12-01)." },
        "audio.vol.music_home": { def: 1, label: "Nhạc nền sảnh", sfx: "music_home", base: 0.48, pct: true, min: 0, max: 2 },
        "audio.vol.roll_music": { def: 1, label: "Nhạc nền màn quay tuyển", sfx: "roll_music", base: 1, pct: true, min: 0, max: 2, help: "Nhạc chạy theo cảnh (xe tới, cửa mở, loé, chào sân), mỗi độ hiếm một bản, cộng nhạc kết quả lặp dưới lưới tổng kết. Nút ▶ nghe bản 5★. Nhân với mức Nhạc nền của người chơi. Mặc định 100% = ngang hiệu ứng (chủ dự án chọn 2026-11-12)." },
        "audio.vol.roll_fx": { def: 1, label: "Hiệu ứng màn quay tuyển", sfx: "roll_fx", base: 1, pct: true, min: 0, max: 2, help: "Tiếng xe, drift, cửa, loé, năm sao, cú đập 5★ và chuông chào sân. Nút ▶ nghe bản 5★. Nhân với mức Tiếng động của người chơi." },
        "audio.vol.shock_bomb": { def: 1, label: "Bom sốc nổ", sfx: "shock_bomb", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.wall_slam": { def: 1, label: "Bị hất đập tường (bom sốc)", sfx: "wall_slam", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.alien_ink": { def: 1, label: "Mực Alien trúng người", sfx: "alien_ink", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.wallhand_grab": { def: 1, label: "Bàn tay tường túm người", sfx: "wallhand_grab", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.foe_grab": { def: 1, label: "Quái tóm người (hề gacha, ma cà rồng)", sfx: "foe_grab", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.vamp_throw": { def: 1, label: "Ma cà rồng quăng người", sfx: "vamp_throw", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.mummy_wrap": { def: 1, label: "Dải băng xác ướp quấn người / đập tường", sfx: "mummy_wrap", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.hunter_clap": { def: 1, label: "Kẻ truy lùng đập tay", sfx: "hunter_clap", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.cage_smash": { def: 1, label: "Lồng Pharaoh rơi, Pharaoh đập gậy", sfx: "cage_smash", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.rook_ram": { def: 1, label: "Kẻ húc tông", sfx: "rook_ram", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.rook_stomp": { def: 1, label: "Kẻ húc gầm lấy đà", sfx: "rook_stomp", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.bike_crash": { def: 1, label: "Xe đạp tông", sfx: "bike_crash", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.door_slam": { def: 1, label: "Cửa bị đẩy bật mạnh (quái, người lao qua)", sfx: "door_slam", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.cart_shove": { def: 1, label: "Xe đẩy hất quái", sfx: "cart_shove", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.swing_miss": { def: 1, label: "Vung vũ khí, đấm hụt", sfx: "swing_miss", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.player_death": { def: 1, label: "Người chơi gục", sfx: "player_death", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.truck_horn": { def: 1, label: "Còi xe tải sắp rời nhà", sfx: "truck_horn", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.truck_door": { def: 1, label: "Xe tải đóng thùng / húc (cảnh cắt)", sfx: "truck_door", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.pay_start": { def: 1, label: "Trạm mua đồ: đạp nút trả mà ví không đủ tiền", sfx: "pay_start", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.pay_cancel": { def: 1, label: "Trạm mua đồ: nhấc món khỏi bệ lúc đang đếm trả", sfx: "pay_cancel", base: 0.8, pct: true, min: 0, max: 2 },
        "audio.vol.vent_enter": { def: 1, label: "Chui vào ống thông gió", sfx: "vent_enter", base: 1.0, pct: true, min: 0, max: 2 },
        "audio.vol.vent_exit": { def: 1, label: "Ra khỏi ống thông gió", sfx: "vent_exit", base: 1.0, pct: true, min: 0, max: 2 },
        "audio.vol.smoke_off": { def: 1, label: "Tắt bẫy khói", sfx: "smoke_off", base: 0.7, pct: true, min: 0, max: 2 },
        "audio.vol.trap_fire": { def: 0.5, label: "Bẫy lửa phun", sfx: "trap_fire", base: 0.9, pct: true, min: 0, max: 2 },
        "audio.vol.trap_gas": { def: 0.3, label: "Bẫy khí độc phun", sfx: "trap_gas", base: 0.9, pct: true, min: 0, max: 2 },
        "audio.vol.trap_smoke": { def: 0.3, label: "Bẫy khói phun", sfx: "trap_smoke", base: 0.9, pct: true, min: 0, max: 2 },
        "voice": { label: "Voice co-op", help: "Tiếng nói của đồng đội: to bao nhiêu, nhỏ dần khi đứng xa nhau trong ca (EOS và Vivox trên app; Vivox trên web chỉ tắt hẳn khi quá xa), và nhạc + SFX lùi xuống khi có người nói. Ở sảnh và lúc chưa có thân thì nghe đủ to. Người chơi tự tắt tiếng ai thì vẫn tắt." },
        "voice.refR": { label: "Trong tầm này nghe đủ to", unit: "ô", min: 0, max: 30 },
        "voice.maxR": { label: "Ngoài tầm này", unit: "ô", min: 2, max: 80, help: "Xa hơn thì nghe ở mức \"Mức nhỏ nhất\" (mặc định im hẳn, như R.E.P.O.). Kiểu nhỏ dần lấy theo Âm thanh." },
        "voice.minGain": { label: "Mức nhỏ nhất khi ở xa", pct: true, min: 0, max: 1, help: "0 = xa quá thì không nghe thấy nhau. Đặt 20% nếu muốn đứng xa vẫn gọi nhau được." },
        "voice.hz": { label: "Số lần đặt lại volume mỗi giây", min: 1, max: 10 },
        "voice.boost": { label: "Độ to voice", pct: true, min: 0, max: 2, help: "100% = mức gốc của dịch vụ voice. 160% (mặc định): EOS volume 80/100, Vivox +4 dB. Trần 200%; quá to có thể rè." },
        "voice.duck": { label: "Nhạc + SFX khi có người nói", sfx: "room", base: 0.5, duckDemo: true, pct: true, min: 0, max: 1, help: "Có đồng đội đang nói thì nhạc, SFX và tiếng nền của game còn ngần này (45% ≈ -7 dB), để voice nổi lên. 100% = không hạ. Web (Vivox) không biết ai đang nói nên không hạ." },
        "camera": { label: "Tầm nhìn camera (Cài đặt)", help: "Thanh kéo \"Camera distance\" trong popup Cài đặt → Hiển thị (điện thoại và máy tính): người chơi kéo camera gần / xa trong khoảng dưới đây. Số là phần trăm bề ngang thế giới của khung chuẩn — 100% = như cũ, lớn hơn = thấy xa hơn. Lựa chọn lưu theo máy. Đổi số ở đây có hiệu lực từ ca sau." },
        "camera.viewMin": { label: "Gần nhất", pct: true, min: 0.5, max: 1, help: "Đầu trái của thanh kéo. 80% = thấy 80% bề ngang thế giới của khung chuẩn (người to hơn)." },
        "camera.viewMax": { label: "Xa nhất (chơi một mình)", pct: true, min: 1, max: 2, help: "Đầu phải của thanh kéo khi chơi một mình. Bảng số bệ vẫn né bản đồ nhỏ ở mọi mức." },
        "camera.multiViewMax": { label: "Xa nhất khi co-op / đấu đội", pct: true, min: 0.5, max: 2, help: "Chống lợi thế tầm nhìn: trong co-op và đấu đội không ai lùi xa hơn mức này (100% = cả phòng thấy như khung chuẩn). Co-op dùng bảng của chủ phòng." },
        "camera.viewDefault": { label: "Mặc định cho máy chưa chọn", pct: true, min: 0.5, max: 2, help: "Máy chưa kéo thanh lần nào thì dùng mức này (vẫn kẹp trong khoảng trên)." },
        "camera.nearR": { def: 31, label: "Vòng tối quanh người: đỏ", min: 0, max: 255, help: "Màu nền của vòng bán trong suốt quanh người chơi, ngoài nón đèn pin (đỏ / lục / lam, 0 = đen, 255 = sáng nhất). Số gốc 31, 32, 38. Càng nhỏ càng tối: ở 18, 19, 22 gần như chỉ còn nón đèn. Ba số nên gần nhau để không ám màu. Có hiệu lực từ ca sau." },
        "camera.nearG": { def: 32, label: "Vòng tối quanh người: lục", min: 0, max: 255, help: "Xem ô đỏ. Số gốc 32." },
        "camera.nearB": { def: 38, label: "Vòng tối quanh người: lam", min: 0, max: 255, help: "Xem ô đỏ. Số gốc 38 (hơi xanh để bóng tối không bị xám bẩn)." },
        "camera.nearIn": { def: 6, label: "Vòng tối: sáng đều tới", unit: "ô", min: 0, max: 40, help: "Trong khoảng này quanh người, nền giữ đúng màu ở trên. Số gốc 6 ô. Không được lớn hơn ô bên dưới." },
        "camera.nearOut": { def: 13, label: "Vòng tối: tắt hẳn ở", unit: "ô", min: 0, max: 40, help: "Từ mép trong tới đây nền mờ dần về bóng tối xa (rgb 6,7,9). Số gốc 13 ô. Nhỏ lại = vòng hẹp, tối nhanh." },
        "camera.nearBehindWall": { def: 0, label: "Vòng tối: sau tường sáng", pct: true, min: 0, max: 1, help: "Phần vòng nền gần nằm khuất tầm nhìn (sau tường) sáng bằng tỉ lệ này. 0% = tối như nền xa, đứng sát tường không thấy phòng bên (từ 10/12). 100% = như trước, vòng không bị tường cắt." },
        "features": { label: "Giá loot trong ca", help: "Giá món nằm sàn mặc định ẨN. Máy quét tự chạy (lần đầu thấy một loại loot) đọc xong thì mọi món sàn trong tầm nhìn hiện giá một lúc rồi mờ dần. Món chính mình đang cầm luôn hiện giá; món đồng đội cầm thì không." },
        "features.lootPriceShowSec": { label: "Giá hiện rõ sau khi quét", unit: "giây", min: 0.5, max: 30, help: "Sau khi máy quét đọc xong, giá các món trong tầm nhìn giữ rõ ngần này giây. Mặc định 3." },
        "features.lootPriceFadeSec": { label: "Giá mờ dần trong", unit: "giây", min: 0, max: 5, help: "Hết thời gian giữ thì giá mờ dần trong ngần này giây (cũng là thời gian mờ sau khi thả món đang cầm). 0 = tắt ngay. Mặc định 0,6." },
        // Xe đẩy lái được (client G03_CartDrive, chủ dự án duyệt 2026-12-09). Ô vắng = số mặc định của client.
        "features.cartDrive": { def: 1, label: "Xe đẩy: người chơi lên lái", min: 0, max: 1, int: true, help: "1 = bấm Nhặt cạnh xe đẩy là đứng lên xe và lái như xe máy (vẫn chở hàng, xuống xe ở bệ là dỡ cả xe). 0 = cầm càng đẩy như cũ." },
        "features.cartDriveSpeed": { def: 120, label: "Xe đẩy lái: tốc tối đa", unit: "px/giây", min: 20, max: 400, help: "Đi bộ ~78, xe chở đồ 168. Số gốc 120." },
        "features.cartDriveAccel": { def: 360, label: "Xe đẩy lái: tăng tốc", unit: "px/giây²", min: 20, max: 3000, help: "Số gốc 360 (≈ 0,33 giây lên hết tốc)." },
        "features.cartDriveDecel": { def: 420, label: "Xe đẩy lái: hãm khi buông cần / phanh", unit: "px/giây²", min: 20, max: 5000, help: "Số gốc 420." },
        "features.cartDriveTurn": { def: 3.2, label: "Xe đẩy lái: tốc bẻ lái khi chạy hết tốc", unit: "rad/giây", min: 0.3, max: 20, help: "Nhỏ = bẻ lái êm hơn. Số gốc 3,2." },
        "features.cartDriveTurnSlow": { def: 6.5, label: "Xe đẩy lái: tốc bẻ lái khi đứng yên", unit: "rad/giây", min: 0.3, max: 30, help: "Chạy chậm thì quay gọn trong chỗ hẹp. Số gốc 6,5." },
        "features.cartDriveBrakeDeg": { def: 110, label: "Xe đẩy lái: kéo cần ngược quá góc này thì phanh", unit: "độ", min: 30, max: 180, help: "Để quay đầu gọn thay vì vẽ vòng rộng. Số gốc 110." },
        "features.cartDriveWallKeep": { def: 0.6, label: "Xe đẩy lái: tốc còn lại khi dí tường", pct: true, min: 0, max: 1, help: "Không mất máu, không ngã; chỉ mất tốc. Số gốc 60%." },
        "features.cartDriveKnock": { def: 1.1, label: "Xe đẩy lái: hệ số hất quái nhỏ", min: 0, max: 10, help: "Tốc hất = tốc xe × hệ số. Chỉ quái nhẹ (gnome, brat, banger, kẻ gài mìn); không trừ máu. Số gốc 1,1." },
        "features.cartDriveKnockMax": { def: 150, label: "Xe đẩy lái: trần tốc hất quái", unit: "px/giây", min: 0, max: 800, help: "Số gốc 150." },
        "features.cartDriveStunSec": { def: 0.4, label: "Xe đẩy lái: quái nhỏ choáng sau cú hất", unit: "giây", min: 0, max: 5, help: "Số gốc 0,4." },
        "features.cartDriveNoise": { def: 1, label: "Xe đẩy lái: tiếng ồn khi lăn bánh", min: 0, max: 5, help: "1 = như đi bộ, 2,2 = như xe máy. Số gốc 1." },
        // Chỉ dẫn túi tiền dư sau bệ (client G05_BagHint, chủ dự án 2026-12-08). Ô vắng = số mặc định của client (bật, 5 giây).
        "features.bagHint": { def: 1, label: "Chỉ dẫn túi tiền dư", min: 0, max: 1, int: true, help: "1 = túi tiền dư sau bệ extract mà chưa ai nhặt thì hiện dấu chỉ đường (cùng kiểu dấu xe tải / bệ) cho mọi người chơi; 0 = tắt. Nhặt xong là dấu tắt." },
        "features.runEndSummary": { def: 0, label: "Màn kết ca mới (SHIFT OVER): tiền theo nhà + bước kế", min: 0, max: 1, int: true, help: "1 = màn kết ca ải 5 nhà hiện \"SHIFT OVER\" thay GAME OVER, tiền đã giữ theo từng nhà, lương ca và bước kế (còn thiếu bao nhiêu vàng để nâng cấp). 0 = màn cũ. Cần server mới trả houses[] / next (cloudcode D1); server cũ thì tự giữ màn cũ. Ca đầu theo kế hoạch run_plan luôn dùng màn mới." },
        "features.crewBadge": { def: 0, label: "Huy hiệu CREW cạnh tên đồng đội bot", min: 0, max: 1, int: true, help: "1 = bot đồng đội có chữ \"· CREW\" dưới tên, người chơi biết đó là bot, không giả người. 0 = như cũ. Đề xuất bật." },
        "features.bagHintDelay": { def: 5, label: "Chờ bao lâu mới chỉ túi", unit: "giây", min: 0, max: 120, help: "Túi nằm trơ trên sàn quá chừng này giây thì dấu mới hiện. Nhặt lên rồi thả lại thì đếm lại từ đầu. Số gốc 5." },
        // Máy yếu / độ nét / gợi ý ngắm (client aa845598, 2026-12-17). Ô vắng = số mặc định của client.
        "features.renderScaleUpHoldSec": { def: 10, label: "Máy yếu: giữ bao lâu mới nâng độ nét lại", unit: "giây", min: 0, max: 120, help: "Độ nét tự hạ khi máy tụt khung; phải ổn định chừng này giây mới được nâng lại, để khỏi nhấp nháy lên xuống. 0 = nâng ngay. Số gốc 10." },
        "features.mobileReduceFlashes": { def: 1, label: "Điện thoại: giảm loé sáng", min: 0, max: 1, int: true, help: "1 = trên điện thoại bớt các hiệu ứng loé trắng / loé nhanh (dịu mắt, nhẹ máy); 0 = như máy tính. Số gốc 1." },
        "camera.mobileAmbient": { def: 0.2, label: "Điện thoại: độ sáng nền ngoài đèn pin", pct: true, min: 0, max: 1, help: "Mức sáng của vùng ngoài nón đèn trên điện thoại (0 = tối hẳn, 100% = sáng như ban ngày). Số gốc 20%." },
        "features.aimHint": { def: 1, label: "Gợi ý ngắm cho người mới", min: 0, max: 1, int: true, help: "1 = hiện gợi ý cách ngắm / bắn cho người chơi mới; 0 = tắt hẳn." },
        "features.aimHintSec": { def: 20, label: "Gợi ý ngắm: hiện bao lâu", unit: "giây", min: 5, max: 120, help: "Gợi ý ngắm hiện chừng này giây thì ẩn. Số gốc 20." },
        // Ống hút giao hàng + TV boss (client G05_PadVacuum / G05_PadBossTv, chủ dự án duyệt 2026-12-14). Chỉ là hình, mỗi máy tự diễn. Ô vắng = số mặc định của client.
        "features.newUpgrades": { def: true, label: "Nâng cấp mới (hero 20 cấp và vũ khí)", help: "Tắt khẩn khi nâng cấp gây lỗi: app mới về 10 cấp như app cũ và ẩn nâng cấp vũ khí. Cấp, mảnh và vũ khí của người chơi vẫn còn, bật lại là có lại. Số gốc: bật." },
        "features.vacuum": { label: "Ống hút giao hàng", help: "Đạp nút giao xong thì ống hút to từ trên trời thả xuống hút từng món, tiền cộng dần, hút luôn bệ rồi rút lên; xác đồng đội, xe đẩy đỗ trên bệ và túi tiền dư được phun ra. Tiền và món vẫn chốt như cũ, đây chỉ là phần hình." },
        "features.vacuum.on": { def: 1, label: "Bật ống hút", min: 0, max: 1, int: true, help: "1 = bật, 0 = bệ giao như cũ (loé rồi nằm lại). Số gốc 1." },
        "features.bossTv": { label: "TV boss treo xích cạnh bệ giao", help: "Đạp nút giao khi chưa đủ chỉ tiêu: TV rơi xuống, boss nổi giận. Giao đủ: TV rơi cùng ống hút, tiền ống hút đếm càng vượt chỉ tiêu boss càng hài lòng (3 mức), mỗi lần đổi mức TV tưng lên một cái." },
        "features.bossTv.on": { def: 1, label: "Bật TV boss", min: 0, max: 1, int: true, help: "1 = bật, 0 = tắt. Số gốc 1." },
        "features.bossTv.level2": { def: 1.5, label: "TV boss: mức 2 khi tiền gấp", unit: "lần chỉ tiêu", min: 1, max: 20, help: "Tiền ống hút đếm được ≥ chừng này lần chỉ tiêu thì boss lên mức 2 (cười). Số gốc 1,5." },
        "features.bossTv.level3": { def: 2, label: "TV boss: mức 3 khi tiền gấp", unit: "lần chỉ tiêu", min: 1, max: 20, help: "≥ chừng này lần chỉ tiêu thì boss lên mức 3 (cười chảy nước mắt). Phải ≥ mức 2. Số gốc 2." },
        // Tập trung vào cửa đang phang (client G04_DoorFocus, chủ dự án 2026-12-09). Ô vắng = số mặc định của client.
        "features.downedTakeover": { label: "Gục thì mượn bot đồng minh (chỉ chơi đơn)", help: "CHỈ chơi đơn (co-op không bao giờ, kể cả phòng ghép trận có bot). Khi người chơi gục mà còn bot đứng: nút MẮT chỉ đổi camera qua từng bot rồi về thân mình (như xem đồng đội trước nay); khi đang xem một bot thì hiện nút LÁI BOT (TAKE OVER), bấm mới lái bot đó (nhận nguyên trạng thái đang vác / lái) đi cứu xác mình. Đang lái có nút NHẢ LÁI để quay lại xem. Không tự mượn, không bảng chọn. Xác dậy thì camera về nhân vật cũ trong 0,4 s. Cả tổ gục thì kết ca như cũ. Mặc định TẮT trong bản build." },
        "features.downedTakeover.on": { def: 0, label: "Bật mượn bot khi gục", min: 0, max: 1, int: true, help: "1 = bật (chỉ chơi đơn). 0 = tắt, gục như hôm nay. Số gốc 0." },
        "features.doorFocusSec": { def: 1.5, label: "Giữ ngắm cửa sau nhát phang", unit: "giây", min: 0, max: 10, help: "Đang phang cửa kẹt thì cú vụt tự ngắm không quay sang quái bay ngang (nhất là ma gương) trong chừng này giây sau nhát trúng cửa. 0 = tắt luật. Số gốc 1,5." },
        "features.doorFocusThreatPx": { def: 40, label: "Tầm quái lao vào giật khỏi cửa", unit: "px", min: 0, max: 200, help: "Khi đang tập trung vào cửa, chỉ con quái ĐANG LAO VÀO mình và thân cách người trong tầm này mới kéo cú vụt khỏi cửa. Số gốc 40 (bằng tầm vụt)." },
        "features.meleeSkipImmune": { def: 1, label: "Bỏ quái miễn sát thương khỏi tự ngắm", min: 0, max: 1, int: true, help: "1 = ma gương (không chết vì vụt, trừ dùi điện) không bị cú vụt tự ngắm quay theo; 0 = như cũ." },
        // Tiếng bot / giọng đọc (client Tts + G21_BotTalk, chủ dự án 2026-12-09: bỏ giọng robot, bot bớt ồn). Ô vắng = số mặc định của client. Bản 0.3.114 trở xuống chỉ đọc các ô giãn nhịp + botOn.
        "tts.robot": { def: 0, label: "Giọng robot đọc chữ", min: 0, max: 1, int: true, help: "0 = tắt hẳn giọng robot: chỉ còn tiếng người thu sẵn (câu bot tiếng Anh có file thu). Câu không có file thu thì im, bong bóng chữ vẫn hiện. 1 = bật lại giọng robot cho mọi câu. Chỉ bản client mới có ô này." },
        "tts.botOn": { def: 1, label: "Bot cất tiếng", min: 0, max: 1, int: true, help: "0 = tắt tiếng bot (kể cả bong bóng chữ kèm tiếng). Mọi bản client đọc ô này." },
        "tts.botGapSec": { def: 45, label: "Tiếng bot: mỗi bot cách nhau", unit: "giây", min: 0, max: 60, help: "Mỗi bot không cất tiếng lại sớm hơn chừng này giây (câu khẩn cấp có sàn ngắn riêng). Số gốc cũ 8." },
        "tts.botCrewGapSec": { def: 20, label: "Tiếng bot: cả tổ cách nhau", unit: "giây", min: 0, max: 60, help: "Cả tổ bot không cất tiếng lại sớm hơn chừng này giây (câu khẩn cấp có sàn ngắn riêng). Số gốc cũ 4." },
        "bot.talkCrewGapSec": { def: 20, label: "Bot nói: cả tổ cách nhau", unit: "giây", min: 0, max: 60, help: "Câu không khẩn của cả tổ bot cách nhau ít nhất chừng này giây. Câu khẩn cấp (chạy trốn, đồng đội gục) được chen. 0 = bỏ ngân sách. Số gốc cũ 4." },
        "bot.talkBotGapSec": { def: 45, label: "Bot nói: mỗi bot cách nhau", unit: "giây", min: 0, max: 120, help: "Câu không khẩn của một bot cách nhau ít nhất chừng này giây. 0 = bỏ ngân sách. Số gốc cũ 8." },
        "bot.talkChatter": { def: 0, label: "Bot tán gẫu / ăn mừng", min: 0, max: 1, int: true, help: "0 = bot không nói vu vơ (rảnh, đang nghĩ, vác đồ, giao đồ, hạ quái, đủ chỉ tiêu, chào đầu ca, kẹt đường, lẻ bóng, đòi chờ). Cảnh báo và phản ứng (quái tới, đau, đồng đội gục, cứu) vẫn nói. 1 = như trước. Chỉ bản client mới có ô này." },
        // Dòng sự kiện nóng trong chat chung (cloudcode lib/gchatevents.js, chủ dự án 2026-12-08). Ô vắng = số mặc định của server.
        "features.chatEvents": { label: "Chat chung: dòng sự kiện nóng", help: "Server tự đăng một dòng vào chat chung khi ai đó quay ra xác hiếm hoặc nâng xác lên mốc cấp (\"X vừa quay Flare 5★!\", \"X lên cấp 10 cho Vesper!\"). Người chơi không gửi được, không giả được. Áp ngay, không cần bản mới." },
        "features.chatEvents.on": { def: 1, label: "Bật dòng sự kiện", min: 0, max: 1, int: true, help: "1 = bật, 0 = tắt hẳn (không dòng nào được đăng, chat thường vẫn chạy)." },
        "features.chatEvents.minStar": { def: 5, label: "Đăng khi quay ra từ mấy sao", unit: "sao", min: 4, max: 5, int: true, help: "5 = chỉ 5 sao; 4 = cả 4 sao (nhiều dòng hơn nhiều). Quay 10 lượt ra nhiều lá đạt mức này thì gộp thành MỘT dòng. Lượt quay hướng dẫn đầu tiên cũng tính." },
        "features.chatEvents.levels": { def: [5, 10], label: "Mốc cấp được đăng", help: "Nâng xác lên đúng cấp trong danh sách (hoặc nhảy qua nó) thì đăng một dòng. Cấp khác thì im. Sửa số trong từng ô; tối đa 8 mốc, mỗi mốc 1..100, không trùng." },
        "features.chatEvents.levels.*": { label: "Mốc cấp", min: 1, max: 100, int: true },
        "features.chatEvents.cooldownSec": { def: 60, label: "Nghỉ giữa hai dòng của cùng một người", unit: "giây", min: 0, max: 3600, int: true, help: "Người đó quay thêm 5 sao hay lên mốc khác trong thời gian nghỉ thì không đăng. 0 = không nghỉ." },
        "features.chatEvents.perMinute": { def: 6, label: "Trần số dòng mỗi phút cả server", unit: "dòng", min: 0, max: 600, int: true, help: "Quá trần thì bỏ im lặng (không báo người chơi, không trừ gì). 0 = không đăng gì." },
        // Bạn bè (cloudcode lib/friends.js DEFAULTS / RANGE, 2026-12-14). Ô vắng = số mặc định của server.
        "features.friends": { label: "Bạn bè: giới hạn và nhịp", help: "Tìm theo #ID, chat 1-1, mời vào phòng, nhịp đồng bộ (cloudcode lib/friends.js). Số bạn tối đa, lời mời kết bạn và chặn là của nền tảng GameSpark (khối social), không chỉnh ở đây. Ô vắng = số mặc định của server." },
        "features.friends.on": { def: 1, label: "Bật bạn bè", min: 0, max: 1, int: true, help: "1 = bật, 0 = ẩn nút BẠN BÈ (BUDDY_SYNC trả on false). Số gốc 1." },
        "features.friends.findPerMin": { def: 6, label: "Tìm #ID: mỗi phút tối đa", unit: "lần", min: 0, max: 60, int: true, help: "Quá số này thì báo thử lại sau. 0 = không giới hạn. Số gốc 6." },
        "features.friends.findPerDay": { def: 60, label: "Tìm #ID: mỗi ngày tối đa", unit: "lần", min: 0, max: 1000, int: true, help: "0 = không giới hạn. Số gốc 60." },
        "features.friends.inviteGapSec": { def: 30, label: "Mời lại cùng một bạn vào phòng sau", unit: "giây", min: 0, max: 600, int: true, help: "Client đọc số này từ BUDDY_SYNC để làm mờ nút MỜI. 0 = không chờ. Số gốc 30." },
        "features.friends.invitePerMin": { def: 6, label: "Mời vào phòng: mỗi phút tối đa", unit: "lần", min: 0, max: 60, int: true, help: "0 = không giới hạn. Số gốc 6." },
        "features.friends.inviteMin": { def: 30, label: "Lời mời vào phòng còn hạn", unit: "phút", min: 1, max: 240, int: true, help: "Quá hạn thì lời mời biến khỏi hộp của bạn. Số gốc 30." },
        "features.friends.inviteKeep": { def: 10, label: "Hộp giữ tối đa bấy nhiêu lời mời phòng", unit: "lời mời", min: 1, max: 30, int: true, help: "Lời mời cũ nhất rơi ra trước. Số gốc 10." },
        "features.friends.dmPerMin": { def: 20, label: "Chat 1-1: mỗi phút tối đa", unit: "tin", min: 0, max: 120, int: true, help: "0 = không giới hạn. Số gốc 20." },
        "features.friends.dmCooldownMs": { def: 800, label: "Chat 1-1: hai tin cách nhau ít nhất", unit: "ms", min: 0, max: 10000, int: true, help: "Số gốc 800." },
        "features.friends.dmText": { def: 80, label: "Chat 1-1: độ dài một tin", unit: "ký tự", min: 10, max: 200, int: true, help: "Số gốc 80." },
        "features.friends.dmKeep": { def: 50, label: "Chat 1-1: giữ bấy nhiêu tin cuối mỗi cuộc", unit: "tin", min: 10, max: 100, int: true, help: "Số gốc 50." },
        "features.friends.dmDays": { def: 7, label: "Chat 1-1: tin cũ hơn thì bỏ", unit: "ngày", min: 1, max: 30, int: true, help: "Số gốc 7." },
        "features.friends.helloGapMin": { def: 30, label: "Báo bạn “vừa online” cách nhau ít nhất", unit: "phút", min: 0, max: 1440, int: true, help: "0 = không báo. Số gốc 30." },
        "features.friends.onlineSec": { def: 150, label: "Coi là còn online nếu đồng bộ trong vòng", unit: "giây", min: 30, max: 900, int: true, help: "Ở sảnh hay phòng. Số gốc 150." },
        "features.friends.runSec": { def: 1500, label: "Coi là còn trong ca nếu báo vào ca trong vòng", unit: "giây", min: 60, max: 7200, int: true, help: "Trong ca client không đồng bộ, nên mốc này dài. Số gốc 1500." },
        "features.friends.pollSec": { def: 90, label: "Nhịp đồng bộ ở sảnh / phòng", unit: "giây", min: 10, max: 600, int: true, help: "Client gọi BUDDY_SYNC mỗi chừng này giây. Số gốc 90." },
        "features.friends.friendsMax": { def: 50, label: "Số bạn tối đa (báo cho client)", unit: "bạn", min: 1, max: 500, int: true, help: "Chỉ là số BUDDY_SYNC báo để client hiện \"x/50\". Trần thật do nền tảng giữ ở social.friends.max của bản khai (50): đổi trần thì phải đổi bản khai nền tảng trước, rồi sửa ô này cho khớp. Số gốc 50." },
        "features.friends.listPollSec": { def: 20, label: "Nhịp làm mới khi bảng bạn bè đang mở", unit: "giây", min: 5, max: 300, int: true, help: "Số gốc 20." },
        // Não bot chỉnh online (client G23_BotOnline, chủ dự án 2026-12-07). Ô vắng trên server = số trong code (bằng số đang hiện).
        "bot": { label: "Não bot đồng đội", help: "Cách bot đồng đội xử từng loài quái, phản ứng khi tàng hình / bất tử và lúc bấm chiêu. Ô vắng = game dùng số trong code (đúng bằng số đang hiện). Áp từ đầu ca sau." },
        "bot.cartDrive": { def: 0, label: "Bot lái xe đẩy về bệ", min: 0, max: 1, int: true, help: "1 = bot đang mang xe đẩy có đủ hàng thì đứng lên lái về bệ (người tới gần thì bot xuống nhường xe). 0 = bot đẩy như cũ (mặc định: chưa đo được là tốt hơn)." },
        "bot.cartDriveMinItems": { def: 2, label: "Bot lái xe đẩy khi xe có từ", unit: "món", min: 1, max: 12, int: true, help: "Ít hơn số này thì bot đẩy bộ. Số gốc 2." },
        "bot.anyCart": { def: 0, label: "Bot dùng mọi xe đẩy (cả xe mini, xe thêm)", min: 0, max: 1, int: true, help: "1 = bot cầm món thì chất lên xe đẩy nào gần hơn bệ (không riêng xe chính), tay không thì đẩy xe có từ 2 món về bệ; người tới gần xe thì bot nhường. 0 = chỉ xe chính, đẩy khi có 3 món (luật cũ, mặc định: BotRunGate chưa thấy hơn)." },
        "bot.bikeSafe": { def: 1, label: "Bot lái xe máy cẩn thận", min: 0, max: 1, int: true, help: "1 = bot chạy dưới tốc ngã xe, chậm lại ở khúc cua gắt và khi có quái ngay trước mũi — không ngã mất máu, không húc quái phí xăng. 0 = phóng hết tốc (luật cũ)." },
        "bot.bikeHaul": { def: 0, label: "Bot chở đồ bằng xe chở đồ", min: 0, max: 1, int: true, help: "Mặc định 0 (BotRunGate 16 hạt: bật thì bot rời trận đi chở, tổ gục nhiều hơn). 1 = bot cầm món mà xe chở đồ gần hơn bệ thì chất lên thùng; thùng có đủ món thì bot leo lên chở về bệ, xuống trong bệ là dỡ cả thùng. Người tới gần xe thì bot nhường. 0 = bot không đụng thùng xe chở đồ." },
        "bot.bikeHaulMin": { def: 2, label: "Bot chở thùng khi có từ", unit: "món", min: 1, max: 4, int: true, help: "Thùng xe chở đồ có từ ngần này món (hoặc đầy) thì bot chở về bệ. Số gốc 2." },
        "bot.bikeFlee": { def: 1, label: "Bot chạy trốn bằng xe máy", min: 0, max: 1, int: true, help: "1 = bot đang chạy khỏi quái mà có xe máy rảnh ngay bên cạnh (còn xăng, người không cần) thì leo lên chạy. 0 = chạy bộ." },
        "bot.invisibleIgnoreFoes": { def: 1, label: "Tàng hình thì mặc kệ quái không nhắm mình", min: 0, max: 1, int: true, help: "1 = bot đang tàng hình (hoặc đang chui ống) đi thẳng qua quái không nhắm nó, không lách, không đứng chờ. Quái đang nhắm đúng bot thì vẫn lách. 0 = luật cũ." },
        "bot.invulnerableCharge": { def: 1, label: "Bất tử thì vào vụt", min: 0, max: 1, int: true, help: "1 = bot đang bất tử (Thiên Thần) bỏ lách / đánh–lùi / né đạn, đứng vụt quái trong tầm. Quái miễn sát thương (hồn ma...) thì mặc kệ. 0 = luật cũ." },
        "bot.invulnChargeMinSec": { def: 0.5, label: "Bất tử còn ít nhất (mới vào vụt)", unit: "giây", min: 0, max: 10, help: "Bất tử sắp hết (Bước Hụt, đứng dậy cho vài phần giây) thì không lao vào." },
        "bot.castAngelShotSec": { def: 0.25, label: "Thiên Thần: bấm khi phát bắn sắp trúng trong", unit: "giây", min: 0, max: 2, help: "Kẻ bắn / xác ướp sắp nhả đòn vào một đồng đội, hoặc đạn đang bay tới, trong ngần này giây thì bot Seraph bấm Thiên Thần. 0 = tắt (chỉ bấm khi có người gục / máu thấp). Vẫn chịu hồi chiêu 30 giây, không bấm khi người đó đang bất tử." },
        "bot.castAngelHpFrac": { def: 0.3, label: "Thiên Thần: đồng đội máu dưới", pct: true, min: 0, max: 1, help: "Đồng đội máu dưới mức này mà có quái đe doạ thì bấm Thiên Thần. Mặc định 30%." },
        "bot.castVanishShotSec": { def: 0.3, label: "Tàng Hình: bấm khi sắp bị bắn trong", unit: "giây", min: 0, max: 2, help: "Bot Shade sắp bị kẻ bắn / xác ướp nhả đòn trong ngần này giây thì tàng hình (cú ngắm mất trắng). 0 = tắt." },
        "bot.chestHpFrac": { def: 0.5, label: "Mở rương khi máu từ", pct: true, min: 0, max: 1, help: "Rương có thể là mimic: bot chỉ mở rương khi máu từ mức này trở lên. Mặc định 50%." },
        "bot.hazPad": { def: 8, label: "Lề đứng cách mép vùng nguy", unit: "px", min: 0, max: 40, help: "Bot đứng cách mép vùng nguy (khí độc, bom, bẫy gai / băng / lửa / laser, mìn...) ngần này px. Nhỏ = len sát mép, hẹp lối vẫn lọt; lớn = chừa rộng, dễ kẹt ở hành lang hẹp. Mặc định 8." },
        "bot.tactics": { label: "Kiểu xử từng loài quái", help: "Đè bảng trong code, từng loài. Để nguyên = code. Lách: né đòn, không buông đồ. Đánh–lùi: như lách, thêm vụt lúc nó hồi đòn (tối đa 2 bot một con). Đứng vụt: vào tầm là vụt. Chạy: bỏ chạy, buông đồ nặng. Kẻ giả mạo theo pha (lộ mặt thì vụt) chỉ đổi được qua lập trình viên." },
        "bot.tactics.joker": { def: "kite", label: "Joker", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }], help: "Code: đánh–lùi. Đo 12-05: đánh → lùi → đánh gần như không ăn đòn." },
        "bot.tactics.mummy": { def: "kite", label: "Xác ướp", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }], help: "Code: đánh–lùi (đứng gần thì nó không phóng dải vải)." },
        "bot.tactics.mimic": { def: "slip", label: "Rương răng (mimic)", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }], help: "Code: lách. Đo 12-07 (BotStuckScenes, 12 hạt): lách giao 10/11 món, mất 0 máu; đánh–lùi giao 8/11, mất 105 máu (tổ 3 bot: 8/9 vs 7/9, mất 0 vs 26)." },
        "bot.tactics.gunner": { def: "slip", label: "Kẻ bắn", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }], help: "Code: lách + nấp / bước ngang lúc nó sắp bắn." },
        "bot.tactics.alien": { def: "slip", label: "Người ngoài hành tinh", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }] },
        "bot.tactics.nurse": { def: "slip", label: "Y tá", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }] },
        "bot.tactics.gnome": { def: "melee", label: "Gnome", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }], help: "Code: đứng vụt (mềm, 4 nhát)." },
        "bot.tactics.banger": { def: "melee", label: "Bom con", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }], help: "Code: đứng vụt lúc chưa châm ngòi." },
        "bot.tactics.brat": { def: "melee", label: "Con nít ranh", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }] },
        "bot.tactics.minelayer": { def: "melee", label: "Kẻ gài mìn", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }] },
        "bot.tactics.headthrower": { def: "melee", label: "Kẻ ném đầu", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }] },
        "bot.tactics.gacha": { def: "melee", label: "Quái gacha", choices: [{ v: "slip", label: "Lách (né đòn, không buông đồ)" }, { v: "kite", label: "Đánh–lùi (lách + vụt lúc nó hồi đòn)" }, { v: "melee", label: "Đứng vụt" }, { v: "run", label: "Chạy trước, đánh sau" }, { v: "ignore", label: "Mặc kệ" }] },
        "bot.traps": { label: "Cách xử từng loại bẫy", help: "Đè bảng trong code, từng loại bẫy. Để nguyên = code. Bẫy nhịp (gai, băng, lửa, laser): Vòng / Canh nhịp / Chỉ né tại chỗ / Mặc kệ. Vũng độc và bẫy khói chỉ có Như code / Mặc kệ. Lề riêng từng loại (pad px) chỉ đổi được qua JSON thô. Mặc kệ một bẫy nhịp là bot đi xuyên, sẽ ăn đòn." },
        "bot.traps.gai": { def: "detour", label: "Gai sàn", choices: [{ v: "detour", label: "Vòng (vác món thì dò đường vòng khỏi bẫy, không vòng được mới canh nhịp)" }, { v: "wait", label: "Canh nhịp (không vòng, chờ bẫy nghỉ ở mép rồi qua)" }, { v: "react", label: "Chỉ né tại chỗ (không dò đường, bẫy báo / sắp bật mới tránh)" }, { v: "ignore", label: "Mặc kệ (coi như không có bẫy này)" }], help: "Code: vòng. Vác món thì đi đường không qua gai trước; hàng gai chắn kín thì canh nhịp ở mép." },
        "bot.traps.bang": { def: "detour", label: "Bẫy băng", choices: [{ v: "detour", label: "Vòng (vác món thì dò đường vòng khỏi bẫy, không vòng được mới canh nhịp)" }, { v: "wait", label: "Canh nhịp (không vòng, chờ bẫy nghỉ ở mép rồi qua)" }, { v: "react", label: "Chỉ né tại chỗ (không dò đường, bẫy báo / sắp bật mới tránh)" }, { v: "ignore", label: "Mặc kệ (coi như không có bẫy này)" }], help: "Code: vòng, như gai." },
        "bot.traps.lua": { def: "detour", label: "Vòi phun lửa", choices: [{ v: "detour", label: "Vòng (vác món thì dò đường vòng khỏi bẫy, không vòng được mới canh nhịp)" }, { v: "wait", label: "Canh nhịp (không vòng, chờ bẫy nghỉ ở mép rồi qua)" }, { v: "react", label: "Chỉ né tại chỗ (không dò đường, bẫy báo / sắp bật mới tránh)" }, { v: "ignore", label: "Mặc kệ (coi như không có bẫy này)" }], help: "Code: vòng, như gai (vùng nguy là cả vệt tia)." },
        "bot.traps.tia": { def: "detour", label: "Laser", choices: [{ v: "detour", label: "Vòng (vác món thì dò đường vòng khỏi bẫy, không vòng được mới canh nhịp)" }, { v: "wait", label: "Canh nhịp (không vòng, chờ bẫy nghỉ ở mép rồi qua)" }, { v: "react", label: "Chỉ né tại chỗ (không dò đường, bẫy báo / sắp bật mới tránh)" }, { v: "ignore", label: "Mặc kệ (coi như không có bẫy này)" }], help: "Code: vòng, như gai (vùng nguy là cả vệt tia)." },
        "bot.traps.doc": { def: "react", label: "Vũng độc", choices: [{ v: "react", label: "Như code (né / xử khi nó hoạt động)" }, { v: "ignore", label: "Mặc kệ (coi như không có)" }], help: "Code: né; nếu vũng chắn kín lối duy nhất thì lội qua sau 3 giây. Mặc kệ = bot lội thẳng, mất 4 máu mỗi 0,6 giây." },
        "bot.traps.khoi": { def: "react", label: "Bẫy khói", choices: [{ v: "react", label: "Như code (né / xử khi nó hoạt động)" }, { v: "ignore", label: "Mặc kệ (coi như không có)" }], help: "Code: bot vào phòng khói đang phun thì đi đập lỗ xả cho tắt. Mặc kệ = bot không đi đập." },
        // CHƠI NGAY + tiền bối ghé thăm (client G25_Mentor / SqPlayNow, chủ dự án 2026-12-08). Cờ là số 0/1. Ô vắng = số trong code.
        "bot.tiers": { def: [
            { id: "T1", weight: 4, lv: 0, brainLv: 0, armChance: 0.15, armMax: 1, pool: ["bat:2", "pan:2", "gun:1"] },
            { id: "T2", weight: 3, lv: 3, brainLv: 3, armChance: 0.5, armMax: 1, pool: ["gun:3", "bat:2", "pan:1", "shotgun:1"] },
            { id: "T3", weight: 2, lv: 6, brainLv: 6, armChance: 0.8, armMax: 1, pool: ["gun:2", "shotgun:2"] },
            { id: "T4", weight: 1, lv: 10, brainLv: 10, armChance: 1, armMax: 1, pool: ["shotgun+gun:1"] } ],
          label: "Bậc bot lấp ghế ghép trận", help: "Mỗi dòng một bậc: weight = trọng số bốc ở ghép thường (0 = không bốc), lv = cấp chỉ số (kẹp ở cấp tối đa thật), brainLv = cấp não (bảng bot.lv*), armChance = xác suất cầm đồ miễn phí, armMax = số lượt bốc món (1..3), pool = \"mã[+mã]:trọng số\" (none = tay không). Dòng CUỐI là bậc cao nhất (ca người mới). Bốc bậc + đồ theo hạt ca + ghế, chủ phòng bốc. Một dòng sai thì cả bảng bị bỏ, client giữ bảng cũ. Người chơi không thấy bậc." },
        "bot.newbieMaxTierRuns": { def: 2, label: "Người mới: số ca ghép đầu toàn bot bậc cao nhất", unit: "ca", min: 0, max: 20, int: true, help: "Tính theo số ca đã chơi (counters.runs). 0 = tắt (người mới ghép như mọi người)." },
        "bot.newbieWaitSec": { def: 0.5, label: "Ca người mới: chờ người thật", unit: "giây", min: 0, max: 30, help: "Ca người mới vào gần như ngay rồi bot lấp ghế (thay giờ chờ Chơi nhanh thường)." },
        "bot.tipOn": { def: 1, label: "Bot lấp ghế nói câu mẹo", min: 0, max: 1, int: true, help: "Như lời đồng đội: mỗi chủ đề một câu mỗi ca, bot đứng gần người chơi nhất nói." },
        "bot.tipNewbieOnly": { def: 1, label: "Câu mẹo chỉ trong ca người mới", min: 0, max: 1, int: true, help: "1 = chỉ ca người mới (bot.newbieMaxTierRuns); 0 = mọi ca ghép có bot lấp ghế." },
        "bot.tipGapSec": { def: 6, label: "Hai câu mẹo cách nhau ít nhất", unit: "giây", min: 0, max: 120 },
        "bot.tipLoot": { def: 1, label: "Mẹo lúc nhặt món đầu", min: 0, max: 1, int: true },
        "bot.tipPad": { def: 1, label: "Mẹo lúc giao món lên bệ", min: 0, max: 1, int: true },
        "bot.tipFight": { def: 1, label: "Mẹo lúc quái tới gần", min: 0, max: 1, int: true },
        "bot.tipDodge": { def: 1, label: "Mẹo lúc bị trúng đòn", min: 0, max: 1, int: true },
        "bot.tipFightR": { def: 5, label: "Quái thức trong tầm này là \"đang đánh\"", unit: "ô", min: 0, max: 20 },
        "bot.tipPadR": { def: 4, label: "Thả món trong tầm này quanh bệ là \"giao\"", unit: "ô", min: 0, max: 20 },
        "tts": { label: "Giọng đọc chat (robot)", link: { href: "tts.html", text: "▶ Nghe thử giọng trên trang Nghe thử giọng chat" }, help: "Chat chữ co-op được đọc thành tiếng bằng giọng robot như R.E.P.O.: mỗi máy tự đọc câu nó nhận, phát ở chỗ người gửi (nhỏ dần theo tầm voice.*), nhạc + SFX lùi xuống như khi có người nói. Câu của chính mình cũng đọc. Người chơi tắt/bật và chỉnh độ to trong Cài đặt → Âm thanh. Có hiệu lực ngay lần game tải bảng." },
        "tts.on": { label: "Bật cho mọi người", min: 0, max: 1, int: true, help: "0 = tắt giọng đọc chat cho TẤT CẢ người chơi, dù họ bật trong Cài đặt (hai hàng trong Cài đặt cũng ẩn). 1 = theo lựa chọn của từng người." },
        "tts.maxChars": { label: "Đọc tối đa", unit: "chữ", min: 10, max: 200, int: true, help: "Câu dài hơn chỉ đọc phần đầu. Ô chat cho gõ 80 chữ." },
        "tts.gapSec": { label: "Mỗi người cách nhau ít nhất", unit: "giây", min: 0, max: 30, help: "Câu tới sớm hơn của cùng một người thì không đọc (vẫn hiện trong khung chat). Cả phòng chờ đọc tối đa 2 câu, đang đọc tối đa 2 câu cùng lúc." },
        "tts.vol": { label: "Độ to", pct: true, min: 0, max: 2, help: "Nhân với mức người chơi chọn trong Cài đặt. 80% mặc định; trên 100% có thể rè." },
        "tts.pitchMin": { label: "Người chơi: giọng trầm nhất", unit: "Hz", min: 40, max: 400, help: "Giọng mỗi người băm từ id của họ ra một cao độ trong khoảng trầm nhất – cao nhất; mọi máy nghe cùng một giọng." },
        "tts.pitchMax": { label: "Người chơi: giọng cao nhất", unit: "Hz", min: 40, max: 400 },
        "tts.botPitchMin": { label: "Bot: giọng trầm nhất", unit: "Hz", min: 40, max: 400, help: "Khoảng riêng cho bot (chưa nối câu nói của bot)." },
        "tts.botPitchMax": { label: "Bot: giọng cao nhất", unit: "Hz", min: 40, max: 400 },
        "tts.speed": { label: "Tốc độ đọc", min: 0.5, max: 2, help: "1 = nhịp gốc. Mỗi người lệch thêm ±8% theo id." },
        "noise": { label: "Tiếng ồn người chơi", help: "Bước chân, nói qua mic, ném, thả đồ, đồ va đập đều gây tiếng; quái trong tầm quay tới chỗ phát tiếng. Thanh tiếng ồn dưới khung tiền bệ đọc cùng con số (tầm nghe tính bằng ô). Có hiệu lực ngay lần game tải bảng." },
        "noise.refHear": { label: "Thính tai chuẩn của thanh", min: 1, max: 20, help: "Thanh quy bước chân ra ô theo một con quái có tầm nghe bấy nhiêu (đa số quái là 5). Chỉ đổi thanh, không đổi tai quái." },
        "noise.max": { label: "Thanh đầy ở", unit: "ô", min: 4, max: 40, help: "Mặc định 12. Thanh đỏ từ 70% trở lên: 12 ô thì chỉ nước rút (9 ô) ra đỏ, chạy thường (7,8 ô) vàng." },
        "noise.hold": { label: "Thanh giữ đỉnh", unit: "giây", min: 0, max: 5, help: "Sau một tiếng to (ném, va đập...), thanh đứng ở đỉnh bấy nhiêu giây rồi mới tụt." },
        "noise.fall": { label: "Thanh tụt", unit: "ô/giây", min: 0.5, max: 100 },
        "noise.voiceMin": { label: "Nói: mic từ mức này mới tính", pct: true, min: 0, max: 1, help: "Độ to mic 0–100%. Dưới mức này coi như im (tiếng ồn nền)." },
        "noise.voiceR0": { label: "Nói nhỏ: quái nghe trong", unit: "ô", min: 0, max: 30, help: "Bán kính khi mic vừa vượt ngưỡng; to dần tới mức nói to." },
        "noise.voiceR1": { label: "Nói to hết cỡ: quái nghe trong", unit: "ô", min: 0, max: 30 },
        "noise.voiceStr": { label: "Nói: độ cảnh giác gây cho quái", min: 0, max: 10, help: "Ném 1,5; cửa vỡ 2. Càng cao quái càng hăng tới chỗ đó." },
        "noise.voiceTick": { label: "Nói: xét tiếng mỗi", unit: "giây", min: 0.05, max: 2 },
        "noise.dropR": { label: "Thả đồ: quái nghe trong", unit: "ô", min: 0, max: 30, help: "Cho món nhỏ nhất." },
        "noise.dropSizeStep": { label: "Thả đồ: cộng thêm mỗi bậc cỡ món", unit: "ô", min: 0, max: 10 },
        "noise.dropStr": { label: "Thả đồ: độ cảnh giác", min: 0, max: 10 },
        "noise.impactR0": { label: "Va đập nhẹ: quái nghe trong", unit: "ô", min: 0, max: 30, help: "Chỉ tính cú va làm đồ mất giá. Cú vừa quá ngưỡng dùng số này, cú mạnh nhất dùng số dưới." },
        "noise.impactR1": { label: "Va đập mạnh nhất: quái nghe trong", unit: "ô", min: 0, max: 30 },
        "noise.impactStr": { label: "Va đập: độ cảnh giác", min: 0, max: 10 },
        "noise.impactGap": { label: "Va đập: một món kêu cách nhau ít nhất", unit: "giây", min: 0, max: 5 },
        "vent": { label: "Ống thông gió", help: "Nắp ống sát tường bắc ở vài phòng ngẫu nhiên, mỗi phòng tối đa một nắp; làng quê, đấu đội, hướng dẫn, trạm, phòng xe, phòng bệ và hành lang không có. Bấm E: đẩy nắp ra, chui vào, bò, ra ở nắp kế trong phòng khác. Đang kéo loot thì món rơi lại trước nắp. Quái không vào được ống, không thấy và không đánh người đã chui vào. Có hiệu lực từ nhà dựng sau khi game tải bảng." },
        "vent.count": { label: "Số nắp tối đa mỗi nhà", unit: "nắp", min: 0, max: 12, help: "Mặc định 4. Nhà xếp được dưới 2 nắp thì không có ống; đặt 0 hoặc 1 là tắt ống." },
        "vent.openSec": { label: "Thời gian đẩy nắp", unit: "giây", min: 0.05, max: 2, help: "Mặc định 0,35. Dùng cho cả nắp vào lẫn nắp ra. Lúc đẩy nắp người chơi vẫn hiện, quái vẫn đánh được." },
        "vent.enterSec": { label: "Thời gian chui vào / trồi ra", unit: "giây", min: 0.05, max: 2, help: "Mặc định 0,35." },
        "vent.crawlSec": { label: "Thời gian bò trong ống", unit: "giây", min: 0.3, max: 5, help: "Mặc định 1. Như nhau với mọi cặp nắp, gần hay xa. Cả lượt chui = 2 × đẩy nắp + 2 × chui + bò (mặc định 2,4 giây)." },
        "foe.friendlyFireMul": { label: "Đòn của quái lên quái khác", unit: "×", min: 0, max: 5, help: "Mặc định 1. Nhân với sát thương đạn quái (Kẻ bắn, kim y tá, mực Alien), cú vung tay và món Nít ranh ném khi trúng quái khác — người chơi dụ quái đánh lẫn nhau. 0 = tắt. Nổ, khí bí ngô, mìn và cú húc có số riêng, không theo hệ số này." }
      }
    },

    extract_quota: {
      title: "Chỉ tiêu giao hàng",
      blurb: "Tiền phải giao ở mỗi nhà: tổng giá đồ × phần phải giao × đường độ khó × hệ số tổ đội × hệ số chỉ tiêu của nhà, chia đều cho các bệ.",
      effect: RUN,
      fields: {
        "_id": CFG_ID,
        "quotaFactor": { label: "Phần giá trị phải giao", pct: true, min: 0, help: "70% = phải giao 70% tổng giá đồ trong nhà, trước các hệ số khác." },
        "difficultyCurve": { label: "Đường độ khó theo mức độ", help: "Các mốc {mức độ, hệ số}; mức độ phải tăng dần." },
        "difficultyCurve.*": { label: "Mốc" },
        "difficultyCurve.*.level": { label: "Mức độ", min: 1, int: true },
        "difficultyCurve.*.mul": { label: "Hệ số", min: 0 },
        "crewMulBase": { label: "Hệ số tổ đội: gốc", min: 0, help: "Hệ số tổ đội = gốc + mỗi người × min(số người, số người tính tối đa)." },
        "crewMulStep": { label: "Hệ số tổ đội: mỗi người", min: 0 },
        "crewMulMaxCrew": { label: "Hệ số tổ đội: số người tính tối đa", min: 1, int: true },
        "extractHoldSeconds": { label: "Thời gian đứng trên nút giao", unit: "giây", min: 0 }
      }
    },

    loot_cap: {
      title: "Trần loot",
      blurb: "Trần tổng giá trị và số món loot của Nhà 1–5 (vị trí nhà trong ca, theme nào cũng thế), và tỉ lệ ra đồ nhỏ/vừa/to.",
      effect: RUN,
      fields: {
        "_id": CFG_ID,
        "value": { label: "Tổng giá trị loot", items: HOUSES, min: 1, int: true, help: "Nhà Vô Tận sau Nhà 5 dùng Nhà 5 × hệ số tăng (Vô Tận: lootGrowth, tới trần nhân)." },
        "count": { label: "Số món tối đa", items: HOUSES, min: 0, int: true, help: "Nhà Vô Tận sau Nhà 5 dùng Nhà 5 × hệ số tăng." },
        "big": { label: "Số món to tối đa", items: HOUSES, min: 0, int: true, help: "Nhà Vô Tận sau Nhà 5 dùng Nhà 5 × hệ số tăng." },
        "med": { label: "Số món vừa tối đa", items: HOUSES, min: 0, int: true, help: "Nhà Vô Tận sau Nhà 5 dùng Nhà 5 × hệ số tăng." },
        "sizeSplit": { label: "Chia cỡ đồ", help: "Game rút số ngẫu nhiên 0–100%: dưới mốc nhỏ ra đồ nhỏ, dưới mốc vừa ra đồ vừa, còn lại ra đồ to." },
        "sizeSplit.small": { label: "Mốc đồ nhỏ", pct: true, min: 0, max: 1 },
        "sizeSplit.medium": { label: "Mốc đồ vừa", pct: true, min: 0, max: 1, help: "Phải lớn hơn mốc đồ nhỏ." }
      }
    },

    loot_sizes: {
      title: "Cỡ đồ",
      blurb: "Bán kính, khối lượng và khoảng giá của đồ nhỏ, vừa, to.",
      effect: RUN,
      rowLabels: { "nhỏ": "Đồ nhỏ", "vừa": "Đồ vừa", "to": "Đồ to" },
      fields: {
        "_id": { label: "Mã", help: "Mã game dùng (có dấu). Giữ nguyên." },
        "order": { label: "Thứ tự", int: true, help: NOT_READ },
        "r": { label: "Bán kính", unit: "pixel", min: 1 },
        "mass": { label: "Khối lượng", min: 0, help: "Món thuộc bộ loot riêng lấy độ nặng ở bảng Giá từng món đồ." },
        "vmin": { label: "Giá thấp nhất", min: 0, int: true, help: "Nhà có bộ loot riêng thì giá theo bảng loot_items." },
        "vmax": { label: "Giá cao nhất", min: 0, int: true }
      }
    },

    loot_materials: {
      title: "Chất liệu đồ",
      blurb: "Độ giòn, ngưỡng va chạm, màu và lực ném trúng của từng chất liệu.",
      effect: RUN,
      rowLabels: { "hồn": "Hồn (orb)", "gốm": "Gốm", "gỗ": "Gỗ", "kim loại": "Kim loại" },
      fields: {
        "_id": { label: "Mã", help: "Mã game dùng (có dấu). Giữ nguyên." },
        "order": { label: "Thứ tự", int: true, help: NOT_READ },
        "frag": { label: "Độ giòn", min: 0, help: "Nhân vào mức mất giá mỗi cú va." },
        "thresh": { label: "Ngưỡng va chạm", min: 0, help: "Va mạnh hơn số này món mới bắt đầu mất giá." },
        "col": { label: "Màu", help: "#rrggbb" },
        "edge": { label: "Màu viền", help: "#rrggbb" },
        "shatter": { label: "Vỡ hẳn", help: "Bật = vỡ là mất sạch giá, thay vì mòn dần." },
        "hit": { label: "Hệ số sát thương khi ném trúng", min: 0 }
      }
    },

    loot_items: {
      title: "Giá từng món đồ",
      blurb: "Khoảng giá và chỗ rơi của từng món trong các bộ loot riêng (vampire, pyramid, vietnam, spacestation, asylum).",
      effect: RUN,
      // Hình của dòng: ô thứ <slot> trong dải loot-<bộ>-<cỡ>.png, ô vuông xếp ngang. Hub nhận dải từ Tools/Agent/hub.sh của Repo_client.
      rowSprite: { src: "games/repo2d-unity/loot/loot-{set}-{size}.png", names: { size: ["nho", "vua", "to"] }, cell: "slot" },
      // Bảng trên GameSpark dán trước khi có mat/mass: hai cột hiện với số gốc của game, lưu lần đầu là ghi vào bảng.
      fillMissing: true,
      inline: 8,
      wide: true,
      fields: {
        "_id": { label: "Mã", help: "<bộ>/<tên prefab>, chỉ để không trùng. Giữ nguyên." },
        "set": { label: "Bộ loot", readonly: true, help: "Khoá nhận diện món cùng với cỡ và ô; đổi là game không tìm thấy món." },
        "size": { label: "Cỡ", int: true, readonly: true, help: "0 nhỏ, 1 vừa, 2 to. Khoá nhận diện món." },
        "slot": { label: "Ô trong dải", int: true, readonly: true, help: "Khoá nhận diện món." },
        "vmin": { label: "Giá thấp nhất", min: 0 },
        "vmax": { label: "Giá cao nhất", min: 0 },
        "place": { label: "Chỗ rơi", choices: [{ v: "Anywhere", label: "Mọi nơi" }, { v: "Floor", label: "Dưới đất" }, { v: "Table", label: "Trên bàn" }] },
        "mat": { label: "Chất liệu", help: "Theo theme = bốc theo tỉ lệ chất liệu của theme mỗi lần món rơi. Chất liệu quyết độ giòn và màu (bảng Chất liệu đồ).",
          choices: [{ v: "", label: "Theo theme" }, { v: "gốm", label: "Gốm" }, { v: "gỗ", label: "Gỗ" }, { v: "kim loại", label: "Kim loại" }] },
        "mass": { label: "Độ nặng", min: 0, max: 1000, help: "Khối lượng khi kéo, vác, chất xe. Số gốc bằng độ nặng của cỡ (nhỏ 8, vừa 24, to 58). 0 = theo bảng Cỡ đồ." }
      }
    },

    safes_chests: {
      title: "Két sắt và rương",
      blurb: "Tỉ lệ có két theo nhà, số món trong két, số rương, tỉ lệ rương giả.",
      effect: RUN,
      fields: {
        "_id": CFG_ID,
        "safeRate": { label: "Tỉ lệ nhà có két", items: ["Nhà 1", "Nhà 2", "Nhà 3", "Nhà 4", "Nhà 5"], pct: true, min: 0, max: 1 },
        "safeItems": { label: "Số món két phun ra", items: MINMAX, min: 0, int: true },
        "safeSizeSmall": { label: "Két: mốc đồ nhỏ", pct: true, min: 0, max: 1, help: "Rút ngẫu nhiên: dưới mốc nhỏ ra đồ nhỏ, dưới mốc vừa ra đồ vừa, còn lại ra đồ to." },
        "safeSizeMedium": { label: "Két: mốc đồ vừa", pct: true, min: 0, max: 1 },
        "trapFromLevel": { label: "Rương có từ mức độ", min: 1, int: true, help: "Nhà có mức độ thấp hơn không có rương. Tên trường nói bẫy nhưng bẫy nay do designer đặt trong prefab phòng." },
        "chestCount": { label: "Số rương mỗi nhà", items: ["Mức có rương đầu tiên", "Dày nhất (6 mức sau)"], min: 0, int: true },
        "chestMimicRate": { label: "Tỉ lệ rương giả (Rương răng)", pct: true, min: 0, max: 1 },
        "chestItems": { label: "Số món trong rương", items: MINMAX, min: 0, int: true }
      }
    },

    station_upgrades: {
      title: "Nâng cấp ở trạm",
      blurb: "Giá gốc từng nâng cấp ở trạm dịch vụ giữa hai nhà.",
      effect: RUN,
      rowLabels: {
        hp: "Nâng máu", stam: "Nâng thể lực", str: "Nâng sức", range: "Nâng tầm với", sprint: "Nâng tốc độ chạy", rush: "Nước rút",
        push: "Đẩy", regen: "Hồi thể lực nhanh", light: "Nâng đèn", grip: "Găng chống sốc", slot: "Nâng túi đồ", cart: "Nâng thùng xe"
      },
      fields: {
        "_id": ID,
        "price": { label: "Giá gốc", min: 0, int: true, help: "Giá lần mua thứ n = giá gốc × hệ số tăng giá (station_rules) mũ n." }
      }
    },

    station_gear: {
      title: "Đồ nghề ở trạm",
      blurb: "Vũ khí và đồ dùng bán ở trạm: giá, số lần dùng, số món tối đa mỗi ca.",
      effect: RUN,
      rowLabels: {
        gun: "Súng lục", tranq: "Súng gây mê", bomb: "Lựu đạn", stun: "Lựu đạn choáng", xung: "Lựu đạn xung kích", chum: "Lựu đạn chùm",
        mine: "Mìn đặt", pry: "Xà beng", shotgun: "Súng nòng ngắn", laser: "Súng laser sạc", bat: "Gậy bóng chày", pan: "Chảo gang",
        sledge: "Búa tạ", machete: "Mã tấu", prodzap: "Dùi cui điện", inflatable: "Búa hơi", ringcarry: "Nhẫn nhẹ tay",
        ringspeed: "Nhẫn tốc", ringpower: "Nhẫn sức", ringguard: "Nhẫn chống vỡ",
        battery: "Pin sạc (luôn bày, mua xong bày lại)", telesend: "Bệ phóng (nâng cấp xe tải, mua một lần)",
        telecall: "Bệ gọi về (nâng cấp xe tải, mua một lần)"
      },
      fields: {
        "_id": ID,
        "price": { label: "Giá", min: 0, int: true },
        "uses": { label: "Số lần dùng", unit: "lần", min: 1, int: true },
        "stock": { label: "Số món tối đa mỗi ca", unit: "món", min: 0, int: true }
      }
    },

    station_healthpacks: {
      title: "Túi máu ở trạm",
      blurb: "Túi máu bán ở kệ riêng của trạm: giá và lượng máu hồi.",
      effect: RUN,
      rowLabels: { tui25: "Túi máu 25", tui50: "Túi máu 50", tui100: "Túi máu 100" },
      fields: {
        "_id": ID,
        "price": { label: "Giá", min: 0, int: true },
        "hp": { label: "Máu hồi", unit: "máu", min: 1 }
      }
    },

    station_vehicles: {
      title: "Xe ở trạm",
      blurb: "Xe máy và xe đẩy bán ở trạm: giá và số chiếc mua được mỗi ca.",
      effect: RUN,
      rowLabels: { scout: "Xe trinh sát", haul: "Xe chở đồ", day: "Xe đẩy thêm", mini: "Xe đẩy mini" },
      fields: {
        "_id": ID,
        "price": { label: "Giá", min: 0, int: true },
        "stock": { label: "Số chiếc tối đa mỗi ca", min: 0, int: true }
      }
    },

    station_rules: {
      title: "Luật trạm dịch vụ",
      blurb: "Hệ số tăng giá nâng cấp, số lần một nâng cấp được bày, số ô bày mỗi loại, thời gian tính tiền.",
      effect: RUN,
      fields: {
        "_id": CFG_ID,
        "upgradePriceGrowth": { label: "Hệ số tăng giá nâng cấp", min: 1, help: "Mỗi lần mua cùng một nâng cấp, giá nhân thêm số này." },
        "upgradeMaxSpawns": { label: "Số lần một nâng cấp được bày", min: 0, int: true, help: "Mỗi nâng cấp được bốc ra trạm tối đa bấy nhiêu lần một ca." },
        "slots": { label: "Số ô bày", help: "Không vượt số ô có sẵn trên prefab trạm." },
        "slots.upgrade": { label: "Ô nâng cấp", min: 0, max: 3, int: true },
        "slots.gear": { label: "Ô đồ nghề", min: 0, max: 5, int: true },
        "slots.vehicle": { label: "Ô xe", min: 0, max: 2, int: true },
        "payCountdown": { label: "Thời gian tính tiền", unit: "giây", min: 0, help: "Đặt đồ lên quầy rồi chờ bấy nhiêu giây; trong lúc đó còn lấy đồ ra được." },
        "bikeFuelWall": { label: "Xăng mất mỗi lần xe máy va tường", min: 0 },
        "bikeFuelFoe": { label: "Xăng mất mỗi lần xe máy húc quái", min: 0 },
        "charger": { label: "Trạm sạc trên xe tải", help: "Sạc súng, xà beng, vũ khí cận chiến, nhẫn thả lên bệ hoặc cầm trên tay khi đứng trên bệ, và xe máy đỗ trên bệ. Bệ to bằng nửa bệ giao hàng. 1 vạch = sạc đầy một món hoặc một bình xăng." },
        "charger.start": { label: "Vạch lúc đầu ca", unit: "vạch", min: 0 },
        "charger.perBattery": { label: "Vạch mỗi pin", unit: "vạch", min: 0, help: "Mua một pin ở trạm cộng bấy nhiêu vạch. Không có trần: mua bao nhiêu tích bấy nhiêu, pin bày lại ngay sau khi mua." },
        "charger.rate": { label: "Tốc độ sạc", unit: "lần đầy/giây", min: 0.01, help: "0,5 = một món sạc đầy trong 2 giây." },
        "charger.bikeCost": { label: "Vạch cho một bình xăng xe máy", unit: "vạch", min: 0 },
        "teleport": { label: "Bệ phóng và Bệ gọi về", help: "Hai nâng cấp xe tải bán ngẫu nhiên ở ô đồ nghề của trạm (giá ở Đồ nghề ở trạm, dòng telesend và telecall). Một người đứng giữ cột nút cạnh bệ đủ số giây thì bệ dùng: Bệ phóng đưa người đứng trên bệ tới một chỗ xa trong nhà, Bệ gọi về kéo đồng đội được chọn về bệ. Người bị dịch chuyển rơi lại xe đẩy và đồ đang vác." },
        "teleport.cooldown": { label: "Thời gian hồi sau mỗi lần dùng", unit: "giây", min: 0, help: "Mỗi bệ hồi riêng. Sang nhà mới thì hồi về 0." },
        "teleport.holdSec": { label: "Thời gian giữ nút", unit: "giây", min: 0.1, help: "Đứng trên cột nút liên tục bấy nhiêu giây; bước ra là đếm lại từ đầu." },
        "teleport.offerChance": { label: "Tỉ lệ bày một bệ ở trạm", min: 0, max: 1, help: "0,35 = 35% mỗi lần trạm bày hàng có một bệ chưa mua. Bệ đã mua không bày lại." },
        "teleport.minDistTiles": { label: "Bệ phóng: khoảng cách tối thiểu", unit: "ô", min: 0, help: "Chỗ đáp cách xe tải và bệ ít nhất bấy nhiêu ô; game bốc trong một phần ba số ô xa nhất thoả điều kiện." },
        "teleport.foeClearTiles": { label: "Bệ phóng: khoảng trống quanh quái", unit: "ô", min: 0, help: "Không đáp trong bán kính bấy nhiêu ô quanh quái còn sống." }
      }
    },

    gacha_wheel: {
      title: "Bánh xe quái gacha",
      blurb: "Các ô trên bánh xe may rủi của quái gacha: hiệu ứng, phần trăm máu, trọng số, màu.",
      effect: RUN,
      rowTitle: "name",
      fields: {
        "_id": { label: "Số thứ tự ô", help: "0 = ô đầu. Giữ nguyên." },
        "name": { label: "Chữ trên ô" },
        "effect": { label: "Hiệu ứng", help: "Nothing = trượt, PartialHeal = hồi một phần, Damage = mất máu, FullHeal = hồi đầy, DieInstantly = chết ngay." },
        "val": { label: "Phần trăm máu", unit: "%", min: 0, help: "Hồi một phần và mất máu: % máu tối đa. Hiệu ứng khác bỏ qua số này." },
        "weight": { label: "Trọng số", min: 0, help: "Xác suất = trọng số / tổng trọng số; cũng quyết bề rộng ô. 0 = bỏ ô." },
        "color": { label: "Màu ô", help: "#rrggbb" }
      }
    },

    foes: {
      title: "Quái",
      blurb: "Máu, sát thương, hồi đòn, vung đòn, tốc độ, tầm nhìn, tầm nghe, và hồi chiêu / niệm chiêu riêng của từng loài quái.",
      effect: RUN,
      // md_foes trên DEV có từ trước khi game đọc wind/sight/hear/skill: hiện các ô đó với số gốc, lưu lần đầu là ghi vào bảng.
      fillMissing: true,
      // Năm ô số trên lưới để hàng vừa màn 1280 px (có ảnh quái và nút "Chi tiết"); các ô còn lại và chiêu riêng nằm trong "Chi tiết".
      inline: 5,
      // Ảnh 96 px một loài, cắt từ dải art của Repo_client bằng Tools/HubArt/foe_faces.py (Tools/Agent/hub.sh chạy lại mỗi lần đẩy bản).
      rowSprite: { src: "games/repo2d-unity/foe/{_id}.png", cell: 0, smooth: true },
      rowLabels: {
        gunner: "Kẻ bắn", rook: "Kẻ húc", banger: "Bom con", gnome: "Gnome", mimic: "Rương răng", ghost: "Hồn ma",
        wallhand: "Bàn tay quỷ dị", mummy: "Xác ướp", brat: "Con nít ranh", headthrower: "Kẻ ném đầu", minelayer: "Kẻ gài mìn",
        impostor: "Kẻ giả mạo", gacha: "Quái gacha", hunter: "Kẻ truy lùng", vampire: "Ma cà rồng", nurse: "Y tá",
        joker: "Joker hề", alien: "Alien", pharaoh: "Pharaoh", longxuong: "Lồng của Pharaoh"
      },
      fields: {
        "_id": ID,
        "hp": { label: "Máu", min: 1 },
        "dmg": { label: "Sát thương", min: 0 },
        "cd": { label: "Hồi đòn", unit: "giây", min: 0, help: "Giây nghỉ sau mỗi cú đánh tay trước khi đánh cú sau." },
        "wind": { label: "Vung đòn", unit: "giây", min: 0.05, max: 30, help: "Giây đứng vung tay trước khi cú đánh tay trúng: dài thì người chơi dễ lùi né. Chỉ loài đánh tay mới có ô này." },
        "speed": { label: "Tốc độ", unit: "pixel/giây", min: 0 },
        "sight": { label: "Tầm nhìn", unit: "ô", min: 0, max: 60, help: "Thấy người trong bấy nhiêu ô nếu không có tường che. 0 = không nhìn." },
        "hear": { label: "Tầm nghe", unit: "ô", min: 0, max: 60, help: "Tầm nghe với tiếng ồn chuẩn; tiếng to (nổ, vụt trúng) nghe xa hơn. 0 = điếc." },
        "pack": { label: "Số con một đàn", min: 0, int: true, help: "Chỉ loài đi theo đàn mới có ô này." },
        "skill": { label: "Chiêu riêng", help: "Chỉ loài có chiêu riêng mới có nhóm này, và mỗi loài chỉ có những ô dùng được." },
        "skill.cd": { label: "Hồi chiêu", unit: "giây", min: 0, max: 600, help: "Giây chờ giữa hai lần dùng chiêu. Kẻ bắn: giữa hai phát. Bàn tay: biến mất bao lâu rồi núp tường khác. Xác ướp: dải vải. Kẻ ném đầu: mọc đầu mới. Quái gacha: chạy trốn sau khi quay. Kẻ truy lùng: sau mỗi cú đập. Ma cà rồng: núp bao lâu rồi chọn người (ít nhất 0,5). Y tá: ném kim. Joker: giữa hai món giả. Alien: phun mực. Pharaoh: sau mỗi lượt lồng." },
        "skill.wind": { label: "Niệm chiêu", unit: "giây", min: 0.05, max: 30, help: "Giây báo trước khi chiêu ra, cũng là cửa sổ để người chơi né. Kẻ bắn: ngắm. Kẻ húc: lấy đà trước cú húc (ít nhất 2,1). Bàn tay: trước khi chụp. Xác ướp: giương tay quăng dải vải. Con nít ranh, Kẻ ném đầu: lấy đà ném. Kẻ giả mạo: lộ mặt. Kẻ truy lùng: hai tay bay lên trước cú đập. Ma cà rồng: vòng đỏ trước khi chụp. Y tá: giơ kim ngắm. Alien: phồng túi mực. Pharaoh: bóng khoá bám theo người (ít nhất 0,4). Số dưới mức ít nhất của loài thì game bỏ, giữ số cũ." },
        "skill.fuse": { label: "Ngòi nổ", unit: "giây", min: 0.1, max: 60, help: "Bom con: từ lúc thấy người tới lúc nổ. Kẻ ném đầu: cái đầu nằm bao lâu thì nổ." },
        "skill.cdMin": { label: "Nhịp gài mìn ít nhất", unit: "giây", min: 0, max: 600, help: "Kẻ gài mìn: mỗi quả cách quả trước một số giây ngẫu nhiên giữa hai ô này. Hệ số mìn của theme vẫn nhân thêm." },
        "skill.cdMax": { label: "Nhịp gài mìn nhiều nhất", unit: "giây", min: 0, max: 600, help: "Phải không nhỏ hơn ô ít nhất; sai thì game bỏ cả hai." },
        "skill.spin": { label: "Quay bánh xe", unit: "giây", min: 0.5, max: 30, help: "Quái gacha: bánh xe quay bao lâu rồi mới dừng ở một ô." },
        "skill.screamCd": { label: "Hồi tiếng thét", unit: "giây", min: 0, max: 600, help: "Y tá: thét xong bao lâu mới thét gọi quái lần nữa." },
        "skill.raise": { label: "Giơ gậy", unit: "giây", min: 0.5, max: 30, help: "Pharaoh: từ lúc giơ gậy tới lúc bổ xuống lồng." }
      }
    },

    run_timers: {
      title: "Đồng hồ trong ca",
      blurb: "Quái ngủ đầu ca, hồi sinh quái, sát thương tăng theo mức độ, đợt đuổi sau bệ cuối, xe tải hồi máu.",
      effect: RUN,
      fields: {
        "_id": CFG_ID,
        "initialSleep": { label: "Quái ngủ đầu ca" },
        "initialSleep.min": { label: "Ngủ ít nhất (mức độ 1)", unit: "giây", min: 0 },
        "initialSleep.max": { label: "Ngủ nhiều nhất (mức độ 1)", unit: "giây", min: 0 },
        "initialSleep.endLevel": { label: "Hết ngủ từ mức độ", min: 2, int: true },
        "initialSleep.exp": { label: "Độ cong giảm giờ ngủ", min: 0, help: "Giờ ngủ nhân (1 − (mức độ − 1) / (mức hết ngủ − 1)) mũ số này." },
        "initialSleep.skipChance": { label: "Tỉ lệ ca bỏ qua giờ ngủ", pct: true, min: 0, max: 1 },
        "foeRespawn": { label: "Thời gian hồi sinh quái", unit: "giây", min: 0 },
        "foeDmgPerLevel": { label: "Sát thương quái tăng mỗi mức độ", pct: true, min: 0 },
        "escape": { label: "Đợt đuổi sau bệ cuối", help: "Khoảng cách tính bằng pixel (1 ô = 24 pixel)." },
        "escape.delay": { label: "Chờ trước khi nhà trở mặt", unit: "giây", min: 0, help: "Tính từ lúc bệ cuối chốt." },
        "escape.respawn": { label: "Hồi sinh quái lúc chạy về", unit: "giây", min: 0 },
        "escape.hornN": { label: "Số lần xe tải rú", unit: "lần", min: 0, int: true },
        "escape.hornT": { label: "Rú trong khoảng", unit: "giây", min: 0 },
        "escape.hornR": { label: "Tiếng rú nghe xa", unit: "pixel", min: 0 },
        "escape.ping0": { label: "Chỉ điểm: khoảng cách lần đầu", unit: "giây", min: 0 },
        "escape.pingUp": { label: "Chỉ điểm: mỗi lần giãn thêm", unit: "giây", min: 0 },
        "escape.pingMax": { label: "Chỉ điểm: khoảng cách tối đa", unit: "giây", min: 0 },
        "escape.pingR": { label: "Chỉ điểm: tiếng lan xa", unit: "pixel", min: 0 },
        "escape.pingNear": { label: "Chỉ điểm: rơi quanh người", unit: "pixel", min: 0, help: "Chỉ điểm rơi trong bán kính này quanh người còn đứng." },
        "escape.hornAlert": { label: "Độ ồn tiếng rú", min: 0, help: "Mức báo động quái; 3 = to bằng một cú vụt trúng mặt." },
        "escape.pingAlert": { label: "Độ ồn tiếng chỉ điểm", min: 0, help: "2,2 = bằng tiếng bệ rút hàng." },
        "escape.dark": { label: "Bản đồ nhớ còn sáng", pct: true, min: 0, max: 1, help: "Đèn nhà tắt: phần trí nhớ căn nhà còn hiện." },
        "escape.darkT": { label: "Thời gian tắt đèn", unit: "giây", min: 0 },
        "escape.spotLo": { label: "Quái gọi thêm: gần xe tải nhất", unit: "pixel", min: 0, help: "Quái gọi thêm đứng thành vành quanh xe tải, giữa hai số gần nhất và xa nhất." },
        "escape.spotHi": { label: "Quái gọi thêm: xa xe tải nhất", unit: "pixel", min: 0 },
        "escape.spotClear": { label: "Quái gọi thêm: cách người còn sống ít nhất", unit: "pixel", min: 0 },
        "truckHeal": { label: "Xe tải hồi máu giữa các nhà" },
        "truckHeal.early": { label: "Nhà 1–2", unit: "máu", min: 0 },
        "truckHeal.mid": { label: "Nhà 3–4", unit: "máu", min: 0 },
        "truckHeal.late": { label: "Nhà 5 trở đi", unit: "máu", min: 0 },
        "truckHeal.patch": { label: "Máu tối thiểu khi vào nhà mới", unit: "máu", min: 0, help: "Sàn an toàn: không ai bước vào nhà mới dưới ngần này máu." },
        "reviveHp": { label: "Máu khi được đỡ dậy", unit: "máu", min: 1 },
        "rideHold": { label: "Giữ nút XUẤT PHÁT trên xe", unit: "giây", min: 0.3, max: 10, help: "Chặng trên xe giữa trạm dịch vụ và nhà sau: phải đè nút này đủ số giây thì xe mới chạy. Nhả giữa chừng là đếm lại." }
      }
    },

    decor_lights: {
      title: "Ánh sáng decor",
      blurb: "Mỗi dòng là một kiểu ánh sáng của decor (nến, bếp lửa, ống thí nghiệm, đèn chập chờn...): màu, bán kính, nhịp nhấp nháy và các decor dùng kiểu đó. Vòng sáng chỉ hiện khi đèn pin của người chơi soi trúng decor; thời gian hiện và tắt chỉnh ở Luật ải. Chỉ là hình, không đổi luật chơi.",
      effect: RUN,
      fields: {
        "_id": { label: "Mã kiểu sáng", help: "Giữ nguyên." },
        "color": { label: "Màu", help: "Mã màu dạng #rrggbb, ví dụ #ffa040 là cam nến." },
        "radiusTiles": { label: "Bán kính", unit: "ô", min: 0.5, max: 8, help: "Decor to hơn 2 ô nên đặt bán kính bằng nửa bề rộng decor cộng 1 đến 1,5 ô." },
        "intensity": { label: "Độ sáng ở tâm", pct: true, min: 0, max: 1 },
        "scaleAmp": { label: "Bán kính dao động", pct: true, min: 0, max: 0.3, help: "6% = vòng sáng phình co trong khoảng ±6% bán kính. Trên 15% trông như phồng xẹp." },
        "intensityAmp": { label: "Độ sáng dao động", pct: true, min: 0, max: 0.5 },
        "curve": { label: "Kiểu nhấp nháy", choices: [
          { v: "noise", label: "Nến: lay ngẫu nhiên" },
          { v: "surge", label: "Bếp lửa: bùng rồi lắng" },
          { v: "pattern", label: "Chuỗi tắt bật (đèn hỏng)" },
          { v: "pulse", label: "Thở đều" },
          { v: "heartbeat", label: "Nhịp tim" },
          { v: "glitch", label: "Màn hình: thỉnh thoảng nhiễu" }
        ] },
        "hz": { label: "Nhịp", unit: "lần/giây", min: 0, help: "Chỉ dùng cho Thở đều và Nhịp tim. 0,7 = máy thở đều; 0,25 = pha lê thở chậm; 1 = nhịp tim." },
        "pattern": { label: "Chuỗi tắt bật", help: "Chỉ dùng cho kiểu Chuỗi tắt bật. Đọc 10 chữ mỗi giây: a = tắt hẳn, m = sáng bình thường, z = sáng gấp đôi." },
        "decors": { label: "Decor dùng kiểu này", help: "Tên prefab decor trong game, ví dụ candlestick_triple. Sửa được tên; chưa thêm hay bớt ô được." },
        "decors.*": { label: "Decor" }
      }
    },

    notify: {
      title: "Hẹn ngày 2 + thông báo hằng ngày (bản D1)",
      blurb: "Popup SEE YOU TOMORROW sau ca đầu, bong bóng cạnh nút 7 NGÀY và thông báo cục bộ mỗi ngày. Mặc định TẮT: không có dòng này thì không có gì xảy ra. Chia nhánh A/B theo playerId: ô Phần trăm của từng phần. Cần game từ bản D1 trở lên; bản cũ bỏ qua bảng này.",
      effect: "Game đọc khi đăng nhập (cache theo rev) nên áp ở lần mở app kế tiếp. Không cần bản build mới nếu game đã là bản D1.",
      fields: {
        "_id": CFG_ID,
        "on": { label: "Bật thông báo hằng ngày", help: "Tắt = không có hàng Daily reminders trong Cài đặt, không có nút REMIND ME, không đặt lịch." },
        "exp": { label: "Tên thí nghiệm (thông báo)", help: "Dùng để chia nhánh theo playerId. Đổi tên là xáo lại nhánh. Mặc định d1_notify." },
        "pct": { label: "Phần trăm người chơi nhận thông báo", unit: "%", int: true, min: 0, max: 100, help: "Số còn lại là nhánh đối chứng. 50 = một nửa." },
        "aheadDays": { label: "Đặt trước bao nhiêu thông báo", unit: "ngày", int: true, min: 1, max: 7, help: "Mỗi ngày tối đa 1 thông báo (luật cứng); mỗi lần người chơi tắt app, lịch được đặt lại." },
        "stopAfterIgnored": { label: "Ngừng sau … thông báo liền không mở", unit: "lần", int: true, min: 1, max: 20, help: "Ngừng đặt lịch cho tới khi người chơi tự mở app 2 lần." },
        "minHoursAfterSession": { label: "Không nhắc trong … giờ sau khi vừa chơi", unit: "giờ", int: true, min: 0, max: 72 },
        "ask.maxAsks": { label: "Số lần tối đa xin quyền hệ điều hành", unit: "lần", int: true, min: 1, max: 5, help: "Chỉ xin khi người chơi bấm REMIND ME hoặc bật nút Cài đặt." },
        "ask.reaskAfterDays": { label: "Xin lại sau tối thiểu", unit: "ngày", int: true, min: 0, max: 90 },
        "day2Popup.on": { label: "Bật popup hẹn ngày 2 + bong bóng sảnh", help: "SEE YOU TOMORROW! hiện một lần mỗi ngày khi về sảnh sau ca đầu; bong bóng cạnh nút 7 NGÀY." },
        "day2Popup.exp": { label: "Tên thí nghiệm (popup)", help: "Mặc định d1_day2_popup, chia độc lập với thông báo." },
        "day2Popup.pct": { label: "Phần trăm người chơi thấy popup", unit: "%", int: true, min: 0, max: 100 },
        "day2Popup.afterRuns": { label: "Hiện sau khi đã chơi … ca", unit: "ca", int: true, min: 1, max: 20 },
        "day2Popup.dailyJobs": { label: "Số nhiệm vụ ngày ghi ở dòng +N daily jobs", unit: "nhiệm vụ", int: true, min: 0, max: 20, help: "Chỉ là chữ trên popup; số thật nằm ở quests daily pick." }
      }
    },

    auction_rules: {
      title: "Đấu Giá Kho Ma (minigame sảnh)",
      blurb: "Minigame ở sảnh: người chơi trả vàng đấu giá một kho đồ bí ẩn với 2–3 đối thủ máy, soi đèn pin để đoán món, thắng thì nhận vàng bằng giá trị thật của kho. Mặc định TẮT. Công cụ giả lập lời lỗ: REPO_Meta tools/auction-sim.js (số gốc: trả đúng giá thì hoà vốn, trả liều thì lỗ ~3% giá trị kho).",
      effect: "Server đọc lại sau tối đa 10 giây. Nút ĐẤU GIÁ ở sảnh hiện hay ẩn theo ô Đang mở ở lần game tải bảng kế tiếp. Cần bản game có màn đấu giá.",
      fields: {
        "_id": CFG_ID,
        "open": { label: "Đang mở", help: "Tắt = ẩn nút ĐẤU GIÁ ở sảnh và server từ chối mở kho mới (AUCTION_CLOSED). Kho đang đấu dở vẫn đấu hoặc bỏ được." },
        "lotsPerDay": { label: "Số kho mỗi ngày", unit: "kho", int: true, min: 1, max: 200, help: "Qua 0h UTC (7h sáng giờ VN) thì tính lại." },
        "entryFee": { label: "Phí xem kho", unit: "vàng", int: true, min: 0, help: "Trừ khi mở kho, không hoàn kể cả khi bỏ." },
        "buyerFeePct": { label: "Phí người thắng", unit: "%", int: true, min: 0, max: 100, help: "Cộng thêm vào giá thắng. 12 = trả giá 1.000 thì mất 1.120." },
        "goldPerValue": { label: "Vàng cho mỗi $ giá trị món", min: 0, help: "Giá trị món trong ca (loot_items) nhân hệ số này ra vàng thật nhận khi thắng. 0,12 = món $1.000 đáng 120 vàng." },
        "fakeChance": { label: "Tỉ lệ món giả", min: 0, max: 1, help: "0,15 = 15% số món là đồ giả. Người chơi chỉ biết lúc mở kho." },
        "fakeMul": { label: "Món giả còn đáng", min: 0, max: 1, help: "0,05 = đồ giả chỉ đáng 5% giá trị." },
        "hiddenChance": { label: "Tỉ lệ món bị phủ bạt", min: 0, max: 1, help: "Món phủ bạt chỉ thấy cỡ, không biết là gì tới lúc mở kho." },
        "stepPct": { label: "Bước giá", unit: "%", int: true, min: 1, max: 100, help: "Mỗi lần trả phải cao hơn giá hiện tại ít nhất ngần này phần trăm." },
        "minStep": { label: "Bước giá tối thiểu", unit: "vàng", int: true, min: 1 },
        "lotTtlSec": { label: "Kho tự huỷ sau", unit: "giây", int: true, min: 60, help: "Bỏ dở quá lâu thì kho coi như bỏ." },
        "rivalPassChance": { label: "Tỉ lệ đối thủ bỏ ngang", min: 0, max: 1, help: "Mỗi lượt, đối thủ còn đủ tiền vẫn có thể bỏ với tỉ lệ này. Cao = người chơi dễ thắng rẻ (bơm vàng)." },
        "jumpChance": { label: "Tỉ lệ đối thủ nhảy giá", min: 0, max: 1 },
        "jumpStepsMax": { label: "Nhảy tối đa", unit: "bước", int: true, min: 1, max: 10 },
        "rivalsPerLot": { label: "Số đối thủ mỗi kho", items: ["Ít nhất", "Nhiều nhất"], int: true, min: 1, max: 3 },
        "sites": { label: "Khu đấu giá", help: "Mỗi khu lấy món của một bộ loot cùng tên. Thứ tự = thứ tự thẻ trong game." },
        "sites.*.id": { label: "Bộ loot", readonly: true },
        "sites.*.items": { label: "Số món trong kho", items: ["Ít nhất", "Nhiều nhất"], int: true, min: 1, max: 12 },
        "sites.*.openBid": { label: "Giá khởi điểm", unit: "vàng", int: true, min: 0 },
        "rivals": { label: "Đối thủ", help: "Trần giá của đối thủ = giá trị thật của kho × một số ngẫu nhiên trong khoảng dưới đây. Trần cao = người chơi phải trả đắt (hút vàng)." },
        "rivals.*.id": { label: "Đối thủ", readonly: true, choices: [
          { v: "miser", label: "Barb (keo kiệt)" }, { v: "gambler", label: "Magnet (liều)" }, { v: "expert", label: "Seraph (sành đồ)" }
        ] },
        "rivals.*.capMin": { label: "Trần thấp nhất (× giá trị kho)", min: 0, max: 3 },
        "rivals.*.capMax": { label: "Trần cao nhất (× giá trị kho)", min: 0, max: 3 }
      }
    },

    weapon_upgrade: {
      title: "Nâng cấp vũ khí",
      takesOver: "nâng cấp vũ khí",
      blurb: "Nâng 15 món vũ khí ở sảnh (màn VŨ KHÍ): cấp tối đa, giá vàng và mảnh mỗi cấp, chỉ số theo cấp, 5 bậc đặc tính, mảnh rơi cuối ca theo độ sâu nhà và gacha Vũ khí. Trong ca, số theo cấp của NGƯỜI ĐANG CẦM món; cấp 1 = số gốc của game.",
      effect: LOBBY + " Chỉ số vũ khí áp từ ca kế tiếp. Cần bản game có màn VŨ KHÍ. Chưa có bảng này thì app mới vẫn nâng được vũ khí, theo số gốc trong server.",
      fields: {
        "_id": CFG_ID,
        "maxLevel": { label: "Cấp tối đa", int: true, min: 2, max: 999 },
        "milestoneEvery": { label: "Cấp mốc mỗi", unit: "cấp", int: true, min: 1, help: "10 = cấp 10, 20, 30… là cấp mốc: mở hoặc nâng một bậc đặc tính, tốn mảnh đúng món thay cho mảnh chung." },
        "goldPerLevel": { label: "Vàng mỗi cấp", unit: "vàng", int: true, min: 0 },
        "commonShardsPerLevel": { label: "Mảnh chung mỗi cấp thường", int: true, min: 0, help: "Mảnh chung đúng loại món: tầm xa, bom, cận chiến." },
        "exactShardsAtMilestone": { label: "Mảnh đúng món ở cấp mốc", int: true, min: 0, help: "Mỗi ô là một cấp mốc theo thứ tự (cấp 10, 20, 30, 40, 50). Số ô = số bậc đặc tính." },
        "priceCutStep": { label: "Giá mua trong ca rẻ thêm", unit: "vàng", int: true, min: 0, help: "Mỗi Cấp giảm giá mỗi cấp, giá món ở trạm rẻ thêm ngần này. Co-op lấy cấp cao nhất trong tổ." },
        "priceCutEvery": { label: "Cấp giảm giá mỗi", unit: "cấp", int: true, min: 1 },
        "priceCutCapPct": { label: "Giảm giá tối đa", min: 0, max: 1, help: "0,2 = không rẻ quá 20% giá gốc." },
        "growK": { label: "Độ dốc tăng chỉ số", min: 0.001, help: "Chỉ số tăng theo 1 + ln(1 + (cấp − 1) / số này). Nhỏ = lên nhanh ở cấp thấp. 20 = cấp 20 ×1,64, cấp 50 ×2,23." },
        "areaMul": { label: "Hệ số vùng / tầm", min: 0, help: "Vùng nổ, tầm, thời gian tăng chậm hơn sát thương: 0,5 = nửa đà tăng." },
        "downFloor": { label: "Sàn hồi chiêu", min: 0, max: 1, help: "Hồi chiêu và chỉ số càng ít càng tốt không xuống dưới tỉ lệ này của số gốc. 0,6 = 60%." },
        "downTau": { label: "Độ dốc giảm hồi chiêu", min: 0.001, help: "Lớn = giảm chậm hơn." },
        "depthEvery": { label: "Bậc độ sâu mỗi", unit: "nhà", int: true, min: 1, help: "Mảnh cuối ca: nhà 1-10 là bậc 1, 11-20 bậc 2…" },
        "depthCapTier": { label: "Bậc độ sâu tối đa", int: true, min: 1, help: "Tới bậc này thì mảnh rơi không tăng nữa." },
        "dropCommonMin": { label: "Mảnh chung mỗi nhà ít nhất", int: true, min: 0 },
        "dropCommonMax": { label: "Mảnh chung mỗi nhà nhiều nhất (bậc 1)", int: true, min: 0 },
        "dropCommonMaxStep": { label: "Thêm vào mức nhiều nhất mỗi bậc", int: true, min: 0 },
        "dropExactPct": { label: "Tỉ lệ mảnh đúng món mỗi nhà (bậc 1)", unit: "%", min: 0, max: 100 },
        "dropExactPctStep": { label: "Thêm tỉ lệ mỗi bậc", unit: "%", min: 0, max: 100 },
        "dropExactPctCap": { label: "Tỉ lệ mảnh đúng món tối đa", unit: "%", min: 0, max: 100 },
        "winCommon": { label: "Thắng cả ca: thêm mảnh chung", int: true, min: 0, help: "Chế độ xếp hạng / vô tận không có thưởng này." },
        "winExactPct": { label: "Thắng cả ca: tỉ lệ thêm 1 mảnh đúng món", unit: "%", min: 0, max: 100 },
        "gachaCommonPct": { label: "Gacha: tỉ lệ ra mảnh chung", unit: "%", min: 0, max: 100, help: "Phần còn lại ra mảnh đúng món." },
        "gachaExactPct": { label: "Gacha: tỉ lệ ra mảnh đúng món", unit: "%", min: 0, max: 100, help: NOT_READ + " Game lấy 100 − tỉ lệ mảnh chung." },
        "gachaCommonMin": { label: "Gacha: mảnh chung ít nhất", int: true, min: 0 },
        "gachaCommonMax": { label: "Gacha: mảnh chung nhiều nhất", int: true, min: 0 },
        "gachaExactMin": { label: "Gacha: mảnh đúng món ít nhất", int: true, min: 0 },
        "gachaExactMax": { label: "Gacha: mảnh đúng món nhiều nhất", int: true, min: 0 },
        "gachaPityPulls": { label: "Bảo hiểm: mỗi", unit: "lượt", int: true, min: 1, help: "Cứ ngần này lượt quay thì chắc chắn được thêm mảnh của món người chơi đã chọn." },
        "gachaPityShards": { label: "Bảo hiểm: số mảnh món chọn", int: true, min: 0 },
        "gachaPullGem": { label: "Giá quay 1", unit: "ngọc", int: true, min: 1 },
        "gachaPull10Gem": { label: "Giá quay 10", unit: "ngọc", int: true, min: 1 },
        "botLvSpread": { label: "Bot co-op: lệch cấp vũ khí so với người thật", unit: "cấp", int: true, min: 0, max: 50, help: "Bot lấp ghế co-op lấy cấp vũ khí ngẫu nhiên trong trung bình cấp của người thật ± số này (theo hạt ca, ghế bot, món). PvP luôn cấp 1." },
        "heroRate4": { label: "Quay hero: tỉ lệ 4★ cho app mới", pct: true, min: 0.001, max: 0.999, help: "App có nâng cấp vũ khí dùng số này thay ô tỉ lệ 4★ của mọi băng ở Băng gacha; app cũ giữ số của băng." },
        "allApps": { label: "Mở cho cả app chưa hiểu bản mới", help: "Chỉ dùng tạm trên DEV. Ở LIVE phải tắt: app cũ không có màn VŨ KHÍ nên mảnh rơi ra sẽ không thấy." },
        "heroGachaWeaponPct": { label: "Quay hero: tỉ lệ ra mảnh vũ khí", unit: "%", min: 0, max: 100, help: "Mỗi lượt quay hero: phần này đổi lượt ra hero 3★ thành mảnh vũ khí. Bảo hiểm 5★/4★ vẫn thắng trước. Tỉ lệ 5★/4★ ở bảng Băng gacha (rate5, rate4); 3★ = phần còn lại. 40 = 0,6% 5★, 4,4% 4★, 55% 3★, 40% mảnh." },
        "heroGachaWeaponCommonPct": { label: "Quay hero: trong mảnh, tỉ lệ mảnh chung", unit: "%", min: 0, max: 100, help: "Phần còn lại là mảnh đúng món. Số lượng mỗi lần như gacha Vũ khí (Gacha: mảnh chung / mảnh đúng món ít nhất – nhiều nhất)." },
        "weapons": { label: "Chỉ số từng món", help: "Mỗi món: loại mảnh chung (ranged / bomb / melee) và các chỉ số. Ô Số gốc là số ở cấp 1, phải bằng số đang chạy trong game." },
        "weapons.*.gear": { label: "Món", readonly: true },
        "weapons.*.category": { label: "Loại", choices: [{ v: "ranged", label: "Tầm xa" }, { v: "bomb", label: "Bom và mìn" }, { v: "melee", label: "Cận chiến" }] },
        "weapons.*.stats": { label: "Chỉ số" },
        "weapons.*.stats.*.key": { label: "Chỉ số", readonly: true },
        "weapons.*.stats.*.base": { label: "Số gốc (cấp 1)", min: 0 },
        "weapons.*.stats.*.curve": { label: "Đường tăng", choices: [{ v: "count", label: "Số nguyên tăng (lượt)" }, { v: "up", label: "Tăng (sát thương)" }, { v: "down", label: "Giảm, có sàn (hồi chiêu)" }, { v: "area", label: "Tăng chậm (vùng, tầm)" }] },
        "weapons.*.stats.*.decimals": { label: "Chữ số thập phân", int: true, min: 0, max: 3 },
        "traits.laser.*.sideWidthK": { label: "Bề rộng tia phụ / tia chính", min: 0, max: 2, help: "Súng Photon: tia phụ to bằng chừng này lần tia chính cùng bậc, cả hình vẽ lẫn vùng trúng. 0,5 = nửa (bậc 3: tia chính 36, tia phụ 18)." },
        "traits.bat.*.flySec": { label: "Giây quái văng còn va", unit: "giây", min: 0, max: 5, help: "Gậy: sau cú phang, quái bay còn va trúng quái khác trong chừng này giây (hết đà sớm hơn thì thôi). Trong lúc bay nó không đánh, không túm người." },
        "traits.inflatable.*.tapSec": { label: "Giữ dưới chừng này là bấm thường", unit: "giây", min: 0, max: 2, help: "Búa hơi: giữ nút ngắn hơn số này thì vung như bấm, búa không phình." },
        "traits": { label: "Đặc tính 5 bậc", help: "Mỗi món một danh sách 5 bậc (cấp 10, 20, 30, 40, 50). Bậc sau giữ mọi số của bậc trước, khoá trùng thì đè. Số ở đây được điền vào câu đặc tính người chơi thấy." }
      }
    },

    run_plan: {
      title: "Ca đầu ngắn, thắng được (bản D1)",
      blurb: "Kế hoạch ca theo số ca đã chơi. Dòng \"first\": ca đầu của người mới chỉ 2 nhà, chỉ tiêu nhẹ, xong nhà 2 là THẮNG và thấy màn SHIFT COMPLETE!. Mặc định TẮT: không có dòng hoặc ô Bật tắt = không có gì thay đổi. Server tự kiểm lại khi trả thưởng (dòng first chỉ hợp lệ ở ca đầu của tài khoản). Co-op chỉ áp khi phòng có đúng một người chơi ở ca đầu cùng bot. Cần game từ bản D1 trở lên; bản cũ bỏ qua bảng này.",
      effect: "Game đọc khi đăng nhập (cache theo rev) nên áp ở lần mở app kế tiếp; thưởng thắng ca đầu do server trả (run_reward.firstWin). Không cần bản build mới nếu game đã là bản D1.",
      rowLabels: { first: "Ca đầu" },
      fields: {
        "_id": { label: "Mã kế hoạch", help: "Chỉ chữ thường không dấu, số, dấu _. Dòng \"first\" luôn chỉ áp ở ca đầu của tài khoản, dù Từ ca / Tới ca ghi gì." },
        "on": { label: "Bật", help: "Tắt = dòng này không bao giờ được dùng." },
        "forRuns": { label: "Áp cho ca thứ", items: ["Từ ca", "Tới ca"], int: true, min: 1, max: 99, help: "Ca thứ 1 = tài khoản chưa xong ca nào." },
        "modes": { label: "Chế độ", help: "Mã chế độ: solo (Ải 5 nhà một mình), coop_quick (Chơi nhanh co-op). Bỏ trống = cả hai." },
        "houses": { label: "Số nhà của ca", unit: "nhà", int: true, min: 1, max: 5, help: "Xong nhà này là thắng ca. Đề xuất 2." },
        "quotaMul": { label: "Hệ số chỉ tiêu", items: ["Nhà đầu", "Nhà cuối"], min: 0.1, max: 3, help: "Nhân vào chỉ tiêu thường của nhà đó, nội suy giữa hai số. Đề xuất 0,45 và 0,55 (khoảng một nửa chỉ tiêu thường)." },
        "winOnLastPad": { label: "Thắng khi xong bệ cuối của nhà cuối", help: "Ghi chú cho designer: game luôn thắng khi qua nhà cuối của kế hoạch." },
        "softFail.reviveFree": { label: "Số lần gục đầu tiên được đứng dậy ngay", unit: "lần", int: true, min: 0, max: 5, help: "Lưới an toàn mềm cho người mới. Không phải \"không thể thua\": hết lượt thì gục như thường. Đề xuất 2." },
        "exp": { label: "Tên thí nghiệm (A/B)", help: "Chỉ để ghi nhớ nhánh đo (d1_short_first). Việc chia nhánh làm bằng dữ liệu bên ngoài." }
      }
    },

    endless_seasons: {
      title: "Theme Vô Tận theo tháng",
      blurb: "Mỗi tháng là một mùa Vô Tận (reset lúc 00:00 giờ VN ngày 1). Điền trước kiểu nhà cho các tháng tới; tháng chưa có dòng thì dùng \"Kiểu nhà khoá\" trong Luật chế độ Vô Tận.",
      effect: SERVER + " Không cần bản build mới.",
      rowPattern: { re: "^(\\d{4})-(\\d{2})$", text: "Tháng $2/$1" },
      addRow: { label: "Thêm tháng", placeholder: "VD 2026-12", button: "Thêm tháng", re: "^\\d{4}-(0[1-9]|1[0-2])$", invalid: "Nhập tháng dạng NĂM-THÁNG, ví dụ 2026-12.", exists: "Tháng này đã có dòng rồi.", help: "Gõ năm-tháng (2026-12) rồi bấm Thêm tháng; dòng mới lấy sẵn kiểu nhà của dòng cuối, rồi sửa và lưu." },
      fields: {
        "_id": { label: "Tháng", help: "Dạng NĂM-THÁNG. Giữ nguyên." },
        "houseStyle": { label: "Kiểu nhà của tháng", int: true, min: 17, max: 21, help: "17 Lâu đài vampire, 18 Kim tự tháp Ai Cập, 19 Làng quê Việt Nam, 20 Trạm vũ trụ, 21 Bệnh viện tâm thần." }
      }
    },

    rank_rewards: {
      title: "Thưởng bảng xếp hạng mùa (Vô Tận)",
      blurb: "Thưởng MÙA (tháng), gửi vào Hộp thư khi mùa kết thúc. Mỗi bảng (Một mình / Cùng bạn) có 7 mốc hạng riêng; các mốc cùng bảng không được chồng nhau. Mốc cuối \"Hạng >100\" (Hạng đến = 0, tức trở xuống) chỉ dành cho ai đã vượt ít nhất \"Nhà tối thiểu\" nhà. Xếp hạng theo nhà vượt cao hơn, rồi thời gian ít hơn, rồi tiền nhiều hơn.",
      effect: SERVER + " Không cần bản build mới.",
      rowLabels: {"solo_1_1":"Một mình · Top 1","solo_2_2":"Một mình · Top 2","solo_3_3":"Một mình · Top 3","solo_4_20":"Một mình · Hạng 4–20","solo_21_50":"Một mình · Hạng 21–50","solo_51_100":"Một mình · Hạng 51–100","solo_101_0":"Một mình · Hạng >100","coop_1_1":"Cùng bạn · Top 1","coop_2_2":"Cùng bạn · Top 2","coop_3_3":"Cùng bạn · Top 3","coop_4_20":"Cùng bạn · Hạng 4–20","coop_21_50":"Cùng bạn · Hạng 21–50","coop_51_100":"Cùng bạn · Hạng 51–100","coop_101_0":"Cùng bạn · Hạng >100"},
      fields: {
        "_id": { label: "Mã", help: "Dạng bảng_từ_đến, game tìm theo mã này. Giữ nguyên." },
        "board": { label: "Bảng", help: "solo = Một mình, coop = Cùng bạn. Giữ nguyên." },
        "rankFrom": { label: "Hạng từ", min: 1, int: true, help: "Hạng đầu của mốc (1 = nhất). Không chồng với mốc khác cùng bảng." },
        "rankTo": { label: "Hạng đến", min: 0, int: true, help: "Hạng cuối của mốc, không nhỏ hơn Hạng từ. 0 = trở xuống (không giới hạn)." },
        "minHouse": { label: "Nhà tối thiểu", unit: "nhà", min: 0, int: true, help: "Phải vượt ít nhất ngần này nhà trong mùa mới nhận thưởng mốc này. 0 = không cần." },
        "gold": { label: "Thưởng vàng", unit: "vàng", min: 0, int: true },
        "gem": { label: "Thưởng ngọc", unit: "ngọc", min: 0, int: true }
      }
    },

    endless_rules: {
      title: "Luật chế độ Vô Tận",
      blurb: "Nhà 1–5 chơi như ải thường. Từ nhà 6 trở đi, mỗi nhà thêm một bậc khó nhân cộng dồn lên số của nhà 5, cho tới khi chạm trần. Kiểu nhà khoá ở đây chỉ là theme dự phòng, dùng khi tháng đó chưa có dòng trong bảng Theme Vô Tận theo tháng.",
      effect: RUN,
      fields: {
        "_id": CFG_ID,
        "houseStyle": { label: "Kiểu nhà khoá (dự phòng)", int: true, min: 17, max: 21, help: "Theme dùng khi tháng chưa có dòng trong Theme Vô Tận theo tháng. Phải trùng một kiểu trong bảng Các nhà trong ải: 17 Lâu đài vampire, 18 Kim tự tháp Ai Cập, 19 Làng quê Việt Nam, 20 Trạm vũ trụ, 21 Bệnh viện tâm thần." },
        "levelStep": { label: "Mức độ tăng mỗi nhà", int: true, min: 0, help: "Từ nhà 6, mức độ (level) của nhà tăng thêm bấy nhiêu cho mỗi nhà." },
        "hpGrowth": { label: "Máu quái tăng mỗi nhà", pct: true, min: 0, help: "8% = mỗi nhà từ nhà 6, máu quái nhân thêm 8% so với nhà trước." },
        "dmgGrowth": { label: "Sát thương quái tăng mỗi nhà", pct: true, min: 0, help: "Như trên, áp cho sát thương quái." },
        "quotaGrowth": { label: "Chỉ tiêu giao hàng tăng mỗi nhà", pct: true, min: 0, help: "Như trên, áp cho tiền phải giao." },
        "maxMul": { label: "Trần hệ số", min: 1, help: "Hệ số nhân cộng dồn không vượt số này (4 = tối đa gấp 4 lần nhà 5). Phải từ 1 trở lên." },
        "roomEvery": { label: "Cứ bao nhiêu nhà thêm một phòng", int: true, min: 1, help: "Cứ mỗi bấy nhiêu nhà kể từ nhà 6, nhà thêm một phòng loot chung." },
        "maxExtraRooms": { label: "Số phòng thêm tối đa", unit: "phòng", int: true, min: 0, help: "Trần số phòng thêm so với nhà 5." },
        // Bệ extract thêm theo độ sâu (client EndlessRules, chủ dự án 2026-12). Ô vắng = số mặc định của client.
        "padOn": { def: 1, label: "Vô Tận: thêm bệ extract theo độ sâu", int: true, min: 0, max: 1, help: "1 = càng vào sâu càng có thêm bệ extract trong nhà (cho người chơi nhiều chỗ giao hàng hơn). 0 = chỉ bệ gốc như cũ. Mặc định 1." },
        "padMode": { def: 1, label: "Kiểu thêm bệ", int: true, min: 1, max: 2, help: "1 = xen kẽ với phòng loot thêm: từ nhà bắt đầu, cứ mấy nhà thì thêm 1 phòng, cứ mấy nhà thì thêm bệ, lặp lại; loại nào chạm trần thì bỏ, loại kia giữ nhịp riêng. 2 = song song: phòng loot theo luật cũ, bệ tính riêng mỗi đợt từ nhà bắt đầu. Mặc định 1." },
        "padEvery": { def: 3, label: "Cứ bao nhiêu nhà thêm bệ", unit: "nhà", int: true, min: 1, max: 100, help: "Cứ mỗi bấy nhiêu nhà kể từ nhà bắt đầu thì thêm một đợt bệ. Mặc định 3." },
        "padStep": { def: 1, label: "Mỗi lần thêm bao nhiêu bệ", unit: "bệ", int: true, min: 1, max: 5, help: "Số bệ thêm mỗi đợt. Mặc định 1." },
        "maxExtraPads": { def: 5, label: "Số bệ thêm tối đa", unit: "bệ", int: true, min: 0, max: 5, help: "Trần số bệ thêm so với bệ gốc. 0 = không thêm. Mặc định 5 (tối đa 8 phòng extract trong nhà)." },
        "padFromHouse": { def: 5, label: "Bắt đầu thêm bệ từ nhà", unit: "nhà", int: true, min: 1, max: 200, help: "Nhà nhỏ hơn số này chưa thêm bệ (không bao giờ sớm hơn nhà cuối của ải thường). Mặc định 5." },
        "lootGrowth": { label: "Giá trị đồ tăng mỗi nhà", pct: true, min: 0, max: 1, help: "8% = từ nhà 6, giá trị đồ đặt trong nhà tăng thêm 8% mỗi nhà, như chỉ tiêu. Từ 0% đến 100%." },
        "minHouseSeconds": { label: "Số giây tối thiểu mỗi nhà (chống gian lận)", unit: "giây", int: true, min: 0, help: "Qua nhà nhanh hơn mức này bị coi là gian lận, lượt không được ghi." },
        "fastHouseGrace": { label: "Số nhà được qua nhanh hơn mức trên ở đầu ca", unit: "nhà", int: true, min: 0, help: "Vài nhà đầu ca được phép qua nhanh hơn số giây tối thiểu mà không bị coi là gian lận." },
        // Ca Ải / co-op thường gửi bù sau mất mạng (cloudcode lib/runpay.js lateStart, !197, 2026-12-11). Ô vắng = 1800 của server.
        "offlineStartMaxSec": { def: 1800, label: "Mất mạng lúc vào ca: lùi mốc bắt đầu tối đa", unit: "giây", int: true, min: 0, max: 86400, help: "Ca Ải 5 nhà và co-op thường: người chơi mất mạng lúc vào ca thì lệnh bắt đầu ca nằm chờ trong máy, có mạng lại mới gửi bù cùng các lần qua nhà. Server tính ca bắt đầu từ lúc người chơi bấm thật (lùi mốc), nhưng lùi tối đa ngần này giây và không sớm hơn lúc ca trước kết thúc, nên không ai dồn được giờ chờ. Số nhỏ = ai mất mạng lâu hơn mức này sẽ bị trừ bớt nhà (như trước bản sửa). 0 = không lùi mốc. Số gốc 1800 (30 phút). Server áp ngay, không cần bản mới; Vô Tận và PvP không dùng ô này." },
        "minCoopPlayers": { label: "Số người tối thiểu để chơi Cùng bạn", unit: "người", int: true, min: 1 },
        "maxCoopPlayers": { label: "Số người tối đa để chơi Cùng bạn", unit: "người", int: true, min: 1 },
        "mailDays": { label: "Thư thưởng hết hạn sau … ngày", unit: "ngày", int: true, min: 1, help: "Thư thưởng mùa nằm trong Hộp thư bấy nhiêu ngày rồi hết hạn." },
        "heldTopN": { label: "Giữ thưởng mùa của top … chờ duyệt (chống gian lận)", unit: "hạng", int: true, min: 0, help: "Thư thưởng mùa của hạng 1 tới hạng này bị giữ: người chơi chưa thấy và chưa nhận được cho tới khi admin thả (AC_MAIL_RELEASE) hoặc tới hạn tự thả bên dưới. 0 = không giữ ai." },
        "heldDays": { label: "Tự thả thưởng top sau … ngày", unit: "ngày", int: true, min: 0, help: "Không ai thả thì thư thưởng top tự nhận được sau bấy nhiêu ngày kể từ lúc hết mùa (0 giờ ngày 1, giờ VN). Thư bị giữ được cộng thêm bấy nhiêu ngày vào hạn nhận." },
        "runGoldCap": { label: "Trần vàng cả run Vô Tận một mình", unit: "vàng", int: true, min: 0, help: "Vàng của run Vô Tận một mình không trả từng lần chơi nữa: cộng dồn số nhà đã vượt (× vàng mỗi nhà của run_reward.goldPerHouse.endless_solo) và trả MỘT lần khi bấm CHỐT RUN hoặc khi gục. Tổng một run không vượt số này. Run còn dở lúc hết mùa thì vàng gửi qua hộp thư." },
        "rankedUnlockRuns": { label: "Số ca phải chơi để mở Vô Tận xếp hạng", unit: "ca", int: true, min: 1, help: "Người chơi mới phải hoàn tất ngần này ca thì mới vào được Vô Tận xếp hạng." }
      }
    },

    coop_rules: {
      title: "Luật mạng co-op",
      blurb: "Chọn hệ thống mạng cho phòng co-op. Chỉ áp cho phòng tạo MỚI sau khi lưu; phòng đang mở giữ nguyên hệ thống cũ.",
      effect: SERVER + " Không cần bản build mới.",
      fields: {
        "_id": CFG_ID,
        "netBackend": { label: "Mạng co-op Online của bản web (và app khi ô dưới chọn Relay Unity)", choices: [
          { v: "ngo", label: "Relay Unity (đang chạy)" },
          { v: "rtd", label: "Engine RTD (repo-topdown) — chưa chạy được game này" },
          { v: "steam", label: "Steam (chưa có)" }
        ], help: "Phòng đang mở giữ hệ thống mạng lúc tạo; chỉ phòng tạo sau khi đổi mới dùng giá trị này. Chọn hệ thống chưa chạy được thì phòng mới sẽ không vào được." },
        "appNet": { label: "Mạng co-op Online của bản app", choices: [
          { v: "eos", label: "EOS của Epic (miễn phí, mặc định)" },
          { v: "utp", label: "Relay Unity như web (tốn tiền relay và Vivox)" }
        ], help: "Chỉ bản app (Android, iOS) đọc; bản web luôn dùng Relay Unity. Chuyển sang Relay Unity khi EOS gặp sự cố: người chơi nhận ở lần mở game sau, phòng đang mở giữ nguyên. Thiếu trường = EOS. Bản app chưa có EOS bỏ qua công tắc này. Phòng EOS và phòng Relay Unity không vào chung được bằng mã." },
        "quickFillSeconds": { label: "Giây chờ trước khi bot lấp ghế (Chơi nhanh co-op)", unit: "giây", min: 1, max: 120, int: true, help: "Phòng Chơi nhanh co-op chờ chừng này giây cho người thật vào rồi mới cho bot lấp các ghế còn trống. Client đọc lúc ở sảnh. Thiếu trường = 10." },
        "ftueCoopOpen": { def: true, label: "Người mới vào được co-op (TÌM TRẬN)", help: "true = người chưa xong hướng dẫn xếp đội vẫn vào co-op (QUICK PLAY của sảnh là co-op). false = khoá như cũ. Client và server (RUN_START) đọc cùng ô." },
        "seatHoldSeconds": { label: "Giây giữ ghế cho người rớt mạng giữa ca", unit: "giây", min: 10, max: 600, int: true, help: "Người chơi rớt mạng hay tắt app giữa ca (co-op, Vô Tận, đấu đội): chủ phòng giữ ghế chừng này giây, bot lái thân thay; người đó mở lại app trong hạn thì tự vào lại. Quá hạn thì bot giữ luôn thân và server nhả ghế (thêm 15 s đệm), để người đó ghép trận mới được. Server (LOBBY_HOLD) và client đọc cùng số. Thiếu trường = 90." },
        "loadWaitSeconds": { label: "Giây chờ máy chậm nạp nhà đầu ca", unit: "giây", min: 3, max: 60, int: true, help: "Lúc vào ca co-op, Chơi nhanh, Vô Tận hay đấu đội, cả phòng thấy màn nạp chung (thẻ từng người + thanh %). Cảnh xe tới chỉ chạy khi mọi máy nạp xong, hoặc khi đã chờ chừng này giây; máy chậm hơn thì vào sau. Cần bản build có màn nạp chung (nhánh agent/coop-loading-screen)." },
        "searchAloneSeconds": { label: "Giây chờ khi không ai khác đang tìm trận", unit: "giây", min: 0, max: 60, help: "Người bấm Chơi nhanh co-op, Chơi nhanh Vô Tận hay tìm trận PvP mà server thấy không ai khác đang tìm cùng chế độ (MMK_SEARCHING): bot vào sau chừng này giây. Thiếu trường = 3." },
        "searchHumansSeconds": { label: "Giây chờ người thật khi có người khác đang tìm", unit: "giây", min: 1, max: 10, help: "Có người khác đang tìm cùng chế độ: chờ người thật tối đa chừng này giây rồi bot lấp ghế. Tối đa 10 (chủ dự án 2026-12-04); server và client đều kẹp ở 10. Thiếu trường = 10." },
        "hostAwayGrace": { label: "Giây khách chờ chủ phòng app tạm rời", unit: "giây", min: 10, max: 600, int: true, help: "Chủ phòng trên app xuống nền (nghe điện thoại, đổi app) thì khách thấy \"Chủ phòng đang tạm rời\" và chờ thêm chừng này giây kể từ lúc mất kết nối với chủ (khoảng 30 s sau khi chủ xuống nền), nên đồng hồ khách thấy đếm từ số này cộng 30; chủ quay lại kịp thì ca chạy tiếp, quá thì khách rời ca. Chỉ áp cho phòng EOS của bản app. Thiếu trường = 90." },
        "poseSpeedMul": { label: "Hệ số tốc độ tối đa của khách (chống gian lận)", min: 1, help: "Chủ phòng không cho khách đi nhanh hơn tốc chạy tối đa nhân số này; vượt thì kéo về, không đá khỏi phòng. 1,1 = chừa 10% sai số khung hình." },
        "poseBurstSeconds": { label: "Giây đi dồn được sau lag", unit: "giây", min: 0, help: "Sau một lúc mạng chậm, gói tư thế dồn lại vẫn được nhận tối đa chừng này giây đường đi." },
        "poseRoundPx": { label: "Sai số làm tròn toạ độ", unit: "px", min: 0, help: "Khoảng cộng thêm vào trần quãng đi để không bắt nhầm do làm tròn toạ độ." },
        "intentPerSecond": { label: "Số thao tác mỗi giây của khách", min: 1, int: true, help: "Chủ phòng bỏ thao tác (đánh, dùng đồ…) vượt số này mỗi giây; người bấm nhanh khoảng 10 lần/giây." },
        "intentBurst": { label: "Số thao tác dồn tối đa", min: 1, int: true, help: "Bấm dồn một lúc tối đa chừng này thao tác trước khi bị bỏ." },
        "keyEvery": { label: "Nhịp ảnh chụp đầy đủ", unit: "tick", min: 0, int: true, help: "Cứ chừng này ảnh chụp (15 ảnh/giây) chủ phòng gửi mỗi khách một ảnh đầy đủ để sửa sai lệch; các khách được so le để không dồn cùng lúc. 450 = 30 giây. 0 = tắt." },
        "chargeSlackSeconds": { label: "Dung sai sạc của khách", unit: "giây", min: 0, help: "Mức sạc khách khai chỉ được nhận tối đa bằng thời gian chủ phòng đếm từ lúc bắt đầu sạc cộng số giây này; bù độ trễ giữa hai thao tác và cú chạm nhanh." },
        "stamGraceSeconds": { label: "Ân hạn thể lực của khách", unit: "giây", min: 0, help: "Thể lực khách đã cạn quá chừng này giây thì tư thế khai nước rút chỉ được đi tốc độ đi bộ; hai bên tính thể lực lệch nhịp nên cần chừa chút." },
        "noiseWindowSeconds": { label: "Cửa sổ đo tiếng động", unit: "giây", min: 0, help: "Chủ phòng đo quãng thân khách đã đi trong khoảng này để so với cần gạt khách khai; hai khoảng liền nhau lệch mới tính." },
        "noiseQuietSeconds": { label: "Giây nghỉ đo tiếng động sau khi bị hất", unit: "giây", min: 0, help: "Sau khi khách bị đau hay hất tung, chừng này giây không đo tiếng động (cú hất đi về khách rồi mới về lại tư thế)." },
        "buySlackTiles": { label: "Dung sai khoảng cách khi mua", unit: "ô", min: 0, help: "Khách mua hàng chỉ được nhận khi thân khách cách nút thanh toán không quá bán kính bước lên nút cộng chừng này ô." },
        "relayCapKBPerMin": { label: "Trần byte chủ phòng gửi (KB/phút, 0 = tắt)", unit: "KB/phút", min: 0, max: 100000, int: true, help: "Chủ phòng gửi ảnh chụp cho các khách tối đa bấy nhiêu KB mỗi phút, chia đều cho các khách; vượt trần thì khối ít gấp để nhịp sau và log cảnh báo relay-budget. 1024 = 1 MB/phút. 0 = tắt." },
        "relayCapBurstSeconds": { label: "Độ dồn cho phép", unit: "giây", min: 0.2, max: 10, help: "Cho dồn tối đa bấy nhiêu giây ngân sách trong một lúc." },
        "localStun": { label: "Máy STUN để nhận ra cùng mạng (Local)", help: "Địa chỉ STUN để máy hỏi IP công cộng của mình, dùng nhận ra những máy cùng mạng khi liệt kê phòng Local. Nhiều địa chỉ cách nhau dấu phẩy, ví dụ stun:stun.l.google.com:19302. Để trống = không lọc cùng mạng, chỉ vào được bằng mã phòng." },
        "localIce": { label: "Máy ICE cho kết nối Local, trống = chỉ cùng mạng", help: "Các địa chỉ ICE (STUN/TURN) cho phòng Local (web và app), cách nhau dấu phẩy. Trống = chỉ nối được các máy cùng mạng; có địa chỉ thì nối được cả máy khác mạng nhưng có thể tốn băng thông TURN." }
      }
    },

    modes: {
      title: "Bật / tắt chế độ chơi",
      blurb: "Tắt một chế độ thì thẻ của nó ở màn chọn chế độ hiện COMING SOON, người chơi bấm vào chỉ thấy thông báo COMING SOON. Ải 5 nhà luôn mở vì màn hướng dẫn chạy trên nó.",
      effect: "Người chơi thấy ở lần mở game sau (DEV trễ tối đa 60 giây), không cần bản build mới.",
      rowLabels: { coop: "Chơi với bạn", pvp: "Đấu đội 5v5", endless_solo: "Vô tận một mình", endless_coop: "Vô tận cùng bạn" },
      fields: {
        "_id": ID,
        "open": { label: "Mở cho người chơi", help: "Tắt = thẻ hiện COMING SOON, không vào được." },
        "order": { label: "Thứ tự trong danh sách", int: true, min: 0, max: 99, help: "Số nhỏ đứng trước. Thiếu trường = thứ tự sẵn trong game." },
        "featured": { label: "Chế độ đề cử", help: "Bật = thẻ có nhãn RECOMMENDED, to hơn một chút, và là lựa chọn sẵn cho người chưa từng tự chọn chế độ. Nên bật đúng một chế độ." },
        "lobbyUnlockRuns": { label: "Số ca để mở nút ở sảnh", int: true, min: 0, max: 1000, unit: "ca", help: "Chỉ có ở Chơi với bạn. Người mới chỉ thấy nút TÌM TRẬN; chơi xong đủ số ca này thì ô CHỌN CHẾ ĐỘ và nút PHÒNG RIÊNG mở kèm hiệu ứng. 0 = thấy đủ nút ngay." },
        "unlockRuns": { label: "Số ca phải chơi để mở Đấu đội", int: true, min: 0, max: 1000, unit: "ca", help: "Chơi đủ số ca này thì thẻ Đấu đội 3v3 mở; 0 = mở ngay." },
        "localOpen": { label: "Local (cùng Wi-Fi)", help: "Chỉ có ở Chơi với bạn. Tắt = người chơi không chọn được Local; Online vẫn theo công tắc Online. Thiếu trường = mở." },
        "fakeOnline": { label: "Giả online (1 người + 9 bot)", help: "Bật = bấm TÌM TRẬN 5v5 hiện màn tìm trận giả rồi vào trận offline với 9 bot; không cần Relay hay UGS, công tắc Online ở Chơi với bạn (và tab Chi phí dịch vụ) không đóng được. Tắt = tìm trận online thật. Chỉ có tác dụng khi Mở cho người chơi đang bật. Bản game cũ hơn bản có tính năng này bỏ qua công tắc." },
        "fake": { label: "Màn tìm trận giả", help: "Chỉ dùng khi Giả online bật." },
        "fake.queueMin": { label: "Đủ người sớm nhất", unit: "giây", min: 0, max: 120, help: "Ghế lấp đủ 10/10 vào một lúc ngẫu nhiên giữa số này và số muộn nhất." },
        "fake.queueMax": { label: "Đủ người muộn nhất", unit: "giây", min: 0, max: 120, help: "Không nhỏ hơn số sớm nhất." },
        "fake.estimate": { label: "Ước tính hiện ra", unit: "giây", min: 0, max: 120, help: "Số hiện ở dòng \"Ước tính\" trên màn tìm trận." },
        "fake.fullHold": { label: "Giữ chữ \"Đủ người!\"", unit: "giây", min: 0, max: 10, help: "Đủ 10/10 thì chữ \"Đủ người!\" đứng chừng này giây trước màn đối đầu." },
        "fake.countdown": { label: "Đếm ngược màn đối đầu", unit: "giây", int: true, min: 1, max: 10, help: "Màn đối đầu đếm lùi từ số này (3 = 3-2-1) rồi vào trận." },
        "fake.pingMin": { label: "Ping thấp nhất", unit: "ms", int: true, min: 0, max: 999 },
        "fake.pingMax": { label: "Ping cao nhất", unit: "ms", int: true, min: 0, max: 999, help: "Ping hiện cạnh mỗi người là số ngẫu nhiên giữa ping thấp nhất và số này." },
        "fake.levelFloor": { label: "Cấp giữa tối thiểu của bot", unit: "cấp", int: true, min: 1, max: 999, help: "Bot rải quanh cấp người chơi, nhưng người chơi cấp thấp hơn số này thì bot rải quanh số này (người mới không gặp toàn bot cấp 1). Từng bot vẫn có thể lệch xuống dưới, không dưới cấp 1." },
        "fake.levelSpread": { label: "Cấp bot lệch quanh cấp người chơi", unit: "cấp", int: true, min: 0, max: 100, help: "Cấp bot = cấp giữa ± tối đa 1,5 lần số này, dồn về gần cấp giữa." },
        "fake.names": { label: "Tên bot giả", lines: 4, help: "Các tên cách nhau dấu phẩy, bot lấy ngẫu nhiên trong danh sách này. Để trống = dùng danh sách có sẵn trong game." },
        "score": { label: "Bảng xếp hạng cuối trận", help: "Điểm mỗi người = tiền × tiền mang lên bệ + hạ gục × số hạ gục + hỗ trợ × số hỗ trợ − gục × số lần gục. MVP = điểm cao nhất của phe thắng (hoà: cả trận). Thiếu khối này = game dùng số mặc định." },
        "score.money": { label: "Điểm mỗi 1 tiền mang lên bệ", min: 0, help: "Nhân với tiền mang lên bệ. 0,01 = 100 tiền được 1 điểm." },
        "score.kill": { label: "Điểm mỗi hạ gục", unit: "điểm", min: 0 },
        "score.assist": { label: "Điểm mỗi hỗ trợ", unit: "điểm", min: 0 },
        "score.death": { label: "Điểm trừ mỗi lần gục", unit: "điểm", min: 0, help: "Số dương, game trừ đi. 1 = mỗi lần gục mất 1 điểm." },
        "score.assistWindow": { label: "Cửa sổ hỗ trợ", unit: "giây", min: 0.1, max: 60, help: "Ai gây đòn lên nạn nhân trong ngần ấy giây trước khi nó gục (mà không phải người hạ) được 1 hỗ trợ. Lớn hơn 0, tối đa 60." },
        "bots": { label: "Bot đấu đội", help: "Cách bot hai phe vác đồ, đánh người, bấm chiêu và chơi trên đấu trường. Thiếu khối này = game dùng số mặc định (bằng số đang hiện). Ngoài Đấu đội 5v5 bot dùng số cũ riêng." },
        "bots.fumblePerSec": { label: "Xác suất tuột tay mỗi giây khi vác", min: 0, max: 1, help: "0..1. 0,01 = mỗi giây có 1% bot buông món đang vác." },
        "bots.regrabDelay": { label: "Chờ nhặt lại món vừa tuột", unit: "giây", min: 0, max: 10, help: "Tuột tay rồi, ngần này giây sau bot nhặt lại đúng món ấy." },
        "bots.carryDither": { label: "Xác suất đứng ngẩn khi vác", min: 0, max: 1, help: "0..1, mỗi nhịp nghĩ. 0 = bot đang vác đồ không bao giờ đứng ngẩn." },
        "bots.swingArc": { label: "Góc mặt tới là vụt", unit: "độ", min: 1, max: 180, help: "Bot chỉ vụt khi mặt đã quay tới trong ngần này độ quanh hướng nó định vụt." },
        "bots.aimErrDeg": { label: "Độ lệch nhát vụt tối đa", unit: "độ", min: 0, max: 90, help: "Mỗi nhát lệch tối đa ngần này độ khỏi chỗ bot thấy người kia, nhân thêm hệ số tay ngắm của từng bot." },
        "bots.aimLag": { label: "Độ trễ ngắm", unit: "giây", min: 0, max: 2, help: "Chỗ bot thấy người kia bám theo chỗ thật trễ chừng này; người kia lách hay lùi kịp thì nhát vụt trượt." },
        "bots.strafeFlipMin": { label: "Đổi chiều đi vòng sớm nhất", unit: "giây", min: 0.05, max: 30, help: "Lúc chờ hồi nhát bot đi vòng quanh người kia, cứ khoảng giữa số này và số muộn nhất thì đổi chiều. Không lớn hơn số muộn nhất." },
        "bots.strafeFlipMax": { label: "Đổi chiều đi vòng muộn nhất", unit: "giây", min: 0.05, max: 30 },
        "bots.backstepChance": { label: "Xác suất lùi một bước sau mỗi nhát", min: 0, max: 1, help: "0..1." },
        "bots.retreatHp": { label: "Máu bắt đầu rút lui", min: 0, max: 1, help: "0..1, phần máu tối đa. Tay không và máu dưới mức này (nhân hệ số cẩn thận) thì rút về đồng đội hoặc bệ." },
        "bots.retreatExitHp": { label: "Máu thôi rút lui", min: 0, max: 1, help: "0..1. Phải lớn hơn mức bắt đầu rút, không thì bot lật qua lại giữa đánh và rút." },
        "bots.retreatMaxT": { label: "Rút lui tối đa", unit: "giây", min: 0, max: 60, help: "Thôi rút sau ngần này giây dù máu chưa hồi." },
        "bots.castReactMin": { label: "Chờ bấm chiêu ngắn nhất", unit: "giây", min: 0, max: 10, help: "Từ lúc chiêu vừa đáng bấm tới lúc bấm, bốc ngẫu nhiên giữa số này và số dài nhất. Không lớn hơn số dài nhất." },
        "bots.castReactMax": { label: "Chờ bấm chiêu dài nhất", unit: "giây", min: 0, max: 10 },
        "bots.teamCastGap": { label: "Giãn cách bấm chiêu với đồng đội", unit: "giây", min: 0, max: 60, help: "Đồng đội trong 8 ô vừa bấm cùng chiêu chưa quá ngần này giây thì bot chưa bấm." },
        "bots.lootMemoryT": { label: "Nhớ món bao lâu", unit: "giây", min: 0, max: 600, help: "Phe bot còn nhớ vị trí một món ngần này giây sau lần cuối có người phe ấy thấy nó. Có người cầm món lên thì cả hai phe quên ngay. Chỉ dùng ở đấu trường." },
        "bots.freeDither": { label: "Xác suất đứng ngẩn khi tay không", min: 0, max: 1, help: "0..1, mỗi nhịp nghĩ. Chỉ dùng ở đấu trường." },
        "bots.wpPauseMin": { label: "Đứng nhìn quanh ngắn nhất", unit: "giây", min: 0, max: 10, help: "Ở mỗi điểm canh vùng giữa bot đứng nhìn quanh một lúc, bốc ngẫu nhiên giữa số này và số dài nhất. Không lớn hơn số dài nhất." },
        "bots.wpPauseMax": { label: "Đứng nhìn quanh dài nhất", unit: "giây", min: 0, max: 10 },
        "bots.wpRing": { label: "Bán kính vòng điểm canh", min: 0, max: 1, help: "0..1. Tám điểm canh nằm trên vòng quanh tâm vùng giữa; bán kính = phần này của nửa bề ngang / cao vùng giữa." },
        "bots.coverR": { label: "Tầm tìm chỗ nấp", unit: "ô", min: 0, max: 6, help: "Bot tìm chỗ nấp (sau một ô tường hay đồ, khuất người kia) trong tầm này lúc chờ hồi nhát hoặc lúc rút." },
        "bots.coverChance": { label: "Xác suất đi nấp sau mỗi nhát", min: 0, max: 1, help: "0..1. Đi nấp thay vì lùi hay đi vòng, nếu có chỗ nấp." },
        "bots.chaseCarrierR": { label: "Tầm đuổi người đang vác đồ", unit: "ô", min: 0, max: 30, help: "Bot tay không thấy người phe kia đang vác đồ trong tầm này (thấy được, không tường chắn) thì đuổi đánh. Tầm vào đánh thường là 5 ô." },
        "bots.idleThink": { label: "Chờ tối đa khi rảnh việc", unit: "giây", min: 0, max: 5, help: "Bot tay không, không có việc, chờ nhiều nhất ngần này giây trước khi nghĩ việc kế." },
        "bots.brains": { label: "Kiểu não bot", cols: ["id", "weight", "jobs.loot", "jobs.hunt", "jobs.chase", "jobs.escort", "jobs.hold", "jobs.foe", "jobs.retreat", "traits.aggression", "traits.caution", "traits.aim"],
          add: { button: "+ Thêm kiểu não", item: { weight: 1, jobs: { loot: 1, hunt: 1, chase: 1, escort: 1, hold: 1, foe: 1, retreat: 1 }, traits: { aggression: 0, caution: 0, aim: 0 } } },
          help: "Mỗi bot đấu trường bốc ngẫu nhiên một kiểu não theo Tỉ lệ bốc, từ hạt trận (cùng trận cùng bot thì cùng kiểu). Mỗi nhịp nghĩ bot chấm mọi việc làm được rồi nhân hệ số của việc ấy, làm việc điểm cao nhất. 1 = như bot chung, 0 = không bao giờ chọn việc đó, 2 = gấp đôi. Thiếu danh sách = game dùng năm kiểu có sẵn." },
        "bots.brains.*": { label: "Kiểu não" },
        "bots.brains.*.id": { label: "Mã kiểu não", re: "^[a-z0-9_]{1,40}$", unique: true, invalid: "Mã chỉ gồm chữ thường không dấu, số và dấu _, tối đa 40 ký tự.", help: "Mã riêng, không trùng. Công cụ đo và nhãn gỡ lỗi in mã này." },
        "bots.brains.*.weight": { label: "Tỉ lệ bốc", min: 0, max: 100, help: "Kiểu này được bốc theo tỉ lệ số này trên tổng. 0 = không bot nào mang kiểu này." },
        "bots.brains.*.jobs.loot": { label: "Nhặt đồ", min: 0, max: 10, help: "Hệ số việc nhặt đồ: đi lấy món phe mình đã thấy, kéo phụ món đồng đội đang kéo." },
        "bots.brains.*.jobs.hunt": { label: "Săn người", min: 0, max: 10, help: "Hệ số việc săn người: đi tìm người phe kia phe mình biết chỗ (chỗ đông người điểm cao hơn); cũng nới tầm vào đánh và cho vào đánh cả khi phe kia đông hơn." },
        "bots.brains.*.jobs.chase": { label: "Đuổi người vác", min: 0, max: 10, help: "Hệ số việc đuổi người vác: chặn đầu người phe kia đang vác đồ trên đường nó về bệ; cũng nới tầm đuổi người vác." },
        "bots.brains.*.jobs.escort": { label: "Hộ tống", min: 0, max: 10, help: "Hệ số việc hộ tống: đứng sát đồng đội đang vác, phía người phe kia; lúc hộ tống chỉ đánh kẻ áp sát người vác." },
        "bots.brains.*.jobs.hold": { label: "Giữ nửa nhà", min: 0, max: 10, help: "Hệ số việc giữ nửa nhà: đi các điểm canh ở nửa vùng giữa phía bệ mình." },
        "bots.brains.*.jobs.foe": { label: "Đánh quái", min: 0, max: 10, help: "Hệ số việc đánh quái: đi đánh quái vùng giữa thấy được; cũng làm bot bị quái dí quay lại đánh sớm hơn." },
        "bots.brains.*.jobs.retreat": { label: "Rút lui", min: 0, max: 10, help: "Hệ số việc rút lui: máu thấp mà người phe kia ở gần thì lui về đồng đội / bệ; cũng nâng mức máu bắt đầu rút." },
        "bots.brains.*.traits.aggression": { label: "Lệch hăng", min: -1, max: 1, help: "Cộng vào độ hăng ngẫu nhiên (0..1) của bot: hăng thì vào đánh xa hơn, ngẩn ít hơn. Kẹp trong 0..1 sau khi cộng." },
        "bots.brains.*.traits.caution": { label: "Lệch cẩn thận", min: -1, max: 1, help: "Cộng vào độ cẩn thận: cẩn thận thì rút ở mức máu cao hơn. Kẹp trong 0..1 sau khi cộng." },
        "bots.brains.*.traits.aim": { label: "Lệch tay ngắm", min: -1, max: 1, help: "Cộng vào tay ngắm: cao thì nhát vụt lệch ít hơn. Kẹp trong 0..1 sau khi cộng." },
        "bots.traits": { label: "Tính nết từng bot (tầm hệ số)", help: "Mỗi bot có ba tính nết ngẫu nhiên (hăng, cẩn thận, tay ngắm), mỗi tính chọn một hệ số trong tầm dưới đây. 1 = giữ nguyên số ở trên. Mỗi cặp không để hệ số nhỏ nhất lớn hơn hệ số lớn nhất." },
        "bots.traits.engageMin": { label: "Tầm vào đánh, hệ số nhỏ nhất", min: 0.1, max: 3, help: "Hệ số 0,1..3 nhân tầm vào đánh. Bot ít hăng nhất lấy số này." },
        "bots.traits.engageMax": { label: "Tầm vào đánh, hệ số lớn nhất", min: 0.1, max: 3, help: "Bot hăng nhất lấy số này." },
        "bots.traits.reactMin": { label: "Nhịp ngẩn trước khi lao vào, hệ số nhỏ nhất", min: 0, max: 5, help: "Hệ số 0..5. Bot hăng nhất lấy số này." },
        "bots.traits.reactMax": { label: "Nhịp ngẩn trước khi lao vào, hệ số lớn nhất", min: 0, max: 5 },
        "bots.traits.retreatMin": { label: "Máu rút lui, hệ số nhỏ nhất", min: 0, max: 5, help: "Hệ số 0..5 nhân Máu bắt đầu rút lui. Bot liều nhất lấy số này." },
        "bots.traits.retreatMax": { label: "Máu rút lui, hệ số lớn nhất", min: 0, max: 5, help: "Bot cẩn thận nhất lấy số này." },
        "bots.traits.aimMin": { label: "Độ lệch nhát vụt, hệ số nhỏ nhất", min: 0, max: 5, help: "Hệ số 0..5 nhân Độ lệch nhát vụt tối đa. Bot ngắm giỏi nhất lấy số này." },
        "bots.traits.aimMax": { label: "Độ lệch nhát vụt, hệ số lớn nhất", min: 0, max: 5, help: "Bot ngắm tệ nhất lấy số này." },
        "bots.redropCooldown": { label: "Để yên món vừa buông, theo lý do", help: "Số giây bot để yên món nó vừa buông, tuỳ lý do buông. Tuột tay không có ở đây (nhặt lại ngay). Tia đứt và bệ không nhận thì cả hai phe để yên món ấy chừng đó giây." },
        "bots.redropCooldown.snap": { label: "Tia đứt", unit: "giây", min: 0, max: 120 },
        "bots.redropCooldown.pad": { label: "Bệ không nhận", unit: "giây", min: 0, max: 120 },
        "bots.redropCooldown.flee": { label: "Bỏ chạy", unit: "giây", min: 0, max: 120 },
        "bots.redropCooldown.fight": { label: "Buông để đánh", unit: "giây", min: 0, max: 120 },
        "bots.redropCooldown.rescue": { label: "Buông để cứu đồng đội", unit: "giây", min: 0, max: 120 },
        "bots.redropCooldown.down": { label: "Bị hạ gục", unit: "giây", min: 0, max: 120 },
        "bots.redropCooldown.grab": { label: "Bị người kia giật", unit: "giây", min: 0, max: 120 },
        "mmk": { label: "Ghép trận Đấu đội", help: "Thời gian chờ ghép và cỡ đội." },
        "mmk.waitSec": { label: "Chờ ghép trước khi bot lấp chỗ", unit: "giây", min: 0, max: 600, help: "Sau ngần này giây chưa đủ người thật thì bot lấp các ghế còn trống." },
        "mmk.teamSize": { label: "Số người mỗi đội", int: true, min: 1, max: 10, unit: "người" },
        "arena": { label: "Đấu trường dựng tay", help: "Số cho các bố cục ở bảng Bố cục đấu trường 5v5. Loot và quái chỉ nằm ở vùng giữa để hai phe giành nhau. Thiếu khối này = game dùng số mặc định." },
        "arena.lootCount": { label: "Số món loot giữa sân lúc vào trận", int: true, min: 0, max: 200, unit: "món", help: "Bốc ngẫu nhiên trong vùng giữa lúc dựng trận; cũng là trần số món vùng giữa giữ được." },
        "arena.respawnMode": { label: "Luật mọc bù món", choices: [
          { v: "broken", label: "Chỉ mọc bù món vỡ" }, { v: "empty", label: "Luật cũ: mọc khi chỗ trống" }
        ], help: "Chỉ mọc bù món vỡ = món bị mang đi hẳn không mọc lại; luật cũ = chỗ nào trống thì mọc món mới." },
        "arena.chestCount": { label: "Số rương trên đấu trường", int: true, min: 0, max: 100, unit: "cái" },
        "arena.safeCount": { label: "Số két trên đấu trường", int: true, min: 0, max: 100, unit: "cái" },
        "arena.respawnDelay": { label: "Chờ trước khi mọc bù", unit: "giây", min: 0, max: 600, help: "Sau khi một món vùng giữa bị mang đi hẳn, ngần này giây sau mọc món thay ở một ô giữa trống, ngoài nón đèn của mọi người." },
        "arena.foeCount": { label: "Số quái to trên đấu trường", int: true, min: 1, max: 100, unit: "con", help: "Chỉ quái to (Kẻ húc, Kẻ truy lùng, Xác ướp)." }
      },
      // Extra switches under the coop row. Online is not an md_modes field: it is cd_cost_guard/relay.forceClosed, inverted.
      reach: {
        row: "coop",
        online: { label: "Online", help: "Qua Unity Relay (tốn tiền). Tắt cũng đóng Đấu đội 5v5 và Vô tận cùng bạn; có hiệu lực sau khoảng 20 giây. Lưu ngay khi bấm, cùng dữ liệu với tab Chi phí dịch vụ." },
        local: { label: "Local", help: "Cùng Wi-Fi, qua WebRTC, không dùng Relay hay Vivox. Bấm Lưu như các ô khác." },
        loading: "Đang tải Online…",
        saved: "Đã lưu Online"
      },
      // fakeOnline + fake + score show in their own row under pvp instead of grid columns.
      fakeRow: "pvp"
    },
    pvp_maps: {
      title: "Bố cục đấu trường 5v5",
      blurb: "Mỗi dòng là một bố cục đấu trường dựng tay của Đấu đội 5v5; mỗi trận game bốc một bố cục từ các dòng đang mở. Ở đây chỉ bật / tắt từng bố cục và chọn theme nó được bốc cùng. Sơ đồ ô (rows) và chú giải (legend) chỉ xem, vì sửa tay dễ phá đối xứng tâm: sửa trong gamespark-config/pvp_maps.json rồi đồng bộ.",
      effect: "Người chơi thấy ở lần mở game sau (DEV trễ tối đa 60 giây); bản game cũ hơn bản có bảng này dùng bố cục dựng sẵn trong code.",
      rowLabels: { nga_tu: "Ngã tư", phao_dai: "Pháo đài", ban_co: "Bàn cờ", classic: "Cổ điển" },
      fields: {
        "_id": ID,
        "open": { label: "Mở cho lượt bốc", help: "Tắt = bố cục này không vào lượt bốc. Tắt hết thì game dùng bố cục dựng sẵn." },
        "themes": { label: "Theme được bốc cùng", help: "Các khoá theme bố cục này được ghép: vampire, pyramid, vietnam, spacestation, asylum. Gõ sai khoá thì không lưu được." },
        "themes.*": { label: "Theme" },
        "rows": { label: "Sơ đồ ô (chỉ xem)", readonly: true, help: "Mỗi ký tự là một ô theo chú giải bên dưới; đối xứng tâm, viền là tường." },
        "legend": { label: "Chú giải ký tự (chỉ xem)", readonly: true, help: "wall = tường, floor = sàn ngoài, mid = sàn vùng giữa, foe = chỗ quái (cũng là vùng giữa), prop:room / block / tall / small = đồ của theme." }
      }
    },
    // Not an md_ table: runtime collection cd_cost_guard, one doc per paid service, saved through gs-design "guard_save".
    history: { title: "Lịch sử chỉnh sửa" },
    chat_mod: { title: "Chat chung: cấm chat" },
    cost_guard: {
      title: "Chi phí dịch vụ",
      blurb: "Đặt mức chi tối đa mỗi tháng (USD) cho dịch vụ trả tiền theo lượng dùng. Ước tính vượt mức thì người chơi mới không vào được tính năng dùng dịch vụ đó.",
      effect: "Ngay ở lượt hỏi cổng kế tiếp của người chơi, không cần deploy (trang này sửa GameSpark DEV). Bảng chưa có dòng nào thì dịch vụ đó không bị canh (luôn mở).",
      note: "Đóng khi ước tính vượt ngưỡng; phòng đang chơi vẫn chạy tiếp nên hoá đơn có thể nhỉnh hơn ngưỡng.",
      noMeter: "chưa có số đo tháng này",
      stale: "chưa có người dùng gần đây hoặc bộ đếm đứng",
      why: { forced: "đóng tay", cap: "chạm ngưỡng" },
      services: {
        relay: { title: "Unity Relay", blocks: "Chặn tạo / tìm trận / vào phòng co-op mọi chế độ. Người đang trong phòng và Rejoin không bị chặn." },
        vivox: { title: "Vivox", blocks: "Chặn đăng nhập Vivox (chat chữ và voice co-op). Người đã đăng nhập giữ nguyên." }
      },
      fields: {
        capUsd: { label: "Ngưỡng đóng (USD / tháng)", help: "Ước tính tháng này vượt số này thì đóng. 0 = đóng ngay khi vượt phần miễn phí." },
        forceClosed: { label: "Đóng tay", help: "Bật = đóng dịch vụ ngay, bất kể chi phí." },
        reserve: { label: "Dự phòng (người)", help: "Cộng thêm vào lượng đang dùng khi xét cổng, bù độ trễ đo 1 đến 2 phút." },
        perGiB: { label: "Giá mỗi GiB (USD)" },
        freeGiBPerCcu: { label: "GiB miễn phí mỗi CCU" },
        freeGiBCap: { label: "Trần GiB miễn phí" },
        perCcu: { label: "Giá mỗi CCU (USD)" },
        freeCcu: { label: "CCU miễn phí" },
        overheadBytes: { label: "Byte đệm mỗi gói", help: "Cộng vào mỗi gói nhận để bù phần đầu gói mà client không thấy." },
        bytesFactor: { label: "Hệ số byte", help: "Nhân với tổng byte đo được; 1 = đo sao dùng vậy." },
        freePcu: { label: "PCU miễn phí" },
        stepPcu: { label: "Số PCU mỗi bậc" },
        perStep: { label: "Giá mỗi bậc (USD)" }
      },
      price: "Giá đơn vị (theo bảng giá nhà cung cấp)"
    },
    // Not an md_ table: runtime collection cd_client_gate, one doc "default", saved through gs-design "gate_save".
    client_gate: {
      title: "Phát hành & bảo trì",
      blurb: "Bật bảo trì khi cần đóng game, và đặt bản thấp nhất còn được vào game cho từng nền tảng: người chơi bản cũ hơn thấy bảng \"Cập nhật\" và không vào được.",
      effect: "Trong khoảng 30 giây ở lượt đăng nhập, vào ca hay vào phòng kế tiếp của người chơi, không cần deploy (trang này sửa GameSpark DEV).",
      missing: "Chưa có dòng điều khiển trên GameSpark nên cổng đang tắt: không bảo trì, bản nào cũng vào được. Lưu lần đầu sẽ tạo nó.",
      onNote: "Đang bảo trì: người chơi (trừ tester) không đăng nhập, không vào ca, không vào phòng được. Ca đang chơi vẫn chơi hết và lưu được.",
      confirmOn: "Bật bảo trì? Người chơi (trừ tester) sẽ không vào được game cho tới khi tắt.",
      maint: {
        title: "Bảo trì",
        on: { label: "Bảo trì", help: "Lưu ngay khi bấm, cùng lời nhắn và giờ đang gõ bên dưới. Bật thì hỏi lại trước." },
        message: { label: "Lời nhắn cho người chơi", help: "Hiện trong bảng bảo trì của game. Tối đa 300 ký tự." },
        until: { label: "Dự kiến xong lúc", help: "Không bắt buộc, chỉ để hiện cho người chơi; tắt bảo trì vẫn phải bấm tay. Nhập theo giờ máy bạn, lưu dưới dạng UTC." },
        save: "Lưu lời nhắn",
        saved: { on: "Đã bật bảo trì", off: "Đã tắt bảo trì", msg: "Đã lưu lời nhắn bảo trì" },
        status: { on: "Đang bảo trì", off: "Mở" }
      },
      net: {
        title: "Bảo trì mạng",
        note: "Khoá riêng từng đường mạng co-op với lý do bảo trì: Co-op Online, Co-op Vô Tận và PvP bị khoá; Co-op Local và chơi một mình vẫn mở.",
        ids: {
          eos: { label: "EOS (Epic Online Services)", help: "Phòng co-op Online trên app." },
          utp: { label: "Netcode (Unity Relay)", help: "Co-op trên web và đường dự phòng của app." }
        },
        on: { label: "Bảo trì", help: "Chỉ có hiệu lực sau khi bấm Lưu. Bật thì hỏi lại trước." },
        message: { label: "Lời nhắn cho người chơi", help: "Hiện làm lý do khoá chế độ. Tối đa 300 ký tự." },
        until: { label: "Dự kiến xong lúc", help: "Không bắt buộc, chỉ để hiện cho người chơi; tắt bảo trì vẫn phải bấm tay. Nhập theo giờ máy bạn, lưu dưới dạng UTC." },
        confirmOn: "Bật bảo trì mạng cho {names}? Các chế độ co-op và PvP dùng đường này sẽ bị khoá cho tới khi tắt.",
        save: "Lưu bảo trì mạng",
        saved: "Đã lưu bảo trì mạng"
      },
      build: {
        title: "Bản tối thiểu",
        note: "Bản thấp hơn số này không vào được game. 0 = không chặn. Đặt bất kỳ ô nào lớn hơn 0 thì bản game cũ chưa gửi số bản (mọi nền tảng) cũng bị chặn.",
        min: { label: "Bản thấp hơn số này không vào được game" },
        platforms: {
          webgl: { label: "Web (WebGL)", help: "Số bản web = số commit lúc build. Không được lớn hơn bản web đang có trên hub." },
          android: { label: "Android", help: "Số bản = số pipeline CI (versionCode)." },
          ios: { label: "iOS", help: "Số bản = số pipeline CI (CFBundleVersion)." }
        },
        hub: { label: "Bản web trên hub", none: "chưa có (bỏ qua kiểm tra)", loading: "đang đọc…" },
        overHub: "Web: bản tối thiểu {min} lớn hơn bản web đang có trên hub ({hub}), mọi người chơi web sẽ bị chặn. Phát hành bản web mới lên hub trước.",
        stores: {
          android: { label: "Link Google Play", help: "Nút Cập nhật trên Android mở link này." },
          ios: { label: "Link App Store", help: "Nút Cập nhật trên iOS mở link này." }
        },
        save: "Lưu",
        saved: "Đã lưu bản tối thiểu"
      }
    }
  };
})();
