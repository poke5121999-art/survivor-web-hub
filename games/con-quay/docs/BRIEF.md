# Dòng ngắn của món và bí kíp

Chủ dự án (24/12/2026): "giải thích item này nhiều chữ quá, rất lười đọc". Thẻ món chỉ hiện dòng ngắn: **khi nào** → **ra gì**, bằng biểu tượng và số. Câu đầy đủ vẫn còn, nằm sau nút Chi tiết.

Tệp `js/data/brief/<nhóm>.js`: `export default { 'id-mon': [dòng chính, dòng đời 2, dòng đời 3, dòng đời 4], ... }`. Bí kíp chỉ có một phần tử. Dòng chính được xuống dòng bằng `|`, tối đa 2 dòng. Dòng đời N là khả năng thêm ở `perks[N]`; đời nào không có thì để `''`.

Cú pháp: chữ thường xen thẻ `<tên giá trị>`. Giá trị là số viết thẳng, hoặc chỗ điền `{khoá}` / `{khoá*3}` lấy từ `v` của món như trong `text` gốc. Dòng chính phải dùng chỗ điền vì số đổi theo đời.

- Khi nào (đứng đầu dòng, có thể ghép hai thẻ): `<hit>` đánh trúng · `<struck>` bị đánh · `<clash>` mỗi cú va, `<clash 5>` cứ 5 cú · `<cd 6>` mỗi 6 giây · `<start>` vào trận · `<heavy>` cú nặng · `<wall>` đối thủ đập thành hoặc rơi xuống · `<ult>` chiêu cuối · `<low 50>` khoá dưới 50% · `<fire>` món khác ra đòn · `<win>` thắng trận · `<day>` mỗi sáng · `<sell>` bán · `<buy>` mua · `<if>` có điều kiện (kèm vài chữ)
- Ra gì: `<dmg>` sát thương · `<burn>` Nung · `<poison>` Độc · `<charge>` Tích điện · `<shield>` Giáp · `<heal>` Vá · `<lock>` khoá tối đa · `<spin>` sức quay của mình · `<drain>` hút sức quay đối thủ · `<rage>` Nộ · `<stun>` Choáng (giây) · `<freeze>` đóng băng (giây) · `<slow>` chậm · `<push>` đẩy · `<pull>` kéo · `<crit>` chí mạng · `<evade>` né · `<haste>` món hồi nhanh · `<again>` ra đòn thêm lần nữa · `<grow>` lớn dần · `<gold>` vàng · `<xp>` kinh nghiệm · `<atk>` đòn mạnh hơn · `<weak>` đối thủ yếu đi
- Ở đâu: `<left>` món bên trái · `<right>` bên phải · `<adj>` món kề · `<opp>` cung đối diện · `<self>` món này · `<all>` cả vòng
- Hệ và nhóm: `<lua>` `<set>` `<gio>` `<dat>` `<am>` `<thep>` `<doc>`; `<thu>` `<may>` `<no>` `<luoi>` `<nhac>` `<co>` `<an>`

Luật viết:
1. Mỗi dòng tối đa 7 chữ ngoài thẻ, càng ít càng tốt; nhiều dòng không cần chữ nào. Ví dụ Nanh Than: `<hit> <dmg {dmg}> <burn {burn}>`.
2. Chữ là lời nói thường, tiếng Việt tự nhiên. Không gạch ngang dài, không "part", không câu kể chuyện.
3. Không bịa, không đổi nghĩa. Bỏ được: lời tả cảnh, trần tối đa hiếm khi chạm, chi tiết phụ. Không bỏ được: điều kiện, cái giá phải trả, giới hạn làm người chơi hiểu sai sức mạnh.
4. Số trong dòng ngắn phải có trong câu gốc (hoặc là chỗ điền của nó). Phần trăm thì viết `35%`.
5. Đọc luật trong `on` khi câu gốc chưa rõ.

Kiểm: `node tools/brief.mjs [nhóm]`.

Nhiệm vụ in trên món nằm riêng ở `js/data/brief/quest.js`, khoá là id nhánh trong `data/quests.js`: một dòng, tối đa 5 chữ ngoài thẻ, không ghi lại số lần vì đã có bộ đếm. Kiểm riêng: `node tools/brief.mjs quest`.
