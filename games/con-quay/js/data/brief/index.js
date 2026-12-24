// Gộp dòng ngắn (cú pháp và luật viết: docs/BRIEF.md). Mục nào chưa có dòng ngắn thì giao diện tự lùi về câu đầy đủ.
import p0 from './p0.js'; import p1 from './p1.js'; import p2 from './p2.js'; import p3 from './p3.js'; import bk, { SAME_ID } from './bk.js'; import quest from './quest.js';
export const BRIEF = { ...p0, ...p1, ...p2, ...p3 };
/** Bí kíp. Bốn bí kíp trùng mã với món nên dòng của chúng nằm riêng ở SAME_ID. */
export const TR_BRIEF = { ...bk, ...SAME_ID };
/** Nhiệm vụ in trên món: { id nhánh: dòng ngắn }. */
export const QUEST_BRIEF = quest;
