import { Icon, type IconProps } from "./Icon";

/**
 * Inside the 16 by 16 window: where the line that sets the column off is,
 * and the column filled while the panel is open.
 */
const COLUMNS = {
  left: { line: 6, x: 2, width: 4 },
  right: { line: 10, x: 10, width: 4 },
} as const;

/**
 * The icon of the panel at `side`: a window with that side drawn as a
 * column, filled while the panel is open.
 */
export function PanelIcon({
  side,
  open,
  ...props
}: IconProps & { side: "left" | "right"; open: boolean }) {
  const { line, x, width } = COLUMNS[side];
  return (
    <Icon {...props}>
      <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
      <path d={`M${line} 2.5v11`} />
      {open && (
        <rect
          x={x}
          y="3"
          width={width}
          height="10"
          rx="1"
          fill="currentColor"
          stroke="none"
        />
      )}
    </Icon>
  );
}
