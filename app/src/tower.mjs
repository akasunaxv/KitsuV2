export function climb(G, B, team, seed, tactic=null) {
  let units = team;
  for (let floor = 1; floor <= 400; floor++) {
    const { st } = G.setupTower(floor, units, seed + floor * 7919);
    const maximum = B.allies(st).map((ally) => ally.maxHp);
    let actions = 0;
    while (!B.outcome(st) && ++actions <= 2000) {
      const unit = B.nextActor(st);
      const turn = B.startTurn(st, unit);
      if (!unit.alive || turn.skip || B.outcome(st)) {
        B.skipTurn(unit);
        continue;
      }
      if (unit.side === "enemy") {
        B.enemyAct(st, unit);
        continue;
      }
      const use = B.autoGear(st, unit);
      if (use) B.castGear(st, unit, use.id, use.target);
      if (B.outcome(st)) break;
      const usual=B.autoChoice(st,unit),move=tactic?tactic(B,st,unit,usual):usual;
      B.act(
        st,
        unit,
        move.kind,
        B.needsTarget(unit, move.kind) ? move.target : undefined,
      );
    }
    if (B.outcome(st) !== "win") return floor - 1;
    units = G.towerAfterWin(
      units.map((unit, i) => ({ ...unit, max: maximum[i] })),
      st,
      floor,
    );
  }
  return 400;
}
