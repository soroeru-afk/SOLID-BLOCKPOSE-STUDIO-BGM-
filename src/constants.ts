import { PoseAngles, PosePreset, ThemeConfig, MotionPreset } from './types';

export const HUMAN_JOINT_LIMITS: Record<keyof PoseAngles, [[number, number], [number, number], [number, number]]> = {
  head: [[-0.75, 0.85], [-1.35, 1.35], [-0.6, 0.6]],
  torso: [[-0.55, 1.2], [-1.1, 1.1], [-0.7, 0.7]],
  arm_l_upper: [[-3.1, 1.1], [-1.5, 1.5], [-0.45, 3.0]],
  arm_l_lower: [[-2.55, 0], [0, 0], [0, 0]],
  arm_r_upper: [[-3.1, 1.1], [-1.5, 1.5], [-3.0, 0.45]],
  arm_r_lower: [[-2.55, 0], [0, 0], [0, 0]],
  leg_l_upper: [[-2.25, 0.9], [-0.9, 1.0], [-0.3, 1.3]],
  leg_l_lower: [[0, 2.55], [0, 0], [0, 0]],
  leg_r_upper: [[-2.25, 0.9], [-1.0, 0.9], [-1.3, 0.3]],
  leg_r_lower: [[0, 2.55], [0, 0], [0, 0]],
};

export function clampHumanAngle(
  part: keyof PoseAngles,
  axis: 0 | 1 | 2,
  value: number
): number {
  const [min, max] = HUMAN_JOINT_LIMITS[part][axis];
  return Math.max(min, Math.min(max, value));
}

export function clampHumanPose(pose: PoseAngles): PoseAngles {
  const result: PoseAngles = {};
  (Object.keys(HUMAN_JOINT_LIMITS) as (keyof PoseAngles)[]).forEach((part) => {
    const raw = pose[part];
    if (!raw) return;
    result[part] = [
      clampHumanAngle(part, 0, raw[0] ?? 0),
      clampHumanAngle(part, 1, raw[1] ?? 0),
      clampHumanAngle(part, 2, raw[2] ?? 0),
    ];
  });
  return result;
}

/**
 * Mirrors an entire pose left-to-right:
 * swaps L/R limbs and negates yaw (Y) & roll/spread (Z) across all joints.
 */
export function mirrorPoseAngles(pose: PoseAngles): PoseAngles {
  const flipVec = (v?: [number, number, number]): [number, number, number] | undefined => {
    if (!v) return undefined;
    return [v[0] ?? 0, -(v[1] ?? 0), -(v[2] ?? 0)];
  };

  return {
    head: flipVec(pose.head),
    torso: flipVec(pose.torso),
    arm_l_upper: flipVec(pose.arm_r_upper),
    arm_l_lower: flipVec(pose.arm_r_lower),
    arm_r_upper: flipVec(pose.arm_l_upper),
    arm_r_lower: flipVec(pose.arm_l_lower),
    leg_l_upper: flipVec(pose.leg_r_upper),
    leg_l_lower: flipVec(pose.leg_r_lower),
    leg_r_upper: flipVec(pose.leg_l_upper),
    leg_r_lower: flipVec(pose.leg_l_lower),
  };
}

/** Legacy pre-unification block presets (used only for lossless localStorage migration) */
export const LEGACY_BLOCK_POSES: PosePreset[] = [
  {
    id: 'standing',
    name: 'Standing',
    angles: {
      head: [0, 0, 0],
      torso: [0, 0, 0],
      arm_l_upper: [0, 0, 0.2],
      arm_r_upper: [0, 0, -0.2],
      leg_l_upper: [0, 0, 0.05],
      leg_r_upper: [0, 0, -0.05],
    }
  },
  {
    id: 'running',
    name: 'Running',
    angles: {
      head: [0.2, 0, 0],
      torso: [0.3, 0.2, 0],
      arm_l_upper: [-0.8, 0, 0],
      arm_l_lower: [1.2, 0, 0],
      arm_r_upper: [0.8, 0, 0],
      arm_r_lower: [1.2, 0, 0],
      leg_l_upper: [0.8, 0, 0],
      leg_l_lower: [-1.2, 0, 0],
      leg_r_upper: [-0.6, 0, 0],
      leg_r_lower: [-0.4, 0, 0],
    }
  },
  {
    id: 'sitting',
    name: 'Sitting',
    angles: {
      head: [0, 0, 0],
      torso: [0.1, 0, 0],
      arm_l_upper: [0.2, 0, 0.3],
      arm_l_lower: [0.8, 0, 0],
      arm_r_upper: [0.2, 0, -0.3],
      arm_r_lower: [0.8, 0, 0],
      leg_l_upper: [-1.5, 0.2, 0],
      leg_l_lower: [1.5, 0, 0],
      leg_r_upper: [-1.5, -0.2, 0],
      leg_r_lower: [1.5, 0, 0],
    }
  },
  {
    id: 'hero',
    name: 'Hero',
    angles: {
      head: [-0.2, 0.5, 0],
      torso: [0, 0.3, 0],
      arm_l_upper: [0, 0, 1.2],
      arm_l_lower: [0.5, 0, 0],
      arm_r_upper: [0.3, 0, -0.5],
      arm_r_lower: [0, 0, 0],
      leg_l_upper: [0, 0, 0.4],
      leg_r_upper: [0.4, 0, -0.2],
    }
  },
  {
    id: 'yoga',
    name: 'Yoga',
    angles: {
      head: [0, 0, 0],
      torso: [0, 0, 0],
      arm_l_upper: [0, 0, 2.8],
      arm_r_upper: [0, 0, -2.8],
      leg_l_upper: [-0.5, 0.8, 0],
      leg_l_lower: [1.5, 0, 0],
      leg_r_upper: [0, 0, -0.1],
    }
  },
  {
    id: 'disco',
    name: 'Disco',
    angles: {
      head: [0, 0.5, 0],
      torso: [0, 0, -0.3],
      arm_l_upper: [0, 0, 2.5],
      arm_l_lower: [0, 0, 0],
      arm_r_upper: [1.2, 0, -0.5],
      arm_r_lower: [1.2, 0, 0],
      leg_l_upper: [0, 0, 0.5],
      leg_r_upper: [0, 0, -0.2],
    }
  }
];

/** Unified anatomically-aligned poses shared seamlessly across BLOCK and HUMAN */
export const POSES: PosePreset[] = [
  {
    id: 'standing',
    name: 'Standing',
    angles: {
      head: [0, 0, 0],
      torso: [0, 0, 0],
      arm_l_upper: [0, 0, 0.14],
      arm_l_lower: [-0.12, 0, 0],
      arm_r_upper: [0, 0, -0.14],
      arm_r_lower: [-0.12, 0, 0],
      leg_l_upper: [0, 0, 0.06],
      leg_l_lower: [0, 0, 0],
      leg_r_upper: [0, 0, -0.06],
      leg_r_lower: [0, 0, 0],
    }
  },
  {
    id: 'running',
    name: 'Running',
    angles: {
      head: [-0.12, 0, 0],
      torso: [0.28, 0.18, 0],
      arm_l_upper: [-0.85, 0, 0.12],
      arm_l_lower: [-1.45, 0, 0],
      arm_r_upper: [0.65, 0, -0.12],
      arm_r_lower: [-1.25, 0, 0],
      leg_l_upper: [0.75, 0, 0.04],
      leg_l_lower: [1.15, 0, 0],
      leg_r_upper: [-1.55, 0, -0.04],
      leg_r_lower: [0.85, 0, 0],
    }
  },
  {
    id: 'sitting',
    name: 'Sitting',
    angles: {
      head: [0.05, 0, 0],
      torso: [0.75, 0, 0],
      arm_l_upper: [-0.35, 0, 0.16],
      arm_l_lower: [-0.95, 0, 0],
      arm_r_upper: [-0.35, 0, -0.16],
      arm_r_lower: [-0.95, 0, 0],
      leg_l_upper: [-1.52, 0.16, 0.04],
      leg_l_lower: [1.52, 0, 0],
      leg_r_upper: [-1.52, -0.16, -0.04],
      leg_r_lower: [1.52, 0, 0],
    }
  },
  {
    id: 'hero',
    name: 'Hero',
    angles: {
      head: [-0.15, 0.35, 0],
      torso: [-0.08, 0.22, 0],
      arm_l_upper: [-0.25, 0, 1.35],
      arm_l_lower: [-0.65, 0, 0],
      arm_r_upper: [0.22, 0, -0.35],
      arm_r_lower: [-0.45, 0, 0],
      leg_l_upper: [-0.18, 0.12, 0.32],
      leg_l_lower: [0.22, 0, 0],
      leg_r_upper: [0.28, -0.1, -0.22],
      leg_r_lower: [0.15, 0, 0],
    }
  },
  {
    id: 'yoga',
    name: 'Yoga',
    angles: {
      head: [-0.1, 0, 0],
      torso: [0, 0, 0],
      arm_l_upper: [0, 0, 2.75],
      arm_l_lower: [-0.25, 0, 0],
      arm_r_upper: [0, 0, -2.75],
      arm_r_lower: [-0.25, 0, 0],
      leg_l_upper: [-0.65, 0.65, 0.25],
      leg_l_lower: [1.65, 0, 0],
      leg_r_upper: [0, 0, -0.05],
      leg_r_lower: [0, 0, 0],
    }
  },
  {
    id: 'disco',
    name: 'Disco',
    angles: {
      head: [-0.08, 0.4, 0],
      torso: [0, 0.15, -0.22],
      arm_l_upper: [-0.2, 0, 2.45],
      arm_l_lower: [-0.1, 0, 0],
      arm_r_upper: [0.15, 0, -0.55],
      arm_r_lower: [-1.4, 0, 0],
      leg_l_upper: [-0.15, 0.15, 0.38],
      leg_l_lower: [0.25, 0, 0],
      leg_r_upper: [0.1, -0.1, -0.22],
      leg_r_lower: [0.1, 0, 0],
    }
  }
];

export const HUMAN_POSES = POSES;

export const THEMES: ThemeConfig[] = [
  {
    id: 'light-gray',
    name: 'Light Gray',
    bgColor: '#E5E7EB',
    groundColor: '#D1D5DB',
    gridColor: '#9CA3AF',
    bodyColor: '#6B7280',
    accentColor: '#ffffff',
  },
  {
    id: 'studio',
    name: 'Pro Studio',
    bgColor: '#3A4B5C',
    groundColor: '#2C3946',
    gridColor: '#4F657A',
    bodyColor: '#6B88A1',
    accentColor: '#ffffff',
  },
  {
    id: 'dark',
    name: 'Blueprint',
    bgColor: '#384D42',
    groundColor: '#2A3B32',
    gridColor: '#4D695B',
    bodyColor: '#668A78',
    accentColor: '#ffffff',
  },
  {
    id: 'neon',
    name: 'Amber Glow',
    bgColor: '#5C4A3D',
    groundColor: '#47392F',
    gridColor: '#7A6352',
    bodyColor: '#9C7F6A',
    accentColor: '#ffffff',
  },
  {
    id: 'monolith',
    name: 'Wireframe',
    bgColor: '#3D4045',
    groundColor: '#2E3034',
    gridColor: '#54585F',
    bodyColor: '#808691',
    accentColor: '#ffffff',
  },
  {
    id: 'red',
    name: 'Crimson Red',
    bgColor: '#5C3D3D',
    groundColor: '#472E2E',
    gridColor: '#7A5252',
    bodyColor: '#A36D6D', 
    accentColor: '#ffffff',
  },
  {
    id: 'brown',
    name: 'Harvest Brown',
    bgColor: '#544439',
    groundColor: '#40342C',
    gridColor: '#755E4F',
    bodyColor: '#947764', 
    accentColor: '#ffffff',
  }
];

const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * t) - 1) / 2;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function getPoseSpringConfig(
  motionSync: boolean,
  motionSharpness: number,
  cycleSpeed: number,
  isAutoCycle: boolean,
  isEditing: boolean
) {
  const s = Math.max(0, Math.min(100, motionSharpness)) / 100;

  if (motionSync && isAutoCycle && !isEditing) {
    // Piecewise linear so 50% (s=0.5) hits the exact 0.78 / 650ms sweet spot
    const ratio = s <= 0.5 ? lerp(0.95, 0.78, s * 2) : lerp(0.78, 0.48, (s - 0.5) * 2);
    const maxMs = s <= 0.5 ? lerp(900, 650, s * 2) : lerp(650, 220, (s - 0.5) * 2);
    const minMs = lerp(95, 50, s);
    const duration = Math.round(Math.max(minMs, Math.min(maxMs, cycleSpeed * ratio)));
    const easing = s < 0.35 ? easeInOutSine : easeInOutCubic;
    return { duration, easing };
  }

  // Continuous spring from 0% (classic SOFT: 1.5 / 70 / 26) to 100% (crisp SHARP: 0.6 / 320 / 28)
  const mass = lerp(1.5, 0.6, s);
  const tension = lerp(70, 320, s);
  const friction = lerp(26, 28, s);
  return { mass, tension, friction, precision: 0.001 };
}

export const DEFAULT_MOTION_PRESETS: MotionPreset[] = [
  {
    id: 'default-standard',
    name: 'DEFAULT',
    isDefault: true,
    poseId: 'standing',
    cyclePoseIds: [],
    isAutoCycle: false,
    cycleSpeed: 600,
    motionSync: true,
    motionSharpness: 15,
    isMirrorAlternate: false,
    isRandomCycle: false,
    isJointLimitEnabled: true,
    formationType: 'ring',
    formationLevel: 5,
    formationSpacing: 1.0,
    personElevation: 0,
    modelFacingMode: 'front',
    isModelAutoSpin: false,
    modelSpinSpeed: 1.0,
    isSlowRotate: false,
    rotateSpeed: 4.0,
    autoCameraReverse: false,
  },
  {
    id: 'default-ring-run',
    name: 'RING RUN',
    isDefault: true,
    poseId: 'running',
    cyclePoseIds: ['running'],
    cycleFilterMode: 'include',
    isAutoCycle: true,
    cycleSpeed: 400,
    motionSync: true,
    motionSharpness: 20,
    isMirrorAlternate: true,
    isRandomCycle: false,
    isJointLimitEnabled: true,
    formationType: 'ring',
    formationLevel: 3,
    formationSpacing: 1.5,
    personElevation: 0,
    modelFacingMode: 'orbit',
    isModelAutoSpin: false,
    modelSpinSpeed: 1.0,
    isSlowRotate: true,
    rotateSpeed: 2.8,
    autoCameraReverse: false,
  },
  {
    id: 'default-squat-loop',
    name: 'SQUAT LOOP',
    isDefault: true,
    poseId: 'standing',
    cyclePoseIds: ['standing', 'sitting'],
    isAutoCycle: true,
    cycleSpeed: 700,
    motionSync: true,
    motionSharpness: 50,
    isMirrorAlternate: false,
    isRandomCycle: false,
    isJointLimitEnabled: true,
    formationType: 'square',
    formationLevel: 3,
    formationSpacing: 1.5,
    personElevation: 0,
    modelFacingMode: 'front',
    isModelAutoSpin: false,
    modelSpinSpeed: 1.0,
    isSlowRotate: false,
    rotateSpeed: 0.5,
    autoCameraReverse: false,
  },
  {
    id: 'default-slow-showcase',
    name: 'SLOW SHOWCASE',
    isDefault: true,
    poseId: 'hero',
    cyclePoseIds: [],
    isAutoCycle: true,
    cycleSpeed: 1800,
    motionSync: true,
    motionSharpness: 20,
    isMirrorAlternate: false,
    isRandomCycle: false,
    isJointLimitEnabled: true,
    formationType: 'circle',
    formationLevel: 3,
    formationSpacing: 1.5,
    personElevation: 0,
    modelFacingMode: 'outward',
    isModelAutoSpin: false,
    modelSpinSpeed: 1.0,
    isSlowRotate: true,
    rotateSpeed: 0.5,
    autoCameraReverse: false,
  },
  {
    id: 'default-group-exercise',
    name: 'GROUP EXERCISE',
    isDefault: true,
    poseId: 'hero',
    cyclePoseIds: [],
    cycleFilterMode: 'include',
    isAutoCycle: true,
    cycleSpeed: 600,
    motionSync: true,
    motionSharpness: 15,
    isMirrorAlternate: false,
    isRandomCycle: true,
    isJointLimitEnabled: true,
    formationType: 'spiral',
    formationLevel: 5,
    formationSpacing: 1.0,
    personElevation: 0,
    modelFacingMode: 'front',
    isModelAutoSpin: true,
    modelSpinSpeed: 3.8,
    isSlowRotate: true,
    rotateSpeed: 1.2,
    autoCameraReverse: false,
  },
  {
    id: 'default-group-exercise-2',
    name: 'GROUP EXERCISE II',
    isDefault: true,
    poseId: 'standing',
    cyclePoseIds: [],
    cycleFilterMode: 'include',
    isAutoCycle: true,
    cycleSpeed: 400,
    motionSync: true,
    motionSharpness: 15,
    isMirrorAlternate: true,
    isRandomCycle: true,
    isJointLimitEnabled: true,
    formationType: 'circle',
    formationLevel: 5,
    formationSpacing: 2.0,
    personElevation: 0,
    modelFacingMode: 'front',
    isModelAutoSpin: false,
    modelSpinSpeed: 3.8,
    isSlowRotate: true,
    rotateSpeed: 2.8,
    autoCameraReverse: false,
  },
];


