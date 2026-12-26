// Later pieces of the Journey: 12 packs of 3 per spirit, opened by the run's score, and body pieces won by deeds. Built by r6/T/mkpacks.mjs from the plan in STS-WIKI.md part B; order inside is by hand-made rules, safe to edit.
export const PACKS = {
  'chu-tuoc': ['da-lua duoi-cao bep-than-hoa', 'banh-mi ca-phe-phin bi-sat', 'nhan-tinh-cau khop-lun mui-cao-su', 'dau-lan banh-phao binh-ga', 'noi-ap-suat banh-xeo xe-may-cu', 'ban-xoay-gom khop-sua mui-ten-lua', 'vo-sau-rieng may-ep-mia may-cat-co', 'ong-than-tai banh-da xe-hu-tieu', 'dia-than khop-bom mui-dem-tu', 'lo-ren duoc-te dau-may', 'nui-lua may-ban-nuoc canh-phuong', 'ket-sat phao-hoa mat-troi'],
  'thanh-long': ['cau-dao luon-dien nhiet-ke', 'dan-bau day-cu-roa hu-vang', 'dia-gang khop-ca-kheo mui-giac-hut', 'cuon-tesla nam-cham mat-bao', 'coi-hoi dan-organ tu-da', 'mam-ngu-qua khop-bup-be mui-khoan', 'dieu-hoa ban-bi bien-ap', 'may-dien-tu ban-nao du-quay', 'dia-song-sinh khop-ve-sau mui-hu-mam', 'la-ban lau-cu-lao do-vong-xuyen', 'cot-dien ray-dien tam-set', 'ban-cau-co keo-cat-duyen guom-rua-vang'],
  'bach-ho': ['ga-gio du-luon chuong-gio', 'dieu-giay bu-me-rang dan-co', 'dia-lech khop-chin-chot mui-com-pa', 'dong-xu-co so-no dan-trung', 'quat-ba-tieu canh-nang quat-tran', 'vanh-xe-dap khop-tu-siet mui-bang', 'thuyen-buom cua-chop gang-dam', 'cao-cao luoi-cua dao-bau', 'bep-hong-ngoai khop-lat-dat chao-gang', 'bao-kim ken-xung-tran coi-xay-gio', 'doc-co-kiem vuot-cuong-phong cung-thach-sanh', 'truc-thang roi-nuoc voi-rong'],
  'huyen-vu': ['re-da nghe-da u-moi', 'can-can binh-nhot coc-bach-dang', 'dia-nuoc khop-ro-tre mui-patin', 'mai-rua chay-gia nha-ong', 'xe-rua xe-lu cong-lang', 'bap-benh khop-giam-chan mui-bien-hinh', 'may-khau ruong-bac-thang ca-noc', 'cua-da bua-ta mat-na-tuong', 'vong-quay khop-rong-cuon ca-duoi', 'bong-doi trong-dong thanh-co-loa', 'hoa-thach cong-chieng voi-chin-nga', 'noi-pho thuy-ngan dan-da'],
  'cuu-vi-ho': ['rang-doi moi-cau-hon bup-be-ghim', 'nam-doc trung-ky-sinh binh-ruou-ran', 'coi-xay khop-o-cam mui-but-long', 'phao-thi tien-am-phu qua-mo', 'cao-su-den gieng-can man-suong', 'vo-dai khop-dong-ho mui-chau-chau', 'cay-nap-am binh-axit to-ong', 'binh-xit lo-hoa-vang dia-doi', 'ngua-go-quay ho-den', 'dam-lay met-bun-dau thung-phuy', 'dong-ho-cat so-nam-tao xa-vuong', 'con-ret bach-tuoc vac-ngu-doc'],
};
for (const b in PACKS) PACKS[b] = PACKS[b].map((s) => s.split(' '));
/** Score needed for pack 1, 2, ... of a spirit, each counted from zero; the rest is carried over. */
export const STEPS = [60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360, 390];
/** Never less than this from one run. */
export const LEAST = 60;
/** Body pieces that do not lie in a pack. */
export const DEED_PIECES = ''.split(' ');
