# Enemy Bible

Enemies are corruptions of time: Fracture shadows and echoes that should not exist. They are
**not** living creatures. Defeat means they dissolve into light. Nothing bleeds and no bodies are left behind.

Source of truth in code: `src/enemies/EnemyConfig.ts` (stats), `src/enemies/EnemyRegistry.ts`
(which levels may use which enemies). Tests: `tests/combat.test.ts`.

## Progression

| Levels | Tier | Enemies | Status |
|---|---|---|---|
| 1–2 | none | — no enemies; the player learns movement, Time Shift and Echo Sight in peace | enforced (`NO_ENEMY_LEVELS`, tested) |
| 3–7 | basic | Shadowling (L3), Thorn Crawler (L4), Echo Wisp (L5) | **Shadowling implemented**; the other two are planned only |
| 8–15 | advanced | — | not designed yet |
| 16–30 | elite | — | not designed yet |
| 31–50 | legendary | — | not designed yet |

Bosses (data only, `src/combat/BossManager.ts`; none can be spawned yet): Warden (Ch 4),
Echo Guardian (Ch 5), Collapsed Core (Ch 7), The Keeper (Ch 8).

## Shadowling — implemented (Milestone 1)

*A knot of the Fracture's shadow that only exists in the Present. In the Past it is an empty
outline: the shadow has not happened yet.*

- **Look** (procedural, no model file yet): a dark flame-shaped body with a violet aura rim,
  narrow cyan slit eyes, a turning shard of Fracture crystal in its chest, smoky tendrils and a
  soft ground shadow. Height about 0.85 m, so roughly half of Aaron's height.
- **Era**: Present only. While the player is in the Past, every Shadowling is *dormant*: it is drawn at
  16 % opacity, it is frozen, it cannot be hit and it cannot hurt.
- **Stats**: 3 HP · patrol 1.2 m/s · chase 3.1 m/s · notices you within 7 m (and 2.6 m of height)
  after 0.45 s · gives up beyond 11 m after 1.5 s.
- **Attack: Shadow Lunge**: 1 damage, 1.25 m reach.
  - **Telegraph** 0.65 s, above the 0.5 s minimum that every enemy must meet. During it the aura,
    eyes and shard turn magenta and flare, the body coils down, and a magenta strip on the ground
    shows exactly how far the lunge reaches.
  - Active 0.18 s, recover 0.75 s, cooldown 1.4 s.
- **Reactions**: each hit staggers it for 0.35 s with a knockback of 4.5 m/s and a white flicker.
  When defeated, it dissolves over 0.8 s.
- **States**: Idle → Patrol → Detect (a gold diamond spins above it) → Chase → PrepareAttack
  (telegraph) → Attack → Recover → Chase…; Stagger and Defeated can be reached from any living state.
- **Fair play**:
  - only one enemy attacks at a time (attack token);
  - it never walks off ledges or through walls and doors (ground probe from the level's own blocks);
  - it has no collider, so it never blocks the route;
  - Kael's slow field slows it to 35 %.

## Planned (not implemented — no stats, no art)

| Enemy | Level | Idea (to be designed) |
|---|---|---|
| Thorn Crawler | 4 | Bramble creature that clings to walls in Thornwood |
| Echo Wisp | 5 | Floating echo that is only visible with Echo Sight |

The game cannot spawn either one: `validateEncounter` rejects any enemy whose status is not `implemented`.
