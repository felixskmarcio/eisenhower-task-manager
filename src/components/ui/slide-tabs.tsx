import React, { useRef, useState, useEffect } from "react";
import { motion } from "framer-motion";

export interface MenuItem {
    label: string;
    href?: string;
    icon?: React.ElementType;
}

export interface SlideTabsProps {
    items: MenuItem[];
    activeItem?: string;
    onItemClick?: (label: string) => void;
}

export const SlideTabs = ({ items, activeItem, onItemClick }: SlideTabsProps) => {
    const [position, setPosition] = useState({
        left: 0,
        width: 0,
        opacity: 0,
    });

    const activeIndex = items.findIndex((item) => item.label === activeItem);
    const selected = activeIndex >= 0 ? activeIndex : 0;

    const tabsRef = useRef<(HTMLLIElement | null)[]>([]);

    useEffect(() => {
        const selectedTab = tabsRef.current[selected];
        if (selectedTab) {
            const { width } = selectedTab.getBoundingClientRect();
            setPosition({
                left: selectedTab.offsetLeft,
                width,
                opacity: 1,
            });
        }
    }, [selected, items]);

    return (
        <ul
            onMouseLeave={() => {
                const selectedTab = tabsRef.current[selected];
                if (selectedTab) {
                    const { width } = selectedTab.getBoundingClientRect();
                    setPosition({
                        left: selectedTab.offsetLeft,
                        width,
                        opacity: 1,
                    });
                }
            }}
            className="relative mx-auto flex w-fit rounded-full border border-white/10 bg-[#121214]/80 backdrop-blur-md p-1 items-center shadow-lg"
        >
            {items.map((tab, i) => (
                <Tab
                    key={tab.label}
                    ref={(el) => {
                        tabsRef.current[i] = el;
                    }}
                    setPosition={setPosition}
                    onClick={() => {
                        if (onItemClick) onItemClick(tab.label);
                    }}
                    active={selected === i}
                    icon={tab.icon}
                >
                    {tab.label}
                </Tab>
            ))}

            <Cursor position={position} />
        </ul>
    );
};

interface TabProps {
    children: React.ReactNode;
    setPosition: React.Dispatch<React.SetStateAction<{ left: number; width: number; opacity: number }>>;
    onClick: () => void;
    active: boolean;
    icon?: React.ElementType;
}

const Tab = React.forwardRef<HTMLLIElement, TabProps>(
    ({ children, setPosition, onClick, active, icon: Icon }, ref) => {
        return (
            <li
                ref={ref}
                onClick={onClick}
                onMouseEnter={(e) => {
                    if (!ref) return;
                    const target = e.currentTarget;
                    const { width } = target.getBoundingClientRect();
                    setPosition({
                        left: target.offsetLeft,
                        width,
                        opacity: 1,
                    });
                }}
                className={`relative z-10 flex items-center gap-2 cursor-pointer px-4 py-2 text-xs font-bold uppercase tracking-wide transition-colors md:px-5 md:py-2.5 md:text-sm ${active ? "text-white" : "text-zinc-400 hover:text-zinc-200"
                    }`}
            >
                {Icon && <Icon className="w-4 h-4" />}
                {children}
            </li>
        );
    }
);
Tab.displayName = "Tab";

const Cursor = ({ position }: { position: { left: number; width: number; opacity: number } }) => {
    return (
        <motion.li
            animate={{
                ...position,
            }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="absolute top-1 bottom-1 z-0 rounded-full bg-white/10 border border-white/5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] pointer-events-none"
        />
    );
};
