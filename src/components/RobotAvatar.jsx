const baseImage = '/robot/robot-base.png?v=4'

export default function RobotAvatar({ status, size = 36 }) {
  return (
    <picture className="robot" aria-hidden="true">
      <source media="(prefers-reduced-motion: reduce)" srcSet={baseImage} />
      <img
        src={status ? `/robot/robot-${status}.gif?v=4` : baseImage}
        alt="" width={size} height={size} draggable={false}
      />
    </picture>
  )
}
