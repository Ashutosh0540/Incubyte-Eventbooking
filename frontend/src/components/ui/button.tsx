import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

type ButtonVariant = "primary" | "outline" | "ghost" | "nav" | "nav-active" | "icon" | "text" | "destructive-outline";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

export function Button({ className, variant = "outline", type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn("ui-button", `ui-button-${variant}`, className)} {...props} />;
}
