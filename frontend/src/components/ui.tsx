// GitSense 基础 UI 组件 — 基于 CSS Modules + 设计令牌
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from "react";
import styles from "./ui.module.css";

/* ---------- Button ---------- */
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

const btnVariant = {
  primary: styles.btnPrimary,
  secondary: styles.btnSecondary,
  ghost: styles.btnGhost,
  danger: styles.btnDanger,
};
const btnSize = { sm: styles.btnSm, md: styles.btnMd, lg: styles.btnLg };

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...rest
}: ButtonProps) {
  const cls = [styles.button, btnVariant[variant], btnSize[size], className]
    .filter(Boolean)
    .join(" ");
  return <button className={cls} {...rest} />;
}

/* ---------- Card ---------- */
interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  hoverable?: boolean;
}

export function Card({
  padded = true,
  hoverable = false,
  className,
  children,
  ...rest
}: CardProps) {
  const cls = [
    styles.card,
    padded && styles.cardPadded,
    hoverable && styles.cardHover,
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cls} {...rest}>
      {children}
    </div>
  );
}

/* ---------- Badge ---------- */
interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: "neutral" | "accent" | "success" | "warn" | "danger";
}

const badgeTone = {
  neutral: styles.badgeNeutral,
  accent: styles.badgeAccent,
  success: styles.badgeSuccess,
  warn: styles.badgeWarn,
  danger: styles.badgeDanger,
};

export function Badge({ tone = "neutral", className, children, ...rest }: BadgeProps) {
  const cls = [styles.badge, badgeTone[tone], className].filter(Boolean).join(" ");
  return (
    <span className={cls} {...rest}>
      {children}
    </span>
  );
}

/* ---------- Input ---------- */
interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  large?: boolean;
}

export function Input({ large, className, ...rest }: InputProps) {
  const cls = [styles.input, large && styles.inputLg, className]
    .filter(Boolean)
    .join(" ");
  return <input className={cls} {...rest} />;
}

/* ---------- Skeleton ---------- */
export function Skeleton({
  width,
  height = 16,
  radius,
  className,
}: {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  className?: string;
}) {
  return (
    <div
      className={[styles.skeleton, className].filter(Boolean).join(" ")}
      style={{ width: width ?? "100%", height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

/* ---------- EmptyState ---------- */
export function EmptyState({
  icon,
  title,
  desc,
  action,
}: {
  icon?: ReactNode;
  title: string;
  desc?: string;
  action?: ReactNode;
}) {
  return (
    <div className={styles.empty}>
      {icon && <div className={styles.emptyIcon}>{icon}</div>}
      <div className={styles.emptyTitle}>{title}</div>
      {desc && <div className={styles.emptyDesc}>{desc}</div>}
      {action && <div className={styles.emptyAction}>{action}</div>}
    </div>
  );
}

/* ---------- SectionTitle ---------- */
export function SectionTitle({
  children,
  count,
  right,
}: {
  children: ReactNode;
  count?: number | string;
  right?: ReactNode;
}) {
  return (
    <div className={styles.sectionTitle}>
      <div className={styles.sectionTitleText}>
        {children}
        {count !== undefined && (
          <span className={styles.sectionTitleCount}>{count}</span>
        )}
      </div>
      {right}
    </div>
  );
}

/* ---------- Spinner ---------- */
export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <span
      className={styles.spinner}
      style={{ width: size, height: size }}
      role="status"
      aria-label="loading"
    />
  );
}
