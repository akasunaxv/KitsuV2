import test from "node:test";
import assert from "node:assert/strict";
import { catalogueArene } from "../../moteur/lib/arene.mjs";

test("Le classement mondial Arène ne retient que MR, LR-X et LR, même hors collection", () => {
  const G={CHAR_BY_ID:{
    1:{r:"M",appearanceRarity:"MR"},
    2:{r:"M",appearanceRarity:"LR-X"},
    3:{r:"M"},
    4:{r:"M",awakenX:true},
    5:{r:"L"},
    6:{r:"L",awakenX:true},
    7:{r:"E"},
    8:{r:"E",awakenX:true},
    9:{r:"S"},
    10:{r:"M",prototype:true},
  }};
  assert.deepEqual(catalogueArene(G),[1,2,3,4]);
});
