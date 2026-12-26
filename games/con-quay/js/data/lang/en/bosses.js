// The twelve bosses of the Journey on the map: boss_<id>_rule is his one rule. boss_<id>_counter: what helps against him, in the words of v_* (words.js), from lane T's r6/T/counters.txt; chapter 1 only, chapters 2 to 4 wait for a new balance. Show it only when has(key).
export default {
  'rv:noi-ap-suat': 'Pressure Cooker', 'rv:ca-chep': 'Leaping Carp', 'rv:hop-he': 'Jack-in-the-Box', 'rv:may-gap': 'Claw Machine', 'rv:banh-sinh-nhat': 'Birthday Cake', 'rv:thuong-luong': 'River Serpent', 'rv:no-than': 'Giant Crossbow',
  'boss_gau-bong_rule': 'Hugs you tight. Lose, and he keeps a piece.', 'boss_noi-ap-suat_rule': 'Each time he loses a fifth of his Health, he blasts it back at you.', 'boss_ca-chep_rule': 'If he lasts 7 seconds, the fish becomes a dragon.',
  'boss_gau-bong_counter': 'Good: Freeze, Block, Slash. Bad: Burn.', 'boss_noi-ap-suat_counter': 'Good: Freeze, Block. Bad: Zap, Burn.', 'boss_ca-chep_counter': 'Good: Freeze, Block. Bad: Zap, Burn.',
  'boss_tu-lanh_rule': 'A freezing breath every 6 seconds. It stuns.', 'boss_hop-he_rule': 'The lid can pop any second. It hits hard and throws you up.', 'boss_may-gap_rule': 'Eats coins. Every 6 seconds he drops you, harder with every coin.',
  'boss_tu-dien_rule': 'His heavy blows cost you Health and speed.', 'boss_banh-sinh-nhat_rule': 'A candle every 2 seconds. After the fifth, the whole cake explodes.', 'boss_dong-ho-bao-thuc_rule': 'Faster and stronger every 2 seconds.',
  'boss_dau-lan_rule': 'Swallows firecrackers, then spits them all out.', 'boss_thuong-luong_rule': 'The water keeps rising and drinks your Spin.', 'boss_no-than_rule': 'Draws for 6 seconds, then one huge shot.',
};
