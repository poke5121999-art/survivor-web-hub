// The data tables that carry text, by the names tools/lang.mjs gives them (file.export). A language lays its texts on these.
import { ELEMENTS, TAGS, TIERS } from '../parts.js';
import { TERMS } from '../terms.js';
import { BEAST_GIFT } from '../beast-gifts.js';
import { BEAST_EVENTS, BEAST_TRAINING } from '../beast-only.js';
import bk, { SAME_ID } from '../brief/bk.js';
import { BEAST_SAY, CHARM_SAY, CHARM_SHORT, FOE, SHOP_SAY, TR_SHORT } from '../brief/foe.js';
import { BRIEF } from '../brief/index.js';
import { BUILD, CHARMS, COMBOS } from '../combos.js';
import { ALTARS, ENC, EVENTS, GHOST_NAMES, SHOPS } from '../encounters.js';
import { FORMS_A } from '../forms-a.js';
import { FORMS_B } from '../forms-b.js';
import { FORMS_C } from '../forms-c.js';
import { QUEST } from '../quests.js';
import { TRAINING } from '../training.js';
export const TAB = {
  'parts.ELEMENTS': ELEMENTS, 'parts.TAGS': TAGS, 'parts.TIERS': TIERS, 'terms.TERMS': TERMS, 'beast-gifts.BEAST_GIFT': BEAST_GIFT, 'beast-only.BEAST_EVENTS': BEAST_EVENTS, 'beast-only.BEAST_TRAINING': BEAST_TRAINING,
  'brief/bk.default': bk, 'brief/bk.SAME_ID': SAME_ID, 'brief/foe.BEAST_SAY': BEAST_SAY, 'brief/foe.CHARM_SAY': CHARM_SAY, 'brief/foe.CHARM_SHORT': CHARM_SHORT, 'brief/foe.FOE': FOE, 'brief/foe.SHOP_SAY': SHOP_SAY, 'brief/foe.TR_SHORT': TR_SHORT, 'brief/index.BRIEF': BRIEF,
  'combos.BUILD': BUILD, 'combos.CHARMS': CHARMS, 'combos.COMBOS': COMBOS, 'encounters.ALTARS': ALTARS, 'encounters.ENC': ENC, 'encounters.EVENTS': EVENTS, 'encounters.GHOST_NAMES': GHOST_NAMES, 'encounters.SHOPS': SHOPS,
  'forms-a.FORMS_A': FORMS_A, 'forms-b.FORMS_B': FORMS_B, 'forms-c.FORMS_C': FORMS_C, 'quests.QUEST': QUEST, 'training.TRAINING': TRAINING,
};
