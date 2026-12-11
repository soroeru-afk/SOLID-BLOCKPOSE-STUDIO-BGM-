import type React from 'react';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSpring, animated } from '@react-spring/three';
import { PoseAngles } from '../types';
import { getHumanGeometries } from '../lib/humanGeometry';
import { clampHumanPose, getPoseSpringConfig } from '../constants';

interface HumanPersonProps {
  key?: React.Key;
  pose: PoseAngles;
  color: string;
  position?: [number, number, number];
  rotationY?: number;
  isAutoSpin?: boolean;
  spinSpeed?: number;
  scale?: number;
  jointLimit?: boolean;
  motionSync?: boolean;
  motionSharpness?: number;
  cycleSpeed?: number;
  isAutoCycle?: boolean;
  isEditing?: boolean;
}

/**
 * Derives a cohesive industrial hardware tone for articulated joints
 * based on the selected character color.
 */
function deriveJointColor(hexColor: string): string {
  const base = new THREE.Color(hexColor);
  const lum = 0.2126 * base.r + 0.7152 * base.g + 0.0722 * base.b;

  if (lum < 0.06) {
    // Pitch-black bodies get subtle dark titanium joints so articulation stays legible
    return '#2b2b32';
  }
  const joint = base.clone().lerp(new THREE.Color('#141418'), 0.52);
  return `#${joint.getHexString()}`;
}

export const HumanPerson = ({
  pose,
  color,
  position = [0, 0, 0],
  rotationY = 0,
  isAutoSpin = false,
  spinSpeed = 1.0,
  scale = 1,
  jointLimit = true,
  motionSync = true,
  motionSharpness = 50,
  cycleSpeed = 1000,
  isAutoCycle = false,
  isEditing = false,
}: HumanPersonProps) => {
  const spinGroupRef = useRef<THREE.Group>(null);
  const geo = useMemo(() => getHumanGeometries(), []);

  const jointColor = useMemo(() => deriveJointColor(color), [color]);
  const safePose = useMemo(() => (jointLimit ? clampHumanPose(pose) : pose), [pose, jointLimit]);

  // Same spring physics as BlockPerson so transitions feel unified
  const transformConfig = { mass: 1.5, tension: 70, friction: 26, precision: 0.001 };
  const poseConfig = useMemo(
    () => getPoseSpringConfig(motionSync, motionSharpness, cycleSpeed, isAutoCycle, isEditing),
    [motionSync, motionSharpness, cycleSpeed, isAutoCycle, isEditing]
  );

  const useAnimatedPose = (angles: [number, number, number] | undefined) => {
    const target = angles || [0, 0, 0];
    const { rotation } = useSpring({
      rotation: target,
      config: poseConfig,
    });
    return rotation;
  };

  const headRot = useAnimatedPose(safePose.head);
  const torsoURot = useAnimatedPose(safePose.torso);
  const armLURot = useAnimatedPose(safePose.arm_l_upper);
  const armLLRot = useAnimatedPose(safePose.arm_l_lower);
  const armRURot = useAnimatedPose(safePose.arm_r_upper);
  const armRLRot = useAnimatedPose(safePose.arm_r_lower);
  const legLURot = useAnimatedPose(safePose.leg_l_upper);
  const legLLRot = useAnimatedPose(safePose.leg_l_lower);
  const legRURot = useAnimatedPose(safePose.leg_r_upper);
  const legRLRot = useAnimatedPose(safePose.leg_r_lower);

  const { posAnim, rotAnim } = useSpring({
    posAnim: position,
    rotAnim: [0, rotationY, 0],
    config: transformConfig,
  });

  useFrame((_, delta) => {
    const group = spinGroupRef.current;
    if (!group) return;
    const dt = Math.min(delta, 0.1);
    if (isAutoSpin && !isEditing) {
      group.rotation.y = (group.rotation.y + dt * spinSpeed) % (Math.PI * 2);
    } else if (group.rotation.y !== 0) {
      let cur = group.rotation.y % (Math.PI * 2);
      if (cur > Math.PI) cur -= Math.PI * 2;
      if (cur < -Math.PI) cur += Math.PI * 2;
      const next = cur * Math.exp(-8 * dt);
      group.rotation.y = Math.abs(next) < 0.001 ? 0 : next;
    }
  });

  const bodyMat = (
    <meshStandardMaterial
      color={color}
      roughness={0.38}
      metalness={0.18}
    />
  );

  const jointMat = (
    <meshStandardMaterial
      color={jointColor}
      roughness={0.24}
      metalness={0.68}
    />
  );

  const renderArm = (
    sideSign: 1 | -1,
    upperRot: any,
    lowerRot: any
  ) => (
    <animated.group
      position={[sideSign * 0.228, 0.405, -0.008]}
      rotation={upperRot as any}
    >
      {/* Shoulder ball joint */}
      <mesh
        geometry={geo.jointSphere}
        scale={[0.052, 0.052, 0.052]}
        castShadow
        receiveShadow
      >
        {jointMat}
      </mesh>
      {/* Deltoid cap */}
      <mesh
        geometry={geo.deltoid}
        position={[sideSign * 0.012, -0.005, 0]}
        rotation={[0, 0, sideSign * -0.08]}
        castShadow
        receiveShadow
      >
        {bodyMat}
      </mesh>
      {/* Upper arm */}
      <mesh geometry={geo.upperArm} castShadow receiveShadow>
        {bodyMat}
      </mesh>

      {/* Elbow pivot */}
      <animated.group position={[0, -0.32, 0]} rotation={lowerRot as any}>
        {/* Elbow articulated joint */}
        <mesh
          geometry={geo.jointSphere}
          scale={[0.04, 0.04, 0.04]}
          castShadow
          receiveShadow
        >
          {jointMat}
        </mesh>
        {/* Forearm */}
        <mesh geometry={geo.forearm} castShadow receiveShadow>
          {bodyMat}
        </mesh>

        {/* Wrist joint & sculpted hand */}
        <group position={[0, -0.278, 0]}>
          <mesh
            geometry={geo.jointSphere}
            scale={[0.026, 0.024, 0.026]}
            castShadow
            receiveShadow
          >
            {jointMat}
          </mesh>
          <mesh geometry={geo.handPalm} castShadow receiveShadow>
            {bodyMat}
          </mesh>
          {/* Tapered fingers gently curved inward */}
          <mesh
            geometry={geo.handFingers}
            position={[0, -0.084, 0]}
            rotation={[0, 0, sideSign * -0.14]}
            castShadow
            receiveShadow
          >
            {bodyMat}
          </mesh>
          {/* Sculpted thumb on front/medial side */}
          <mesh
            geometry={geo.thumb}
            position={[sideSign * -0.012, -0.032, 0.036]}
            rotation={[-0.42, 0, sideSign * -0.22]}
            castShadow
            receiveShadow
          >
            {bodyMat}
          </mesh>
        </group>
      </animated.group>
    </animated.group>
  );

  const renderLeg = (
    sideSign: 1 | -1,
    upperRot: any,
    lowerRot: any
  ) => (
    <animated.group
      position={[sideSign * 0.112, 0, 0]}
      rotation={upperRot as any}
    >
      {/* Hip ball joint */}
      <mesh
        geometry={geo.jointSphere}
        scale={[0.068, 0.068, 0.068]}
        castShadow
        receiveShadow
      >
        {jointMat}
      </mesh>
      {/* Thigh */}
      <mesh geometry={geo.thigh} castShadow receiveShadow>
        {bodyMat}
      </mesh>

      {/* Knee pivot */}
      <animated.group position={[0, -0.44, 0]} rotation={lowerRot as any}>
        {/* Knee joint sphere */}
        <mesh
          geometry={geo.jointSphere}
          scale={[0.052, 0.052, 0.052]}
          castShadow
          receiveShadow
        >
          {jointMat}
        </mesh>
        {/* Subtle patella / kneecap contour facing +Z */}
        <mesh
          geometry={geo.patella}
          position={[0, 0.008, 0.044]}
          castShadow
          receiveShadow
        >
          {bodyMat}
        </mesh>

        {/* Shin / Calf */}
        <mesh geometry={geo.shin} castShadow receiveShadow>
          {bodyMat}
        </mesh>

        {/* Ankle joint */}
        <mesh
          geometry={geo.jointSphere}
          position={[0, -0.43, 0]}
          scale={[0.036, 0.034, 0.038]}
          castShadow
          receiveShadow
        >
          {jointMat}
        </mesh>

        {/* Sculpted foot resting flush on y=0.00 */}
        <mesh geometry={geo.foot} castShadow receiveShadow>
          {bodyMat}
        </mesh>
      </animated.group>
    </animated.group>
  );

  return (
    <animated.group position={posAnim as any} rotation={rotAnim as any} scale={[scale, scale, scale]}>
      <group ref={spinGroupRef}>
      {/* Pelvis / Hips root (world y = 0.94; feet soles sit flush at y = 0.00) */}
      <group position={[0, 0.94, 0]}>
        <mesh geometry={geo.pelvis} castShadow receiveShadow>
          {bodyMat}
        </mesh>

        {/* Waist articulation ring & ball */}
        <mesh
          geometry={geo.jointSphere}
          position={[0, 0.132, 0]}
          scale={[0.102, 0.062, 0.072]}
          castShadow
          receiveShadow
        >
          {jointMat}
        </mesh>
        <mesh
          geometry={geo.jointRing}
          position={[0, 0.132, 0]}
          scale={[0.118, 0.055, 0.082]}
          castShadow
          receiveShadow
        >
          {jointMat}
        </mesh>

        {/* Upper Torso */}
        <animated.group position={[0, 0.132, 0]} rotation={torsoURot as any}>
          <mesh geometry={geo.torso} castShadow receiveShadow>
            {bodyMat}
          </mesh>
          {/* Subtle sculpted chest relief */}
          <mesh
            geometry={geo.chestPlate}
            position={[0, 0.005, 0.095]}
            castShadow
            receiveShadow
          >
            {bodyMat}
          </mesh>

          {/* Neck base collar & joint */}
          <mesh
            geometry={geo.jointRing}
            position={[0, 0.472, -0.004]}
            scale={[0.072, 0.045, 0.066]}
            castShadow
            receiveShadow
          >
            {jointMat}
          </mesh>

          {/* Head & Neck */}
          <animated.group position={[0, 0.472, -0.002]} rotation={headRot as any}>
            <mesh
              geometry={geo.jointSphere}
              scale={[0.056, 0.05, 0.056]}
              castShadow
              receiveShadow
            >
              {jointMat}
            </mesh>
            <mesh geometry={geo.neck} castShadow receiveShadow>
              {bodyMat}
            </mesh>
            {/* Sculpted anatomical head */}
            <mesh geometry={geo.head} castShadow receiveShadow>
              {bodyMat}
            </mesh>
            {/* Subtle sculpted ears */}
            <mesh
              geometry={geo.ear}
              position={[0.092, 0.195, -0.006]}
              rotation={[0, 0.15, -0.08]}
              castShadow
              receiveShadow
            >
              {bodyMat}
            </mesh>
            <mesh
              geometry={geo.ear}
              position={[-0.092, 0.195, -0.006]}
              rotation={[0, -0.15, 0.08]}
              castShadow
              receiveShadow
            >
              {bodyMat}
            </mesh>
            {/* Subtle architectural brow-line accent (facing +Z) */}
            <mesh
              position={[0, 0.214, 0.104]}
              castShadow
            >
              <boxGeometry args={[0.112, 0.012, 0.018]} />
              {jointMat}
            </mesh>
          </animated.group>

          {/* Arms: Left at +X (anatomical Left facing +Z), Right at -X */}
          {renderArm(1, armLURot, armLLRot)}
          {renderArm(-1, armRURot, armRLRot)}
        </animated.group>

        {/* Legs: Left at +X, Right at -X */}
        {renderLeg(1, legLURot, legLLRot)}
        {renderLeg(-1, legRURot, legRLRot)}
      </group>
      </group>
    </animated.group>
  );
};
