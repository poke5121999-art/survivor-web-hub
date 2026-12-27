// The twelve bosses of the Journey on the map: boss_<id>_rule is his one rule. boss_<id>_counter: what is special against him, never what helps or hurts against everybody. Measured (r6/S/special.py): what one more piece of a verb does against this boss, minus what it does on average against all twelve; Good or Bad only if it is 4 points or more, the same in both samples, and really above or below the average piece. No key: nothing special, so the screens say his rule instead (bossHint, ui/road-why.js). Show it only when has(key).
export default {
  'rv:noi-ap-suat': 'Pressure Cooker', 'rv:ca-chep': 'Leaping Carp', 'rv:hop-he': 'Jack-in-the-Box', 'rv:may-gap': 'Claw Machine', 'rv:banh-sinh-nhat': 'Birthday Cake', 'rv:thuong-luong': 'River Serpent', 'rv:no-than': 'Giant Crossbow',
  'boss_gau-bong_rule': 'Hugs you tight. Lose, and he keeps a piece.', 'boss_noi-ap-suat_rule': 'Each time he loses a fifth of his Health, he blasts it back at you.', 'boss_ca-chep_rule': 'If he lasts 7 seconds, the fish becomes a dragon.',
  'boss_tu-lanh_rule': 'A freezing breath every 6 seconds. It stuns.', 'boss_hop-he_rule': 'The lid can pop any second. It hits hard and throws you up.', 'boss_may-gap_rule': 'Eats coins. Every 6 seconds he drops you, harder with every coin.',
  'boss_tu-dien_rule': 'His heavy blows cost you Health and speed.', 'boss_banh-sinh-nhat_rule': 'A candle every 2 seconds. After the fifth, the whole cake explodes.', 'boss_dong-ho-bao-thuc_rule': 'Faster and stronger every 2 seconds.',
  'boss_dau-lan_rule': 'Swallows firecrackers, then spits them all out.', 'boss_thuong-luong_rule': 'The water keeps rising and drinks your Spin.', 'boss_no-than_rule': 'Draws for 6 seconds, then one huge shot.',
  'boss_gau-bong_counter': 'Good: Freeze, Slash. Bad: Poison, Burn.',
  'boss_noi-ap-suat_counter': 'Good: Freeze. Bad: Burn, Poison.',
  'boss_ca-chep_counter': 'Good: Freeze. Bad: Poison.',
  'boss_tu-lanh_counter': 'Good: Poison. Bad: Slash.',
  'boss_hop-he_counter': 'Good: Block.',
  'boss_may-gap_counter': 'Good: Block.',
  'boss_tu-dien_counter': 'Good: Freeze.',
  'boss_banh-sinh-nhat_counter': 'Good: Poison.',
  'boss_dong-ho-bao-thuc_counter': 'Good: Block.',
  'boss_dau-lan_counter': 'Good: Poison.',
};
