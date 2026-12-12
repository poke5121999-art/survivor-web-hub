# Giấy phép

| Thành phần | Nguồn | Giấy phép | Dùng ở |
|---|---|---|---|
| three.js r170 | https://github.com/mrdoob/three.js (bản vendored từ `~/voxel-ref/voxel-lab/vendor/`) | MIT (`vendor/LICENSE-three`) | Render |
| Mã Relay/UGS (`relay.js`, `ugs.js`, `room.js`) | survivor-web-hub `games/mini-mart-coop/js/net/` | Cùng chủ dự án | Co-op |
| Giao thức dây (`src/shared/net/wire.js`) | Viết mới cho dự án này (không lấy từ nơi khác) | Của dự án | Co-op, Relay |
| Ý tưởng/mã voxel-lab | `~/voxel-ref/voxel-lab` | Cùng chủ dự án | Tham khảo kỹ thuật |
| Playwright (công cụ test, không ship) | Microsoft | Apache-2.0 | `tools/` |
| Rapier (`@dimforge/rapier3d-compat` 0.21, chỉ để so sánh ở P2b, không ship, không vào repo) | Dimforge | Apache-2.0 | `docs/PROTOTYPES.md` P2b |

Không có texture, model, âm thanh hay font bên thứ ba: tất cả sinh bằng code. Tham khảo mod/game chỉ để học cơ chế (`docs/references/`); không chép code, tên, hình, âm.

## Giấy phép của mod/game tham khảo (chỉ học cơ chế, không dùng gì của họ)
Theo review N9 (kiểm qua subagent của người review): Valkyrien Skies 2 LGPL-3.0; Create: Steam 'n' Rails LGPL-3.0; TaCZ GPL-3.0 với asset CC BY-NC-ND; Warium và Control Craft giữ mọi quyền; Create Big Cannons giấy phép riêng. Create MIT (theo tài liệu). Vì không chép mã, asset, tên hay hình nào, các giấy phép này không ràng buộc game; ghi lại để ai mở rộng sau biết không được chép.
