import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Compass, FlipHorizontal2, Pause, Play, RefreshCw, RotateCw } from 'lucide-react';
import { BlockPerson } from './BlockPerson';
import { HumanPerson } from './HumanPerson';
import { mirrorPoseAngles } from '../constants';
import { SoundEffectType, SoundManager } from '../lib/sound';
import {
  AppTheme,
  CharacterModelType,
  CycleFilterMode,
  ModelFacingMode,
  PoseAngles,
  PosePreset,
} from '../types';

export type SideViewDirection = 'left' | 'right';

interface PoseMakingViewportProps {
  pose: PoseAngles;
  poses: PosePreset[];
  editingPoseId: string | null;
  editPoseName: string;
  activeStagePoseId: string;
  cyclePoseIds: string[];
  cycleFilterMode: CycleFilterMode;
  isAutoCycle: boolean;
  onToggleAutoCycle: (forceValue?: boolean) => void;
  cycleSpeed: number;
  motionSync: boolean;
  motionSharpness: number;
  isRandomCycle: boolean;
  isMirrorAlternate: boolean;
  isModelAutoSpin: boolean;
  modelSpinSpeed: number;
  modelFacingMode: ModelFacingMode;
  characterModel: CharacterModelType;
  characterColor: string;
  bgColor: string;
  gridColor: string;
  isLightScene: boolean;
  appTheme: AppTheme;
  appLanguage: 'en' | 'ja';
  isJointLimitEnabled: boolean;
  shadowOpacity: number;
  shadowAngle: number;
  shadowLength: number;
  shadowBlur: number;
  isSidebarOpen: boolean;
  sidebarPosition: 'left' | 'right';
  sidebarWidth: number;
  isResizingSidebar: boolean;
  resetTrigger: number;
  isSlowRotate: boolean;
  onToggleSlowRotate: () => void;
  rotateSpeed: number;
  isAutoCamera: boolean;
  onToggleAutoCamera: () => void;
  autoCameraSpeed: number;
  autoCameraMinHeight: number;
  autoCameraMaxHeight: number;
  autoCameraMinDistance: number;
  autoCameraMaxDistance: number;
  autoCameraReverse: boolean;
  soundType: SoundEffectType;
  isSfxMuted: boolean;
}

const DEFAULT_FREE_CAM_POS = new THREE.Vector3(2.2, 1.55, 3.2);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.96, 0);
const _offsetVec = new THREE.Vector3();

// Evaluates CSS cubic-bezier(0.16, 1, 0.3, 1) to stay in lockstep with the sidebar slide animation
const evalSidebarBezier = (x: number): number => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const x1 = 0.16, y1 = 1.0, x2 = 0.3, y2 = 1.0;
  let t = x;
  for (let i = 0; i < 5; i++) {
    const inv = 1 - t;
    const cx = 3 * inv * inv * t * x1 + 3 * inv * t * t * x2 + t * t * t;
    const dx = 3 * inv * inv * x1 + 6 * inv * t * (x2 - x1) + 3 * t * t * (1 - x2);
    if (Math.abs(dx) < 1e-5) break;
    t = Math.max(0, Math.min(1, t - (cx - x) / dx));
  }
  const inv = 1 - t;
  return 3 * inv * inv * t * y1 + 3 * inv * t * t * y2 + t * t * t;
};

interface InsetAnimState {
  active: boolean;
  startLeft: number;
  startRight: number;
  targetLeft: number;
  targetRight: number;
  currentLeft: number;
  currentRight: number;
  startTime: number;
  duration: number;
}

const MultiViewSceneRenderer = ({
  overlayRef,
  insetAnimRef,
  previewGroupRef,
  orthoGroupRef,
  sideDirection,
  bgColor,
  freeOrbitRef,
  freeCamera,
  isSlowRotate,
  isAutoCamera,
  isUserDraggingRef,
  rotateSpeed,
  autoCameraSpeed,
  autoCameraMinHeight,
  autoCameraMaxHeight,
  autoCameraMinDistance,
  autoCameraMaxDistance,
  autoCameraReverse,
}: {
  overlayRef: React.RefObject<HTMLDivElement | null>;
  insetAnimRef: React.MutableRefObject<InsetAnimState>;
  previewGroupRef: React.RefObject<THREE.Group | null>;
  orthoGroupRef: React.RefObject<THREE.Group | null>;
  sideDirection: SideViewDirection;
  bgColor: string;
  freeOrbitRef: React.RefObject<OrbitControlsImpl | null>;
  freeCamera: THREE.PerspectiveCamera;
  isSlowRotate: boolean;
  isAutoCamera: boolean;
  isUserDraggingRef: React.MutableRefObject<boolean>;
  rotateSpeed: number;
  autoCameraSpeed: number;
  autoCameraMinHeight: number;
  autoCameraMaxHeight: number;
  autoCameraMinDistance: number;
  autoCameraMaxDistance: number;
  autoCameraReverse: boolean;
}) => {
  const { gl, scene } = useThree();
  const wasAutoAngleRef = useRef(false);
  const lastAppliedInsetRef = useRef({ left: Number.NaN, right: Number.NaN });

  const orthoCameras = useMemo(() => {
    const front = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 50);
    front.position.set(0, 0.96, 6);
    front.up.set(0, 1, 0);
    front.lookAt(0, 0.96, 0);

    const back = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 50);
    back.position.set(0, 0.96, -6);
    back.up.set(0, 1, 0);
    back.lookAt(0, 0.96, 0);

    const side = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 50);
    side.position.set(6, 0.96, 0);
    side.up.set(0, 1, 0);
    side.lookAt(0, 0.96, 0);

    const top = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 50);
    top.position.set(0, 6, 0);
    top.up.set(0, 0, -1);
    top.lookAt(0, 0.96, 0);

    return { front, back, side, top };
  }, []);

  useEffect(() => {
    const sideCam = orthoCameras.side;
    if (sideDirection === 'left') {
      sideCam.position.set(6, 0.96, 0);
    } else {
      sideCam.position.set(-6, 0.96, 0);
    }
    sideCam.up.set(0, 1, 0);
    sideCam.lookAt(0, 0.96, 0);
    sideCam.updateMatrixWorld();
  }, [sideDirection, orthoCameras]);

  const bgCol = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const canvasEl = gl.domElement;
    const canvasRect = canvasEl.getBoundingClientRect();
    if (canvasRect.width <= 0 || canvasRect.height <= 0) return;

    // 1. Advance sidebar-synced viewport inset in lockstep with CSS cubic-bezier(0.16, 1, 0.3, 1)
    const anim = insetAnimRef.current;
    if (anim.active) {
      const elapsed = performance.now() - anim.startTime;
      const progress = Math.min(1, elapsed / anim.duration);
      const eased = evalSidebarBezier(progress);
      anim.currentLeft = anim.startLeft + (anim.targetLeft - anim.startLeft) * eased;
      anim.currentRight = anim.startRight + (anim.targetRight - anim.startRight) * eased;
      if (progress >= 1) {
        anim.currentLeft = anim.targetLeft;
        anim.currentRight = anim.targetRight;
        anim.active = false;
      }
    }

    const curLeft = anim.currentLeft;
    const curRight = anim.currentRight;
    if (
      overlayRef.current &&
      (Math.abs(lastAppliedInsetRef.current.left - curLeft) > 0.05 ||
        Math.abs(lastAppliedInsetRef.current.right - curRight) > 0.05)
    ) {
      overlayRef.current.style.left = `${curLeft}px`;
      overlayRef.current.style.right = `${curRight}px`;
      lastAppliedInsetRef.current = { left: curLeft, right: curRight };
    }

    // 2. Drive 3D View Auto Turn / Cinematic View synced directly with sidebar Pose Settings
    const controls = freeOrbitRef.current;
    if (controls) {
      const dirSign = autoCameraReverse ? -1 : 1;
      if (isAutoCamera && !isUserDraggingRef.current) {
        wasAutoAngleRef.current = true;
        const speed = autoCameraSpeed * 0.5;
        const t = state.clock.getElapsedTime() * speed;

        controls.autoRotate = true;
        controls.autoRotateSpeed = autoCameraSpeed * 2.5 * dirSign;

        const targetX = Math.sin(t * 0.5) * 0.16;
        const targetZ = Math.cos(t * 0.3) * 0.16;
        controls.target.x = THREE.MathUtils.damp(controls.target.x, targetX, 3.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, DEFAULT_TARGET.y, 4.0, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, targetZ, 3.5, dt);

        // Map stage height/distance sliders proportionally to single-character framing
        const h1 = THREE.MathUtils.clamp(0.96 + (autoCameraMinHeight - 1.5) * 0.16, 0.15, 2.8);
        const h2 = THREE.MathUtils.clamp(0.96 + (autoCameraMaxHeight - 1.5) * 0.16, 0.4, 4.0);
        const minH = Math.min(h1, h2);
        const maxH = Math.max(h1, h2);
        const heightCycle = (Math.sin(t * 0.5) + 1) * 0.5;
        const desiredY = THREE.MathUtils.lerp(minH, maxH, heightCycle);
        freeCamera.position.y = THREE.MathUtils.damp(freeCamera.position.y, desiredY, 2.5, dt);

        const d1 = THREE.MathUtils.clamp(autoCameraMinDistance * 0.36, 1.6, 8.0);
        const d2 = THREE.MathUtils.clamp(autoCameraMaxDistance * 0.36, 2.2, 10.5);
        const minD = Math.min(d1, d2);
        const maxD = Math.max(d1, d2);
        _offsetVec.copy(freeCamera.position).sub(controls.target);
        const distCycle = (Math.cos(t * 0.4) + 1) * 0.5;
        const desiredDist = THREE.MathUtils.lerp(minD, maxD, distCycle);
        const currentDist = Math.max(0.1, _offsetVec.length());
        const nextDist = THREE.MathUtils.damp(currentDist, desiredDist, 2.5, dt);
        _offsetVec.setLength(nextDist);
        freeCamera.position.copy(controls.target).add(_offsetVec);

        const desiredFov = 40 + Math.cos(t * 0.4) * 3.0;
        if (Math.abs(freeCamera.fov - desiredFov) > 0.05) {
          freeCamera.fov = THREE.MathUtils.damp(freeCamera.fov, desiredFov, 3.0, dt);
          freeCamera.updateProjectionMatrix();
        }
      } else {
        if (wasAutoAngleRef.current && !isUserDraggingRef.current) {
          controls.target.x = THREE.MathUtils.damp(controls.target.x, DEFAULT_TARGET.x, 5.0, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, DEFAULT_TARGET.y, 5.0, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, DEFAULT_TARGET.z, 5.0, dt);
          if (Math.abs(freeCamera.fov - 40) > 0.05) {
            freeCamera.fov = THREE.MathUtils.damp(freeCamera.fov, 40, 5.0, dt);
            freeCamera.updateProjectionMatrix();
          } else {
            freeCamera.fov = 40;
            wasAutoAngleRef.current = false;
          }
        }

        if (isSlowRotate && !isUserDraggingRef.current) {
          controls.autoRotate = true;
          controls.autoRotateSpeed = rotateSpeed * dirSign;
        } else {
          controls.autoRotate = false;
        }
      }

      controls.update();
    }

    // 3. Clear full fixed-size WebGL canvas cleanly, then scissor-render each of the 5 panes
    const prevAutoClear = gl.autoClear;
    gl.autoClear = false;
    gl.setScissorTest(false);
    gl.setViewport(0, 0, canvasRect.width, canvasRect.height);
    bgCol.set(bgColor);
    gl.setClearColor(bgCol, 1);
    gl.clear(true, true, true);
    gl.setScissorTest(true);

    const renderRect = (
      left: number,
      bottom: number,
      width: number,
      height: number,
      cam: THREE.Camera,
      isOrtho: boolean,
      baseHalfHeight = 1.32,
      minHalfWidth = 1.25
    ) => {
      if (width <= 2 || height <= 2) return;
      const aspect = width / height;

      if (isOrtho && cam instanceof THREE.OrthographicCamera) {
        let halfH = baseHalfHeight;
        let halfW = halfH * aspect;
        if (halfW < minHalfWidth) {
          halfW = minHalfWidth;
          halfH = halfW / aspect;
        }
        if (
          cam.left !== -halfW ||
          cam.right !== halfW ||
          cam.top !== halfH ||
          cam.bottom !== -halfH
        ) {
          cam.left = -halfW;
          cam.right = halfW;
          cam.top = halfH;
          cam.bottom = -halfH;
          cam.updateProjectionMatrix();
        }
      } else if (cam instanceof THREE.PerspectiveCamera) {
        if (Math.abs(cam.aspect - aspect) > 0.0001) {
          cam.aspect = aspect;
          cam.updateProjectionMatrix();
        }
      }

      gl.setViewport(left, bottom, width, height);
      gl.setScissor(left, bottom, width, height);
      gl.clearDepth();
      gl.render(scene, cam);
    };

    const availW = Math.max(0, canvasRect.width - curLeft - curRight);
    const availH = canvasRect.height;
    const leftPaneW = availW * (1.15 / 2.15);
    const rightAreaX = curLeft + leftPaneW;
    const rightAreaW = availW - leftPaneW;
    const cellW = rightAreaW * 0.5;
    const cellH = availH * 0.5;

    // Left: 3D Free Perspective (shows animated/cycled preview character)
    if (previewGroupRef.current) previewGroupRef.current.visible = true;
    if (orthoGroupRef.current) orthoGroupRef.current.visible = false;
    renderRect(curLeft, 0, leftPaneW, availH, freeCamera, false);

    // Right 2x2 Orthographic Panes (always show static editPose reference)
    if (previewGroupRef.current) previewGroupRef.current.visible = false;
    if (orthoGroupRef.current) orthoGroupRef.current.visible = true;
    renderRect(rightAreaX, cellH, cellW, cellH, orthoCameras.front, true, 1.32, 1.25);
    renderRect(rightAreaX + cellW, cellH, cellW, cellH, orthoCameras.back, true, 1.32, 1.25);
    renderRect(rightAreaX, 0, cellW, cellH, orthoCameras.side, true, 1.32, 1.25);
    renderRect(rightAreaX + cellW, 0, cellW, cellH, orthoCameras.top, true, 1.22, 1.22);

    // Restore default visibility
    if (previewGroupRef.current) previewGroupRef.current.visible = true;
    if (orthoGroupRef.current) orthoGroupRef.current.visible = false;

    gl.setScissorTest(false);
    gl.autoClear = prevAutoClear;
  }, 1);

  return null;
};

export const PoseMakingViewport: React.FC<PoseMakingViewportProps> = ({
  pose,
  poses,
  editingPoseId,
  editPoseName,
  activeStagePoseId,
  cyclePoseIds,
  cycleFilterMode,
  isAutoCycle,
  onToggleAutoCycle,
  cycleSpeed,
  motionSync,
  motionSharpness,
  isRandomCycle,
  isMirrorAlternate,
  isModelAutoSpin,
  modelSpinSpeed,
  modelFacingMode,
  characterModel,
  characterColor,
  bgColor,
  gridColor,
  isLightScene,
  appTheme,
  appLanguage,
  isJointLimitEnabled,
  shadowOpacity,
  shadowAngle,
  shadowLength,
  shadowBlur,
  isSidebarOpen,
  sidebarPosition,
  sidebarWidth,
  isResizingSidebar,
  resetTrigger,
  isSlowRotate,
  onToggleSlowRotate,
  rotateSpeed,
  isAutoCamera,
  onToggleAutoCamera,
  autoCameraSpeed,
  autoCameraMinHeight,
  autoCameraMaxHeight,
  autoCameraMinDistance,
  autoCameraMaxDistance,
  autoCameraReverse,
  soundType,
  isSfxMuted,
}) => {
  const [sideDirection, setSideDirection] = useState<SideViewDirection>('left');
  const [isSingleMirrorPreview, setIsSingleMirrorPreview] = useState(false);
  const [singleMirrorFlipped, setSingleMirrorFlipped] = useState(false);

  const editTargetId = editingPoseId ?? '__editing_new__';
  const [cycleActivePoseId, setCycleActivePoseId] = useState<string>(() => editTargetId || activeStagePoseId);
  const [cycleMirroredFrame, setCycleMirroredFrame] = useState(false);
  const cycleActiveIdRef = useRef(cycleActivePoseId);
  const cycleMirrorRef = useRef(cycleMirroredFrame);
  useEffect(() => {
    cycleActiveIdRef.current = cycleActivePoseId;
  }, [cycleActivePoseId]);
  useEffect(() => {
    cycleMirrorRef.current = cycleMirroredFrame;
  }, [cycleMirroredFrame]);

  // If user turns Auto Cycle ON from the sidebar, exit local single-pose mirror override so Full Cycle plays immediately
  const prevAutoCycleRef = useRef(isAutoCycle);
  useEffect(() => {
    if (!prevAutoCycleRef.current && isAutoCycle) {
      setIsSingleMirrorPreview(false);
    }
    prevAutoCycleRef.current = isAutoCycle;
  }, [isAutoCycle]);

  // Reset full-cycle starting pose when switching which pose is being edited
  useEffect(() => {
    setCycleActivePoseId(editingPoseId ?? '__editing_new__');
    cycleActiveIdRef.current = editingPoseId ?? '__editing_new__';
    setCycleMirroredFrame(false);
    cycleMirrorRef.current = false;
    setSingleMirrorFlipped(false);
  }, [editingPoseId]);

  // Single-pose Left/Right Alternate preview timer (uses sidebar cycleSpeed)
  useEffect(() => {
    if (!isSingleMirrorPreview) {
      setSingleMirrorFlipped(false);
      return;
    }
    const timer = setInterval(() => {
      if (!isSfxMuted) SoundManager.playPoseChange(soundType);
      setSingleMirrorFlipped(prev => !prev);
    }, cycleSpeed);
    return () => clearInterval(timer);
  }, [isSingleMirrorPreview, cycleSpeed, soundType, isSfxMuted]);

  // Pool IDs for Full Cycle preview (does not depend on `pose` so slider drags never reset the timer)
  const effectivePoolIds = useMemo(() => {
    const validCycleIds = cyclePoseIds.filter(id => poses.some(p => p.id === id));
    const selected = validCycleIds.length > 0
      ? (cycleFilterMode === 'exclude'
          ? poses.filter(p => !validCycleIds.includes(p.id))
          : poses.filter(p => validCycleIds.includes(p.id)))
      : poses;
    const baseIds = (selected.length > 0 ? selected : poses).map(p => p.id);
    if (editingPoseId === null && !baseIds.includes('__editing_new__')) {
      return [...baseIds, '__editing_new__'];
    }
    return baseIds;
  }, [poses, editingPoseId, cyclePoseIds, cycleFilterMode]);

  const isFullCycleActive = isAutoCycle && !isSingleMirrorPreview;

  useEffect(() => {
    if (!isFullCycleActive || !isMirrorAlternate) {
      cycleMirrorRef.current = false;
      setCycleMirroredFrame(false);
    }
  }, [isFullCycleActive, isMirrorAlternate]);

  // Full Cycle timer (mirrors normal Stage View logic, synced with sidebar Pose Settings)
  useEffect(() => {
    if (!isFullCycleActive || effectivePoolIds.length === 0) return;

    const timer = setInterval(() => {
      if (!isSfxMuted) SoundManager.playPoseChange(soundType);
      const prev = cycleActiveIdRef.current;

      if (isMirrorAlternate) {
        if (effectivePoolIds.length === 1) {
          const targetId = effectivePoolIds[0];
          if (prev !== targetId) {
            cycleActiveIdRef.current = targetId;
            setCycleActivePoseId(targetId);
            cycleMirrorRef.current = false;
            setCycleMirroredFrame(false);
          } else {
            cycleMirrorRef.current = !cycleMirrorRef.current;
            setCycleMirroredFrame(cycleMirrorRef.current);
          }
          return;
        }

        if (!effectivePoolIds.includes(prev)) {
          cycleActiveIdRef.current = effectivePoolIds[0];
          setCycleActivePoseId(effectivePoolIds[0]);
          cycleMirrorRef.current = false;
          setCycleMirroredFrame(false);
          return;
        }

        if (!cycleMirrorRef.current) {
          cycleMirrorRef.current = true;
          setCycleMirroredFrame(true);
          return;
        }

        cycleMirrorRef.current = false;
        setCycleMirroredFrame(false);
        let nextId: string;
        if (isRandomCycle && effectivePoolIds.length > 1) {
          let nextIndex: number;
          do {
            nextIndex = Math.floor(Math.random() * effectivePoolIds.length);
          } while (effectivePoolIds[nextIndex] === prev);
          nextId = effectivePoolIds[nextIndex];
        } else {
          const currentIndex = effectivePoolIds.indexOf(prev);
          const nextIndex = (currentIndex + 1) % effectivePoolIds.length;
          nextId = effectivePoolIds[nextIndex];
        }
        cycleActiveIdRef.current = nextId;
        setCycleActivePoseId(nextId);
        return;
      }

      if (cycleMirrorRef.current) {
        cycleMirrorRef.current = false;
        setCycleMirroredFrame(false);
      }

      let nextId: string;
      if (effectivePoolIds.length === 1) {
        nextId = effectivePoolIds[0];
      } else if (isRandomCycle && effectivePoolIds.length > 1) {
        let nextIndex: number;
        do {
          nextIndex = Math.floor(Math.random() * effectivePoolIds.length);
        } while (effectivePoolIds[nextIndex] === prev);
        nextId = effectivePoolIds[nextIndex];
      } else {
        const currentIndex = effectivePoolIds.indexOf(prev);
        const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % effectivePoolIds.length;
        nextId = effectivePoolIds[nextIndex];
      }
      cycleActiveIdRef.current = nextId;
      setCycleActivePoseId(nextId);
    }, cycleSpeed);

    return () => clearInterval(timer);
  }, [isFullCycleActive, effectivePoolIds, isRandomCycle, isMirrorAlternate, cycleSpeed, soundType, isSfxMuted]);

  const previewPose = useMemo(() => {
    if (isSingleMirrorPreview) {
      return singleMirrorFlipped ? mirrorPoseAngles(pose) : pose;
    }
    if (isFullCycleActive) {
      let base: PoseAngles;
      if (cycleActivePoseId === editTargetId) {
        base = pose;
      } else {
        base = poses.find(p => p.id === cycleActivePoseId)?.angles || pose;
      }
      return cycleMirroredFrame ? mirrorPoseAngles(base) : base;
    }
    return pose;
  }, [
    isSingleMirrorPreview,
    singleMirrorFlipped,
    isFullCycleActive,
    cycleActivePoseId,
    cycleMirroredFrame,
    editTargetId,
    pose,
    poses,
  ]);

  const activePreviewLabel = useMemo(() => {
    if (isSingleMirrorPreview) {
      const name = (editPoseName || 'POSE').toUpperCase();
      return `${name} · ${singleMirrorFlipped ? 'R' : 'L'}`;
    }
    if (isFullCycleActive) {
      const name =
        cycleActivePoseId === editTargetId
          ? (editPoseName || 'POSE').toUpperCase()
          : (poses.find(p => p.id === cycleActivePoseId)?.name || 'POSE').toUpperCase();
      return cycleMirroredFrame ? `${name} · R` : name;
    }
    return null;
  }, [
    isSingleMirrorPreview,
    singleMirrorFlipped,
    isFullCycleActive,
    cycleActivePoseId,
    cycleMirroredFrame,
    editTargetId,
    editPoseName,
    poses,
  ]);

  const [freePaneEl, setFreePaneEl] = useState<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const previewGroupRef = useRef<THREE.Group | null>(null);
  const orthoGroupRef = useRef<THREE.Group | null>(null);
  const isUserDraggingRef = useRef(false);

  const targetLeft = isSidebarOpen && sidebarPosition === 'left' ? sidebarWidth : 0;
  const targetRight = isSidebarOpen && sidebarPosition === 'right' ? sidebarWidth : 0;

  const initializedInsetRef = useRef(false);
  const insetAnimRef = useRef<InsetAnimState>({
    active: false,
    startLeft: targetLeft,
    startRight: targetRight,
    targetLeft,
    targetRight,
    currentLeft: targetLeft,
    currentRight: targetRight,
    startTime: 0,
    duration: 240,
  });

  useEffect(() => {
    const anim = insetAnimRef.current;
    if (!initializedInsetRef.current) {
      initializedInsetRef.current = true;
      anim.active = false;
      anim.currentLeft = targetLeft;
      anim.currentRight = targetRight;
      anim.targetLeft = targetLeft;
      anim.targetRight = targetRight;
      return;
    }

    if (isResizingSidebar) {
      anim.active = false;
      anim.currentLeft = targetLeft;
      anim.currentRight = targetRight;
      anim.targetLeft = targetLeft;
      anim.targetRight = targetRight;
      return;
    }

    if (
      Math.abs(anim.targetLeft - targetLeft) > 0.01 ||
      Math.abs(anim.targetRight - targetRight) > 0.01 ||
      Math.abs(anim.currentLeft - targetLeft) > 0.01 ||
      Math.abs(anim.currentRight - targetRight) > 0.01
    ) {
      anim.active = true;
      anim.startLeft = anim.currentLeft;
      anim.startRight = anim.currentRight;
      anim.targetLeft = targetLeft;
      anim.targetRight = targetRight;
      anim.startTime = performance.now();
      anim.duration = 240;
    }
  }, [targetLeft, targetRight, isResizingSidebar]);

  const setFreePaneRef = useCallback((el: HTMLDivElement | null) => {
    setFreePaneEl(prev => (prev === el ? prev : el));
  }, []);

  const freeOrbitRef = useRef<OrbitControlsImpl | null>(null);
  const freeCamera = useMemo(() => {
    const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    cam.position.copy(DEFAULT_FREE_CAM_POS);
    cam.lookAt(DEFAULT_TARGET);
    return cam;
  }, []);

  const resetFreeView = useCallback(() => {
    freeCamera.position.copy(DEFAULT_FREE_CAM_POS);
    freeCamera.fov = 40;
    freeCamera.updateProjectionMatrix();
    if (freeOrbitRef.current) {
      freeOrbitRef.current.target.copy(DEFAULT_TARGET);
      freeOrbitRef.current.update();
    } else {
      freeCamera.lookAt(DEFAULT_TARGET);
    }
  }, [freeCamera]);

  useEffect(() => {
    if (resetTrigger > 0) {
      resetFreeView();
    }
  }, [resetTrigger, resetFreeView]);

  const isLightUiBg = useMemo(() => {
    const c = new THREE.Color(bgColor);
    const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    return lum > 0.5;
  }, [bgColor]);

  const borderClass = useMemo(() => {
    if (appTheme === 'mocha') return 'border-[#7C6856]/60';
    if (appTheme === 'peper') return 'border-[#B8AA95]';
    if (appTheme === 'light') return 'border-gray-300';
    if (appTheme === 'red') return 'border-[#7D2828]';
    return 'border-[#323238]';
  }, [appTheme]);

  const labelSurfaceClass = isLightUiBg
    ? 'bg-white/80 text-gray-900 border-black/15'
    : 'bg-[#121214]/80 text-gray-100 border-white/15';

  const inactiveControlBtnClass = isLightUiBg
    ? 'bg-white/85 hover:bg-white text-gray-800 border-black/15'
    : 'bg-[#121214]/85 hover:bg-[#2A2A30] text-gray-200 border-white/15';

  const activeToggleTextClass =
    appTheme === 'black'
      ? 'text-black'
      : appTheme === 'colors'
        ? 'text-[#0A0B0D]'
        : 'text-white force-white-text';

  const activeControlBtnClass = `bg-[var(--accent)] border-[var(--accent)] ${activeToggleTextClass}`;

  const subTextClass = isLightUiBg ? 'text-gray-700' : 'text-gray-300';

  const label = (en: string, ja: string) => (appLanguage === 'ja' ? ja : en);

  const isPreviewCycling = isSingleMirrorPreview || isFullCycleActive;
  const isModelSpinActive = isModelAutoSpin || modelFacingMode === 'spin';

  return (
    <div
      className="absolute inset-0 z-10 overflow-hidden"
      style={{ backgroundColor: bgColor }}
    >
      {/* Fixed full-viewport WebGL Canvas — never resizes on sidebar toggle/slide */}
      <Canvas
        shadows={{ type: THREE.PCFSoftShadowMap }}
        gl={{ antialias: true }}
        onCreated={({ gl }) => {
          gl.shadowMap.enabled = true;
        }}
        {...({ style: { position: 'absolute', inset: 0, width: '100%', height: '100%' } } as any)}
      >
        <Environment preset="city" />
        <color attach="background" args={[bgColor]} />

        <ambientLight intensity={isLightScene ? 2.5 : 1.5} />
        <directionalLight
          position={[
            Math.cos(shadowAngle) * 10 * Math.max(0.02, shadowLength),
            8,
            Math.sin(shadowAngle) * 10 * Math.max(0.02, shadowLength),
          ]}
          intensity={isLightScene ? 2.5 : 2.0}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-near={0.5}
          shadow-camera-far={50}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
          shadow-bias={-0.0001}
          shadow-radius={shadowBlur}
        />
        <pointLight position={[-5, 5, -5]} intensity={isLightScene ? 1.5 : 1.0} color="#a0c0ff" />
        <pointLight position={[5, 2, 5]} intensity={isLightScene ? 1.0 : 0.5} color="#ffa0a0" />

        {/* 3D Free View Character (live preview synced with sidebar Pose Settings, L/R alternate, & full cycle) */}
        <group ref={previewGroupRef} position={[0, 0, 0]}>
          {characterModel === 'human' ? (
            <HumanPerson
              position={[0, 0, 0]}
              rotationY={0}
              isAutoSpin={isModelSpinActive}
              spinSpeed={modelSpinSpeed}
              pose={previewPose}
              color={characterColor}
              scale={1}
              jointLimit={isJointLimitEnabled}
              motionSync={motionSync}
              motionSharpness={motionSharpness}
              cycleSpeed={cycleSpeed}
              isAutoCycle={isPreviewCycling}
              isEditing={false}
            />
          ) : (
            <BlockPerson
              position={[0, 0, 0]}
              rotationY={0}
              isAutoSpin={isModelSpinActive}
              spinSpeed={modelSpinSpeed}
              pose={previewPose}
              color={characterColor}
              scale={1}
              jointLimit={isJointLimitEnabled}
              motionSync={motionSync}
              motionSharpness={motionSharpness}
              cycleSpeed={cycleSpeed}
              isAutoCycle={isPreviewCycling}
              isEditing={false}
            />
          )}
        </group>

        {/* Ortho 4-View Reference Character (always static un-rotated editPose for precise editing) */}
        <group ref={orthoGroupRef} position={[0, 0, 0]} visible={false}>
          {characterModel === 'human' ? (
            <HumanPerson
              position={[0, 0, 0]}
              rotationY={0}
              isAutoSpin={false}
              pose={pose}
              color={characterColor}
              scale={1}
              jointLimit={isJointLimitEnabled}
              motionSync={false}
              motionSharpness={100}
              isAutoCycle={false}
              isEditing={true}
            />
          ) : (
            <BlockPerson
              position={[0, 0, 0]}
              rotationY={0}
              isAutoSpin={false}
              pose={pose}
              color={characterColor}
              scale={1}
              jointLimit={isJointLimitEnabled}
              motionSync={false}
              motionSharpness={100}
              isAutoCycle={false}
              isEditing={true}
            />
          )}
        </group>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} receiveShadow>
          <planeGeometry args={[20, 20]} />
          <shadowMaterial transparent opacity={Math.min(shadowOpacity * 3, 1)} />
        </mesh>

        <gridHelper args={[6, 12, gridColor, gridColor]} position={[0, -0.01, 0]} />

        <OrbitControls
          ref={freeOrbitRef}
          camera={freeCamera}
          domElement={freePaneEl ?? undefined}
          target={[0, 0.96, 0]}
          enableDamping
          dampingFactor={0.08}
          minDistance={1.4}
          maxDistance={12}
          maxPolarAngle={Math.PI}
          onStart={() => {
            isUserDraggingRef.current = true;
          }}
          onEnd={() => {
            isUserDraggingRef.current = false;
          }}
        />

        <MultiViewSceneRenderer
          overlayRef={overlayRef}
          insetAnimRef={insetAnimRef}
          previewGroupRef={previewGroupRef}
          orthoGroupRef={orthoGroupRef}
          sideDirection={sideDirection}
          bgColor={bgColor}
          freeOrbitRef={freeOrbitRef}
          freeCamera={freeCamera}
          isSlowRotate={isSlowRotate}
          isAutoCamera={isAutoCamera}
          isUserDraggingRef={isUserDraggingRef}
          rotateSpeed={rotateSpeed}
          autoCameraSpeed={autoCameraSpeed}
          autoCameraMinHeight={autoCameraMinHeight}
          autoCameraMaxHeight={autoCameraMaxHeight}
          autoCameraMinDistance={autoCameraMinDistance}
          autoCameraMaxDistance={autoCameraMaxDistance}
          autoCameraReverse={autoCameraReverse}
        />
      </Canvas>

      {/* DOM Split Viewport Layout Overlay (Left: Larger 3D Free View, Right: 2x2 Ortho Grid) */}
      <div
        ref={overlayRef}
        style={{
          left: `${targetLeft}px`,
          right: `${targetRight}px`,
        }}
        className="absolute top-0 bottom-0 z-10 grid grid-cols-[1.15fr_1fr] grid-rows-1 min-h-0 pointer-events-none select-none"
      >
        {/* Left Pane: Larger 3D Free Perspective View */}
        <div
          ref={setFreePaneRef}
          className={`relative h-full min-h-0 border-r ${borderClass} pointer-events-auto cursor-grab active:cursor-grabbing`}
        >
          <div className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-start justify-between gap-1.5 pointer-events-none">
            <div className="flex items-center gap-2 shrink-0">
              <div className={`px-2 py-1 border text-[10px] font-mono font-bold tracking-widest uppercase leading-none ${labelSurfaceClass}`}>
                {label('3D VIEW', '3D 全体')}
              </div>
              <span className={`text-[9px] font-mono uppercase tracking-wider opacity-70 ${subTextClass}`}>
                PERSPECTIVE
              </span>
            </div>

            {/* 3D View Preview Controls (Single Mirror Loop, Full Cycle, Auto Rotate, Auto Angle, Reset) */}
            <div className="flex flex-wrap items-center justify-end gap-1 pointer-events-auto">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsSingleMirrorPreview(prev => !prev);
                }}
                className={`px-2 py-1 border text-[9px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  isSingleMirrorPreview ? activeControlBtnClass : inactiveControlBtnClass
                }`}
                title={label(
                  'Preview Only This Pose Alternating Left & Right (uses Cycle Interval & Motion Mode)',
                  '編集中のポーズ単体を左右交互でプレビュー（サイクル間隔・補間モード連動）'
                )}
              >
                <FlipHorizontal2 className="w-2.5 h-2.5" />
                <span>{label('SINGLE L⇄R', '単体 左右交互')}</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isSingleMirrorPreview) {
                    setIsSingleMirrorPreview(false);
                    if (!isAutoCycle) onToggleAutoCycle(true);
                  } else {
                    onToggleAutoCycle();
                  }
                }}
                className={`px-2 py-1 border text-[9px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  isFullCycleActive ? activeControlBtnClass : inactiveControlBtnClass
                }`}
                title={label(
                  'Preview Full Pose Cycle (synced with sidebar Auto Cycle & Pose Settings)',
                  '全体の通しサイクルをプレビュー（サイドバーの自動サイクル・ポーズセッティング連動）'
                )}
              >
                {isFullCycleActive ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
                <span>{label('FULL CYCLE', '全体サイクル')}</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSlowRotate();
                }}
                className={`px-2 py-1 border text-[9px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  isSlowRotate && !isAutoCamera ? activeControlBtnClass : inactiveControlBtnClass
                }`}
                title={label('Toggle Auto Turn (synced with sidebar)', '自動回転切替（サイドバー連動）')}
              >
                <RotateCw className="w-2.5 h-2.5" />
                <span>{label('ROTATE', '自動回転')}</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleAutoCamera();
                }}
                className={`px-2 py-1 border text-[9px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  isAutoCamera ? activeControlBtnClass : inactiveControlBtnClass
                }`}
                title={label('Toggle Cinematic View (synced with sidebar)', 'シネマティックビュー切替（サイドバー連動）')}
              >
                <Compass className="w-2.5 h-2.5" />
                <span>{label('AUTO ANGLE', '自動アングル')}</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  resetFreeView();
                }}
                className={`px-2 py-1 border text-[9px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${inactiveControlBtnClass}`}
                title={label('Reset 3D View', '3D視点をリセット')}
              >
                <RefreshCw className="w-2.5 h-2.5" />
                <span>{label('RESET', 'リセット')}</span>
              </button>
            </div>
          </div>

          <div className={`absolute bottom-3 left-3 text-[9px] font-mono tracking-wider opacity-65 pointer-events-none ${subTextClass}`}>
            {label('Drag: Rotate · Wheel: Zoom · Right-Drag: Pan', 'ドラッグ: 回転 · ホイール: ズーム · 右ドラッグ: 移動')}
          </div>

          {activePreviewLabel && (
            <div className={`absolute bottom-2.5 right-2.5 px-2 py-1 border text-[9px] font-mono font-bold uppercase tracking-wider leading-none pointer-events-none ${labelSurfaceClass}`}>
              {activePreviewLabel}
            </div>
          )}
        </div>

        {/* Right Panes: 2x2 Orthographic Grid (FRONT, BACK, SIDE, TOP) */}
        <div className="grid grid-cols-2 grid-rows-2 h-full min-h-0">
          {/* FRONT */}
          <div className={`relative border-r border-b ${borderClass}`}>
            <div className="absolute top-2.5 left-2.5 flex items-center gap-2">
              <div className={`px-2 py-1 border text-[9px] font-mono font-bold tracking-widest uppercase leading-none ${labelSurfaceClass}`}>
                {label('FRONT', '正面')}
              </div>
              <span className={`text-[8px] font-mono uppercase tracking-wider opacity-60 ${subTextClass}`}>
                +Z
              </span>
            </div>
          </div>

          {/* BACK */}
          <div className={`relative border-b ${borderClass}`}>
            <div className="absolute top-2.5 left-2.5 flex items-center gap-2">
              <div className={`px-2 py-1 border text-[9px] font-mono font-bold tracking-widest uppercase leading-none ${labelSurfaceClass}`}>
                {label('BACK', '背面')}
              </div>
              <span className={`text-[8px] font-mono uppercase tracking-wider opacity-60 ${subTextClass}`}>
                -Z
              </span>
            </div>
          </div>

          {/* SIDE (L / R Toggle) */}
          <div className={`relative border-r ${borderClass}`}>
            <div className="absolute top-2.5 left-2.5 flex items-center gap-2">
              <div className={`px-2 py-1 border text-[9px] font-mono font-bold tracking-widest uppercase leading-none ${labelSurfaceClass}`}>
                {label('SIDE', '側面')} · {sideDirection === 'left' ? 'L' : 'R'}
              </div>
              <span className={`text-[8px] font-mono uppercase tracking-wider opacity-60 ${subTextClass}`}>
                {sideDirection === 'left' ? '+X' : '-X'}
              </span>
            </div>

            <div
              className={`absolute top-2.5 right-2.5 flex border overflow-hidden pointer-events-auto ${
                isLightUiBg ? 'border-black/20 bg-white/85' : 'border-white/20 bg-[#121214]/85'
              }`}
            >
              <button
                type="button"
                onClick={() => setSideDirection('left')}
                className={`px-2 py-0.5 text-[9px] font-mono font-bold tracking-wider transition-colors cursor-pointer ${
                  sideDirection === 'left'
                    ? `bg-[var(--accent)] ${activeToggleTextClass}`
                    : isLightUiBg
                      ? 'text-gray-700 hover:bg-black/5'
                      : 'text-gray-300 hover:bg-white/10'
                }`}
                title={label('Left Side View', '左側面から表示')}
              >
                L
              </button>
              <button
                type="button"
                onClick={() => setSideDirection('right')}
                className={`px-2 py-0.5 text-[9px] font-mono font-bold tracking-wider transition-colors cursor-pointer ${
                  sideDirection === 'right'
                    ? `bg-[var(--accent)] ${activeToggleTextClass}`
                    : isLightUiBg
                      ? 'text-gray-700 hover:bg-black/5'
                      : 'text-gray-300 hover:bg-white/10'
                }`}
                title={label('Right Side View', '右側面から表示')}
              >
                R
              </button>
            </div>
          </div>

          {/* TOP */}
          <div className="relative">
            <div className="absolute top-2.5 left-2.5 flex items-center gap-2">
              <div className={`px-2 py-1 border text-[9px] font-mono font-bold tracking-widest uppercase leading-none ${labelSurfaceClass}`}>
                {label('TOP', '上面')}
              </div>
              <span className={`text-[8px] font-mono uppercase tracking-wider opacity-60 ${subTextClass}`}>
                +Y
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
