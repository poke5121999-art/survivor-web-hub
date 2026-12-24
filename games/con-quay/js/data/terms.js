// Giải nghĩa từ khoá, hiện dưới thẻ món khi chữ có nhắc tới. Số lấy từ luật trong js/sim/match.js, đổi luật thì đổi ở đây.
export const TERMS = [
  [/Nung/, 'Nung', 'lửa bám trên con quay, mỗi giây mất khoá bằng khoảng nửa số Nung, tự nguội dần.'],
  [/Độc/, 'Độc', 'ngấm xuyên Giáp, mỗi giây mất khoá bằng nửa số Độc, không tự hết. Vá khoá thì giảm bớt.'],
  [/Giáp/, 'Giáp', 'lớp đỡ đòn trước khi mất khoá.'],
  [/[Vv]á (?:\d|\{|khoá)|[Hh]ồi khoá/, 'Vá', 'hồi lại khoá đã mất.'],
  [/Tích điện|điện/, 'Tích điện', 'để dành trên con quay, tối đa 30. Nhiều món lấy số điện này ra đánh.'],
  [/Choáng/, 'Choáng', 'đứng khựng, các món ngừng hồi chiêu.'],
  [/[Đđ]óng băng/, 'Đóng băng', 'món đó ngừng hoạt động cho tới khi băng tan.'],
  [/Nộ/, 'Nộ', 'thanh cam. Đầy 100 thì linh thú tung chiêu cuối.'],
  [/[Ss]ức quay/, 'Sức quay', 'thanh xanh. Cạn là đổ xuống và thua, dù khoá còn nguyên.'],
  [/[Cc]hí mạng/, 'Chí mạng', 'đòn đánh gấp đôi.'],
  [/[Kk]hoá/, 'Khoá', 'máu của con quay. Về 0 là bung.'],
];
export const termsIn = (s, max = 3) => TERMS.filter(([re]) => re.test(s)).slice(0, max);
