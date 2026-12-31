/*
 * Bản PC tải về (trang downloads.html). Mỗi dòng là một file zip trên GitHub Releases của repo
 * công khai poke5121999-art/hub-downloads, một tag cho mỗi bản build.
 *
 *   game:     id trong data/games.js (lấy tên, ảnh, màu)
 *   platform: "windows-x64"
 *   version:  commit / build id của bản đó
 *   url:      link tải thẳng file zip (releases/download/<tag>/<file>)
 *   bytes:    kích thước file zip
 *   sha256:   để người tải tự kiểm file
 *   date:     ngày phát hành (YYYY-MM-DD)
 *   note:     { vi, en } một câu: bản này là gì, chạy thế nào
 *
 * Bản mới của cùng game: thêm dòng lên trên, giữ dòng cũ (trang hiện bản mới nhất trước).
 */
window.HUB_DOWNLOADS = [
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.1989 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.1989/BooHaul-Android-0.3.1989-431f7839.apk",
    bytes: 198096948,
    sha256: "dcaf619653139a9520b1ab20614823ba217e48dfaea6ad78ce5f7e727387774f",
    date: "2026-12-31",
    note: {
      vi: "Boo Haul 0.3.1989 bản thử DEV cho Android (431f7839), gói com.bf.boohaul.dev, cài song song với bản store, chạy server DEV. Mọi người phải cập nhật cùng lúc: bản này không vào chung phòng với 0.3.1885.",
      en: "Boo Haul 0.3.1989 DEV test build for Android (431f7839), package com.bf.boohaul.dev, installs next to the store app, uses the DEV server. Everyone must update at the same time: this build cannot join rooms with 0.3.1885."
    }
  },
  {
    game: "repo2d-unity",
    platform: "ios",
    version: "0.3.1989 DEV",
    url: "https://b.hlo.vn/builds/repo/ios/dev/20261231T114430Z-v0.3.1989-431f7839.html",
    bytes: 186224438,
    sha256: "8fc248ebdb31302b3613ebd8c2840b2d45c402f39a8c244d9ef8964cfe7c9740",
    date: "2026-12-31",
    note: {
      vi: "Boo Haul 0.3.1989 bản thử DEV cho iPhone (431f7839), chạy server DEV. Nút tải mở trang cài đặt: mở bằng Safari. CHÚ Ý: bản này ĐÈ lên app Boo Haul từ App Store trên máy (cùng mã gói), và chỉ cài được trên iPhone đã đăng ký thử. Máy hỏi đăng nhập hay báo không tải được thì hỏi nhóm làm game. Mọi người phải cập nhật cùng lúc: bản này không vào chung phòng với 0.3.1885.",
      en: "Boo Haul 0.3.1989 DEV test build for iPhone (431f7839), uses the DEV server. The button opens the install page: use Safari. WARNING: it REPLACES the App Store version of Boo Haul on the phone (same bundle ID), and it only installs on iPhones registered for testing. If the phone asks for a login or cannot download, ask the game team. Everyone must update at the same time: this build cannot join rooms with 0.3.1885."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.1885 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.1885/BooHaul-Android-0.3.1885-07f0a826.apk",
    bytes: 190345354,
    sha256: "d5bded494e1ea1a183e4f72a8e5afd688072c4e8b4e3a8664c3398d6c775ec0f",
    date: "2026-12-31",
    note: {
      vi: "Boo Haul 0.3.1885 bản thử DEV cho Android (07f0a826), gói com.bf.boohaul.dev, cài song song với bản store, chạy server DEV.",
      en: "Boo Haul 0.3.1885 DEV test build for Android (07f0a826), package com.bf.boohaul.dev, installs next to the store app, uses the DEV server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.1842 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.1842/BooHaul-Android-0.3.1842-b4a37655.apk",
    bytes: 189850380,
    sha256: "51f1cd03a67334667661d10d25faceaef009bb21839e7ba10d39c6bbda2ae447",
    date: "2026-12-30",
    note: {
      vi: "Boo Haul 0.3.1842 bản thử DEV cho Android (b4a37655), gói com.bf.boohaul.dev, cài song song với bản store, chạy server DEV.",
      en: "Boo Haul 0.3.1842 DEV test build for Android (b4a37655), package com.bf.boohaul.dev, installs next to the store app, uses the DEV server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.1784 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.1784/BooHaul-Android-0.3.1784-46b0f384.apk",
    bytes: 189804650,
    sha256: "3cb4abf9eaa9cb2e6709bef30e8f3dec3670e6d35073be4b2d11ebfba03fbc64",
    date: "2026-12-29",
    note: {
      vi: "Boo Haul 0.3.1784 bản thử DEV cho Android (46b0f384), gói com.bf.boohaul.dev, cài song song với bản store, chạy server DEV.",
      en: "Boo Haul 0.3.1784 DEV test build for Android (46b0f384), package com.bf.boohaul.dev, installs next to the store app, uses the DEV server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.1734 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.1734/BooHaul-Android-0.3.1734-35a47bbb.apk",
    bytes: 189723434,
    sha256: "a8abebf73acc17ff309225a8b6e0b82b5d0ce85f51413f483b79fa0af084b6f8",
    date: "2026-12-29",
    note: {
      vi: "Boo Haul 0.3.1734 bản thử DEV cho Android (35a47bbb), gói com.bf.boohaul.dev, cài song song với bản store, chạy server DEV.",
      en: "Boo Haul 0.3.1734 DEV test build for Android (35a47bbb), package com.bf.boohaul.dev, installs next to the store app, uses the DEV server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.1730 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.1730/BooHaul-Android-0.3.1730-a88cc182.apk",
    bytes: 189719910,
    sha256: "1d2e1d1e5937815f0c84600896a2ca1f93ff137ea0af2947975e09a3cd80d5c0",
    date: "2026-12-29",
    note: {
      vi: "Boo Haul 0.3.1730 bản thử DEV cho Android (a88cc182), gói com.bf.boohaul.dev, cài song song với bản store, chạy server DEV.",
      en: "Boo Haul 0.3.1730 DEV test build for Android (a88cc182), package com.bf.boohaul.dev, installs next to the store app, uses the DEV server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.1727 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.1727/BooHaul-Android-0.3.1727-de9d1d19.apk",
    bytes: 188085488,
    sha256: "ad177d780daf5b20088ad6907ad4750965ca7ef9183f043d41ae3781e4b1b821",
    date: "2026-12-29",
    note: {
      vi: "Boo Haul 0.3.1727 bản thử DEV cho Android (de9d1d19), gói com.bf.boohaul.dev, cài song song với bản store, chạy server DEV.",
      en: "Boo Haul 0.3.1727 DEV test build for Android (de9d1d19), package com.bf.boohaul.dev, installs next to the store app, uses the DEV server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.948 LIVE",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.948-live/BooHaul-Android-LIVE-0.3.948-c89ae0c8.apk",
    bytes: 181062272,
    sha256: "4fa43f296f444747361af3d1476dd350a4337c85f1aebf09f4b3c6c050bfb613",
    date: "2026-12-24",
    note: {
      vi: "Boo Haul 0.3.948 bản LIVE cho Android (prod c89ae0c8), đúng bản đã nộp store 24/12, gói com.bf.boohaul (cài đè bản store). Trước giờ phát hành, bản này vào server STAGING.",
      en: "Boo Haul 0.3.948 LIVE build for Android (prod c89ae0c8), the same build submitted to the stores on 24 Dec, package com.bf.boohaul (replaces the store app). Until release it connects to the STAGING server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.942 LIVE",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.942-live/BooHaul-Android-LIVE-0.3.942-52bc4cd5.apk",
    bytes: 181062272,
    sha256: "7ed7dbf688b2e752b122d3339c51fd40ced3635145543ba59e248a9c77ddd195",
    date: "2026-12-24",
    note: {
      vi: "Boo Haul 0.3.942 bản LIVE cho Android (prod 52bc4cd5), đúng bản đã nộp store 24/12, gói com.bf.boohaul (cài đè bản store). Trước giờ phát hành, bản này vào server STAGING.",
      en: "Boo Haul 0.3.942 LIVE build for Android (prod 52bc4cd5), the same build submitted to the stores on 24 Dec, package com.bf.boohaul (replaces the store app). Until release it connects to the STAGING server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.941 LIVE",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.941-live/BooHaul-Android-LIVE-0.3.941-35df340d.apk",
    bytes: 181062272,
    sha256: "5858cb4663ab2c828fb28905a4e8ffe0d45babe33ef4d35365f2ce10e00b5efa",
    date: "2026-12-24",
    note: {
      vi: "Boo Haul 0.3.941 bản LIVE cho Android (prod 35df340d), đúng bản đã nộp store 24/12, gói com.bf.boohaul (cài đè bản store). Trước giờ phát hành, bản này vào server STAGING.",
      en: "Boo Haul 0.3.941 LIVE build for Android (prod 35df340d), the same build submitted to the stores on 24 Dec, package com.bf.boohaul (replaces the store app). Until release it connects to the STAGING server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.816 LIVE",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.816-live/BooHaul-Android-LIVE-0.3.816-fdf75ce5.apk",
    bytes: 180836445,
    sha256: "19de18bc0da176815c8635bb36d4a68b679232017ce8ed523ce8a89f2cd1427b",
    date: "2026-12-23",
    note: {
      vi: "Bản LIVE 0.3.816 (server thật, STAGING), không phải bản DEV",
      en: "LIVE build 0.3.816 (production server, STAGING)"
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.807 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.807/BooHaul-Android-0.3.807-f596b9dc.apk",
    bytes: 180740233,
    sha256: "32bfb44093cc19c09178fd258cea26b5b08127866f424818282e54aa0d4b7617",
    date: "2026-12-23",
    note: {
      vi: "Boo Haul 0.3.807 bản THỬ cho Android (dev f596b9dc), server DEV, cài riêng (gói com.bf.boohaul.dev). Bản ứng viên release 23/12: PRIVATE ROOM tạo phòng thẳng, nút PASTE tìm bạn, sảnh hết khựng lúc mở app, chữ sảnh không dính, log treo cho bản LIVE.",
      en: "Boo Haul 0.3.807 TEST build for Android (dev f596b9dc), DEV server, installs side by side (package com.bf.boohaul.dev). 23 Dec release candidate: PRIVATE ROOM creates the room directly, PASTE button to find friends, smoother lobby right after launch, hub labels no longer touch, hang diagnostics."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.795 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.795/BooHaul-Android-0.3.795-30b7b240.apk",
    bytes: 180716709,
    sha256: "33fac8bb3caf27bf5370878e5193f03787dbf85ce41240d3145b5daab2b2f960",
    date: "2026-12-22",
    note: {
      vi: "Boo Haul 0.3.795 bản THỬ cho Android (dev 30b7b240), server DEV, cài riêng (gói com.bf.boohaul.dev). Bản 22/12 tối: dán ID tìm bạn, chấm đỏ lời mời ở sảnh, chữ Hán ở dòng chat sảnh, chữ vàng khi gục + nút mắt luôn sáng, sửa 5 lỗi UI nhỏ.",
      en: "Boo Haul 0.3.795 TEST build for Android (dev 30b7b240), DEV server, installs side by side (package com.bf.boohaul.dev). 22 Dec evening build: paste ID to find friends, lobby friend-request red dot, Chinese in the lobby chat line, yellow down banner + always-bright watch button, 5 small UI fixes."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.780 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.780/BooHaul-Android-0.3.780-3b636d92.apk",
    bytes: 180689873,
    sha256: "53989f663dfbeb8f40c757f463f3e34e2efb3f631dc2c39d541edc1d2b782dc8",
    date: "2026-12-22",
    note: {
      vi: "Boo Haul 0.3.780 bản THỬ cho Android (dev 3b636d92), server DEV, cài riêng (gói com.bf.boohaul.dev). Bản 22/12 chiều: mời bạn trong phòng, thông báo đẩy bạn bè, chat chữ Hán và ký tự #, nút TUTORIAL (Steam), khoá 16:9 PC.",
      en: "Boo Haul 0.3.780 TEST build for Android (dev 3b636d92), DEV server, installs side by side (package com.bf.boohaul.dev). 22 Dec afternoon build: invite friends from the room, friend push notifications, Chinese and # in chat, TUTORIAL button (Steam), PC 16:9 lock."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.757 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.757/BooHaul-Android-0.3.757-db55b367.apk",
    bytes: 180670425,
    sha256: "babfb868fee2d8fc2a7f5fbf6d849cead0503443404aa1a7db8e078203d9b004",
    date: "2026-12-22",
    note: {
      vi: "Boo Haul 0.3.757 bản THỬ cho Android (dev db55b367), server DEV, cài riêng (gói com.bf.boohaul.dev). Bản 22/12: tiếng Trung tải khi chọn, đấu giá chỉnh tỉ lệ, kết thúc hướng dẫn (quit/thua/tắt app) có quà và dẫn nâng Shade, sửa crash iOS nhà 2 ca 1.",
      en: "Boo Haul 0.3.757 TEST build for Android (dev db55b367), DEV server, installs side by side (package com.bf.boohaul.dev). 22 Dec build: Chinese downloaded on demand, auction UI resized, tutorial end (quit/lose/app kill) gives the reward and guides the Shade upgrade, iOS house-2 crash fix."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.727 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.727/BooHaul-Android-0.3.727-07a2dc4b.apk",
    bytes: 180879683,
    sha256: "3dcc38db0c56a21113222f08c3e29fefdd3876392ffaf71a8d6a855a9199a04e",
    date: "2026-12-21",
    note: {
      vi: "Boo Haul 0.3.727 bản THỬ cho Android (dev 3df9371c), server DEV, cài riêng (gói com.bf.boohaul.dev). Bản release 21/12: FTUE mới, video hướng dẫn chiêu/súng kiểu sổ tay, quầng sáng + bàn tay chỉ nút, bản dịch tự nhiên, xe không lấn tường ở cửa dọc.",
      en: "Boo Haul 0.3.727 TEST build for Android (dev 3df9371c), DEV server, installs side by side (package com.bf.boohaul.dev). 21 Dec release build: new FTUE, notebook-style skill/gun lesson video, button glow + pointing hand, natural translations, carts no longer clip walls at vertical doors."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.721 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.721/BooHaul-Android-0.3.721-a49bae0b.apk",
    bytes: 180873619,
    sha256: "f32c95ec582a6e99083358e7d6e9bdcae7974ab512e5cf462d3631acff263633",
    date: "2026-12-21",
    note: {
      vi: "Boo Haul 0.3.721 bản THỬ cho Android (dev 1ffa2991), server DEV, cài riêng (gói com.bf.boohaul.dev). Bản release 21/12: FTUE mới, video hướng dẫn chiêu/súng kiểu sổ tay, quầng sáng + bàn tay chỉ nút, bản dịch tự nhiên, xe không lấn tường ở cửa dọc.",
      en: "Boo Haul 0.3.721 TEST build for Android (dev 1ffa2991), DEV server, installs side by side (package com.bf.boohaul.dev). 21 Dec release build: new FTUE, notebook-style skill/gun lesson video, button glow + pointing hand, natural translations, carts no longer clip walls at vertical doors."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.713 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.713/BooHaul-Android-0.3.713-ace84abb.apk",
    bytes: 180869399,
    sha256: "6fbed087a4e0da62a2fbeec0dc531756f5e6094cd03b49dc2c1ea2c94c9a86ce",
    date: "2026-12-21",
    note: {
      vi: "Boo Haul 0.3.713 bản THỬ cho Android (dev b13ccba8), server DEV, cài riêng (gói com.bf.boohaul.dev). Bản release 21/12: FTUE mới, video hướng dẫn chiêu/súng kiểu sổ tay, quầng sáng + bàn tay chỉ nút, bản dịch tự nhiên, xe không lấn tường ở cửa dọc.",
      en: "Boo Haul 0.3.713 TEST build for Android (dev b13ccba8), DEV server, installs side by side (package com.bf.boohaul.dev). 21 Dec release build: new FTUE, notebook-style skill/gun lesson video, button glow + pointing hand, natural translations, carts no longer clip walls at vertical doors."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.673 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.673/BooHaul-Android-0.3.673-b6aa6e9e.apk",
    bytes: 180849559,
    sha256: "d492261efcbe623b483d8de0864e15f4f84e2044d95709d961cac0cf99153ef9",
    date: "2026-12-21",
    note: {
      vi: "Boo Haul 0.3.673 bản THỬ cho Android (dev 15f78987), server DEV, cài riêng (gói com.bf.boohaul.dev). Bản release 21/12: FTUE mới, video hướng dẫn chiêu/súng kiểu sổ tay, quầng sáng + bàn tay chỉ nút, bản dịch tự nhiên, xe không lấn tường ở cửa dọc. Cùng commit với iOS 0.3.673 nên co-op chung được.",
      en: "Boo Haul 0.3.673 TEST build for Android (dev 15f78987), DEV server, installs side by side (package com.bf.boohaul.dev). 21 Dec release build: new FTUE, notebook-style skill/gun lesson video, button glow + pointing hand, natural translations, carts no longer clip walls at vertical doors. Same commit as iOS 0.3.673, so they can co-op together."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.499",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.499/BooHaul-Android-0.3.499-98193833.apk",
    bytes: 179411131,
    sha256: "3eeea509ef8f506b38ec6ef7b1dc767387e1088d83cca2885aaefe012ef06204",
    date: "2026-12-18",
    note: {
      vi: "Boo Haul 0.3.499 bản DEV cho Android (gói com.bf.boohaul.dev), commit 98193833: release-candidate gồm FTUE v2 + âm thanh ElevenLabs, cùng commit với bản web DEV. Chơi trên server DEV.",
      en: "Boo Haul 0.3.499 DEV build for Android (package com.bf.boohaul.dev), commit 98193833: release candidate with FTUE v2 + ElevenLabs sound, same commit as the DEV web build. Plays on the DEV server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "windows-x64",
    version: "0.3.499",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-windows-0.3.499/BooHaul-Windows-DEV-0.3.499-98193833.zip",
    bytes: 235308631,
    sha256: "82bf65e9cdce88d3186a9fdd1e1b5a5d16dc21bcf71abd2c52919dbcff30434d",
    date: "2026-12-18",
    note: {
      vi: "Boo Haul 0.3.499 bản DEV cho PC (Windows, không Steam), commit 98193833: release-candidate gồm FTUE v2 + âm thanh ElevenLabs, cùng commit với bản web DEV. Giải nén rồi chạy BooHaul.exe; chơi trên server DEV.",
      en: "Boo Haul 0.3.499 DEV build for Windows PC (no Steam), commit 98193833: release candidate with FTUE v2 + ElevenLabs sound, same commit as the DEV web build. Unzip and run BooHaul.exe; plays on the DEV server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.479",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.479/BooHaul-Android-0.3.479-fe51853d.apk",
    bytes: 176813919,
    sha256: "d044cd2191e7691ea32c4b103239c9b21abb8fd1d38954298c4f7f4f0d168fa3",
    date: "2026-12-17",
    note: {
      vi: "Boo Haul 0.3.479 bản DEV cho Android (gói com.bf.boohaul.dev), commit fe51853d: bản đóng băng release 17/12, cùng commit với bản web DEV. Chơi trên server DEV.",
      en: "Boo Haul 0.3.479 DEV build for Android (package com.bf.boohaul.dev), commit fe51853d: the 12/17 release freeze, same commit as the DEV web build. Plays on the DEV server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "windows-x64",
    version: "0.3.479",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-windows-0.3.479/BooHaul-Windows-DEV-0.3.479-fe51853d.zip",
    bytes: 232949304,
    sha256: "aae3a33618c4dc9114f1f6caf780865dc68bd9a3e3a5934413aee1bb2e45d538",
    date: "2026-12-17",
    note: {
      vi: "Boo Haul 0.3.479 bản PC DEV (Windows 64-bit, không phải bản Steam), commit fe51853d: bản đóng băng release 17/12 để thử co-op qua EOS. Giải nén cả thư mục, chạy BooHaul.exe. Chơi trên server DEV.",
      en: "Boo Haul 0.3.479 PC DEV build (Windows 64-bit, not the Steam build), commit fe51853d: the 12/17 release freeze, for EOS co-op testing. Unzip the whole folder and run BooHaul.exe. Plays on the DEV server."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.380",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.380/BooHaul-Android-0.3.380-f21b64f7.apk",
    bytes: 171666701,
    sha256: "80600cd284c09c39c990990018e659b41ebffad2483b9bbfd5e35fd9e3a1fdc1",
    date: "2026-12-17",
    note: {
      vi: "Boo Haul 0.3.380 bản DEV thử âm thanh mới cho Android (commit f21b64f7, nhánh agent/sfx-eleven, chưa vào dev): toàn bộ SFX gen lại bằng ElevenLabs, thêm bước chân theo loại nền, tiếng xe, tiếng UI. Chơi trên server DEV (gói com.bf.boohaul.dev).",
      en: "Boo Haul 0.3.380 DEV sound test build for Android (commit f21b64f7, branch agent/sfx-eleven, not in dev yet): all SFX regenerated with ElevenLabs, per-surface footsteps, vehicle and UI sounds. Plays on the DEV server (package com.bf.boohaul.dev)."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.378",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.378/BooHaul-Android-0.3.378-80c5bde7.apk",
    bytes: 171013909,
    sha256: "9c78d8b564298680ed1e56b7c88c33a6f897b91e912780e62c9dee97b771564d",
    date: "2026-12-17",
    note: {
      vi: "Boo Haul 0.3.378 bản DEV thử âm thanh mới cho Android (commit 80c5bde7, nhánh agent/sfx-eleven, chưa vào dev): toàn bộ SFX gen lại bằng ElevenLabs, thêm bước chân theo loại nền, tiếng xe, tiếng UI. Chơi trên server DEV (gói com.bf.boohaul.dev).",
      en: "Boo Haul 0.3.378 DEV sound test build for Android (commit 80c5bde7, branch agent/sfx-eleven, not in dev yet): all SFX regenerated with ElevenLabs, per-surface footsteps, vehicle and UI sounds. Plays on the DEV server (package com.bf.boohaul.dev)."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.375",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.375/BooHaul-Android-0.3.375-e5c31a28.apk",
    bytes: 170442920,
    sha256: "4ef3652237e6f88a54b6461874a112b407f30beb9c11879db38804fc377ceefe",
    date: "2026-12-17",
    note: {
      vi: "Boo Haul 0.3.375 bản DEV thử âm thanh mới cho Android (commit e5c31a28, nhánh agent/sfx-eleven, chưa vào dev): toàn bộ SFX gen lại bằng ElevenLabs, thêm bước chân theo loại nền, tiếng xe, tiếng UI. Chơi trên server DEV (gói com.bf.boohaul.dev).",
      en: "Boo Haul 0.3.375 DEV sound test build for Android (commit e5c31a28, branch agent/sfx-eleven, not in dev yet): all SFX regenerated with ElevenLabs, per-surface footsteps, vehicle and UI sounds. Plays on the DEV server (package com.bf.boohaul.dev)."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.373",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.373/BooHaul-Android-0.3.373-fb5bbd45.apk",
    bytes: 170406568,
    sha256: "7d92063ab1659ced54bab85b8b83ca7d7a3c240cf321599cb8f2cdafd94a2f7e",
    date: "2026-12-17",
    note: {
      vi: "Boo Haul 0.3.373 bản DEV thử âm thanh mới cho Android (commit fb5bbd45, nhánh agent/sfx-eleven, chưa vào dev): toàn bộ SFX gen lại bằng ElevenLabs, thêm bước chân theo loại nền, tiếng xe, tiếng UI. Chơi trên server DEV (gói com.bf.boohaul.dev).",
      en: "Boo Haul 0.3.373 DEV sound test build for Android (commit fb5bbd45, branch agent/sfx-eleven, not in dev yet): all SFX regenerated with ElevenLabs, per-surface footsteps, vehicle and UI sounds. Plays on the DEV server (package com.bf.boohaul.dev)."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.198",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.198/BooHaul-Android-0.3.198-75d99346.apk",
    bytes: 157746459,
    sha256: "fe4a59aaea8b6a893334641a6f704113487fec917519f2fc92633360c88828c7",
    date: "2026-12-14",
    note: {
      vi: "Boo Haul 0.3.198 bản DEV cho Android (commit 75d99346), chơi trên server DEV (gói com.bf.boohaul.dev, cài song song với bản LIVE).",
      en: "Boo Haul 0.3.198 DEV build for Android (commit 75d99346), plays on the DEV server (package com.bf.boohaul.dev, installs alongside the LIVE app)."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.196",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.196/BooHaul-Android-0.3.196-982a775e.apk",
    bytes: 157742891,
    sha256: "b4b2440e47c038d42f2f9721297439f40c9cf9d05c5b7d6a39c0751019d741e5",
    date: "2026-12-13",
    note: {
      vi: "Boo Haul 0.3.196 bản DEV cho Android (commit 982a775e), chơi trên server DEV (gói com.bf.boohaul.dev, cài song song với bản LIVE).",
      en: "Boo Haul 0.3.196 DEV build for Android (commit 982a775e), plays on the DEV server (package com.bf.boohaul.dev, installs alongside the LIVE app)."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.177",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.177/BooHaul-Android-0.3.177-9cb6d5a2.apk",
    bytes: 157596267,
    sha256: "199c08111d73c5d233b8c4b174abf6a1a3bf28ca25d1e82196acc2ba0ebf0af9",
    date: "2026-12-12",
    note: {
      vi: "Boo Haul 0.3.177 bản DEV cho Android (commit 9cb6d5a2), chơi trên server DEV (gói com.bf.boohaul.dev, cài song song với bản LIVE). Có lượt chơi đầu, nút Discord, sửa co-op, bot bỏ đồ vào xe.",
      en: "Boo Haul 0.3.177 DEV build for Android (commit 9cb6d5a2), plays on the DEV server (package com.bf.boohaul.dev, installs alongside the LIVE app). Includes the first-run flow, Discord button, co-op fixes and bots loading carts."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.3.114",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.3.114/BooHaul-Android-0.3.114-422b55b2.apk",
    bytes: 156106394,
    sha256: "43961bd825da6a26dc9570499dfebd2db214fa82e32c0b26cc7b45785f964bed",
    date: "2026-12-08",
    note: {
      vi: "Boo Haul 0.3.114 bản LIVE cho Android (commit 422b55b2), chơi trên server LIVE (gói com.bf.boohaul). Ký cùng khoá với các APK LIVE cũ trên trang này: máy từng cài APK từ đây giữ đúng tài khoản. Cài từ Google Play là chữ ký khác, nên gỡ bản Play rồi cài bản này sẽ ra tài khoản khác.",
      en: "Boo Haul 0.3.114 LIVE build for Android (commit 422b55b2), plays on the LIVE server (package com.bf.boohaul). Signed with the same key as the older LIVE APKs on this page, so a phone that installed from here keeps its account. Google Play builds carry a different signature: removing the Play app and installing this one gives a different account."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.1916 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.1916/BooHaul-Android-0.2.1916-929de49b.apk",
    bytes: 155848482,
    sha256: "df70d32e42ac8cca779a0901eb31bcc749a7854261238ffba88447fc2d550c95",
    date: "2026-12-07",
    note: {
      vi: "Boo Haul 0.2.1916 bản THỬ cho Android (commit 929de49b), chơi trên server DEV, cài riêng (gói com.bf.boohaul.dev) không đè bản LIVE. Bản release: bot đợt 2 (gánh người AFK tốt hơn) và màn nạp khi chuyển nhà lúc chơi solo, máy yếu thấy thanh % thay vì đứng hình. Cùng bản với iOS 0.2.1916 nên co-op chung được.",
      en: "Boo Haul 0.2.1916 TEST build for Android (commit 929de49b), plays on the DEV server and installs side by side (package com.bf.boohaul.dev), not over the LIVE app. Release build: bot round 2 (better at carrying AFK players) and a loading screen between houses in solo play, so slow phones show a progress bar instead of freezing. Same build as iOS 0.2.1916, so they can co-op together."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.1869 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.1869/BooHaul-Android-0.2.1869-b4964653.apk",
    bytes: 155835034,
    sha256: "bdb6b9a6f0eaa00681d2dff17f051a46719fd4c2a6f4b365b19d9428f3bf7ec1",
    date: "2026-12-06",
    note: {
      vi: "Boo Haul 0.2.1869 bản THỬ cho Android (commit b4964653), chơi trên server DEV, cài riêng (gói com.bf.boohaul.dev) không đè bản LIVE. RC6 cộng màn nạp chung lúc vào ca co-op/Chơi nhanh/Vô Tận/đấu đội: thẻ mỗi người với % nạp thật, xe tới khi cả đội xong (tối đa 15 s), nút TÌM TRẬN phòng đội quay vòng khi đang mở. Cùng bản với iOS 0.2.1869 nên co-op chung được.",
      en: "Boo Haul 0.2.1869 TEST build for Android (commit b4964653), plays on the DEV server and installs side by side (package com.bf.boohaul.dev), not over the LIVE app. RC6 plus a shared loading screen when entering co-op/Quick Play/Endless/team PvP: a card per player with real load %, the truck arrives once everyone is ready (15 s at most), and the team room FIND MATCH button spins while the room opens. Same build as iOS 0.2.1869, so they can co-op together."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.1865 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.1865/BooHaul-Android-0.2.1865-d9720ef8.apk",
    bytes: 155785126,
    sha256: "e170420c488513de96a310461d8f1e2ae17cae9ffadbd214ddd7898806cc9cac",
    date: "2026-12-06",
    note: {
      vi: "Boo Haul 0.2.1865 bản THỬ cho Android (commit d9720ef8), chơi trên server DEV, cài riêng (gói com.bf.boohaul.dev) không đè bản LIVE. Bản ứng viên phát hành 6 (RC6): xe tới/đi tổ đứng sẵn trong thùng, huy hiệu chỉ đường có icon, người AFK đứng yên để 4 bot gánh, Chơi nhanh EOS qua sổ phòng, SDK GameSpark 0.2.4, TẠO ĐỘI PvP vào phòng ngay, Chơi nhanh hai người vào ca nhanh hơn. Cùng bản với iOS 0.2.1865 nên co-op chung được.",
      en: "Boo Haul 0.2.1865 TEST build for Android (commit d9720ef8), plays on the DEV server and installs side by side (package com.bf.boohaul.dev), not over the LIVE app. Release candidate 6: crew waits inside the truck on arrive/depart, waypoint badges with target icons, an AFK player stands still while 4 bots carry the team, EOS Quick Play via the room registry, GameSpark SDK 0.2.4, PvP Create Team opens the room at once, faster two-player Quick Play. Same build as iOS 0.2.1865, so they can co-op together."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.1858 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.1858/BooHaul-Android-0.2.1858-2c559963.apk",
    bytes: 155762934,
    sha256: "1143b2f9bf9807c14114bf202a6ae5cc5a35ae823f8425cd5a68ed6b857daffb",
    date: "2026-12-06",
    note: {
      vi: "Boo Haul 0.2.1858 bản THỬ cho Android (commit 2c559963), chơi trên server DEV, cài riêng (gói com.bf.boohaul.dev) không đè bản LIVE. Bản ứng viên phát hành 6 (RC6): xe tới/đi tổ đứng sẵn trong thùng, huy hiệu chỉ đường có icon, người AFK đứng yên để 4 bot gánh, Chơi nhanh EOS qua sổ phòng, SDK GameSpark 0.2.4. Cùng bản với iOS 0.2.1858 nên co-op chung được.",
      en: "Boo Haul 0.2.1858 TEST build for Android (commit 2c559963), plays on the DEV server and installs side by side (package com.bf.boohaul.dev), not over the LIVE app. Release candidate 6: crew waits inside the truck on arrive/depart, waypoint badges with target icons, an AFK player stands still while 4 bots carry the team, EOS Quick Play via the room registry, GameSpark SDK 0.2.4. Same build as iOS 0.2.1858, so they can co-op together."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.1758 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.1758/BooHaul-Android-0.2.1758-5421ad6d.apk",
    bytes: 155611650,
    sha256: "c13c3e47be1f461a5496ab8776de5b174da01d1f9a44480d5e74903e4aff7f9f",
    date: "2026-12-04",
    note: {
      vi: "Boo Haul 0.2.1758 bản THỬ cho Android (commit 5421ad6d), chơi trên server DEV, cài riêng (gói com.bf.boohaul.dev) không đè bản LIVE. Bản ứng viên phát hành 4 (RC5): chuyển chủ phòng EOS, sửa kẹt đăng nhập máy yếu, phòng PvP như co-op, phím E ống, khách vào muộn tự sang phòng khác. Cùng bản với iOS/PC/Linux 0.2.1758 nên co-op chung được.",
      en: "Boo Haul 0.2.1758 TEST build for Android (commit 5421ad6d), plays on the DEV server and installs side by side (package com.bf.boohaul.dev), not over the LIVE app. Release candidate 5: EOS host migration, weak-phone login hang fix, PvP party room like co-op, vent key, late joiner finds another room. Same build as iOS/PC/Linux 0.2.1758, so they can co-op together."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.1754 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.1754/BooHaul-Android-0.2.1754-3b3eb0a9.apk",
    bytes: 155610878,
    sha256: "8018ff495cc1630b74b226edfc076963c8a60e964982e1edc34fb60d4ccb5b0c",
    date: "2026-12-04",
    note: {
      vi: "Boo Haul 0.2.1754 bản THỬ cho Android (commit 3b3eb0a9), chơi trên server DEV, cài riêng (gói com.bf.boohaul.dev) không đè bản LIVE. Bản ứng viên phát hành 4 (RC4): chuyển chủ phòng EOS, sửa kẹt đăng nhập máy yếu, phòng PvP như co-op, phím E ống, khách vào muộn tự sang phòng khác. Cùng bản với iOS/PC/Linux 0.2.1754 nên co-op chung được.",
      en: "Boo Haul 0.2.1754 TEST build for Android (commit 3b3eb0a9), plays on the DEV server and installs side by side (package com.bf.boohaul.dev), not over the LIVE app. Release candidate 4: EOS host migration, weak-phone login hang fix, PvP party room like co-op, vent key, late joiner finds another room. Same build as iOS/PC/Linux 0.2.1754, so they can co-op together."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.1742 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.1742/BooHaul-Android-0.2.1742-f5a495e6.apk",
    bytes: 155605730,
    sha256: "4d7bc67bf8c491e292f14f07f9f565c0f4b7b5f25749ddd3b3614ef5567a656a",
    date: "2026-12-04",
    note: {
      vi: "Boo Haul 0.2.1742 bản THỬ cho Android (commit f5a495e6), chơi trên server DEV, cài riêng (gói com.bf.boohaul.dev) không đè bản LIVE. Bản ứng viên phát hành 2 (RC2): chuyển chủ phòng EOS, sửa kẹt đăng nhập máy yếu, phòng PvP như co-op, phím E ống, khách vào muộn tự sang phòng khác. Cùng bản với iOS/PC/Linux 0.2.1742 nên co-op chung được.",
      en: "Boo Haul 0.2.1742 TEST build for Android (commit f5a495e6), plays on the DEV server and installs side by side (package com.bf.boohaul.dev), not over the LIVE app. Release candidate 2: EOS host migration, weak-phone login hang fix, PvP party room like co-op, vent key, late joiner finds another room. Same build as iOS/PC/Linux 0.2.1742, so they can co-op together."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.1731 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.1731/BooHaul-Android-0.2.1731-3efbf70a.apk",
    bytes: 155598874,
    sha256: "0b15988dbb6cd943096f5d5a240e48238b92f0e4f1edf4d1fa016a5f1bb75485",
    date: "2026-12-04",
    note: {
      vi: "Boo Haul 0.2.1731 bản THỬ cho Android (commit 3efbf70a), chơi trên server DEV, cài riêng (gói com.bf.boohaul.dev) không đè bản LIVE. Bản ứng viên phát hành: đủ sửa lỗi hôm nay + chuyển chủ phòng co-op/Vô Tận. Cùng bản với iOS/PC/Linux 0.2.1731 nên co-op chung được.",
      en: "Boo Haul 0.2.1731 TEST build for Android (commit 3efbf70a), plays on the DEV server and installs side by side (package com.bf.boohaul.dev), not over the LIVE app. Release candidate: all of today's fixes + co-op/Endless host migration. Same build as iOS/PC/Linux 0.2.1731, so they can co-op together."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.1691 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.1691/BooHaul-Android-0.2.1691-42ef6578.apk",
    bytes: 155526992,
    sha256: "3bed325e557bca2d50e27e665f3d1e73dd08368e7c5e0b018218d9dcdb6f6503",
    date: "2026-12-04",
    note: {
      vi: "Boo Haul 0.2.1691 bản THỬ cho Android (commit 42ef6578), chơi trên server DEV, cài riêng (gói com.bf.boohaul.dev) không đè bản LIVE. Có màn ghép trận mới, bot lấp phòng ngay lúc ghép, hết ca về menu. Cùng bản với iOS/PC/Linux 0.2.1691 nên co-op chung được.",
      en: "Boo Haul 0.2.1691 TEST build for Android (commit 42ef6578), plays on the DEV server and installs side by side (package com.bf.boohaul.dev), not over the LIVE app. New matchmaking screen, bots fill the room while matching, back to the menu after a run. Same build as iOS/PC/Linux 0.2.1691, so they can co-op together."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.614",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.614/BooHaul-Android-0.2.614-75b06c83.apk",
    bytes: 150439018,
    sha256: "f7019bec3734fc01773bc1455aa9f20ead911896b6f72fedd58b4c82871d4f3f",
    date: "2026-11-19",
    note: {
      vi: "Boo Haul 0.2.614 cho Android (commit 75b06c83), chơi trên server LIVE. Bản sửa lỗi trên 0.2.588: bot hỗ trợ người chơi đỡ ngố hơn và game bớt giật khung. Cài đè lên bản cũ.",
      en: "Boo Haul 0.2.614 for Android (commit 75b06c83), plays on the LIVE server. Bug-fix update over 0.2.588: the helper bot plays smarter and the game has fewer frame hitches. Installs over the old version."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.588",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.588/BooHaul-Android-0.2.588-1417b75f.apk",
    bytes: 150414442,
    sha256: "f3e8d3d0ed136481d53bf86d99392c2e2104183e72c1420f59a60377354dec5c",
    date: "2026-11-18",
    note: {
      vi: "Boo Haul 0.2.588 cho Android (commit 1417b75f), chơi trên server LIVE. Bản sửa lỗi trên 0.2.562: đòn vung trúng quái đúng lúc, iPhone không bị hạ tiếng game trong co-op, nối lại co-op nhanh hơn, bỏ vài tiếng kêu sai của quái và bẫy. Cài đè lên bản cũ.",
      en: "Boo Haul 0.2.588 for Android (commit 1417b75f), plays on the LIVE server. Bug-fix update over 0.2.562: melee swings land on the right frame, iPhone keeps game audio in co-op, faster co-op reconnect, a few wrong monster and trap sounds removed. Installs over the old version."
    }
  },
  {
    game: "dau-truong-thep",
    platform: "android",
    version: "1.0.0",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/dautruongthep-android-1.0.0/DauTruongThep-Android-1.0.0.apk",
    bytes: 324568,
    sha256: "013799821d1942b8676ba031cddb2352f9cab2884e49deadc8da257d37d5bcb0",
    date: "2026-11-16",
    note: {
      vi: "Đấu Trường Thép 1.0.0 cho Android: app nhỏ mở thẳng bản web đang chạy, nên game cập nhật là có ngay, không cần tải APK mới. Cần Internet, đăng nhập tài khoản hub như trên web, Android 7 trở lên. Cài đè lên bản cũ.",
      en: "Dau Truong Thep 1.0.0 for Android: a small app that opens the live web build, so game updates arrive without a new APK. Needs Internet, sign in with your hub account as on the web, Android 7 or newer. Installs over the old version."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.562",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.562/BooHaul-Android-0.2.562-d364423e.apk",
    bytes: 150328426,
    sha256: "7917387456bbfddfcf13b2d1c2c0b7016c426cf3262f3f71cc34ec056056ba15",
    date: "2026-11-13",
    note: {
      vi: "Boo Haul 0.2.562 cho Android (commit d364423e), chơi trên server LIVE (staging chờ duyệt). Chat trong ca bật bàn phím, nút loa và mic tách riêng, voice tự nối lại sau khi ra nền, iPhone giữ loa ngoài. Cài đè lên bản cũ.",
      en: "Boo Haul 0.2.562 for Android (commit d364423e), plays on the LIVE server (review staging). In-shift chat opens the keyboard, separate speaker and mic buttons, voice reconnects after the app was in the background, iPhone stays on the loudspeaker. Installs over the old version."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.557",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.557/BooHaul-Android-0.2.557-2b46c196.apk",
    bytes: 150311948,
    sha256: "5ea4aac6bc414984668ea73270819efa7cd5c1e0ebdacc075f2c64749c1d5f07",
    date: "2026-11-13",
    note: {
      vi: "Boo Haul 0.2.557 cho Android (commit 2b46c196), chơi trên server LIVE (staging chờ duyệt). iPhone voice giữ loa ngoài, bảng chữ tải từ GameSpark theo version (xem trong Cài đặt). Cài đè lên bản cũ.",
      en: "Boo Haul 0.2.557 for Android (commit 2b46c196), plays on the LIVE server (review staging). iPhone voice stays on the loudspeaker, game text can be updated from GameSpark by version (shown in Settings). Installs over the old version."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.554",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.554/BooHaul-Android-0.2.554-d0082538.apk",
    bytes: 150299566,
    sha256: "1a22755bdaf1eb1ba7f4944a3232f5f39ca2d140f73aabb7c44faac212a17e57",
    date: "2026-11-13",
    note: {
      vi: "Boo Haul 0.2.554 cho Android (commit d0082538), chơi trên server LIVE (staging chờ duyệt). SDK GameSpark 0.1.44 (không còn mất tài khoản khi staging chậm), chủ phòng nghe được khách vào sau, chủ phòng đổi mạng không mất khách, icon mic nhỏ chỉ hiện khi nói, hiện người đang kết nối lại. Cài đè lên bản cũ.",
      en: "Boo Haul 0.2.554 for Android (commit d0082538), plays on the LIVE server (review staging). GameSpark SDK 0.1.44 (no more lost accounts when staging is slow), the host hears guests who join later, the host keeps guests when switching networks, a small mic icon shows only while talking, and players who are reconnecting are marked. Installs over the old version."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.545",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.545/BooHaul-Android-0.2.545-e100ce5c.apk",
    bytes: 150234030,
    sha256: "8509e863a9640224a0a18d541af701137b92a2e52d0dd435cd7593428f8503df",
    date: "2026-11-13",
    note: {
      vi: "Boo Haul 0.2.545 cho Android (commit e100ce5c), chơi trên server LIVE. Chủ phòng nghe được khách vào sau, nút tắt mic mà vẫn nghe, icon mic trên đầu nhịp theo tiếng nói, hỏi mạng trước khi tạo phòng Online. Cài đè lên bản cũ.",
      en: "Boo Haul 0.2.545 for Android (commit e100ce5c), plays on the LIVE server. The host now hears guests who join later, a mic button to mute yourself while still hearing others, a mic icon above talking players that pulses with their voice, and a connection check before hosting an Online room. Installs over the old version."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.535",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.535/BooHaul-Android-0.2.535-ecf45464.apk",
    bytes: 150180688,
    sha256: "eba5101174bcce38bd127ad8e093824015463f0d69eee95deb710d9dd26aa1dc",
    date: "2026-11-13",
    note: {
      vi: "Boo Haul 0.2.535 cho Android (commit ecf45464), chơi trên server LIVE. Sửa vọng tiếng mình khi tạo/vào phòng mà mic đã bật sẵn. Cài đè lên bản cũ.",
      en: "Boo Haul 0.2.535 for Android (commit ecf45464), plays on the LIVE server. Fixes hearing your own voice echo when you create or join a room with the mic already on. Installs over the old version."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.532",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.532/BooHaul-Android-0.2.532-a0da3a64.apk",
    bytes: 150176592,
    sha256: "a77b7aa0215a5d413fab341bdaf4fe25097d063439d15f61dbae985c70e2f21f",
    date: "2026-11-13",
    note: {
      vi: "Boo Haul 0.2.532 cho Android (commit a0da3a64), chơi trên server LIVE. Voice hết tự nghe tiếng mình khi bật/tắt, co-op vào trận hết văng (sửa gốc), Vô Tận chơi tiếp giữ hành trang, bot né làn đạn/cú húc/tự gỡ kẹt/cứu đồng đội, chữ dễ đọc hơn + Giảm chớp sáng/Độ sáng, mượt hơn (ít khựng). Cài đè lên bản cũ.",
      en: "Boo Haul 0.2.532 for Android (commit a0da3a64), plays on the LIVE server. Voice no longer echoes after toggling, co-op match start crash fixed at the root, Endless continue keeps your kit, bots dodge firing lanes and charges, unstick themselves and rescue teammates, easier-to-read text + Reduce flashes/Brightness, smoother play (fewer hitches). Installs over the old version."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.430",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.430/BooHaul-Android-0.2.430-f9ef8aa6.apk",
    bytes: 150070096,
    sha256: "f6b16b9e94601cf94f999b875064dee967d3c5eeb710e1062860bb02da339241",
    date: "2026-11-12",
    note: {
      vi: "Boo Haul 0.2.430 cho Android (commit f9ef8aa6), chơi trên server LIVE. LIVE 0.2.430: co-op vào trận hết văng, voice không thu tiếng game, giọng bot Alba (EN) + bong bóng đúng ngôn ngữ, hết thân đỏ, vampire giằng thoát + hết giật, Joker dịch chuyển, quái tự thoát kẹt, bot tự chia vai. Tải file .apk về điện thoại, mở ra rồi cho phép cài từ nguồn ngoài.",
      en: "Boo Haul 0.2.430 for Android (commit f9ef8aa6), on the LIVE server. LIVE 0.2.430: co-op no longer kicks you out when entering a match, voice no longer picks up game sound, bot voice Alba (EN) plus speech bubbles in the right language, red-body bug gone, vampire grab can be broken free of and no longer jitters, Joker teleports, foes get themselves unstuck, bots split roles on their own. Download the .apk on your phone, open it and allow installing from unknown sources."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.333",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.333/BooHaul-Android-0.2.333-92fac172.apk",
    bytes: 147998519,
    sha256: "5849962a85f07bf41ceae9b3428f61e574e3cb2b599f54c83f14a0142c970e9b",
    date: "2026-11-12",
    note: {
      vi: "Boo Haul 0.2.333 cho Android (commit 92fac172), chơi trên server LIVE. LIVE 0.2.333: voice EOS hết rè + khử vọng, TTS to hơn, iPhone không còn bị rút app khi vuốt cạnh dưới, giá loot trên bệ ẩn, màn hình không tự tắt. Tải file .apk về điện thoại, mở ra rồi cho phép cài từ nguồn ngoài.",
      en: "Boo Haul 0.2.333 for Android (commit 92fac172), on the LIVE server. LIVE 0.2.333: EOS voice no longer crackles plus echo cancellation, louder TTS, iPhone no longer pulls the app away when swiping the bottom edge, loot prices on pads hidden, screen no longer turns off on its own. Download the .apk on your phone, open it and allow installing from unknown sources."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.298",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.298/BooHaul-Android-0.2.298-a35c1124.apk",
    bytes: 147401779,
    sha256: "f2d2b0a76f284776acfbd95d4622de4602140486fdfa2bffc777c4a4be5bec19",
    date: "2026-11-12",
    note: {
      vi: "Boo Haul 0.2.298 cho Android, cùng bản gửi lên store (commit a35c1124), chơi trên server LIVE. Tải file .apk về điện thoại, mở ra rồi cho phép cài từ nguồn ngoài.",
      en: "Boo Haul 0.2.298 for Android, the same build sent to the stores (commit a35c1124), on the LIVE server. Download the .apk on your phone, open it and allow installing from unknown sources."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.336 DEV",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.336/BooHaul-Android-0.2.336-adb2de14.apk",
    bytes: 147142008,
    sha256: "6500f5ce080d502c0e9fbc65d064e9403e669604f5485dfdc86bc3ef9be90f65",
    date: "2026-11-12",
    note: {
      vi: "Boo Haul DEV 0.2.336 cho Android (commit adb2de14 = dev c487b269), chơi trên server DEV, cài song song với bản LIVE (tên Boo Haul DEV). Có bot chia vai, cửa mới + kết giới khoá, két, minimap mới, xà beng phá khoá, bom x2.",
      en: "Boo Haul DEV 0.2.336 for Android (commit adb2de14 = dev c487b269), on the DEV server, installs next to the LIVE app (named Boo Haul DEV). Bot roles, new doors with lock barrier, safe, new minimap, crowbar pries locks, bombs x2."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.145",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.145/BooHaul-Android-0.2.145-6a19e2d7.apk",
    bytes: 145694501,
    sha256: "fd015c17cceb014f1c49a65698b82b29e1a0c77f519891a1abbaa405799e6e1b",
    date: "2026-11-11",
    note: {
      vi: "Boo Haul 0.2.145 cho Android, cùng bản gửi lên store (commit 6a19e2d7), chơi trên server LIVE. Tải file .apk về điện thoại, mở ra rồi cho phép cài từ nguồn ngoài.",
      en: "Boo Haul 0.2.145 for Android, the same build sent to the stores (commit 6a19e2d7), on the LIVE server. Download the .apk on your phone, open it and allow installing from unknown sources."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.105",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.105/BooHaul-Android-0.2.105-8c7a290a.apk",
    bytes: 144588222,
    sha256: "216ba8ab00c478fd28ca123884f81e6ad21d19e46565c431ff55fb9502086c70",
    date: "2026-11-10",
    note: {
      vi: "Boo Haul 0.2.105 cho Android, cùng bản gửi lên store (commit 8c7a290a), chơi trên server LIVE. Tải file .apk về điện thoại, mở ra rồi cho phép cài từ nguồn ngoài.",
      en: "Boo Haul 0.2.105 for Android, the same build sent to the stores (commit 8c7a290a), on the LIVE server. Download the .apk on your phone, open it and allow installing from unknown sources."
    }
  },
  {
    game: "repo2d-unity",
    platform: "android",
    version: "0.2.3",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/boohaul-android-0.2.3/BooHaul-Android-0.2.3-15bf71ff.apk",
    bytes: 144457056,
    sha256: "61dfb35322d55252042d54c1731dad91d869498e020106c77404fd39f5e502c6",
    date: "2026-11-09",
    note: {
      vi: "Boo Haul 0.2.3 cho Android, cùng bản đã gửi lên store (commit 15bf71ff), chơi trên server LIVE. Tải file .apk về điện thoại, mở ra rồi cho phép cài từ nguồn ngoài.",
      en: "Boo Haul 0.2.3 for Android, the same build sent to the stores (commit 15bf71ff), on the LIVE server. Download the .apk on your phone, open it and allow installing from unknown sources."
    }
  },
  {
    game: "walking-trade-bevy",
    platform: "windows-x64",
    version: "af4d473",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/walkingtrade-bevy-af4d473/TheWalkingTrade-Bevy-Windows-x64-af4d473.zip",
    bytes: 640276522,
    sha256: "cc5415fdc284a91a57d2b62970cc9258ea107f515e72ff7af8bbaf7576f46361",
    date: "2026-11-07",
    note: {
      vi: "Bản Bevy cho Windows 64-bit (master f7661f3). Giải nén cả thư mục, chạy TheWalkingTrade.exe. Cần card đồ hoạ hỗ trợ Vulkan hoặc DirectX 12.",
      en: "The Bevy port for Windows 64-bit (master f7661f3). Unzip the whole folder and run TheWalkingTrade.exe. Needs a graphics card with Vulkan or DirectX 12."
    }
  },
  {
    game: "voiddiver",
    platform: "windows-x64",
    version: "0.0.0.135-win1",
    url: "https://github.com/poke5121999-art/hub-downloads/releases/download/voiddiver-0.0.0.135-win1/VoidDiver-Windows-x64-0.0.0.135-win1.zip",
    bytes: 574275022,
    sha256: "9e3ec9e6cda6af458169b816393d1d77a444aaba5582aebff1c4fc89d13d67fb",
    date: "2026-11-05",
    note: {
      vi: "Bản chơi offline, không cần Steam (Unity 6000.3.18f1, Mono). Giải nén, chạy VoidDiver\\VoidDiver.exe. Save nằm trong VoidDiver\\SavesDir cạnh exe.",
      en: "Offline build, no Steam needed (Unity 6000.3.18f1, Mono). Unzip and run VoidDiver\\VoidDiver.exe. Saves go to VoidDiver\\SavesDir next to the exe."
    }
  }
];
