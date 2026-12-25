export type HandGestureGroup =
  | 'draw'
  | 'camera'
  | 'color'
  | 'spawn'
  | 'magic';

export interface HandGestureDef {
  id: number;
  name: string;
  pose: string;
  action: string;
  group: HandGestureGroup;
  code: string;
  autoByCamera: boolean;
}

export const HAND_GESTURE_GROUPS: { id: HandGestureGroup; label: string }[] = [
  { id: 'draw', label: 'Chizish (1–10)' },
  { id: 'camera', label: 'Kamera (11–20)' },
  { id: 'color', label: 'Rang (21–30)' },
  { id: 'spawn', label: 'Chaqirish (31–40)' },
  { id: 'magic', label: 'Sehr va dunyo (41–50)' },
];

export const HAND_GESTURES: HandGestureDef[] = [
  // Chizish va shakl (1–10)
  { id: 1, name: 'Bosh barmoq bilan chizish', pose: 'Bosh barmoqni chiqarib harakatlantiring', action: 'Havoda bosh barmoq bilan chiziq chizadi', group: 'draw', code: 'thumb_draw', autoByCamera: true },
  { id: 2, name: 'Ko‘rsatkich barmoq qalami', pose: 'Faqat ko‘rsatkich barmoq yuqoriga', action: 'Aniq nozik chiziq chizish rejimi', group: 'draw', code: 'index_draw', autoByCamera: true },
  { id: 3, name: 'Chimchilab chizish (Pinch)', pose: 'Bosh va ko‘rsatkich barmoqni birlashtiring', action: 'Bosib chizadi, ochib qalamni ko‘taradi', group: 'draw', code: 'pinch_draw', autoByCamera: true },
  { id: 4, name: 'V-belgi qalin chiziq', pose: 'Ikki barmoq (g‘alaba belgisi)', action: 'Keng kaligrafik chiziq bilan chizadi', group: 'draw', code: 'peace_brush', autoByCamera: true },
  { id: 5, name: 'Uch barmoq neon nur', pose: 'Uchta barmoqni tik tuting', action: 'Porloq sehrli nurli chiziq chizadi', group: 'draw', code: 'three_neon', autoByCamera: true },
  { id: 6, name: 'Kaft bilan o‘chirg‘ich', pose: 'Besh barmoqni ochiq tuting', action: 'Kaft tekkan joydagi jonzotni o‘chiradi', group: 'draw', code: 'palm_erase', autoByCamera: true },
  { id: 7, name: 'Musht — chizishni tugatish', pose: 'Qo‘lni musht qiling', action: 'Chizilayotgan shaklni darhol jonlantiradi', group: 'draw', code: 'fist_commit', autoByCamera: true },
  { id: 8, name: 'Ikki qo‘l bilan doira', pose: 'Ikki qo‘l barmoqlarini doira qiling', action: 'Osmonda Quyosh yoki Oy yaratadi', group: 'draw', code: 'two_hand_circle', autoByCamera: true },
  { id: 9, name: 'Yurak ishorasi', pose: 'Bosh va ko‘rsatkich barmoq bilan yurak', action: 'Atirgul va mehr uchqunlari yaratadi', group: 'draw', code: 'heart_magic', autoByCamera: true },
  { id: 10, name: 'Tez keskin chiziq', pose: 'Qo‘lni tez uchburchak bo‘ylab silkiting', action: 'Chaqmoqdek porloq yulduz yaratadi', group: 'draw', code: 'star_spark', autoByCamera: true },

  // Kamera va dunyo boshqaruvi (11–20)
  { id: 11, name: 'Chapga surish', pose: 'Ochiq kaftni chapga siljiting', action: 'Kamerani chap tomonga buradi', group: 'camera', code: 'cam_left', autoByCamera: true },
  { id: 12, name: 'O‘ngga surish', pose: 'Ochiq kaftni o‘ngga siljiting', action: 'Kamerani o‘ng tomonga buradi', group: 'camera', code: 'cam_right', autoByCamera: true },
  { id: 13, name: 'Yaqinlashtirish (Zoom In)', pose: 'Ikki qo‘lni bir-biridan uzoqlashtiring', action: 'Dunyoni yaqinroq ko‘rsatadi', group: 'camera', code: 'zoom_in', autoByCamera: true },
  { id: 14, name: 'Uzoqlashtirish (Zoom Out)', pose: 'Ikki qo‘lni yaqinlashtiring', action: 'Keng maydonni uzoqdan ko‘rsatadi', group: 'camera', code: 'zoom_out', autoByCamera: true },
  { id: 15, name: 'Yuqoridan qarash', pose: 'Bosh barmoq yuqoriga (Like)', action: 'Umumiy qush parvozi ko‘rinishi', group: 'camera', code: 'view_overview', autoByCamera: true },
  { id: 16, name: 'Vodiy ko‘rinishi', pose: 'Bosh barmoq pastga (Dislike)', action: 'Vodiy markaziga qaytadi', group: 'camera', code: 'view_valley', autoByCamera: true },
  { id: 17, name: 'Osmon ko‘rinishi', pose: 'Qo‘lni ekran tepasiga ko‘taring', action: 'Kamerani bulutlar va osmonga qaratadi', group: 'camera', code: 'view_sky', autoByCamera: true },
  { id: 18, name: 'Ko‘l ko‘rinishi', pose: 'Qo‘lni ekran pastiga tushiring', action: 'Kamerani ko‘l va baliqlarga qaratadi', group: 'camera', code: 'view_lake', autoByCamera: true },
  { id: 19, name: 'O‘ngga aylantirish', pose: 'Bilakni soat bo‘ylab buring', action: 'Kamerani o‘ngga aylantiradi', group: 'camera', code: 'rotate_cw', autoByCamera: true },
  { id: 20, name: 'Chapga aylantirish', pose: 'Bilakni teskari tomonga buring', action: 'Kamerani chapga aylantiradi', group: 'camera', code: 'rotate_ccw', autoByCamera: true },

  // Rang va bezak (21–30)
  { id: 21, name: 'Keyingi rang', pose: 'Ko‘rsatkich barmoqni o‘ngga egib turish', action: 'Palitradagi keyingi rangga o‘tadi', group: 'color', code: 'color_next', autoByCamera: true },
  { id: 22, name: 'Oldingi rang', pose: 'Jimjiloq (kichik) barmoqni ko‘taring', action: 'Palitradagi oldingi rangga qaytadi', group: 'color', code: 'color_prev', autoByCamera: true },
  { id: 23, name: 'Kamalak rangi (Rock)', pose: 'Ko‘rsatkich va jimjiloq yuqoriga', action: 'Tasodifiy yorqin rang tanlaydi', group: 'color', code: 'color_rainbow', autoByCamera: true },
  { id: 24, name: 'OK — obyektni bo‘yash', pose: 'Bosh va ko‘rsatkich halqa (OK)', action: 'Yaqinidagi jonzot rangini yangilaydi', group: 'color', code: 'ok_recolor', autoByCamera: true },
  { id: 25, name: 'Qizil rang chaqiruvi', pose: 'Bosh barmoq yonga (chap)', action: 'Qalam rangini qizil qiladi', group: 'color', code: 'color_red', autoByCamera: false },
  { id: 26, name: 'Oltin rang chaqiruvi', pose: 'To‘rt barmoq birlashgan', action: 'Qalam rangini oltin-sariq qiladi', group: 'color', code: 'color_gold', autoByCamera: false },
  { id: 27, name: 'Moviy rang chaqiruvi', pose: 'Uch barmoq yonga', action: 'Qalam rangini moviy qiladi', group: 'color', code: 'color_blue', autoByCamera: false },
  { id: 28, name: 'Yashil rang chaqiruvi', pose: 'Bosh va o‘rta barmoq uchma-uch', action: 'Qalam rangini yashil qiladi', group: 'color', code: 'color_green', autoByCamera: false },
  { id: 29, name: 'Binafsha rang chaqiruvi', pose: 'Bosh va nomsiz barmoq uchma-uch', action: 'Qalam rangini binafsha qiladi', group: 'color', code: 'color_violet', autoByCamera: false },
  { id: 30, name: 'Oq nur rangi', pose: 'Bosh va jimjiloq uchma-uch', action: 'Qalam rangini oppoq qiladi', group: 'color', code: 'color_white', autoByCamera: false },

  // Jonzotlar va buyumlar chaqirish (31–40)
  { id: 31, name: 'Sher chaqirish', pose: 'Bosh barmoqni yuqoriga silkitish', action: 'Maydonga oltin Sher chiqaradi', group: 'spawn', code: 'spawn_lion', autoByCamera: true },
  { id: 32, name: 'Qush uchirish', pose: 'Ikki qo‘lni qanotdek qoqish', action: 'Osmonga Burgut uchiradi', group: 'spawn', code: 'spawn_bird', autoByCamera: true },
  { id: 33, name: 'Baliq chaqirish', pose: 'Barmoqlar to‘lqin harakati', action: 'Ko‘lga Delfin yoki Baliq qo‘shadi', group: 'spawn', code: 'spawn_fish', autoByCamera: true },
  { id: 34, name: 'Gul ochish', pose: 'Mushtdan kaftni asta oching', action: 'Yerga Lola yoki Sakura ekadi', group: 'spawn', code: 'spawn_flower', autoByCamera: true },
  { id: 35, name: 'Bino qurish', pose: 'To‘rtta barmoqni tik tuting', action: 'O‘tov yoki Madrasa quradi', group: 'spawn', code: 'spawn_building', autoByCamera: true },
  { id: 36, name: 'Daraxt ekish', pose: 'Ochiq kaftni yuqoriga ko‘taring', action: 'Ulkan Chinor ekadi', group: 'spawn', code: 'spawn_tree', autoByCamera: true },
  { id: 37, name: 'Dinozavr chaqirish', pose: 'Ikki mushtni yonma-yon qo‘ying', action: 'Tiranozavr yoki Vulqon chaqiradi', group: 'spawn', code: 'spawn_dino', autoByCamera: true },
  { id: 38, name: 'Transport chaqirish (Shaka)', pose: 'Bosh barmoq va jimjiloq ochiq', action: 'Mashina yoki Samolyot qo‘shadi', group: 'spawn', code: 'spawn_car', autoByCamera: true },
  { id: 39, name: 'Afsonaviy ajdar', pose: 'Bosh, ko‘rsatkich va jimjiloq ochiq', action: 'Osmonga Ajdar yoki Semurg‘ chiqaradi', group: 'spawn', code: 'spawn_myth', autoByCamera: true },
  { id: 40, name: 'Qarsak — syurpriz!', pose: 'Ikki kaftni qarsakdek birlashtiring', action: '500 tadan tasodifiy jonzot chiqaradi', group: 'spawn', code: 'spawn_clap', autoByCamera: true },

  // Ob-havo, ovoz va maxsus sehr (41–50)
  { id: 41, name: 'Yomg‘ir yog‘dirish', pose: 'Barmoqlarni pastga tushiring', action: 'Dunyoga yomg‘ir hodisasini yoqadi', group: 'magic', code: 'fx_rain', autoByCamera: true },
  { id: 42, name: 'Qor yog‘dirish', pose: 'Ikki kaftni mayin tebrating', action: 'Qishgi qor yog‘ishini boshlaydi', group: 'magic', code: 'fx_snow', autoByCamera: true },
  { id: 43, name: 'Kamalak yaratish', pose: 'Qo‘lni yoy shaklida o‘tkazing', action: 'Osmonda yorqin kamalak chiqaradi', group: 'magic', code: 'fx_rainbow', autoByCamera: true },
  { id: 44, name: 'Chaqmoq chaqirish', pose: 'Ko‘rsatkich bilan tez pastga chizing', action: 'Momaqaldiroq va chaqmoq yoqadi', group: 'magic', code: 'fx_thunder', autoByCamera: true },
  { id: 45, name: 'Tun / Kun almashtirish', pose: 'Ikki bilakni kesishgan tuting', action: 'Yulduzli tun yoki kunduzga o‘tadi', group: 'magic', code: 'fx_night', autoByCamera: true },
  { id: 46, name: 'Ovozni o‘chirish / yoqish', pose: 'Ko‘rsatkichni o‘rtaga tik qo‘ying', action: 'Ovoz effektlarini yoqadi/o‘chiradi', group: 'magic', code: 'toggle_mute', autoByCamera: false },
  { id: 47, name: 'Qo‘l bilan rasmga olish', pose: 'Ikki qo‘l bilan ramka yasang', action: 'Dunyoni PNG rasm qilib yuklaydi', group: 'magic', code: 'snap_png', autoByCamera: true },
  { id: 48, name: 'Dunyoni saqlash', pose: 'OK ishorasini 1 soniya ushlang', action: 'Barcha jonzotlarni brauzerga saqlaydi', group: 'magic', code: 'save_world', autoByCamera: false },
  { id: 49, name: 'Mushakbozlik bayrami', pose: 'Ikki qo‘lni osmonga ko‘taring', action: 'Bayram mushakbozligini yoqadi', group: 'magic', code: 'fx_celebration', autoByCamera: true },
  { id: 50, name: 'Chiziqni bekor qilish', pose: 'Kaftni ikki marta tez siljiting', action: 'Tanlanmagan chiziqni tozalaydi', group: 'magic', code: 'cancel_stroke', autoByCamera: false },
];

export const HAND_GESTURES_BY_ID = new Map<number, HandGestureDef>(
  HAND_GESTURES.map((g) => [g.id, g])
);
