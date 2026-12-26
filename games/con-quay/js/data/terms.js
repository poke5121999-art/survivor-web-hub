// Giải nghĩa từ khoá, hiện dưới câu của món. Số lấy từ luật trong js/sim/match.js, đổi luật thì đổi ở đây.
// Mỗi dòng: [mẫu tìm trong câu, tên, câu đầy đủ, câu ngắn cho người mới (tối đa 8 chữ)]. Từ càng lạ càng đứng trên.
export const TERMS = [
  [/Nguyền/, 'Nguyền', 'mỗi dấu làm địch hao thêm 0,1% sức quay mỗi giây, tới hết trận.', 'địch hao sức quay nhanh hơn.'],
  [/Cháy|cháy/, 'Cháy', 'mỗi giây mất khoá bằng khoảng nửa số Cháy, rồi nguội dần.', 'mỗi giây mất khoá (máu), rồi nguội dần.'],
  [/Độc(?! Cô| Hành| Đắc)/, 'Độc', 'xuyên qua Giáp, mỗi giây mất khoá bằng nửa số Độc, không tự hết. Hồi khoá thì giảm bớt.', 'mỗi giây mất khoá (máu), không tự hết.'],
  [/(?<!\p{L})[Đđ]iện(?! tử)(?!\p{L})/u, 'Điện', 'để dành trên con quay, tối đa 30. Nhiều món dùng điện để đánh.', 'để dành, có món dùng để đánh.'],
  [/Giáp/, 'Giáp', 'lớp đỡ đòn. Hết Giáp mới mất khoá.', 'đỡ đòn thay cho khoá (máu).'],
  [/Nộ/, 'Nộ', 'thanh cam. Đầy 100 thì linh thú tung chiêu cuối.', 'đủ 100 thì tung chiêu cuối.'],
  [/Choáng/, 'Choáng', 'đứng yên, mọi món ngừng hồi chiêu. Vừa hết thì đứng vững một nhịp, chưa Choáng lại được; bị dồn dập thì lần sau ngắn hơn.', 'đứng yên, không ra đòn được.'],
  [/[Đđ]óng băng/, 'Đóng băng', 'món đó ngừng hoạt động cho tới khi băng tan. Vừa tan thì một nhịp sau mới đóng lại được; bị dồn dập thì lần sau ngắn hơn.', 'món đó ngừng hoạt động.'],
  [/[Cc]ú nặng/, 'Cú nặng', 'cú va mạnh, có dồn lực.', 'cú va thật mạnh.'],
  [/[Cc]hí mạng/, 'Chí mạng', 'đòn đánh gấp đôi sát thương.', 'đòn đau gấp đôi.'],
  [/[Hh]ồi chiêu/, 'Hồi chiêu', 'thời gian chờ giữa hai lần món tự ra đòn.', 'thời gian chờ để đánh tiếp.'],
  [/khảm/, 'Khảm', 'gắn món 1 cung vào trong món to. Món đó ra đòn cùng, mạnh một nửa.', 'gắn món nhỏ vào món to.'],
  [/[Gg]hì/, 'Ghì nhau', 'hai con quay ép sát, không rời ra.', 'hai con quay ép sát nhau.'],
  [/[Ll]ướt vành/, 'Lướt vành', 'con quay chạy sát mép sân.', 'chạy sát mép sân.'],
  [/văng vào thành sân/, 'Văng vào thành sân', 'bị đẩy va vào mép sân.', 'bị đẩy va vào mép sân.'],
  [/[Ss]ức quay/, 'Sức quay', 'thanh xanh lá. Cạn là đổ xuống và thua, dù khoá còn nguyên.', 'cạn là thua.'],
  [/[Cc]ân bằng/, 'Cân bằng', 'món nặng dồn một bên thì con quay lệch, lắc và mau cạn sức quay.', 'món nặng chia đều hai bên.'],
  [/[Kk]hoá/, 'Khoá', 'máu của con quay. Về 0 là bung ra và thua.', 'máu của con quay, về 0 là thua.'],
];
export const termsIn = (s, max = 3) => TERMS.filter(([re]) => re.test(s)).slice(0, max);
