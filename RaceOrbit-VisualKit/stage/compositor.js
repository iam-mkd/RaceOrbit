import * as T from '../assets/three/three.module.js';
import {evaluateStage} from '../engine/timeline.js';
import {planeVertex, cocFragment, screenVertex, blurFragment, compositeFragment} from './shaders.js';

const params = new URLSearchParams(location.search);
const width = Number(params.get('width') ?? 1920), height = Number(params.get('height') ?? 1080);
const layersUrl = (params.get('layers') ?? '').replace(/\/$/, '');
const D = 0.5/Math.tan(15*Math.PI/180);

const renderer = new T.WebGLRenderer({canvas:document.querySelector('canvas'), alpha:false, antialias:false, preserveDrawingBuffer:true});
renderer.setPixelRatio(1);
renderer.setSize(width, height);
renderer.outputColorSpace = T.LinearSRGBColorSpace;
renderer.toneMapping = T.NoToneMapping;
renderer.autoClear = false;
const gl = renderer.getContext();
const anisotropy = renderer.capabilities.getMaxAnisotropy();

const target = count => new T.WebGLRenderTarget(width, height, {count, type:T.HalfFloatType, minFilter:T.NearestFilter, magFilter:T.NearestFilter, depthBuffer:false, generateMipmaps:false});
const layerRT = target(2), blurRT = target(1), focusRT = target(1);
const [colorTex, cocTex] = layerRT.textures;

const raw = (vertexShader, fragmentShader, uniforms, extra={}) => new T.RawShaderMaterial({glslVersion:T.GLSL3, vertexShader, fragmentShader, uniforms, depthTest:false, depthWrite:false, ...extra});
const planeMaterial = raw(planeVertex, cocFragment, {map:{value:null}, aperture:{value:0}, focusDist:{value:D}, outputHeight:{value:height}});
const blurMaterial = raw(screenVertex, blurFragment, {tColor:{value:null}, tCoc:{value:cocTex}, dir:{value:new T.Vector2()}});
const compositeMaterial = raw(screenVertex, compositeFragment, {tColor:{value:null}, opacity:{value:1}, flipY:{value:false}},
  {blending:T.CustomBlending, blendEquation:T.AddEquation, blendSrc:T.OneFactor, blendDst:T.OneMinusSrcAlphaFactor, blendSrcAlpha:T.OneFactor, blendDstAlpha:T.OneMinusSrcAlphaFactor});

const camera = new T.PerspectiveCamera(30, width/height, 0.01, 100);
const planeScene = new T.Scene(), screenScene = new T.Scene(), screenCamera = new T.OrthographicCamera();
let plane = null;
const quad = new T.Mesh(new T.PlaneGeometry(2, 2), blurMaterial);
quad.frustumCulled = false;
screenScene.add(quad);

let story, manifest, title;
const pad = i => String(i).padStart(6, '0');

async function json(url) {
  const r = await fetch(url, {cache:'no-store'});
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}
async function bitmap(name, i) {
  try {
    const r = await fetch(`${layersUrl}/${name}/frame-${pad(i)}.png`, {cache:'no-store'});
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await createImageBitmap(await r.blob(), {premultiplyAlpha:'premultiply', colorSpaceConversion:'none'});
  } catch {
    throw new Error(`frame ${i}: missing layer ${name}`);
  }
}
function texture(image, mipmaps) {
  const t = new T.Texture(image);
  t.colorSpace = T.NoColorSpace;
  t.flipY = false;
  t.premultiplyAlpha = true;
  t.generateMipmaps = mipmaps;
  t.minFilter = mipmaps ? T.LinearMipmapLinearFilter : T.NearestFilter;
  t.magFilter = mipmaps ? T.LinearFilter : T.NearestFilter;
  t.anisotropy = mipmaps ? anisotropy : 1;
  t.needsUpdate = true;
  return t;
}
async function makeTitle() {
  const css = getComputedStyle(document.documentElement);
  const font = `700 ${Math.round(height*0.14)}px ${css.getPropertyValue('--font-display').trim() || 'sans-serif'}`;
  await document.fonts.load(font);
  const c = new OffscreenCanvas(width, height), x = c.getContext('2d');
  x.font = font;
  x.fillStyle = css.getPropertyValue('--color-ink').trim() || '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('RaceOrbit', width/2, height/2);
  return texture(await createImageBitmap(c, {premultiplyAlpha:'premultiply', colorSpaceConversion:'none'}), false);
}
function composite(tex, opacity, flipY) {
  quad.material = compositeMaterial;
  const u = compositeMaterial.uniforms;
  u.tColor.value = tex; u.opacity.value = opacity; u.flipY.value = flipY;
  renderer.setRenderTarget(null);
  renderer.render(screenScene, screenCamera);
}
function blur(from, to, x, y) {
  quad.material = blurMaterial;
  blurMaterial.uniforms.tColor.value = from;
  blurMaterial.uniforms.dir.value.set(x, y);
  renderer.setRenderTarget(to);
  renderer.render(screenScene, screenCamera);
}

async function render(i) {
  const s = evaluateStage(story, i/manifest.fps);
  const images = await Promise.all(s.layers.map(l => bitmap(l.name, i)));
  const textures = images.map(image => texture(image, true));
  try {
    const c = s.camera;
    camera.fov = c.fov;
    camera.position.set(c.x, c.y, D + c.z);
    camera.rotation.set(c.pitch*Math.PI/180, c.yaw*Math.PI/180, c.roll*Math.PI/180, 'YXZ');
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // Distance along the view axis from the camera to the plane at world z = focus.
    const forward = camera.getWorldDirection(new T.Vector3());
    planeMaterial.uniforms.focusDist.value = (s.focus - camera.position.z)/forward.z;
    planeMaterial.uniforms.aperture.value = s.aperture;
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.setClearColor(0x000000, 0);
    s.layers.forEach((layer, k) => {
      const scale = (D - layer.z)/D;
      plane.position.set(layer.x*scale, layer.y*scale, layer.z);
      plane.scale.setScalar(scale);
      planeMaterial.uniforms.map.value = textures[k];
      renderer.setRenderTarget(layerRT);
      renderer.clear();
      renderer.render(planeScene, camera);
      blur(colorTex, blurRT, 1, 0);
      blur(blurRT.texture, focusRT, 0, 1);
      composite(focusRT.texture, layer.opacity, false);
    });
    if (s.title > 0) composite(title, s.title, true);
    gl.finish();
  } finally {
    textures.forEach(t => t.dispose());
    images.forEach(b => b.close());
  }
}

async function init() {
  if (!layersUrl) throw new Error('Pass layers=<url of the layers directory>.');
  const file = params.get('file'), id = params.get('story');
  story = await json(file ?? `../stories/${id}.json`);
  manifest = await json(`${layersUrl}/manifest.json`);
  const aspect = manifest.logical.width/manifest.logical.height;
  if (Math.abs(width/height - aspect) > 1e-3) throw new Error(`Output ${width}×${height} does not match the captured layers' logical size ${manifest.logical.width}×${manifest.logical.height}; use the same aspect ratio as the capture.`);
  plane = new T.Mesh(new T.PlaneGeometry(aspect, 1), planeMaterial);
  plane.frustumCulled = false;
  planeScene.add(plane);
  title = await makeTitle();
  if (params.has('frame')) await render(Number(params.get('frame')));
}

window.stage = {
  ready: init(),
  render,
  info: () => ({frames:manifest.frames, fps:manifest.fps}),
};
