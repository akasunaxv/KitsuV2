import test from "node:test";
import assert from "node:assert/strict";
import { catalogueArene, cartesArenePossedees } from "../../moteur/lib/arene.mjs";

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

test("L'Arène personnelle ne retient que les MR, LR-X et LR réellement possédées",()=>{
 const G={CHAR_BY_ID:{
  1:{r:"M",appearanceRarity:"MR"},2:{r:"M",appearanceRarity:"LR-X"},
  3:{r:"M"},4:{r:"M",awakenX:true},5:{r:"L"},6:{r:"E"}
 }};
 const save={owned:{1:1,2:1,3:1,4:1,5:1,6:1,7:0}};
 assert.deepEqual(cartesArenePossedees(G,save),[1,2,3,4]);
});
