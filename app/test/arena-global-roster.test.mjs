import test from "node:test";
import assert from "node:assert/strict";
import { catalogueArene } from "../../moteur/lib/arene.mjs";

test("Le classement global Arène prend toutes les cartes MR, LR-X et LR, et exclut UR/SSR", () => {
  const G={CHAR_BY_ID:{
    1:{r:"M",appearanceRarity:"MR"},
    2:{r:"M",appearanceRarity:"LR-X"},
    3:{r:"M"},
    4:{r:"M",awakenX:true},
    5:{r:"L"},
    6:{r:"E"},
    7:{r:"S"},
  }};
  assert.deepEqual(catalogueArene(G),[1,2,3,4]);
});
