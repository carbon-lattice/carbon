import type { ComponentType, ReactNode } from "react";
import { Icon, type IconProps } from "./Icon";

/** An icon of the app, as a component: `<CloseIcon className="size-5" />`. */
export type IconComponent = ComponentType<IconProps>;

/**
 * Makes an icon component of its shapes, drawn in the frame of `Icon`.
 * `defaults` changes the frame for this icon, as a thicker line or its
 * own `viewBox`; the props given where it is drawn win over them.
 */
export function createIcon(
  name: string,
  shapes: ReactNode,
  defaults: IconProps = {},
): IconComponent {
  function NamedIcon(props: IconProps) {
    return (
      <Icon {...defaults} {...props}>
        {shapes}
      </Icon>
    );
  }
  NamedIcon.displayName = name;
  return NamedIcon;
}
