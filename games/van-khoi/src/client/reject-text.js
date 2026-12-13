// Why the server refused a block change, in words for the player (acceptance M4 #15).
export const REJECT_VI = {
  height: 'Không đặt được: quá cao hoặc quá thấp',
  reach: 'Không đặt được: xa quá, không với tới',
  unbreakable: 'Khối này không phá được',
  'not placeable': 'Khối này không đặt được',
  occupied: 'Không đặt được: ô này đã có khối',
  'not held': 'Không đặt được: bạn không còn khối này trong tay',
  protected: 'Đường ray và nhà ga của tuyến tàu được bảo vệ: không phá, không xây được',
};
export const rejectMessage = why => REJECT_VI[why] || 'Không đặt được khối ở đây';
