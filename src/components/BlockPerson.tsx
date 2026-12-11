import type React from 'react';
import { useMemo } from 'react';
import { useSpring, animated } from '@react-spring/three';
import { PoseAngles } from '../types';
import { clampHumanPose, getPoseSpringConfig } from '../constants';

interface BlockPersonProps {
  key?: React.Key;
  pose: PoseAngles;
  color: string;
  position?: [number, number, number];
  rotationY?: number;
  scale?: number;
  jointLimit?: boolean;
  motionSync?: boolean;
  motionSharpness?: number;
  cycleSpeed?: number;
  isAutoCycle?: boolean;
  isEditing?: boolean;
}

const Box = ({ size, position, rotation, color }: any) => (
  <mesh position={position} rotation={rotation} castShadow receiveShadow>
    <boxGeometry args={size} />
    <meshStandardMaterial 
      color={color} 
      roughness={0.4} 
      metalness={0.5}
    />
    {/* Wireframe overlay to emphasize blocky edges */}
    <mesh position={[0,0,0]}>
      <boxGeometry args={[size[0] * 1.01, size[1] * 1.01, size[2] * 1.01]} />
      <meshBasicMaterial color="#000" wireframe opacity={0.1} transparent />
    </mesh>
  </mesh>
);

export const BlockPerson = ({
  pose,
  color,
  position = [0, 0, 0],
  rotationY = 0,
  scale = 1,
  jointLimit = true,
  motionSync = true,
  motionSharpness = 50,
  cycleSpeed = 1000,
  isAutoCycle = false,
  isEditing = false,
}: BlockPersonProps) => {
  const safePose = useMemo(() => (jointLimit ? clampHumanPose(pose) : pose), [pose, jointLimit]);
  const transformConfig = { mass: 1.5, tension: 70, friction: 26, precision: 0.001 };
  const poseConfig = useMemo(
    () => getPoseSpringConfig(motionSync, motionSharpness, cycleSpeed, isAutoCycle, isEditing),
    [motionSync, motionSharpness, cycleSpeed, isAutoCycle, isEditing]
  );

  const useAnimatedPose = (angles: [number, number, number] | undefined) => {
    const target = angles || [0, 0, 0];
    const { rotation } = useSpring({
      rotation: target,
      config: poseConfig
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
    config: transformConfig
  });

  return (
    <animated.group position={posAnim as any} rotation={rotAnim as any} scale={[scale, scale, scale]}>
      {/* Lower Torso (Hips) */}
      <group position={[0, 0.8, 0]}>
        <Box size={[0.5, 0.3, 0.25]} position={[0, 0.15, 0]} color={color} />
        
        {/* Upper Torso */}
        <animated.group position={[0, 0.3, 0]} rotation={torsoURot as any}>
          <Box size={[0.6, 0.5, 0.3]} position={[0, 0.25, 0]} color={color} />
          
          {/* Head */}
          <animated.group position={[0, 0.5, 0]} rotation={headRot as any}>
            <Box size={[0.3, 0.3, 0.3]} position={[0, 0.2, 0]} color={color} />
            {/* Eye Visor (Front +Z only, aligned with HumanPerson) */}
            <Box size={[0.25, 0.05, 0.03]} position={[0, 0.25, 0.145]} color="#fff" />
          </animated.group>

          {/* Arms (Left = +X, Right = -X, matching HumanPerson facing +Z) */}
          <animated.group position={[0.35, 0.4, 0]} rotation={armLURot as any}>
            <Box size={[0.15, 0.4, 0.15]} position={[0, -0.2, 0]} color={color} />
            <animated.group position={[0, -0.4, 0]} rotation={armLLRot as any}>
              <Box size={[0.12, 0.3, 0.12]} position={[0, -0.15, 0]} color={color} />
            </animated.group>
          </animated.group>

          <animated.group position={[-0.35, 0.4, 0]} rotation={armRURot as any}>
            <Box size={[0.15, 0.4, 0.15]} position={[0, -0.2, 0]} color={color} />
            <animated.group position={[0, -0.4, 0]} rotation={armRLRot as any}>
              <Box size={[0.12, 0.3, 0.12]} position={[0, -0.15, 0]} color={color} />
            </animated.group>
          </animated.group>
        </animated.group>

        {/* Legs (Left = +X, Right = -X, matching HumanPerson facing +Z) */}
        <animated.group position={[0.15, 0, 0]} rotation={legLURot as any}>
          <Box size={[0.2, 0.4, 0.2]} position={[0, -0.2, 0]} color={color} />
          <animated.group position={[0, -0.4, 0]} rotation={legLLRot as any}>
            <Box size={[0.18, 0.4, 0.18]} position={[0, -0.2, 0]} color={color} />
          </animated.group>
        </animated.group>

        <animated.group position={[-0.15, 0, 0]} rotation={legRURot as any}>
          <Box size={[0.2, 0.4, 0.2]} position={[0, -0.2, 0]} color={color} />
          <animated.group position={[0, -0.4, 0]} rotation={legRLRot as any}>
            <Box size={[0.18, 0.4, 0.18]} position={[0, -0.2, 0]} color={color} />
          </animated.group>
        </animated.group>
      </group>
    </animated.group>
  );
};
