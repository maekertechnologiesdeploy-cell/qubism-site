/**
 * The voxel stage: one fixed canvas behind the page where a few thousand
 * cubes fly between shapes as the visitor scrolls.
 *
 * Who does what:
 *   ShapeLibrary  - every shape, as exactly `cubeCount` cubes
 *   VoxelMorph    - each cube's flight from its last shape to the next
 *   VoxelPointer  - the tilt towards the pointer and the push away from it
 *   this class    - the three.js scene, the frame loop, the layout
 *
 * The page talks to it through a few methods: `start()`,
 * `showShape(name, layout)`, `setVisible(isVisible)`, `setDimmed(isDimmed)`
 * and `setFogColour(hex)`. If WebGL is unavailable the constructor throws,
 * and the caller shows a still picture instead.
 */

import {
  BoxGeometry,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearSRGBColorSpace,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
} from '../../vendor/three/three.module.min.js';
import { ShapeLibrary } from './shape-library.js';
import { createCubeMaterial, setCubeFogColour } from './voxel-material.js';
import { createCubeSample, VoxelMorph } from './voxel-morph.js';
import { VoxelPointer } from './voxel-pointer.js';
import { resolveLayout } from './voxel-layouts.js';

const CAMERA_DISTANCE = 26;
const CAMERA_FIELD_OF_VIEW = 34;
const MAXIMUM_PIXEL_RATIO = 1.75;

/** How quickly the shape glides to a new layout; share of the gap per frame. */
const LAYOUT_EASING = 0.045;

/** The gentle bob every cube makes at rest, in world units. */
const IDLE_BOB_HEIGHT = 0.05;

export class VoxelStage {
  /**
   * `fogColourHex` is the page's ground colour (#rrggbb): distant cubes fade
   * into it, so they melt into the page instead of floating over it.
   */
  constructor({ canvas, cubeCount, prefersReducedMotion, fogColourHex }) {
    this.canvas = canvas;
    this.cubeCount = cubeCount;
    this.prefersReducedMotion = prefersReducedMotion;

    this.renderer = createRenderer(canvas);
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(CAMERA_FIELD_OF_VIEW, 1, 0.1, 200);
    this.camera.position.set(0, 0, CAMERA_DISTANCE);

    this.shapeGroup = new Group();
    this.scene.add(this.shapeGroup);
    this.mesh = createCubeMesh(cubeCount, fogColourHex);
    this.shapeGroup.add(this.mesh);

    this.library = new ShapeLibrary({ cubeCount });
    this.morph = new VoxelMorph({ cubeCount });
    this.pointer = new VoxelPointer({ cubeCount });

    this.currentShapeName = null;
    this.targetLayout = resolveLayout('hero', 1.6);
    this.currentLayout = { ...this.targetLayout };
    this.isVisible = true;
    this.isRunning = false;
    this.frameRequestId = 0;
    this.scrollTurn = 0;
    // True when the colour and glow buffers no longer match the morph: after
    // a new target, and for one frame after a flight lands.
    this.colorsAreStale = true;

    this.scratch = {
      sample: createCubeSample(),
      matrix: new Matrix4(),
      position: new Vector3(),
      rotation: new Quaternion(),
      scale: new Vector3(),
      axis: new Vector3(),
      pointerWorld: new Vector3(),
    };

    this.renderFrame = this.renderFrame.bind(this);
    this.onResize = this.onResize.bind(this);
    this.onVisibilityChange = this.onVisibilityChange.bind(this);
  }

  /** Places every cube at `initialShapeName` (no flight) and starts drawing. */
  start(initialShapeName) {
    this.morph.flyTo(this.library.get(initialShapeName), { nowSeconds: this.nowSeconds(), isInstant: true });
    this.currentShapeName = initialShapeName;

    this.onResize();
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.pointer.listen();
    this.library.loadRemoteShapes().then(() => this.reflyIfShowing('africa'));
    this.resumeFrameLoop();
  }

  /** When a late-loading shape arrives while its stand-in is showing, fly to the real one. */
  reflyIfShowing(shapeName) {
    if (this.currentShapeName !== shapeName) {
      return;
    }
    this.morph.flyTo(this.library.get(shapeName), { nowSeconds: this.nowSeconds(), isInstant: this.prefersReducedMotion });
    this.colorsAreStale = true;
    this.resumeFrameLoop();
  }

  /** Flies the cubes to the named shape and glides it to the named layout. */
  showShape(shapeName, layoutName) {
    this.targetLayout = resolveLayout(layoutName, this.aspectRatio());

    if (shapeName === this.currentShapeName) {
      return;
    }
    this.currentShapeName = shapeName;
    this.morph.flyTo(this.library.get(shapeName), {
      nowSeconds: this.nowSeconds(),
      isInstant: this.prefersReducedMotion,
    });
    this.colorsAreStale = true;
    this.resumeFrameLoop();
  }

  /** Fades the canvas in or out; the frame loop sleeps while it is hidden. */
  setVisible(isVisible) {
    this.isVisible = isVisible;
    this.canvas.classList.toggle('is-hidden', !isVisible);
    if (isVisible) {
      this.resumeFrameLoop();
    }
  }

  /** Fades the canvas back behind long text (see .voxel-canvas.is-dimmed), or brings it forward again. */
  setDimmed(isDimmed) {
    this.canvas.classList.toggle('is-dimmed', isDimmed);
  }

  /** Fades distant cubes into a new page colour (the light and dark themes have different grounds). */
  setFogColour(fogColourHex) {
    setCubeFogColour(this.mesh.material, fogColourHex);
    this.resumeFrameLoop();
  }

  /** A slow extra turn driven by scroll, so the shape never sits dead still. */
  setScrollTurn(turnInRadians) {
    this.scrollTurn = turnInRadians;
  }

  nowSeconds() {
    return performance.now() / 1000;
  }

  aspectRatio() {
    return window.innerWidth / Math.max(window.innerHeight, 1);
  }

  onResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAXIMUM_PIXEL_RATIO));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
    this.resumeFrameLoop();
  }

  onVisibilityChange() {
    if (document.hidden) {
      this.pauseFrameLoop();
    } else {
      this.resumeFrameLoop();
    }
  }

  resumeFrameLoop() {
    if (this.isRunning || document.hidden) {
      return;
    }
    this.isRunning = true;
    this.frameRequestId = requestAnimationFrame(this.renderFrame);
  }

  pauseFrameLoop() {
    this.isRunning = false;
    cancelAnimationFrame(this.frameRequestId);
  }

  renderFrame() {
    if (!this.isRunning) {
      return;
    }
    const nowSeconds = this.nowSeconds();

    this.pointer.updateSmoothing();
    this.updateGroupTransform(nowSeconds);
    this.updateCubes(nowSeconds);
    this.renderer.render(this.scene, this.camera);

    if (this.shouldKeepRunning(nowSeconds)) {
      this.frameRequestId = requestAnimationFrame(this.renderFrame);
    } else {
      this.isRunning = false;
    }
  }

  /**
   * Keep drawing while the stage is on screen and something can move. With
   * reduced motion only flights and layout glides move, so the loop stops
   * once they settle.
   */
  shouldKeepRunning(nowSeconds) {
    if (!this.isVisible || document.hidden) {
      return false;
    }
    if (!this.prefersReducedMotion) {
      return true;
    }
    return this.morph.isFlying(nowSeconds) || !this.isLayoutSettled();
  }

  isLayoutSettled() {
    return Object.keys(this.targetLayout).every(
      (key) => Math.abs(this.targetLayout[key] - this.currentLayout[key]) < 0.001,
    );
  }

  updateGroupTransform(nowSeconds) {
    for (const key of Object.keys(this.targetLayout)) {
      this.currentLayout[key] += (this.targetLayout[key] - this.currentLayout[key]) * LAYOUT_EASING;
    }

    const visibleHeight = 2 * CAMERA_DISTANCE * Math.tan((CAMERA_FIELD_OF_VIEW * Math.PI) / 360);
    const visibleWidth = visibleHeight * this.camera.aspect;
    const idleSway = this.prefersReducedMotion ? 0 : Math.sin(nowSeconds * 0.18) * 0.18;

    this.shapeGroup.position.set(
      this.currentLayout.offsetX * visibleWidth,
      this.currentLayout.offsetY * visibleHeight,
      0,
    );
    this.shapeGroup.scale.setScalar(this.currentLayout.scale);
    this.shapeGroup.rotation.set(
      -this.pointer.smoothedY * 0.18,
      this.currentLayout.turnY + idleSway + this.scrollTurn + this.pointer.smoothedX * 0.32,
      0,
    );
    this.shapeGroup.updateMatrixWorld();
  }

  /** The pointer's position on the shape's own plane, or null when it is not over the page. */
  pointerInShapeSpace() {
    if (!this.pointer.isActive) {
      return null;
    }
    const pointerWorld = this.scratch.pointerWorld;
    pointerWorld.set(this.pointer.normalisedX, this.pointer.normalisedY, 0.5).unproject(this.camera);
    pointerWorld.sub(this.camera.position).normalize();

    const distanceToPlane = -this.camera.position.z / pointerWorld.z;
    pointerWorld.multiplyScalar(distanceToPlane).add(this.camera.position);
    return this.shapeGroup.worldToLocal(pointerWorld);
  }

  updateCubes(nowSeconds) {
    const { sample, matrix, position, rotation, scale, axis } = this.scratch;
    const pointerLocal = this.pointerInShapeSpace();
    const colors = this.mesh.instanceColor.array;
    const glows = this.mesh.geometry.getAttribute('instanceGlow');
    const isFlying = this.morph.isFlying(nowSeconds);
    const shouldWriteColors = isFlying || this.colorsAreStale;
    const bobHeight = this.prefersReducedMotion ? 0 : IDLE_BOB_HEIGHT;

    for (let index = 0; index < this.cubeCount; index++) {
      this.morph.sampleCube(index, nowSeconds, sample);
      const [pushX, pushY] = this.pointer.updatePush(index, sample.position[0], sample.position[1], pointerLocal);
      const bob = Math.sin(nowSeconds * 0.9 + index * 0.37) * bobHeight;

      position.set(sample.position[0] + pushX, sample.position[1] + pushY + bob, sample.position[2]);
      axis.set(sample.tumbleAxis[0], sample.tumbleAxis[1], sample.tumbleAxis[2]);
      rotation.setFromAxisAngle(axis, sample.tumbleAngle + Math.hypot(pushX, pushY) * 0.8);
      scale.setScalar(sample.size);
      matrix.compose(position, rotation, scale);
      this.mesh.setMatrixAt(index, matrix);

      if (shouldWriteColors) {
        colors.set(sample.color, index * 3);
        glows.array[index] = sample.glow;
      }
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (shouldWriteColors) {
      this.mesh.instanceColor.needsUpdate = true;
      glows.needsUpdate = true;
    }
    this.colorsAreStale = isFlying;
  }
}

function createRenderer(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  return renderer;
}

function createCubeMesh(cubeCount, fogColourHex) {
  const geometry = new BoxGeometry(1, 1, 1);
  geometry.setAttribute('instanceGlow', new InstancedBufferAttribute(new Float32Array(cubeCount), 1));

  const material = createCubeMaterial({ fogColorHex: fogColourHex, fogNear: 24, fogFar: 62 });
  const mesh = new InstancedMesh(geometry, material, cubeCount);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(cubeCount * 3), 3);
  mesh.instanceColor.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}
