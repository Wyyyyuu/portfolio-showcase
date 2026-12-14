type PortraitStickerFilterProps = {
  id?: string;
  radius?: number;
  smallId?: string;
  smallRadius?: number;
};

export default function PortraitStickerFilter({
  id = "ewan-sticker-outline",
  radius = 18,
  smallId = "ewan-sticker-outline-small",
  smallRadius = 6,
}: PortraitStickerFilterProps) {
  const definitions = [
    { id, radius },
    { id: smallId, radius: smallRadius },
  ];

  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden", pointerEvents: "none" }}
    >
      <defs>
        {definitions.map((definition) => (
          <filter
            id={definition.id}
            key={definition.id}
            x="-0.18"
            y="-0.18"
            width="1.36"
            height="1.36"
            filterUnits="objectBoundingBox"
            primitiveUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feMorphology in="SourceAlpha" operator="dilate" radius={definition.radius} result="expandedAlpha" />
            <feFlood floodColor="#f9fcf4" result="paper" />
            <feComposite in="paper" in2="expandedAlpha" operator="in" result="outline" />
            <feMerge>
              <feMergeNode in="outline" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        ))}
      </defs>
    </svg>
  );
}
