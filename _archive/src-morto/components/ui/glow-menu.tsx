"use client"

import * as React from "react"
import { motion, HTMLMotionProps } from "framer-motion"
import { cn } from "../../lib/utils"
import { LucideIcon } from "lucide-react"

interface MenuItem {
  icon: LucideIcon | React.FC<any>
  label: string
  href: string
  gradient?: string
  iconColor?: string
}

interface MenuBarProps extends Omit<HTMLMotionProps<"nav">, 'onItemClick' | 'children'> {
  items: MenuItem[]
  activeItem?: string
  onItemClick?: (label: string) => void
}

export const MenuBar = React.forwardRef<HTMLElement, MenuBarProps>(
  ({ className, items, activeItem, onItemClick, ...props }, ref) => {
    return (
      <motion.nav
        ref={ref}
        role="navigation"
        aria-label="Main Menu"
        className={cn(
          "relative flex items-center",
          className,
        )}
        {...props}
      >
        <ul className="flex items-center gap-8 relative z-10 mx-4" role="menubar">
          {items.map((item) => {
            const Icon = item.icon
            const isActive = item.label === activeItem

            return (
              <li key={item.label} className="relative group">
                <button
                  role="menuitem"
                  onClick={() => onItemClick?.(item.label)}
                  className="flex items-center gap-2.5 py-2 px-1 relative transition-all duration-300 outline-none group"
                >
                  <span
                    className={cn(
                      "transition-all duration-300 relative z-10",
                      "drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)]",
                      isActive
                        ? "text-[#F2F4FF] opacity-100 drop-shadow-[0_0_8px_rgba(130,81,238,0.5)]"
                        : "text-[#F2F4FF] opacity-75 group-hover:opacity-100 group-hover:drop-shadow-[0_0_8px_rgba(242,244,255,0.4)]"
                    )}
                  >
                    <Icon className="h-[18px] w-[18px] stroke-[1.5]" />
                  </span>

                  <span
                    className={cn(
                      "text-[14px] font-[500] tracking-wide transition-all duration-300 relative z-10",
                      "drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)]",
                      isActive
                        ? "text-[#F2F4FF] opacity-100 drop-shadow-[0_0_8px_rgba(130,81,238,0.5)]"
                        : "text-[#F2F4FF] opacity-75 group-hover:opacity-100 group-hover:drop-shadow-[0_0_8px_rgba(242,244,255,0.4)]"
                    )}
                  >
                    {item.label}
                  </span>

                  {/* Active Indicator: luminous subtle underline */}
                  {isActive && (
                    <motion.div
                      layoutId="active-nav-indicator"
                      className="absolute -bottom-[6px] left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#8251EE] to-transparent opacity-100 shadow-[0_0_8px_rgba(130,81,238,0.6)]"
                      transition={{ type: "spring", stiffness: 350, damping: 30 }}
                    />
                  )}

                  {/* Hover indicator (when not active) */}
                  {!isActive && (
                    <div className="absolute -bottom-[6px] left-1/2 -translate-x-1/2 w-0 h-[1.5px] bg-[#F2F4FF]/50 group-hover:w-[70%] transition-all duration-300 opacity-0 group-hover:opacity-100 shadow-[0_0_8px_rgba(242,244,255,0.4)]" />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </motion.nav>
    )
  },
)

MenuBar.displayName = "MenuBar"
