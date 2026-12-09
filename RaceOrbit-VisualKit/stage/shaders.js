// GLSL ES 3.00 for the stage compositor. All values are display sRGB, premultiplied.

// A layer plane. Passes the texture coordinate (PNG rows run top-down) and the eye-space depth.
export const planeVertex = `precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
in vec3 position;
in vec2 uv;
out vec2 vUv;
out float vDist;
void main(){
 vec4 eye=modelViewMatrix*vec4(position,1.);
 vDist=-eye.z;
 vUv=vec2(uv.x,1.-uv.y);
 gl_Position=projectionMatrix*eye;
}`;

// Writes the layer colour and, to the second target, its circle of confusion in output pixels.
export const cocFragment = `precision highp float;
uniform sampler2D map;
uniform float aperture, focusDist, outputHeight;
in vec2 vUv;
in float vDist;
layout(location=0) out vec4 outColor;
layout(location=1) out vec4 outCoc;
void main(){
 outColor=texture(map,vUv);
 outCoc=vec4(min(40.,aperture*abs(1.-focusDist/vDist)*outputHeight/100.),0.,0.,1.);
}`;

export const screenVertex = `precision highp float;
in vec3 position;
void main(){gl_Position=vec4(position.xy,0.,1.);}`;

// One axis of the separable gather blur: Gaussian, sigma = radius/2, radius = CoC at the centre pixel.
export const blurFragment = `precision highp float;
uniform sampler2D tColor, tCoc;
uniform vec2 dir;
out vec4 outColor;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy), size=textureSize(tColor,0), d=ivec2(dir);
 float r=texelFetch(tCoc,p,0).r;
 if(r<.5){outColor=texelFetch(tColor,p,0);return;}
 float s=r*.5;
 vec4 sum=vec4(0.);
 float wsum=0.;
 for(int i=-40;i<=40;i++){
  if(float(abs(i))>r)continue;
  float w=exp(-float(i*i)/(2.*s*s));
  sum+=w*texelFetch(tColor,clamp(p+d*i,ivec2(0),size-1),0);
  wsum+=w;
 }
 outColor=sum/wsum;
}`;

// Premultiplied source for ONE, ONE_MINUS_SRC_ALPHA blending, scaled by opacity.
export const compositeFragment = `precision highp float;
uniform sampler2D tColor;
uniform float opacity;
uniform bool flipY;
out vec4 outColor;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy), size=textureSize(tColor,0);
 if(flipY)p.y=size.y-1-p.y;
 outColor=texelFetch(tColor,p,0)*opacity;
}`;
