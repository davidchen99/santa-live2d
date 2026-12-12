import * as T from '../../vendor/three.module.min.js';

// One local, half-float depth pass during close-ups. The normal walk path
// renders directly to the canvas. No frame history or external passes.
export class MiniatureLens {
  constructor(renderer) {
    this.renderer = renderer;
    this.supported = renderer.extensions.has('EXT_color_buffer_float');
    this.blend = 0;
    this.focus = 3;
    this.size = new T.Vector2();
    this.scene = new T.Scene();
    this.camera = new T.Camera();
  }

  _allocate(w, h, camera) {
    const target = (this.target = new T.WebGLRenderTarget(w, h, {
      type: T.HalfFloatType,
      minFilter: T.LinearMipmapLinearFilter,
      generateMipmaps: true,
      depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType),
      samples: Math.min(2, this.renderer.capabilities.maxSamples),
    }));
    this.uniforms = {
      image: { value: target.texture },
      depth: { value: target.depthTexture },
      focus: { value: 1 },
      strength: { value: 1 },
      aspect: { value: w / h },
      near: { value: camera.near },
      far: { value: camera.far },
    };
    const mat = new T.ShaderMaterial({
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 v;
        void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}
      `,
      fragmentShader: `
        varying vec2 v;
        uniform sampler2D image, depth;
        uniform float focus, strength, aspect, near, far;
        float rangeAt(vec2 p){
          float z = texture2D(depth,p).r;
          return near*far / (far - z*(far-near));
        }
        float blurAt(float d) {
          return min(1.,max(0.,abs(focus/d-1.)-.105)*1.22);
        }
        void main(){
          float d=rangeAt(v);
          float blur=blurAt(d)*strength;
          vec3 c=texture2D(image,v).rgb;
          if(blur>.047) {
            // Golden-angle disk with foreground rejection at silhouettes.
            vec2 direction=vec2(.81,.586);
            vec2 scale=vec2(1./aspect,1.)*.0118*blur*min(1.,aspect);
            float lod = min(2.,blur*2.2);
            c=textureLod(image,v,lod).rgb;
            float total=1.;
            for(int i=0;i<16;i++){
              direction=mat2(-.73737,.67549,-.67549,-.73737)*direction;
              vec2 p=v+direction*scale*sqrt((float(i)+.5)/16.);
              float sampleDepth=rangeAt(p);
              vec3 pixel=textureLod(image,p,lod).rgb;
              float edge=smoothstep(.11,.64,blurAt(sampleDepth));
              float weight=mix(edge,1.,step(d*.936,sampleDepth));
              weight*=1.+min(1.6,dot(pixel,vec3(.42,.46,.12)));
              c+=pixel*weight;
              total+=weight;
            }
            c/=total;
          }
          vec2 q=v-.5;
          c*=1.-.72*strength*dot(q,q);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
          gl_FragColor.rgb+=grain*.016*strength;
        }
      `,
    });
    const screen = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
    screen.frustumCulled = false;
    this.scene.add(screen);
  }

  async warmup(scene, camera) {
    // Compile both color pipelines before starting the film clock. Some
    // D3D drivers otherwise block the first close-up for several seconds.
    if (!this.supported) return;
    const r = this.renderer;
    const gl = r.getContext();
    r.getDrawingBufferSize(this.size);
    const factor = Math.min(1, 1024 / Math.max(this.size.x, this.size.y));
    this._allocate(Math.round(this.size.x * factor), Math.round(this.size.y * factor), camera);
    try {
      r.setRenderTarget(this.target);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        this.supported = false;
        this.target.dispose();
        return;
      }
      await r.compileAsync(scene, camera);
      r.render(scene, camera);
      r.setRenderTarget(null);
      r.render(this.scene, this.camera);
    } finally {
      r.setRenderTarget(null);
    }
  }

  render(scene, camera, controller, dt = 0) {
    const r = this.renderer;
    const shot = !controller.flyAnim && controller.heldView === 'santa';
    const useLens = this.supported && (shot || controller.tour);
    this.blend = T.MathUtils.damp(this.blend, useLens ? 1 : 0, 7, dt);
    if (this.blend < 0.014) {
      r.render(scene, camera);
      return;
    }
    if (useLens) this.focus = shot ? 2.62 : controller.lastFocus;
    r.getDrawingBufferSize(this.size);
    const factor = Math.min(1, 1024 / Math.max(this.size.x, this.size.y));
    const w = Math.max(1, Math.round(this.size.x * factor)),
      h = Math.max(1, Math.round(this.size.y * factor));
    if (!this.target) this._allocate(w, h, camera);
    if (this.target.width !== w || this.target.height !== h) {
      this.target.setSize(w, h);
      this.uniforms.aspect.value = w / h;
    }
    this.uniforms.focus.value = this.focus;
    this.uniforms.strength.value = this.blend;
    r.setRenderTarget(this.target);
    r.render(scene, camera);
    r.setRenderTarget(null);
    r.render(this.scene, this.camera);
  }
}
