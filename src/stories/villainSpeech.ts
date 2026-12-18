import type { Shot } from "./episodes";
import {
  AnimationClip,
  AnimationMixer,
  LoopOnce,
  MathUtils,
  Mesh,
  Object3D,
} from "three";
import type { SpeechState } from "./storyAudio";

const fadeSeconds = 0.25;
export function createVillainSpeech(
  actor: Object3D,
  animations: AnimationClip[],
) {
  const mixer = new AnimationMixer(actor);
  const clips = new Map(
    animations.map((clip) => [clip.name.trim().toLowerCase(), clip]),
  );
  const actions = new Map(
    Array.from(clips, ([name, clip]) => {
      // Facial channels stay independent of the body performance.
      const body = new AnimationClip(
        clip.name,
        clip.duration,
        clip.tracks.filter(
          (track) => !/jaw|morphTargetInfluences/i.test(track.name),
        ),
      );
      return [name, mixer.clipAction(body)] as const;
    }),
  );
  const idle = actions.get("idle"),
    talk = actions.get("talk") ?? idle,
    point = actions.get("point");
  const finale = actions.get("iloveit");
  if (finale) {
    finale.setLoop(LoopOnce, 1);
    finale.clampWhenFinished = true;
  }
  point?.setEffectiveTimeScale(0);
  idle?.play();
  let current = idle;
  const layers = Array.from(actions.values(), (action) => ({
    action,
    initial: action === idle ? 1 : 0,
  }));
  for (const { action, initial } of layers) action.setEffectiveWeight(initial);
  let fadeTime = fadeSeconds;
  const head = actor.getObjectByName("mixamorigHead"),
    chest = actor.getObjectByName("mixamorigSpine2");
  const neck = actor.getObjectByName("mixamorigNeck");
  const overlays = [neck, head, chest]
    .filter((bone): bone is Object3D => !!bone)
    .map((bone) => ({ bone, base: bone.quaternion.clone() }));
  const samples = new Float32Array(256);
  const face = actor.getObjectByName("WhiteClown");
  const jaw = face instanceof Mesh ? face.morphTargetInfluences : undefined;
  const jawIndex = face instanceof Mesh ? face.morphTargetDictionary?.JawOpen : undefined;
  let volume = 0;

  return {
    get finaleWeight() { return finale?.getEffectiveWeight() ?? 0; },
    update(dt: number, speech: SpeechState, shot: Shot, pointPhase?: number) {
      const analyser = speech.voice?.analyser;
      const speaking =
        speech.captionTalking || speech.voice?.state === "playing";
      if (shot.animationClip === "iloveit" && finale && speaking)
        finale.setDuration(speech.voice?.duration || shot.duration);
      const target =
        point && pointPhase !== undefined
          ? point
          : speaking
            ? (actions.get(shot.animationClip ?? "talk") ?? talk)
            : idle;
      if (current !== target) {
        for (const layer of layers)
          layer.initial = layer.action.getEffectiveWeight();
        if (target && !target.isScheduled()) target.reset().play();
        current = target;
        fadeTime = 0;
      }
      if (fadeTime < fadeSeconds) {
        fadeTime = Math.min(fadeSeconds, fadeTime + dt);
        for (const { action, initial } of layers) {
          const weight = MathUtils.lerp(
            initial,
            action === current ? 1 : 0,
            fadeTime / fadeSeconds,
          );
          action.setEffectiveWeight(weight);
          if (weight === 0 && action !== current && action.isScheduled())
            action.stop();
        }
      }
      // Remove last frame's procedural rotations before sampling the next authored pose.
      for (const { bone, base } of overlays) bone.quaternion.copy(base);
      if (point && pointPhase !== undefined)
        point.time = pointPhase * point.getClip().duration;
      mixer.update(dt);
      speech.atRest = current === idle && fadeTime >= fadeSeconds;
      for (const { bone, base } of overlays) base.copy(bone.quaternion);

      let level = 0;
      if (analyser) {
        analyser.getFloatTimeDomainData(samples);
        let energy = 0;
        for (const sample of samples) energy += sample * sample;
        level = MathUtils.clamp(
          (Math.sqrt(energy / samples.length) - 0.012) * 4.5,
          0,
          1,
        );
      }
      volume = MathUtils.damp(volume, level, level > volume ? 18 : 9, dt);
      if (jaw && jawIndex !== undefined) {
        const silentSpeech = 0.38 + 0.25 * Math.sin(mixer.time * 23) + 0.12 * Math.sin(mixer.time * 11);
        const opening = speech.captionTalking ? silentSpeech : speaking ? level : 0;
        jaw[jawIndex] = MathUtils.damp(jaw[jawIndex], opening, 24, dt);
      }
      const emphasis = volume * (1 - (idle?.getEffectiveWeight() ?? 0));
      if (chest) {
        chest.rotateX(0.024 * emphasis);
        chest.rotateZ(0.016 * emphasis);
      }
      return emphasis;
    },
    dispose() {
      for (const { bone, base } of overlays) bone.quaternion.copy(base);
      if (jaw && jawIndex !== undefined) jaw[jawIndex] = 0;
      mixer.stopAllAction();
      mixer.uncacheRoot(actor);
    },
  };
}
