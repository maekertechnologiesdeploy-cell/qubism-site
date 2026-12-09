/**
 * The shader every cube on the stage is drawn with.
 *
 * It reproduces the brand pack's flat "Cubist Blocks" look rather than a
 * realistic material: the face turned to the viewer shows the cube's own
 * colour, the top face is a pale tint of it and the sides fall away into
 * shadow, exactly as the logo is drawn. On top of that: a faint highlight
 * along each cube's edges, a per-cube glow (amber cubes use it), and fog that
 * fades distant cubes into the page's ground colour.
 *
 * Colours are written straight to the screen (the renderer's output colour
 * space is linear), so a cube coloured #2F5BFF shows as #2F5BFF.
 */

import { ShaderMaterial } from '../../vendor/three/three.module.min.js';
import { hexToRgb } from './shapes/cube-list.js';

const VERTEX_SHADER = /* glsl */ `
  attribute float instanceGlow;

  varying vec3 vColor;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPosition;
  varying float vGlow;
  varying float vViewDepth;

  void main() {
    mat4 instanceToWorld = modelMatrix * instanceMatrix;
    vec4 worldPosition = instanceToWorld * vec4(position, 1.0);
    vec4 viewPosition = viewMatrix * worldPosition;

    vWorldNormal = normalize(mat3(instanceToWorld) * normal);
    vColor = instanceColor;
    vGlow = instanceGlow;
    vLocalPosition = position;
    vViewDepth = -viewPosition.z;

    gl_Position = projectionMatrix * viewPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;

  varying vec3 vColor;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPosition;
  varying float vGlow;
  varying float vViewDepth;

  // How close this fragment is to one of the cube's edges, 0 (face centre)
  // to 1 (on the edge). On a face one local coordinate is at +-0.5; the
  // fragment is on an edge when a second coordinate is too.
  float edgeCloseness(vec3 localPosition) {
    vec3 distanceToFace = abs(localPosition) * 2.0;
    float largest = max(distanceToFace.x, max(distanceToFace.y, distanceToFace.z));
    float smallest = min(distanceToFace.x, min(distanceToFace.y, distanceToFace.z));
    float middle = distanceToFace.x + distanceToFace.y + distanceToFace.z - largest - smallest;
    return smoothstep(0.84, 0.97, middle);
  }

  void main() {
    vec3 normal = normalize(vWorldNormal);

    float topLight = max(normal.y, 0.0);
    float frontLight = max(dot(normal, normalize(vec3(-0.35, 0.12, 1.0))), 0.0);
    vec3 topTint = mix(vColor, vec3(1.0), 0.5);

    vec3 shaded = vColor * (0.1 + 0.9 * frontLight) + topTint * topLight * 0.8;
    shaded += vec3(0.55, 0.65, 1.0) * edgeCloseness(vLocalPosition) * 0.32;
    // A gentle lift only: the owner asked for no glow, so amber cubes stay amber rather than shining yellow.
    shaded += vColor * vGlow * 0.3;

    float fogAmount = smoothstep(uFogNear, uFogFar, vViewDepth);
    gl_FragColor = vec4(mix(shaded, uFogColor, fogAmount), 1.0);
  }
`;

export function createCubeMaterial({ fogColorHex, fogNear, fogFar }) {
  return new ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      // A plain array, not a three.js Color: Color would convert the hex to
      // linear light and the fog would no longer match the page.
      uFogColor: { value: hexToRgb(fogColorHex) },
      uFogNear: { value: fogNear },
      uFogFar: { value: fogFar },
    },
  });
}

/** Points the fog at a new page colour, e.g. when the visitor switches between light and dark. */
export function setCubeFogColour(material, fogColorHex) {
  material.uniforms.uFogColor.value = hexToRgb(fogColorHex);
}
