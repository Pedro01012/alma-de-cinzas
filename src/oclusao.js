// Oclusão de contato em espaço de tela. Usa a profundidade do próprio RenderPass.
// Distribuição fixa em espiral para evitar cintilação ao parar a câmera.
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export class Oclusao extends ShaderPass {
  constructor(camera, amostras) {
    super({
      uniforms: { tDiffuse: { value: null }, tProf: { value: null }, inversa: { value: null } },
      defines: { AMOSTRAS: amostras },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tDiffuse, tProf;
        uniform mat4 inversa;
        vec3 ponto(vec2 uv) {
          vec4 p = inversa * vec4(uv * 2. - 1., texture2D(tProf,uv).r * 2. - 1., 1.);
          return p.xyz / p.w;
        }
        void main() {
          vec4 cor = texture2D(tDiffuse, vUv);
          vec3 p = ponto(vUv);
          vec3 n = normalize(cross(dFdx(p),dFdy(p)));
          if (-p.z < 60.) {
            vec2 raio = min(vec2(.15), .6 / (-p.z * vec2(inversa[0][0],inversa[1][1])));
            vec2 dir = vec2(.95,.31);
            float sombra = 0.;
            for (int i=0; i<AMOSTRAS; i++) {
              float t = (float(i)+.5) / float(AMOSTRAS);
              vec2 uv = vUv + dir * raio * (.06 + .94*t*t);
              vec3 delta = ponto(uv) - p;
              float dist = length(delta);
              float incid = dot(n, delta) / max(.015, dist);
              sombra += max(0., incid - .095) * (1. - smoothstep(.18, 1.25, dist));
              dir = mat2(-.73737,.67549,-.67549,-.73737) * dir;
            }
            sombra = min(.55, sombra * (2.55 / float(AMOSTRAS))) * (1. - smoothstep(28.,60.,-p.z));
            cor.rgb *= 1. - sombra;
          }
          gl_FragColor = cor;
        }`,
    });
    this.uniforms.inversa.value = camera.projectionMatrixInverse;
    this.material.depthWrite = this.material.depthTest = false;
  }
  render(renderer, escrita, leitura, dt, mascara) {
    this.uniforms.tProf.value = leitura.depthTexture;
    super.render(renderer, escrita, leitura, dt, mascara);
  }
}
