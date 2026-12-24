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
    centerLogo?: React.ReactNode;
    centerLogoIndex?: number;
}

export const SlideTabs = ({ items, activeItem, onItemClick, centerLogo, centerLogoIndex }: SlideTabsProps) => {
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
            className="relative mx-auto flex w-fit rounded-full p-2 items-center"
        >
            {items.map((tab, i) => (
                <React.Fragment key={tab.label}>
                    {centerLogo && i === (centerLogoIndex ?? Math.floor(items.length / 2)) && (
                        <li className="mx-2 md:mx-6 flex items-center justify-center shrink-0 pointer-events-auto">
                            {centerLogo}
                        </li>
                    )}
                    <Tab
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
                </React.Fragment>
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
                className={`relative z-10 flex items-center gap-2 cursor-pointer px-4 py-2 text-xs font-bold uppercase tracking-wide transition-colors md:px-5 md:py-2.5 md:text-sm ${active ? "text-white" : "text-zinc-300 hover:text-white"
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
            className="absolute top-1 bottom-1 z-0 rounded-full pointer-events-none"
        />
    );
};
