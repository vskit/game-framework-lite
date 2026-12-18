import { AssetManager, FixedStep, Scope, type Replay } from "../../src/index.ts";
import type { FrameClock, MiniAPI, MiniImage } from "../../mini/api.ts";
import { attachMini, drawSprites } from "../../mini/host.ts";
import { miniAudio, miniImage, miniStorage } from "../../mini/services.ts";
import { HEIGHT, HZ, WIDTH, type Command } from "./model.ts";
import { createScene, textureNames, type Artwork } from "./scene.ts";
import { session } from "./session.ts";
import { demonstration } from "./replay.ts";
import { player, type Cue, type Run } from "./player.ts";
import { hud, message, type Action } from "./mini-hud.ts";

/** Shared native game. The two entry points only select the platform namespace. */
export function mountDragon(api: MiniAPI, clock: FrameClock) {
  const scope = new Scope();
  const fixed = new FixedStep(HZ);
  const controls = hud();
  const sound = miniAudio<Cue>(api, cue => `audio/${cue}.wav`);
  const user = player(miniStorage(api), sound);
  const images = new AssetManager((name: typeof textureNames[number]) => miniImage(api, `images/${name}.png`),
    () => { /* Native Image has no destroy API. Drop references on scope exit. */ });
  let scene: ReturnType<typeof createScene<MiniImage>> | undefined;
  let loaded = 0;
  let run: Run | undefined;
  let time = 0;
  let loading = false, hidden = false, painted = false;
  let error = "";
  scope.defer(sound.dispose);
  scope.defer(() => { scene = undefined; });
  scope.defer(() => run?.dispose());

  async function reset(seed: number, replay?: Replay<Command> | "demo") {
    if (loading || scope.closed) return;
    loading = true;
    painted = false;
    error = "";
    try {
      if (!scene) {
        loaded = 0;
        const group = await images.acquireGroup(scope, textureNames, n => { loaded = n; });
        if (scope.closed) return;
        const art = {} as Artwork<MiniImage>;
        for (const name of textureNames) art[name] = group.get(name)!;
        scene = createScene(art);
      }
      if (scope.closed) return;
      const next = await session(seed, replay === "demo" ? await demonstration(seed) : replay);
      if (scope.closed) return next.dispose();
      run?.dispose();
      run = next;
      if (hidden) run.pause(true);
      fixed.reset();
      time = 0;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally {
      loading = false;
    }
  }

  function action(game: Run, key: Action) {
    switch (key) {
      case "sound":
        user.toggleSound();
        if (!user.profile.sound) sound.stop();
        break;
      case "pause": case "resume":
        game.pause(key === "pause");
        fixed.reset();
        break;
      case "revive": game.input("revive"); break;
      case "demo": void reset(game.seed, "demo"); break;
      case "replay": void reset(game.seed, game.tape()); break;
      case "restart": void reset(game.seed); break;
      case "fresh": void reset(Math.floor(Math.random() * 0x100000000)); break;
    }
  }

  scope.defer(attachMini(api, clock, {
    width: WIDTH, height: HEIGHT,
    suspend() {
      hidden = true;
      run?.pause(true);
      fixed.reset();
      sound.stop();
      painted = false;
    },
    pointer(x, y) {
      if (loading) return;
      if (error) { void reset(run?.seed ?? 2026); return; }
      if (!run || !painted) return;
      const key = controls.hit(x, y);
      if (key) {
        painted = false;
        action(run, key);
      } else if (y >= 130 && !run.finished && !run.paused && !run.replaying) {
        run.input(x < WIDTH / 2 ? "left" : "right");
      }
    },
    frame(ctx, dt) {
      hidden = false;
      if (error) return message(ctx, "轻点重试", error.slice(0, 42));
      if (!scene || !run || loading) return message(ctx, "跃 龙 门", `加载画卷 ${loaded} / ${textureNames.length}`);
      const active = run;
      if (!active.paused) {
        time += Math.min(dt, 0.1);
        fixed.advance(dt, () => user.step(active));
      }
      scene.sync(active.state, time);
      drawSprites(ctx, scene.stage.sprites);
      controls.draw(ctx, active, user.profile);
      painted = true;
    },
  }));
  return { ready: reset(2026), get run() { return run; }, dispose: () => scope.dispose() };
}
