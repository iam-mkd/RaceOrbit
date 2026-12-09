import * as T from '../assets/three/three.module.js';
import {earthVertex, earthFragment, cloudVertex, cloudFragment, atmosphereVertex, atmosphereFragment, starVertex, starFragment} from './earth-shaders.js';
import {circuits} from '../data/fixtures.js';

const vector = (lat,lon,r=1) => {
  const a=lat*Math.PI/180,b=lon*Math.PI/180;
  return new T.Vector3(r*Math.cos(a)*Math.cos(b),r*Math.sin(a),-r*Math.cos(a)*Math.sin(b));
};
export async function mountEarth(host) {
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  host.prepend(renderer.domElement);
  const world = new T.Scene();
  const starsGeometry=new T.BufferGeometry();
  const starCount=1600;
  const positions=new Float32Array(starCount*3),sizes=new Float32Array(starCount),brightness=new Float32Array(starCount);
  let seed=7;
  const rand=()=>{
    seed=(seed+0x6d2b79f5)|0;
    let t=Math.imul(seed^(seed>>>15),1|seed);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  };
  for(let i=0;i<starCount;i++){
    const u=rand()*2-1,angle=rand()*Math.PI*2,r=80*Math.sqrt(1-u*u);
    positions.set([r*Math.cos(angle),80*u,r*Math.sin(angle)],i*3);
    const strength=rand()**6;
    sizes[i]=1.3+strength*2.4;brightness[i]=.22+strength*.9;
  }
  starsGeometry.setAttribute('position',new T.BufferAttribute(positions,3));
  starsGeometry.setAttribute('aSize',new T.BufferAttribute(sizes,1));
  starsGeometry.setAttribute('aBright',new T.BufferAttribute(brightness,1));
  const starRatio={value:1};
  const stars=new T.Points(starsGeometry,new T.ShaderMaterial({
    vertexShader:starVertex,fragmentShader:starFragment,uniforms:{uPixelRatio:starRatio},transparent:true,depthWrite:false
  }));
  stars.frustumCulled=false;stars.renderOrder=-1;
  world.add(stars);
  const camera = new T.PerspectiveCamera(40,1,.05,200);
  const loader = new T.TextureLoader();
  const load = (tier,name) => loader.loadAsync(new URL(`../assets/textures/${tier}/${name}.jpg`,import.meta.url).href);
  const sets = new Map();
  const getSet = tier => {
    if (!sets.has(tier)) sets.set(tier,Promise.all(['day','night','clouds'].map(name=>load(tier,name))).then(([day,night,clouds])=>{
      day.colorSpace = night.colorSpace = T.SRGBColorSpace;
      clouds.wrapS = T.RepeatWrapping;
      return {day,night,clouds};
    }));
    return sets.get(tier);
  };
  const shared = {uSunDir:{value:new T.Vector3()},uCloudOffset:{value:0}};
  const day = {value:null},night={value:null},clouds={value:null},shadow={value:1};
  const make = (radius,vertexShader,fragmentShader,uniforms,settings={}) => {
    const mesh=new T.Mesh(new T.SphereGeometry(radius,96,48),new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,...settings}));
    world.add(mesh);
    return mesh;
  };
  make(1,earthVertex,earthFragment,{...shared,uDay:day,uNight:night,uClouds:clouds,uCloudShadow:shadow});
  const cloud = make(1.008,cloudVertex,cloudFragment,{...shared,uClouds:clouds},{transparent:true,depthWrite:false});
  cloud.renderOrder=1;
  const shell=make(1.06,atmosphereVertex,atmosphereFragment,{uSunDir:shared.uSunDir,uLimb:{value:Math.sqrt(1-1/1.06**2)}},{
    side:T.BackSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,transparent:true,depthWrite:false
  });
  shell.renderOrder=2;
  const bind = ({day:d,night:n,clouds:c}) => {day.value=d;night.value=n;clouds.value=c;};
  const [highSet,lowSet]=await Promise.all([getSet('high'),getSet('low')]);
  bind(highSet);
  let tier='high', key='';
  const points = circuits.map(circuit=>({
    circuit, marker:host.querySelector(`[data-value="${circuit.id}"]`), point:vector(circuit.lat,circuit.lon,1.008)
  }));
  return ({lat,lon,distance,sun,time,clouds:visible,selected,density,quality,space}) => {
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const pixelRatio = Math.min(density,3072/Math.max(w,h),quality==='low'?1:4);
    const size=`${w}:${h}:${pixelRatio}`;
    if(size!==key){
      renderer.setPixelRatio(pixelRatio);renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.updateProjectionMatrix();key=size;
    }
    const requested=quality==='low'?'low':'high';
    if(requested!==tier){
      tier=requested;
      bind(tier==='low'?lowSet:highSet);
    }
    camera.position.copy(vector(lat,lon,distance));camera.lookAt(0,0,0);camera.updateMatrixWorld();
    shared.uSunDir.value.copy(vector(-22,sun));
    shared.uCloudOffset.value=time*.0004;
    cloud.visible=visible;shadow.value=Number(visible);
    stars.visible=space;starRatio.value=pixelRatio;
    renderer.render(world,camera);
    for(const {point,marker,circuit} of points){
      const facing=point.dot(camera.position.clone().sub(point));
      marker.hidden=facing<=0;
      if(marker.hidden)continue;
      const p=point.clone().project(camera);
      marker.style.left=`${50+p.x*50}%`;marker.style.top=`${50-p.y*50}%`;
      marker.style.opacity=Math.min(1,facing*3);
      marker.dataset.active=String(circuit.id===(selected || 'yas-marina'));
      const pulse=circuit.id==='yas-marina'?1+0.14*Math.sin(time*4.5):1;
      marker.style.scale=pulse;
    }
  };
}
