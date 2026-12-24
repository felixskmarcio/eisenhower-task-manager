import React, { useState } from 'react';

export interface MenuItem {
    label: string;
    href?: string;
    icon?: React.ElementType;
}

export interface NavMenuProps {
    items: MenuItem[];
    activeItem?: string;
    onItemClick?: (label: string) => void;
    centerLogo?: React.ReactNode;
    centerLogoIndex?: number;
}

export function NavMenu({ items, activeItem, onItemClick, centerLogo, centerLogoIndex }: NavMenuProps) {
    const handleItemClick = (label: string) => {
        if (onItemClick) {
            onItemClick(label);
        }
    };

    return (
        <nav className="w-full pointer-events-auto">
            {/* Menu container */}
            <div className="flex items-center justify-center w-full">
                <ul className="flex flex-row items-center space-x-2 md:space-x-4 lg:space-x-8">
                    {items.map((item, i) => (
                        <React.Fragment key={item.label}>
                            {centerLogo && i === (centerLogoIndex ?? Math.floor(items.length / 2)) && (
                                <li className="mx-2 md:mx-4 lg:mx-6 flex items-center justify-center shrink-0">
                                    {centerLogo}
                                </li>
                            )}
                            <li className="list-none">
                                <a
                                    href={item.href || "#"}
                                    className="relative inline-block group"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        handleItemClick(item.label);
                                    }}
                                >
                                    {/* Link text */}
                                    <span className={`
                    relative z-10 flex items-center gap-2 uppercase 
                    font-sans font-semibold transition-colors duration-300 
                    group-hover:text-[#0B0F1A]
                    text-xs py-2 px-3
                    md:text-sm md:py-2 md:px-3
                    lg:text-sm lg:py-2 lg:px-4
                    ${activeItem === item.label ? 'text-white' : 'text-zinc-300'}
                  `}>
                                        {item.icon && <item.icon className="w-4 h-4" />}
                                        {item.label}
                                    </span>

                                    {/* Top & bottom border animation */}
                                    <span className="
                    absolute inset-0 border-t-2 border-b-2 border-white
                    transform scale-y-[2] opacity-0 
                    transition-all duration-300 origin-center
                    group-hover:scale-y-100 group-hover:opacity-100
                  " />

                                    {/* Background fill animation */}
                                    <span className="
                    absolute top-[2px] left-0 w-full h-[calc(100%-4px)] bg-white
                    transform scale-0 opacity-0
                    transition-all duration-300 origin-top
                    group-hover:scale-100 group-hover:opacity-100
                  " />
                                </a>
                            </li>
                        </React.Fragment>
                    ))}
                </ul>
            </div>
        </nav>
    );
}

export default NavMenu;
