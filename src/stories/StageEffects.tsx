import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector2 } from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

export function StageEffects() {
  const { gl, scene, camera, size, viewport } = useThree();
  const pipeline = useRef<{
    composer: EffectComposer;
    bloom: UnrealBloomPass;
  }>();
  useLayoutEffect(() => {
    const composer = new EffectComposer(gl);
    const render = new RenderPass(scene, camera);
    const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.32, 0.6, 0.83);
    const finish = new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader:
        "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform sampler2D tDiffuse;
        varying vec2 vUv;
        void main(){
          vec2 edge=(vUv-.5)*vec2(1.06,.94);
          vec3 color=texture2D(tDiffuse,vUv).rgb;
          gl_FragColor=vec4(color*(1.-.28*smoothstep(.08,.55,dot(edge,edge))),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    composer.addPass(render);
    composer.addPass(bloom);
    composer.addPass(finish);
    pipeline.current = { composer, bloom };
    return () => {
      pipeline.current = undefined;
      bloom.dispose();
      finish.dispose();
      composer.dispose();
    };
  }, [gl, scene, camera]);
  useLayoutEffect(() => {
    const fx = pipeline.current;
    if (!fx) return;
    fx.composer.setPixelRatio(viewport.dpr);
    fx.composer.setSize(size.width, size.height);
    fx.bloom.setSize(
      Math.max(1, Math.round(size.width * 0.5)),
      Math.max(1, Math.round(size.height * 0.5)),
    );
  }, [size.width, size.height, viewport.dpr, gl, scene, camera]);
  useFrame((_, dt) => pipeline.current?.composer.render(dt), 1);
  return null;
}
