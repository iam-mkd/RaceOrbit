// GLSL for the globe layers. Kept as plain strings: three.js ShaderMaterial
// injects precision, cameraPosition and the matrix uniforms.

const worldVaryingsVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPosW = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const earthVertex = worldVaryingsVertex;

export const earthFragment = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform sampler2D uClouds;
  uniform vec3 uSunDir;
  uniform float uCloudOffset;
  uniform float uCloudShadow;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    vec3 L = normalize(uSunDir);
    float NdotL = dot(N, L);

    vec3 day = texture2D(uDay, vUv).rgb;
    vec3 night = texture2D(uNight, vUv).rgb;
    float cloud = texture2D(uClouds, vUv + vec2(uCloudOffset, 0.0)).r * uCloudShadow;

    // Day side: Lambert with a soft terminator.
    float dayMix = smoothstep(-0.18, 0.30, NdotL);
    vec3 lit = day * (max(NdotL, 0.0) * 1.45 + 0.02);

    // Ocean mask estimated from the Blue Marble palette (water is blue-dominant).
    float ocean = smoothstep(0.004, 0.03, day.b - max(day.r, day.g));
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 70.0) * ocean * smoothstep(0.0, 0.25, NdotL);
    lit += vec3(1.0, 0.92, 0.80) * spec * 0.55;

    // Cloud shadows darken the surface slightly.
    lit *= 1.0 - cloud * 0.35;

    // Warm band along the terminator.
    float dusk = smoothstep(-0.08, 0.06, NdotL) * (1.0 - smoothstep(0.06, 0.28, NdotL));
    lit += day * vec3(0.55, 0.22, 0.06) * dusk * 0.35;

    // Night side: city lights; the power curve suppresses the dim terrain tint.
    float lum = dot(night, vec3(0.2126, 0.7152, 0.0722));
    vec3 lights = night * smoothstep(0.035, 0.25, lum) * vec3(1.0, 0.82, 0.58) * 3.2 * (1.0 - cloud * 0.6);
    // Faint moonlit base so night oceans read as deep blue rather than void.
    vec3 nightBase = day * vec3(0.07, 0.09, 0.16);
    vec3 color = mix(nightBase + lights, lit, dayMix);

    // Thin in-scattering haze near the limb on the lit side.
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    color += vec3(0.28, 0.52, 1.0) * fres * 0.3 * smoothstep(-0.1, 0.5, NdotL);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const cloudVertex = worldVaryingsVertex;

export const cloudFragment = /* glsl */ `
  uniform sampler2D uClouds;
  uniform vec3 uSunDir;
  uniform float uCloudOffset;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  void main() {
    vec3 N = normalize(vNormalW);
    float NdotL = dot(N, normalize(uSunDir));
    float a = texture2D(uClouds, vUv + vec2(uCloudOffset, 0.0)).r;
    float light = smoothstep(-0.15, 0.35, NdotL);
    vec3 dusk = vec3(1.0, 0.62, 0.42);
    vec3 tint = mix(dusk, vec3(1.0), smoothstep(0.05, 0.4, NdotL));
    vec3 color = tint * (0.015 + light * 0.8);
    // Night-side clouds are nearly transparent so city lights show through.
    gl_FragColor = vec4(color, a * mix(0.08, 0.78, light));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const atmosphereVertex = worldVaryingsVertex;

/** Rendered on the back faces of a shell slightly larger than the Earth. */
export const atmosphereFragment = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uLimb;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vPosW);
    // 1 at the Earth's limb, 0 at the outer edge of the shell.
    float t = clamp(-dot(N, V) / uLimb, 0.0, 1.0);
    float glow = pow(t, 3.6);
    float sun = smoothstep(-0.25, 0.6, dot(N, normalize(uSunDir)));
    vec3 color = mix(vec3(0.10, 0.25, 0.75), vec3(0.40, 0.66, 1.0), sun);
    gl_FragColor = vec4(color * glow * (0.03 + sun * 0.75), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Coverage follows the glow, so the faint outer shell stays see-through.
    gl_FragColor.a = clamp(max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)), 0.0, 1.0);
  }
`;

export const starVertex = /* glsl */ `
  attribute float aSize;
  attribute float aBright;
  uniform float uPixelRatio;
  varying float vBright;
  void main() {
    vBright = aBright;
    gl_PointSize = aSize * uPixelRatio;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const starFragment = /* glsl */ `
  varying float vBright;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.0, length(c));
    gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * vBright, a);
    #include <colorspace_fragment>
  }
`;

// Circuit markers: one point per circuit, hidden behind the globe by the same
// horizon test as globe/markers.ts (horizonFacing / markerOpacity).
export const markerVertex = /* glsl */ `
  attribute float aIndex;
  attribute float aDropped;
  uniform float uPixelRatio;
  uniform float uSelected;
  uniform float uHover;
  uniform float uFocus;
  varying float vDropped;
  varying float vAlpha;
  varying float vSelected;
  varying float vFocus;
  varying float vSize;
  varying float vScale;
  void main() {
    vec3 toCam = normalize(cameraPosition - position);
    float facing = dot(normalize(position), toCam);
    vAlpha = smoothstep(0.0, 0.12, facing);
    vDropped = aDropped;
    vSelected = abs(aIndex - uSelected) < 0.5 ? 1.0 : 0.0;
    float hover = abs(aIndex - uHover) < 0.5 ? 1.0 : 0.0;
    vFocus = abs(aIndex - uFocus) < 0.5 ? 1.0 : 0.0;
    float baseSize = (14.0 + 4.0 * hover + 8.0 * vSelected) * uPixelRatio;
    // The featured round's marker gets a larger sprite for its blip ring; vScale keeps the marker itself the same size.
    vSize = baseSize * (1.0 + 1.4 * vFocus);
    vScale = vSize / baseSize;
    gl_PointSize = vSize;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    // Far side: move outside the clip volume so nothing is rasterised.
    if (vAlpha <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

// Colours are written in sRGB directly (no colorspace chunk): accent #ff4b2b,
// live green #22b35e (the UI's --color-live), next-round kerb red #e2231a (--color-kerb).
// The featured round strobes: the marker pulses and a blip ring expands outwards
// (uPulse 0 = ambient animation off or reduced motion: steady colour, no ring).
export const markerFragment = /* glsl */ `
  uniform float uFocusLive;
  uniform float uTime;
  uniform float uPulse;
  varying float vAlpha;
  varying float vSelected;
  varying float vFocus;
  varying float vSize;
  varying float vScale;
  varying float vDropped;
  void main() {
    vec2 sprite = gl_PointCoord * 2.0 - 1.0;
    vec2 p = sprite * vScale;
    float r = length(p);
    float aa = 2.0 * vScale / vSize;
    float core = 1.0 - smoothstep(0.34 - aa, 0.34 + aa, r);
    float ring = smoothstep(0.6 - aa, 0.6 + aa, r) * (1.0 - smoothstep(0.86 - aa, 0.86 + aa, r));
    // Dark backdrop between core and ring keeps the marker legible on bright land.
    float halo = (1.0 - smoothstep(0.34, 1.0, r)) * 0.35;
    vec3 accent = vec3(1.0, 0.294, 0.169);
    if (vFocus > 0.5) accent = mix(vec3(0.886, 0.137, 0.102), vec3(0.133, 0.702, 0.369), uFocusLive);
    vec3 coreColor = mix(accent, vec3(1.0), vSelected);
    vec3 color = core * coreColor + ring * mix(vec3(1.0), accent, vSelected);
    // Dropped venues: a grey cross in place of the core, ring grey unless selected.
    if (vDropped > 0.5) {
      float arm = min(abs(p.x - p.y), abs(p.x + p.y)) * 0.7071;
      core = (1.0 - smoothstep(0.11 - aa, 0.11 + aa, arm)) * (1.0 - smoothstep(0.46 - aa, 0.46 + aa, r));
      vec3 grey = vec3(0.64, 0.67, 0.72);
      color = core * mix(grey, vec3(1.0), vSelected) + ring * mix(grey, accent, vSelected);
      halo = (1.0 - smoothstep(0.34, 1.0, r)) * 0.55;
    }
    float a = max(max(core, ring), halo * (1.0 - core));
    if (vFocus > 0.5) {
      // Status colour on core and ring (white core when selected), strobing with a blip.
      color = core * mix(accent, vec3(1.0), vSelected) + ring * accent;
      float phase = fract(uTime / (1.4 - 0.4 * uFocusLive));
      float flash = 1.0 - uPulse * 0.45 * (0.5 + 0.5 * cos(6.2832 * phase));
      color *= flash;
      // Steady kerb-red glow behind the marker, so the next round stands out even without the pulse.
      float glow = (1.0 - smoothstep(0.25, 0.95, length(sprite))) * 0.65;
      color = mix(color, accent, glow * (1.0 - max(core, ring)));
      a = max(a, glow);
      // Blip ring: from the marker's ring out to the sprite edge, fading as it grows.
      float rs = length(sprite);
      float radius = mix(0.86 / vScale, 0.95, phase);
      float width = 2.5 / vSize * 2.0;
      float blip = uPulse * (1.0 - smoothstep(0.0, width, abs(rs - radius))) * (1.0 - phase);
      color = mix(color, accent, blip * (1.0 - max(core, ring)));
      a = max(a, blip * 0.9);
    }
    a *= vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(color, a);
  }
`;
